/**
 * OpenRouter client for free models: streaming answers with a curated fallback
 * chain, a first-token timeout per model, and a non-streamed JSON path for
 * quiz generation. Health results are recorded so sick models cool down.
 */
import {
  OPENROUTER_CHAT_URL,
  OPENROUTER_MODELS_URL,
  type Config,
} from "@/lib/config";
import type { ModelHealth, Store } from "@/lib/db/store";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export class AllModelsFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AllModelsFailedError";
  }
}

const DISCOVERY_KEY = "openrouter:free-models";
const DISCOVERY_TTL_MS = 24 * 60 * 60 * 1000;
const DISCOVERY_TIMEOUT_MS = 6000;

function openRouterHeaders(config: Config): Record<string, string> {
  return {
    Authorization: `Bearer ${config.openrouterApiKey}`,
    "Content-Type": "application/json",
    "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "https://phonebot.app",
    "X-Title": config.appName,
  };
}

/** Healthy models keep their order; cooling models move to the back as a last resort. */
export function orderModels(models: string[], health: ModelHealth[], now = Date.now()): string[] {
  const cooling = new Set(
    health
      .filter((entry) => entry.cooldownUntil && entry.cooldownUntil.getTime() > now)
      .map((entry) => entry.model),
  );
  const ready = models.filter((model) => !cooling.has(model));
  const resting = models.filter((model) => cooling.has(model));
  return [...ready, ...resting];
}

type ModelsResponse = { data?: Array<{ id?: string; context_length?: number }> };

/** Daily discovery of free models, cached in the store for 24 hours. */
export async function discoverFreeModels(
  config: Config,
  store: Store,
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const cached = await store.getMeta<{ models: string[]; fetchedAt: number }>(DISCOVERY_KEY);
  if (cached && Date.now() - cached.fetchedAt < DISCOVERY_TTL_MS) return cached.models;
  try {
    const response = await fetchImpl(OPENROUTER_MODELS_URL, {
      headers: { Authorization: `Bearer ${config.openrouterApiKey}` },
      signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS),
    });
    if (!response.ok) return cached?.models ?? [];
    const json = (await response.json()) as ModelsResponse;
    const models = (json.data ?? [])
      .map((entry) => entry.id ?? "")
      .filter((id) => id.endsWith(":free"))
      .slice(0, 6);
    if (models.length > 0) {
      await store.setMeta(DISCOVERY_KEY, { models, fetchedAt: Date.now() }, DISCOVERY_TTL_MS);
    }
    return models;
  } catch {
    return cached?.models ?? [];
  }
}

/** Full ordered fallback chain: configured models, optional discovery, health order. */
export async function resolveModelChain(
  config: Config,
  store?: Store,
  fetchImpl: typeof fetch = fetch,
): Promise<string[]> {
  const chain = [...config.openrouterModels];
  if (config.autoDiscovery && store) {
    const discovered = await discoverFreeModels(config, store, fetchImpl);
    for (const model of discovered) {
      if (!chain.includes(model)) chain.push(model);
    }
  }
  const trimmed = chain.slice(0, 8);
  if (!store) return trimmed;
  const health = await store.getModelHealth();
  return orderModels(trimmed, health);
}

function normalizeContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          const text = (part as { text?: unknown }).text;
          return typeof text === "string" ? text : "";
        }
        return "";
      })
      .join("");
  }
  return "";
}

type ChatChunk = {
  choices?: Array<{
    delta?: { content?: unknown };
    message?: { content?: unknown };
    text?: unknown;
  }>;
  error?: { message?: string };
};

function extractDelta(chunk: ChatChunk): string {
  const choice = chunk.choices?.[0];
  if (!choice) return "";
  return normalizeContent(choice.delta?.content ?? choice.message?.content ?? choice.text);
}

/** Pull the first JSON object out of a model reply (handles ```json fences and prose). */
export function extractJsonObject(text: string): unknown | null {
  const trimmed = text.trim();
  const candidates: string[] = [trimmed];
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.push(fenced[1].trim());
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) candidates.push(trimmed.slice(start, end + 1));
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // try the next candidate shape
    }
  }
  return null;
}

export type StreamChatOptions = {
  config: Config;
  messages: ChatMessage[];
  onDelta: (delta: string) => void;
  onModel?: (model: string) => void;
  store?: Store;
  fetchImpl?: typeof fetch;
};

export type StreamChatResult = { text: string; model: string; complete: boolean };

async function record(
  store: Store | undefined,
  model: string,
  ok: boolean,
  firstTokenMs?: number | null,
): Promise<void> {
  if (!store) return;
  try {
    await store.recordModelResult(model, ok, firstTokenMs);
  } catch (error) {
    console.warn("[phonebot] model health write failed:", (error as Error).message);
  }
}

/**
 * Stream a chat completion, trying each model in the chain until one produces a
 * first token inside the timeout. Partial text is preserved if a stream drops.
 */
