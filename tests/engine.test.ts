import { describe, expect, it } from "vitest";
import { parseConfig } from "@/lib/config";
import { MemoryStore } from "@/lib/db/memory-store";
import type { RequestContext } from "@/lib/request-context";
import {
  cancelSession,
  clearDeviceSessions,
  dialSession,
  executeLlmTurn,
  getSessionDetail,
  listDeviceSessions,
  submitInput,
} from "@/lib/ussd/engine";
import type { UssdScreen, UssdStreamEvent } from "@/lib/ussd/types";

const ctxA: RequestContext = { deviceId: "device-a", deviceHash: "hash-a", ipHash: "ip-a", setCookie: null };
const ctxB: RequestContext = { deviceId: "device-b", deviceHash: "hash-b", ipHash: "ip-b", setCookie: null };

function demoConfig(overrides: Record<string, string> = {}) {
  return parseConfig({ DEMO_MODE: "1", OPENROUTER_API_KEY: "", ...overrides });
}

async function dial(store: MemoryStore, config = demoConfig(), ctx = ctxA) {
  const response = await dialSession(store, config, ctx, "*384*28168#");
  if (!response.sessionId) throw new Error("dial did not create a session");
  return { response, sessionId: response.sessionId };
}

async function runTurn(
  store: MemoryStore,
  config: ReturnType<typeof demoConfig>,
  ctx: RequestContext,
  sessionId: string,
  input: string,
): Promise<{ events: UssdStreamEvent[]; screen: UssdScreen }> {
  const outcome = await submitInput(store, config, ctx, sessionId, input);
  if (outcome.kind !== "llm") throw new Error(`expected llm outcome, got ${outcome.kind}`);
  const events: UssdStreamEvent[] = [];
  await executeLlmTurn(store, config, outcome.session, (event) => events.push(event));
  const done = events.find((event) => event.event === "done");
  if (!done || done.event !== "done") throw new Error("missing done event");
  return { events, screen: done.data.screen };
}

describe("dialSession", () => {
  it("opens a 60 second session on the main menu in demo mode", async () => {
    const store = new MemoryStore();
    const { response, sessionId } = await dial(store);
    expect(response.ok).toBe(true);
    expect(response.demo).toBe(true);
    expect(response.state).toBe("MENU");
    expect(response.screen.text).toContain("Welcome to PhoneBot!");
    expect(response.expiresAt).toBeTruthy();
    const ttl = new Date(response.expiresAt!).getTime() - Date.now();
    expect(ttl).toBeGreaterThan(55_000);
    expect(ttl).toBeLessThanOrEqual(60_500);
    expect(await store.getSession(sessionId)).not.toBeNull();
  });

  it("rate limits dials per IP with the dial limit screen", async () => {
    const store = new MemoryStore();
    const config = demoConfig({ RATE_LIMIT_DIAL_PER_MINUTE: "1" });
    const first = await dialSession(store, config, ctxA, "*384*28168#");
    expect(first.ok).toBe(true);
    const second = await dialSession(store, config, ctxA, "*384*28168#");
    expect(second.ok).toBe(false);
    expect(second.busy).toBe(true);
    expect(second.screen.kind).toBe("error");
    expect(second.screen.action).toBe("ok");
  });
});

describe("menu input", () => {
  it("walks main menu → learn → quiz topic with plain JSON responses", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config);

    const learn = await submitInput(store, config, ctxA, sessionId, "2");
    expect(learn.kind).toBe("json");
    if (learn.kind === "json") {
      expect(learn.response.screen.step).toBe("learn");
      expect(learn.response.state).toBe("MENU");
    }
    const prompt = await submitInput(store, config, ctxA, sessionId, "1");
    if (prompt.kind === "json") {
      expect(prompt.response.screen.kind).toBe("prompt");
      expect(prompt.response.screen.input?.type).toBe("text");
    }
    const invalid = await submitInput(store, config, ctxA, sessionId, "9");
    if (invalid.kind === "json") expect(invalid.response.screen.step).toBe("main");
  });

  it("repeats the screen on invalid input and ends on 0", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config);
    const invalid = await submitInput(store, config, ctxA, sessionId, "7");
    if (invalid.kind === "json") expect(invalid.response.screen.step).toBe("main");
    const ended = await submitInput(store, config, ctxA, sessionId, "0");
    if (ended.kind === "json") {
      expect(ended.response.state).toBe("ENDED");
      expect(ended.response.screen.action).toBe("ok");
    }
    const after = await submitInput(store, config, ctxA, sessionId, "1");
    if (after.kind === "json") expect(after.response.state).toBe("ENDED");
  });
});

