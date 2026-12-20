import { describe, expect, it } from "vitest";
import { parseConfig } from "@/lib/config";
import { MemoryStore } from "@/lib/db/memory-store";
import { AllModelsFailedError, extractJsonObject, orderModels, streamChat } from "@/lib/llm/openrouter";
import { parseQuizJson } from "@/lib/llm/quiz";

const config = parseConfig({
  OPENROUTER_API_KEY: "test-key",
  OPENROUTER_MODELS: "first/model:free,second/model:free",
  LLM_FIRST_TOKEN_TIMEOUT_MS: "800",
  LLM_STREAM_TIMEOUT_MS: "4000",
  LLM_QUIZ_TIMEOUT_MS: "2000",
});

const encoder = new TextEncoder();

function sse(chunks: string[]): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

function delta(content: string): string {
  return `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;
}

describe("orderModels", () => {
  it("moves cooling models to the back while keeping healthy order", () => {
    const now = 1_000_000;
    const health = [
      {
        model: "b:free",
        successes: 0,
        failures: 3,
        lastFailureAt: new Date(now),
        lastSuccessAt: null,
        cooldownUntil: new Date(now + 60_000),
        avgFirstTokenMs: null,
      },
    ];
    expect(orderModels(["a:free", "b:free", "c:free"], health, now)).toEqual([
      "a:free",
      "c:free",
      "b:free",
    ]);
    // Once the cooldown has passed the model returns to its original slot.
    expect(orderModels(["a:free", "b:free"], health, now + 61_000)).toEqual(["a:free", "b:free"]);
  });
});

describe("extractJsonObject", () => {
  it("parses plain, fenced and prose-wrapped JSON", () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
    expect(extractJsonObject('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(extractJsonObject('Sure! Here it is: {"a":3} hope that helps')).toEqual({ a: 3 });
    expect(extractJsonObject("not json")).toBeNull();
  });
});

describe("parseQuizJson", () => {
  const valid = {
    topic: "football",
    question: "How many players are on a football team?",
    choices: ["A) 9", "B) 11", "C) 13"],
    answerIndex: 1,
    explanation: "A football team fields 11 players.",
  };

  it("validates and cleans a quiz payload", () => {
    const quiz = parseQuizJson(valid);
    expect(quiz).not.toBeNull();
    expect(quiz?.choices.map((choice) => choice.label)).toEqual(["9", "11", "13"]);
    expect(quiz?.answerKey).toBe("B");
  });

  it("rejects malformed payloads", () => {
    expect(parseQuizJson({ ...valid, choices: ["one", "two"] })).toBeNull();
    expect(parseQuizJson({ ...valid, answerIndex: 5 })).toBeNull();
    expect(parseQuizJson({ ...valid, question: "?" })).toBeNull();
    expect(parseQuizJson(null)).toBeNull();
  });
});

describe("streamChat", () => {
  it("streams tokens from the first working model and records health", async () => {
    const store = new MemoryStore();
    const seen: string[] = [];
    const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model: string };
      seen.push(body.model);
      if (body.model === "first/model:free") return new Response("busy", { status: 503 });
      return sse([delta("Hello "), delta("world"), "data: [DONE]\n\n"]);
    }) as typeof fetch;

    const deltas: string[] = [];
    const models: string[] = [];
    const result = await streamChat({
      config,
      messages: [{ role: "user", content: "hi" }],
      store,
      fetchImpl,
      onDelta: (text) => deltas.push(text),
      onModel: (model) => models.push(model),
    });

    expect(seen).toEqual(["first/model:free", "second/model:free"]);
    expect(result).toEqual({ text: "Hello world", model: "second/model:free", complete: true });
    expect(deltas).toEqual(["Hello ", "world"]);
    expect(models).toEqual(["second/model:free"]);

    // A second failure puts the model on cooldown, so it moves behind the healthy one.
    await streamChat({
      config,
      messages: [{ role: "user", content: "hi" }],
      store,
      fetchImpl,
      onDelta: () => undefined,
    });
    const health = await store.getModelHealth();
    expect(orderModels(config.openrouterModels, health)).toEqual([
      "second/model:free",
      "first/model:free",
    ]);
  });

  it("keeps partial text and marks the answer incomplete when a stream drops", async () => {
    const fetchImpl = (async () => {
      let sent = false;
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (!sent) {
            sent = true;
            controller.enqueue(encoder.encode(delta("Partial answer")));
            return;
          }
          controller.error(new Error("connection reset"));
        },
      });
      return new Response(stream, { status: 200 });
    }) as typeof fetch;

    const result = await streamChat({
      config: { ...config, openrouterModels: ["second/model:free"] },
      messages: [{ role: "user", content: "hi" }],
      fetchImpl,
      onDelta: () => undefined,
    });
    expect(result.text).toBe("Partial answer");
    expect(result.complete).toBe(false);
    expect(result.model).toBe("second/model:free");
  });

  it("throws AllModelsFailedError when every model fails", async () => {
    const fetchImpl = (async () => new Response("down", { status: 500 })) as typeof fetch;
    await expect(
      streamChat({
        config,
        messages: [{ role: "user", content: "hi" }],
        fetchImpl,
        onDelta: () => undefined,
      }),
    ).rejects.toBeInstanceOf(AllModelsFailedError);
  });
});
