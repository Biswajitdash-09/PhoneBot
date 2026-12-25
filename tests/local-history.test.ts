// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearLocalSessions,
  getLocalDetail,
  isClearPending,
  listLocalSessions,
  saveLocalSession,
  setClearPending,
} from "@/lib/client/local-history";
import type { SessionDetail } from "@/lib/ussd/types";

function detail(id: string, createdAt: string): SessionDetail {
  return {
    session: {
      id,
      title: "What is photosynthesis?",
      preview: "Plants make food.",
      createdAt,
      endedAt: createdAt,
      endReason: "exit",
      state: "ENDED",
      expired: false,
      demo: true,
      model: null,
    },
    messages: [
      { id: "m1", role: "user", text: "What is photosynthesis?", kind: "input", createdAt },
      { id: "m2", role: "bot", text: "Plants make food.", kind: "answer", createdAt },
    ],
    screen: {
      kind: "answer",
      step: "answer",
      text: "Plants make food.",
      options: [],
      input: null,
      action: "ok",
    },
    expiresAt: createdAt,
  };
}

describe("local history", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves, lists newest first and returns details", () => {
    const older = detail("local-a", new Date(Date.now() - 2_000).toISOString());
    const newer = detail("local-b", new Date(Date.now() - 1_000).toISOString());
    saveLocalSession(older);
    saveLocalSession(newer);

    expect(listLocalSessions().map((session) => session.id)).toEqual(["local-b", "local-a"]);
    expect(getLocalDetail("local-a")?.messages[1].text).toBe("Plants make food.");
    expect(getLocalDetail("missing")).toBeNull();
  });

  it("replaces an existing record with the same id", () => {
    const createdAt = new Date().toISOString();
    saveLocalSession(detail("local-a", createdAt));
    const updated = detail("local-a", createdAt);
    updated.session.title = "Updated title";
    saveLocalSession(updated);

    expect(listLocalSessions()).toHaveLength(1);
    expect(getLocalDetail("local-a")?.session.title).toBe("Updated title");
  });

  it("drops records older than the 30-day retention window and ignores bad JSON", () => {
    saveLocalSession(detail("local-old", "2020-01-01T10:00:00.000Z"));
    expect(listLocalSessions()).toEqual([]);

    window.localStorage.setItem("pb_history_v1", "{not json");
    expect(listLocalSessions()).toEqual([]);
    expect(getLocalDetail("local-old")).toBeNull();
  });

  it("clears every saved call", () => {
    saveLocalSession(detail("local-a", new Date().toISOString()));
    clearLocalSessions();
    expect(listLocalSessions()).toEqual([]);
    expect(getLocalDetail("local-a")).toBeNull();
  });

  it("follows the configured retention instead of a fixed 30 days", () => {
    // A two-day-old call survives a 7-day window and is dropped by a 1-day one
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    saveLocalSession(detail("local-a", twoDaysAgo), 7);

    expect(listLocalSessions(7)).toHaveLength(1);
    expect(listLocalSessions(1)).toEqual([]);
  });

  it("remembers a clear until the server confirms it", () => {
    // The flag is what makes an offline clear run again on the next refresh
    expect(isClearPending()).toBe(false);
    setClearPending(true);
    expect(isClearPending()).toBe(true);
    setClearPending(false);
    expect(isClearPending()).toBe(false);
  });
});
