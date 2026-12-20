/**
 * Server-side USSD engine: session lifecycle, rate limits, FSM application,
 * LLM turn execution (streamed answers, non-streamed quizzes) and persistence.
 * Used by the API routes and covered directly by unit tests.
 */
import { randomUUID } from "node:crypto";
import type { Config } from "@/lib/config";
import type { MessageDoc, SessionDoc, Store } from "@/lib/db/store";
import { generateJson, streamChat } from "@/lib/llm/openrouter";
import { parseQuizJson } from "@/lib/llm/quiz";
import type { RequestContext } from "@/lib/request-context";
import {
  BUSY_MESSAGE,
  applyInput,
  completeAnswer,
  completeFailure,
  completeQuiz,
  expireCore,
  initialCore,
} from "@/lib/ussd/fsm";
import {
  dialLimitScreen,
  endedScreen,
  expiredScreen,
  normalizeInput,
  rateLimitScreen,
  screenText,
} from "@/lib/ussd/copy";
import { demoAnswer, demoQuiz, demoStreamText } from "@/lib/ussd/demo";
import { buildChatMessages, buildQuizMessages } from "@/lib/ussd/prompts";
import { truncateWords } from "@/lib/ussd/text";
import type {
  LlmTask,
  MessageView,
  Phase,
  QuizContext,
  SessionCore,
  SessionDetail,
  SessionSummary,
  UssdJsonResponse,
  UssdScreen,
  UssdStreamEvent,
} from "@/lib/ussd/types";

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Compact one-line preview of a screen for Recents and the live transcript. */
export function previewOf(screen: UssdScreen): string {
  return screenText(screen).replace(/\s+/g, " ").trim().slice(0, 120);
}