export async function streamChat(opts: StreamChatOptions): Promise<StreamChatResult> {
  const { config, messages, onDelta } = opts;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const chain = await resolveModelChain(config, opts.store, fetchImpl);
  let lastError: unknown = null;

  for (const model of chain) {
    const startedAt = Date.now();
    const controller = new AbortController();
    let firstTokenAt: number | null = null;
    let emitted = "";
    let timedOut = false;
    let firstTimer: ReturnType<typeof setTimeout> | null = null;
    let totalTimer: ReturnType<typeof setTimeout> | null = null;

    try {
      const response = await fetchImpl(OPENROUTER_CHAT_URL, {
        method: "POST",
        headers: openRouterHeaders(config),
        body: JSON.stringify({
          model,
          messages,
          stream: true,
          temperature: 0.6,
          max_tokens: 180,
          // Reasoning would use up the small reply budget and leave the answer empty
          reasoning: { enabled: false },
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const detail = await response.text().catch(() => "");
        throw new Error(`OpenRouter ${response.status}: ${detail.slice(0, 140)}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      // Reject the first read if no content token arrives inside the timeout.
      const firstTokenGate = new Promise<never>((_, reject) => {
        firstTimer = setTimeout(() => {
          timedOut = true;
          controller.abort();
          reject(new Error("first token timeout"));
        }, config.firstTokenTimeoutMs);
      });
      totalTimer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, config.streamTimeoutMs);

      let finished = false;
      while (!finished) {
        const readPromise = reader.read();
        const read = firstTokenAt === null ? await Promise.race([readPromise, firstTokenGate]) : await readPromise;
        if (read.done) break;
        buffer += decoder.decode(read.value, { stream: true });

        let newline = buffer.indexOf("\n");
        while (newline >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          newline = buffer.indexOf("\n");
          if (!line || line.startsWith(":") || !line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") {
            finished = true;
            break;
          }
          let chunk: ChatChunk;
          try {
            chunk = JSON.parse(payload) as ChatChunk;
          } catch {
            continue;
          }
          if (chunk.error) throw new Error(chunk.error.message ?? "OpenRouter stream error");
          const delta = extractDelta(chunk);
          if (delta) {
            if (firstTokenAt === null) {
              firstTokenAt = Date.now();
              if (firstTimer) clearTimeout(firstTimer);
              opts.onModel?.(model);
            }
            emitted += delta;
            onDelta(delta);
          }
        }
      }

      if (firstTimer) clearTimeout(firstTimer);
      if (totalTimer) clearTimeout(totalTimer);

      if (emitted.trim().length === 0) throw new Error("Empty completion");
      await record(opts.store, model, true, firstTokenAt !== null ? firstTokenAt - startedAt : null);
      return { text: emitted, model, complete: !timedOut };
    } catch (error) {
      if (firstTimer) clearTimeout(firstTimer);
      if (totalTimer) clearTimeout(totalTimer);

      // Tokens already reached the user: keep them and mark the answer incomplete.
      if (emitted.trim().length > 0 && firstTokenAt !== null) {
        await record(opts.store, model, true, firstTokenAt - startedAt);
        return { text: emitted, model, complete: false };
      }

      lastError = error;
      await record(opts.store, model, false, null);
    }
  }

  throw new AllModelsFailedError(lastError instanceof Error ? lastError.message : "All models failed");
}

export type GenerateJsonOptions<T> = {
  config: Config;
  messages: ChatMessage[];
  validate: (raw: unknown) => T | null;
  store?: Store;
  fetchImpl?: typeof fetch;
};

/** Non-streamed JSON generation (quizzes): first model with valid JSON wins. */
export async function generateJson<T>(opts: GenerateJsonOptions<T>): Promise<{ value: T; model: string }> {
  const { config, messages, validate } = opts;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const chain = await resolveModelChain(config, opts.store, fetchImpl);
  let lastError: unknown = null;

  for (const model of chain) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.quizTimeoutMs);
    try {
      const response = await fetchImpl(OPENROUTER_CHAT_URL, {
        method: "POST",
        headers: openRouterHeaders(config),
        body: JSON.stringify({
          model,
          messages,
          stream: false,
          temperature: 0.5,
          max_tokens: 240,
          // Reasoning would use up the small reply budget and leave the answer empty
          reasoning: { enabled: false },
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!response.ok) throw new Error(`OpenRouter ${response.status}`);
      const json = (await response.json()) as ChatChunk;
      const content = extractDelta(json);
      const parsed = extractJsonObject(content);
      const value = parsed === null ? null : validate(parsed);
      if (value === null) throw new Error("Model returned invalid quiz JSON");
      await record(opts.store, model, true, null);
      return { value, model };
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      await record(opts.store, model, false, null);
    }
  }

  throw new AllModelsFailedError(lastError instanceof Error ? lastError.message : "All models failed");
}