describe("LLM turns in demo mode", () => {
  it("streams an ask answer, paginates, and supports More without a second model call", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config);
    await submitInput(store, config, ctxA, sessionId, "1");
    const outcome = await submitInput(store, config, ctxA, sessionId, "What is photosynthesis?");
    expect(outcome.kind).toBe("llm");
    if (outcome.kind !== "llm") return;
    expect(outcome.task).toEqual({ kind: "ask", question: "What is photosynthesis?" });

    const events: UssdStreamEvent[] = [];
    await executeLlmTurn(store, config, outcome.session, (event) => events.push(event));
    expect(events[0].event).toBe("session");
    const deltas = events.filter((event) => event.event === "delta");
    expect(deltas.length).toBeGreaterThan(1);
    const done = events[events.length - 1];
    expect(done.event).toBe("done");
    if (done.event !== "done") return;
    expect(done.data.screen.kind).toBe("answer");
    expect(done.data.screen.text.length).toBeLessThanOrEqual(182);

    const after = await submitInput(store, config, ctxA, sessionId, "1");
    expect(after.kind).toBe("json");
    if (after.kind === "json") {
      expect(after.response.screen.text.length).toBeLessThanOrEqual(182);
      // Either the next page or the follow-up prompt is fine; both come from stored state.
      expect(["answer", "prompt"]).toContain(after.response.screen.kind);
    }
  });

  it("generates a non-streamed quiz and accepts an answer", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config);
    await submitInput(store, config, ctxA, sessionId, "2");
    await submitInput(store, config, ctxA, sessionId, "1");
    const { events, screen } = await runTurn(store, config, ctxA, sessionId, "football");
    expect(events.some((event) => event.event === "delta")).toBe(false);
    expect(screen.kind).toBe("quiz");
    expect(screen.choices).toHaveLength(3);
    const key = screen.choices![0].key;
    const answered = await submitInput(store, config, ctxA, sessionId, key);
    if (answered.kind === "json") {
      expect(answered.response.screen.kind).toBe("result");
      expect(answered.response.state).toBe("QUIZ_RESULT");
    }
  });

  it("enforces the per-device LLM rate limit", async () => {
    const store = new MemoryStore();
    const config = demoConfig({ RATE_LIMIT_LLM_PER_MINUTE: "1" });
    const { sessionId } = await dial(store, config);
    await submitInput(store, config, ctxA, sessionId, "4");
    const first = await submitInput(store, config, ctxA, sessionId, "1");
    expect(first.kind).toBe("llm");
    if (first.kind === "llm") await executeLlmTurn(store, config, first.session, () => undefined);
    // Return to entertainment and try again within the same minute.
    await submitInput(store, config, ctxA, sessionId, "4");
    const second = await submitInput(store, config, ctxA, sessionId, "1");
    expect(second.kind).toBe("json");
    if (second.kind === "json") {
      expect(second.response.ok).toBe(false);
      expect(second.response.error).toBe("rate_limited");
      expect(second.response.screen.kind).toBe("error");
      expect(second.response.screen.text).toContain("Too many requests");
      expect(second.response.screen.options.map((option) => option.key)).toEqual(["9", "0"]);
    }
  });
});

describe("expiry, cancel, ownership and history", () => {
  it("expires after the fixed window and rejects the next input", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config);
    await store.updateSession(sessionId, (doc) => ({
      ...doc,
      expiresAt: new Date(Date.now() - 1000),
    }));
    const response = await submitInput(store, config, ctxA, sessionId, "1");
    expect(response.kind).toBe("json");
    if (response.kind === "json") {
      expect(response.response.ok).toBe(false);
      expect(response.response.error).toBe("session_expired");
      expect(response.response.screen.kind).toBe("expired");
      expect(response.response.state).toBe("EXPIRED");
    }
  });

  it("lets an in-flight answer finish after expiry and persists it", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config);
    await submitInput(store, config, ctxA, sessionId, "4");
    const outcome = await submitInput(store, config, ctxA, sessionId, "1");
    if (outcome.kind !== "llm") throw new Error("expected llm");
    await store.updateSession(sessionId, (doc) => ({
      ...doc,
      expiresAt: new Date(Date.now() - 500),
    }));
    const done: UssdStreamEvent[] = [];
    await executeLlmTurn(store, config, outcome.session, (event) => done.push(event));
    const final = done[done.length - 1];
    expect(final.event).toBe("done");
    if (final.event === "done") expect(final.data.screen.kind).toBe("answer");
    const doc = await store.getSession(sessionId);
    expect(doc?.core.screen.kind).toBe("answer");
  });

  it("cancel ends the session immediately", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config);
    const response = await cancelSession(store, config, ctxA, sessionId);
    expect(response.ok).toBe(true);
    expect(response.state).toBe("ENDED");
    expect(response.screen.kind).toBe("ended");
    const doc = await store.getSession(sessionId);
    expect(doc?.endReason).toBe("cancel");
  });

  it("binds sessions to the device cookie and keeps history per device", async () => {
    const store = new MemoryStore();
    const config = demoConfig();
    const { sessionId } = await dial(store, config, ctxA);
    await submitInput(store, config, ctxA, sessionId, "1");
    await submitInput(store, config, ctxA, sessionId, "What is photosynthesis?");

    // Another device cannot read or drive this session.
    const foreign = await submitInput(store, config, ctxB, sessionId, "9");
    expect(foreign.kind).toBe("json");
    if (foreign.kind === "json") expect(foreign.response.error).toBe("session_not_found");
    expect(await getSessionDetail(store, config, ctxB, sessionId)).toBeNull();

    const recents = await listDeviceSessions(store, config, ctxA);
    expect(recents).toHaveLength(1);
    expect(recents[0].title).toBe("What is photosynthesis?");
    expect(recents[0].demo).toBe(true);

    const detail = await getSessionDetail(store, config, ctxA, sessionId);
    expect(detail?.messages.length).toBeGreaterThanOrEqual(3);
    expect(detail?.messages[0].role).toBe("bot");
    expect(detail?.messages.some((message) => message.role === "user")).toBe(true);

    const removed = await clearDeviceSessions(store, ctxA);
    expect(removed).toBe(1);
    expect(await listDeviceSessions(store, config, ctxA)).toHaveLength(0);
    expect(await listDeviceSessions(store, config, ctxB)).toHaveLength(0);
  });
});