/** Title derived from the first user message of a session. */
export function titleFromInput(input: string): string {
  const clean = normalizeInput(input);
  return clean ? truncateWords(clean, 48) : "New call";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Rate limit key subject: the device when known, otherwise the IP bucket. */
function subjectOf(ctx: RequestContext): string {
  return ctx.deviceHash || `ip:${ctx.ipHash}`;
}

/** True when the fixed 60-second session window has closed. */
export function isExpired(doc: SessionDoc, now = Date.now()): boolean {
  return now >= doc.expiresAt.getTime();
}

function isTerminal(core: SessionCore): boolean {
  return core.phase === "ENDED" || core.phase === "EXPIRED";
}

function jsonResponse(
  config: Config,
  patch: Partial<UssdJsonResponse> & Pick<UssdJsonResponse, "screen" | "state">,
): UssdJsonResponse {
  return {
    ok: true,
    sessionId: null,
    expiresAt: null,
    demo: config.demoMode,
    model: null,
    ...patch,
  };
}

/** Build a brand new SessionDoc holding the main menu. */
export function newSessionDoc(
  config: Config,
  ctx: RequestContext,
  code: string,
  now = new Date(),
): SessionDoc {
  const core = initialCore();
  const expiresAt = new Date(now.getTime() + config.sessionTtlSeconds * 1000);
  const purgeAt = new Date(now.getTime() + config.historyTtlDays * DAY_MS);
  return {
    id: randomUUID(),
    deviceId: ctx.deviceHash || null,
    code,
    core,
    model: null,
    title: null,
    preview: previewOf(core.screen),
    createdAt: now,
    updatedAt: now,
    expiresAt,
    endedAt: null,
    endReason: null,
    purgeAt,
    version: 0,
  };
}

function messageDoc(
  session: SessionDoc,
  role: "user" | "bot",
  text: string,
  kind: string,
  model: string | null,
  now = new Date(),
): MessageDoc {
  return {
    id: randomUUID(),
    sessionId: session.id,
    deviceId: session.deviceId,
    role,
    text,
    kind,
    model,
    createdAt: now,
    purgeAt: session.purgeAt,
  };
}

/** Dial the USSD code: rate-limit by IP and open a fresh session on the main menu. */
export async function dialSession(
  store: Store,
  config: Config,
  ctx: RequestContext,
  code: string,
): Promise<UssdJsonResponse> {
  const limit = await store.incrementRateLimit(
    `dial:${ctx.ipHash}`,
    MINUTE_MS,
    config.rateLimits.dialPerMinute,
  );
  if (!limit.allowed) {
    return jsonResponse(config, {
      ok: false,
      busy: true,
      error: "rate_limited",
      screen: dialLimitScreen(),
      state: "ENDED",
    });
  }

  const now = new Date();
  const doc = newSessionDoc(config, ctx, code, now);
  try {
    await store.createSession(doc);
    await store.addMessage(
      messageDoc(doc, "bot", screenText(doc.core.screen), doc.core.screen.kind, null, now),
    );
  } catch (error) {
    console.error("[phonebot] dial persist failed:", (error as Error).message);
    return jsonResponse(config, {
      ok: false,
      error: "store_unavailable",
      screen: {
        kind: "error",
        step: "error",
        text: BUSY_MESSAGE,
        options: [],
        input: null,
        action: "ok",
        status: "error",
      },
      state: "ENDED",
    });
  }

  return jsonResponse(config, {
    sessionId: doc.id,
    screen: doc.core.screen,
    state: doc.core.phase,
    expiresAt: doc.expiresAt.toISOString(),
  });
}

async function allowLlmTurn(store: Store, config: Config, ctx: RequestContext): Promise<boolean> {
  const subject = subjectOf(ctx);
  const minute = await store.incrementRateLimit(
    `llm:min:${subject}`,
    MINUTE_MS,
    config.rateLimits.llmPerMinute,
  );
  if (!minute.allowed) return false;
  const day = await store.incrementRateLimit(
    `llm:day:${subject}`,
    DAY_MS,
    config.rateLimits.llmPerDay,
  );
  if (!day.allowed) return false;
  const ip = await store.incrementRateLimit(
    `llm:ip:${ctx.ipHash}`,
    MINUTE_MS,
    config.rateLimits.llmPerIpPerMinute,
  );
  return ip.allowed;
}

export type InputOutcome =
  | { kind: "json"; response: UssdJsonResponse }
  | {
      kind: "llm";
      session: SessionDoc;
      task: LlmTask;
      response: UssdJsonResponse;
    };

function sessionExpiredResponse(config: Config, doc: SessionDoc): UssdJsonResponse {
  return jsonResponse(config, {
    ok: false,
    error: "session_expired",
    sessionId: doc.id,
    screen: doc.core.screen,
    state: doc.core.phase,
    expiresAt: doc.expiresAt.toISOString(),
  });
}

/** Lazily move a timed-out session into EXPIRED and persist it. */
async function expireDoc(store: Store, doc: SessionDoc): Promise<SessionDoc> {
  if (isTerminal(doc.core)) return doc;
  const core = expireCore(doc.core);
  const patch = {
    core,
    preview: previewOf(core.screen),
    updatedAt: new Date(),
    endedAt: doc.endedAt ?? doc.expiresAt,
    endReason: doc.endReason ?? ("expired" as const),
  };
  try {
    const updated = await store.updateSession(doc.id, (current) => ({ ...current, ...patch }));
    return updated ?? { ...doc, ...patch };
  } catch (error) {
    console.error("[phonebot] expire persist failed:", (error as Error).message);
    return { ...doc, ...patch };
  }
}

/** Apply one user input: plain FSM transitions answer immediately, LLM tasks stream. */
export async function submitInput(
  store: Store,
  config: Config,
  ctx: RequestContext,
  sessionId: string,
  rawInput: string,
): Promise<InputOutcome> {
  const doc = await store.getSession(sessionId);
  const notFound: UssdJsonResponse = jsonResponse(config, {
    ok: false,
    error: "session_not_found",
    sessionId: null,
    screen: expiredScreen(),
    state: "EXPIRED",
  });

  // Sessions are bound to the device cookie that created them.
  if (!doc || (doc.deviceId && doc.deviceId !== ctx.deviceHash)) {
    return { kind: "json", response: notFound };
  }

  if (doc.core.phase === "ENDED") {
    return {
      kind: "json",
      response: jsonResponse(config, {
        ok: true,
        sessionId: doc.id,
        screen: endedScreen(),
        state: "ENDED",
        expiresAt: doc.expiresAt.toISOString(),
      }),
    };
  }

  if (isExpired(doc)) {
    const expired = await expireDoc(store, doc);
    return { kind: "json", response: sessionExpiredResponse(config, expired) };
  }

  if (doc.core.phase === "PROCESSING") {
    return {
      kind: "json",
      response: jsonResponse(config, {
        ok: false,
        busy: true,
        error: "busy",
        sessionId: doc.id,
        screen: doc.core.screen,
        state: "PROCESSING",
        expiresAt: doc.expiresAt.toISOString(),
      }),
    };
  }

  const now = new Date();
  const result = applyInput(doc.core, rawInput, config.maxChars);

  if (result.type === "screen") {
    const nextTitle =
      doc.title ??
      (result.userText && !/^\d+$/.test(result.userText) ? titleFromInput(result.userText) : null);
    const ended = result.core.phase === "ENDED";
    const exited = ended && normalizeInput(rawInput) === "0";
    const patch: Partial<SessionDoc> = {
      core: result.core,
      title: nextTitle,
      preview: previewOf(result.screen),
      updatedAt: now,
      endedAt: ended ? now : doc.endedAt,
      endReason: exited ? "exit" : doc.endReason,
    };
    let saved: SessionDoc = { ...doc, ...patch } as SessionDoc;
    try {
      const updated = await store.updateSession(doc.id, (current) => ({ ...current, ...patch }));
      if (updated) saved = updated;
      if (result.userText) {
        await store.addMessage(messageDoc(doc, "user", result.userText, "input", null, now));
      }
      if (result.botText) {
        await store.addMessage(
          messageDoc(doc, "bot", result.botText, result.screen.kind, null, now),
        );
      }
    } catch (error) {
      console.error("[phonebot] input persist failed:", (error as Error).message);
    }
    return {
      kind: "json",
      response: jsonResponse(config, {
        ok: true,
        sessionId: doc.id,
        screen: result.screen,
        state: result.core.phase,
        expiresAt: doc.expiresAt.toISOString(),
      }),
    };
  }

  // LLM turn: enforce per-device and per-IP budgets before committing PROCESSING.
  const allowed = await allowLlmTurn(store, config, ctx);
  if (!allowed) {
    const limitedCore: SessionCore = { ...doc.core, screen: rateLimitScreen(), step: "error" };
    const patch: Partial<SessionDoc> = {
      core: limitedCore,
      preview: previewOf(limitedCore.screen),
      updatedAt: now,
    };
    let saved: SessionDoc = { ...doc, ...patch } as SessionDoc;
    try {
      const updated = await store.updateSession(doc.id, (current) => ({ ...current, ...patch }));
      if (updated) saved = updated;
      await store.addMessage(messageDoc(doc, "user", result.userText, "input", null, now));
      await store.addMessage(
        messageDoc(doc, "bot", screenText(limitedCore.screen), "error", null, now),
      );
    } catch (error) {
      console.error("[phonebot] rate-limit persist failed:", (error as Error).message);
    }
    return {
      kind: "json",
      response: jsonResponse(config, {
        ok: false,
        error: "rate_limited",
        sessionId: doc.id,
        screen: limitedCore.screen,
        state: saved.core.phase,
        expiresAt: doc.expiresAt.toISOString(),
      }),
    };
  }

  const title = doc.title ?? titleFromInput(result.userText);
  const patch: Partial<SessionDoc> = {
    core: result.core,
    title,
    preview: truncateWords(result.userText, 96),
    updatedAt: now,
  };
  let saved: SessionDoc = { ...doc, ...patch } as SessionDoc;
  try {
    const updated = await store.updateSession(doc.id, (current) => ({ ...current, ...patch }));
    if (updated) saved = updated;
    await store.addMessage(messageDoc(doc, "user", result.userText, "input", null, now));
  } catch (error) {
    console.error("[phonebot] llm prepare persist failed:", (error as Error).message);
  }

  return {
    kind: "llm",
    session: saved,
    task: result.task,
    response: jsonResponse(config, {
      ok: true,
      sessionId: doc.id,
      screen: { ...doc.core.screen },
      state: "PROCESSING",
      expiresAt: doc.expiresAt.toISOString(),
    }),
  };
}

/** Cancel a call from the phone UI: the session ends immediately. */
export async function cancelSession(
  store: Store,
  config: Config,
  ctx: RequestContext,
  sessionId: string,
): Promise<UssdJsonResponse> {
  const doc = await store.getSession(sessionId);
  if (!doc || (doc.deviceId && doc.deviceId !== ctx.deviceHash)) {
    return jsonResponse(config, {
      ok: false,
      error: "session_not_found",
      screen: expiredScreen(),
      state: "EXPIRED",
    });
  }
  if (doc.core.phase === "ENDED" || doc.core.phase === "EXPIRED") {
    return jsonResponse(config, {
      ok: true,
      sessionId: doc.id,
      screen: doc.core.screen,
      state: doc.core.phase,
      expiresAt: doc.expiresAt.toISOString(),
    });
  }
  const now = new Date();
  const core = expireCore(doc.core);
  const endedCore: SessionCore = { ...core, phase: "ENDED", screen: endedScreen(), step: "ended" };
  const patch: Partial<SessionDoc> = {
    core: endedCore,
    preview: previewOf(endedCore.screen),
    updatedAt: now,
    endedAt: now,
    endReason: "cancel",
  };
  try {
    await store.updateSession(doc.id, (current) => ({ ...current, ...patch }));
    await store.addMessage(messageDoc(doc, "bot", "Call ended", "ended", null, now));
  } catch (error) {
    console.error("[phonebot] cancel persist failed:", (error as Error).message);
  }
  return jsonResponse(config, {
    ok: true,
    sessionId: doc.id,
    screen: endedCore.screen,
    state: "ENDED",
    expiresAt: doc.expiresAt.toISOString(),
  });
}

export type EmitStreamEvent = (event: UssdStreamEvent) => void;

/** Persist the final screen of an LLM turn plus its transcript line. */
async function finalizeTurn(
  store: Store,
  session: SessionDoc,
  core: SessionCore,
  model: string | null,
  botText: string,
): Promise<SessionDoc> {
  const now = new Date();
  const patch: Partial<SessionDoc> = {
    core,
    model,
    preview: previewOf(core.screen),
    updatedAt: now,
  };
  let finalDoc = { ...session, ...patch } as SessionDoc;
  try {
    const updated = await store.updateSession(session.id, (current) => ({ ...current, ...patch }));
    if (updated) finalDoc = updated;
    await store.addMessage(messageDoc(session, "bot", botText, core.screen.kind, model, now));
  } catch (error) {
    console.error("[phonebot] turn persist failed:", (error as Error).message);
  }
  return finalDoc;
}

/**
 * Run one LLM turn to completion, emitting SSE events through `emit`.
 * Generation is independent of the client connection: callers keep awaiting
 * this promise even after the HTTP stream is cancelled so the answer persists.
 */
export async function executeLlmTurn(
  store: Store,
  config: Config,
  session: SessionDoc,
  emit: EmitStreamEvent,
): Promise<SessionDoc> {
  try {
    return await runLlmTurn(store, config, session, emit);
  } catch (error) {
    // Unexpected failure: always end with a persisted, retryable screen + done event.
    console.error("[phonebot] llm turn crashed:", (error as Error).message);
    const core = completeFailure(session.core, BUSY_MESSAGE, config.maxChars);
    const finalDoc = await finalizeTurn(store, session, core, null, screenText(core.screen));
    emit({
      event: "done",
      data: {
        screen: core.screen,
        state: core.phase,
        expiresAt: session.expiresAt.toISOString(),
        model: null,
      },
    });
    return finalDoc;
  }
}

async function runLlmTurn(
  store: Store,
  config: Config,
  session: SessionDoc,
  emit: EmitStreamEvent,
): Promise<SessionDoc> {
  const expiresAt = session.expiresAt.toISOString();
  const pending = session.core.pending;
  emit({ event: "session", data: { sessionId: session.id, model: null, expiresAt } });

  if (!pending) {
    const core = completeFailure(session.core, BUSY_MESSAGE, config.maxChars);
    const finalDoc = await finalizeTurn(store, session, core, null, screenText(core.screen));
    emit({
      event: "done",
      data: { screen: core.screen, state: core.phase, expiresAt, model: null },
    });
    return finalDoc;
  }

  const task = pending.task;

  // Quizzes are structured JSON, never streamed token by token.
  if (task.kind === "quiz") {
    let quiz: QuizContext;
    let model: string | null = null;
    if (config.demoMode) {
      await sleep(220);
      quiz = demoQuiz(task.topic, session.core.turns);
    } else {
      try {
        const generated = await generateJson({
          config,
          messages: buildQuizMessages(task.topic),
          validate: parseQuizJson,
          store,
        });
        quiz = generated.value;
        model = generated.model;
      } catch (error) {
        console.warn("[phonebot] quiz fallback to bank:", (error as Error).message);
        quiz = demoQuiz(task.topic, session.core.turns);
      }
    }
    const core = completeQuiz(session.core, quiz, config.maxChars);
    const finalDoc = await finalizeTurn(store, session, core, model, screenText(core.screen));
    emit({
      event: "done",
      data: { screen: core.screen, state: core.phase, expiresAt, model },
    });
    return finalDoc;
  }

  const messages = buildChatMessages(task);
  const stream = { model: null as string | null };
  let text = "";
  let complete = true;

  if (config.demoMode) {
    const answer = demoAnswer(task);
    text = await demoStreamText(
      answer,
      (delta) => emit({ event: "delta", data: { text: delta } }),
      { delayMs: 24 },
    );
  } else {
    try {
      const result = await streamChat({
        config,
        messages,
        store,
        onDelta: (delta) => emit({ event: "delta", data: { text: delta } }),
        onModel: (model) => {
          stream.model = model;
        },
      });
      text = result.text;
      stream.model = result.model;
      complete = result.complete;
    } catch (error) {
      // Every free model failed (or timed out before the first token).
      console.warn("[phonebot] all models failed:", (error as Error).message);
      text = "";
      stream.model = null;
    }
  }

  let core: SessionCore;
  if (text.trim().length > 0) {
    core = completeAnswer(session.core, text, {
      maxChars: config.maxChars,
      incomplete: !complete,
    });
  } else {
    core = completeFailure(session.core, BUSY_MESSAGE, config.maxChars);
  }
  const finalDoc = await finalizeTurn(store, session, core, stream.model, screenText(core.screen));
  emit({
    event: "done",
    data: { screen: core.screen, state: core.phase, expiresAt, model: stream.model },
  });
  return finalDoc;
}

/** Summarise a session document for Recents and detail views. */
export function summaryOf(config: Config, doc: SessionDoc, now = Date.now()): SessionSummary {
  const timedOut = isExpired(doc, now);
  const expired = doc.core.phase === "EXPIRED" || (timedOut && doc.core.phase !== "ENDED");
  return {
    id: doc.id,
    title: doc.title ?? "New call",
    preview: doc.preview ?? previewOf(doc.core.screen),
    createdAt: doc.createdAt.toISOString(),
    endedAt: doc.endedAt ? doc.endedAt.toISOString() : null,
    endReason: doc.endReason,
    state: expired ? "EXPIRED" : doc.core.phase,
    expired,
    demo: config.demoMode,
    model: doc.model,
  };
}

/** Lazily expire a session whose timer ran out, so reads stay consistent. */
async function refreshExpiry(store: Store, doc: SessionDoc, now = Date.now()): Promise<SessionDoc> {
  if (isTerminal(doc.core)) return doc;
  if (!isExpired(doc, now)) return doc;
  return expireDoc(store, doc);
}

/** List the most recent sessions for one anonymous device. */
export async function listDeviceSessions(
  store: Store,
  config: Config,
  ctx: RequestContext,
): Promise<SessionSummary[]> {
  if (!ctx.deviceHash) return [];
  const docs = await store.listSessions(ctx.deviceHash, config.recentsLimit);
  const now = Date.now();
  const summaries: SessionSummary[] = [];
  for (const doc of docs) {
    const fresh = await refreshExpiry(store, doc, now);
    summaries.push(summaryOf(config, fresh, now));
  }
  return summaries;
}

/** Load one session with its transcript, enforcing device ownership. */
export async function getSessionDetail(
  store: Store,
  config: Config,
  ctx: RequestContext,
  sessionId: string,
): Promise<SessionDetail | null> {
  const doc = await store.getSession(sessionId);
  if (!doc || !ctx.deviceHash || doc.deviceId !== ctx.deviceHash) return null;
  const fresh = await refreshExpiry(store, doc);
  const messages = await store.listMessages(sessionId);
  const views: MessageView[] = messages.map((message) => ({
    id: message.id,
    role: message.role,
    text: message.text,
    kind: message.kind,
    createdAt: message.createdAt.toISOString(),
  }));
  return {
    session: summaryOf(config, fresh),
    messages: views,
    screen: fresh.core.screen,
    expiresAt: fresh.expiresAt.toISOString(),
  };
}

/** Delete every session and transcript belonging to this device. */
export async function clearDeviceSessions(
  store: Store,
  ctx: RequestContext,
): Promise<number> {
  if (!ctx.deviceHash) return 0;
  return store.deleteDeviceSessions(ctx.deviceHash);
}

/** Health probe: store reachability, demo mode, and phase of the line. */
export async function healthSnapshot(
  store: Store,
  config: Config,
): Promise<{ ok: boolean; db: string; demo: boolean; models: number; ussdCode: string }> {
  const ping = await store.ping();
  return {
    ok: ping,
    db: store.kind,
    demo: config.demoMode,
    models: config.openrouterModels.length,
    ussdCode: config.ussdCode,
  };
}

export type { MessageDoc, Phase, SessionDoc };
