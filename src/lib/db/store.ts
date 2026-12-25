/**
 * Storage contract shared by the MongoDB store (production) and the in-memory
 * store (local dev, tests, and graceful degradation when Atlas is missing).
 */
import type { SessionCore } from "@/lib/ussd/types";

export type EndReason = "exit" | "cancel" | "expired" | "timeout";

export type SessionDoc = {
  id: string;
  deviceId: string | null;
  code: string;
  core: SessionCore;
  model: string | null;
  /** Short title derived from the first user message, shown in Recents. */
  title: string | null;
  preview: string | null;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  endedAt: Date | null;
  endReason: EndReason | null;
  /** TTL anchor: history is deleted after HISTORY_TTL_DAYS. */
  purgeAt: Date;
  version: number;
};

export type MessageDoc = {
  id: string;
  sessionId: string;
  deviceId: string | null;
  role: "user" | "bot";
  text: string;
  kind: string;
  model: string | null;
  createdAt: Date;
  purgeAt: Date;
};

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  limit: number;
  resetAt: Date;
};

export type ModelHealth = {
  model: string;
  successes: number;
  failures: number;
  lastFailureAt: Date | null;
  lastSuccessAt: Date | null;
  cooldownUntil: Date | null;
  avgFirstTokenMs: number | null;
};

export interface Store {
  readonly kind: "memory" | "mongo";
  ping(): Promise<boolean>;
  createSession(doc: SessionDoc): Promise<void>;
  getSession(id: string): Promise<SessionDoc | null>;
  /** Read-modify-write with optimistic concurrency; `mutate` returns the next doc. */
  updateSession(id: string, mutate: (doc: SessionDoc) => SessionDoc): Promise<SessionDoc | null>;
  addMessage(message: MessageDoc): Promise<void>;
  listSessions(deviceId: string, limit: number): Promise<SessionDoc[]>;
  listMessages(sessionId: string): Promise<MessageDoc[]>;
  deleteDeviceSessions(deviceId: string): Promise<number>;
  incrementRateLimit(key: string, windowMs: number, limit: number): Promise<RateLimitResult>;
  recordModelResult(model: string, ok: boolean, firstTokenMs?: number | null): Promise<void>;
  getModelHealth(): Promise<ModelHealth[]>;
  getMeta<T>(key: string): Promise<T | null>;
  setMeta<T>(key: string, value: T, ttlMs: number): Promise<void>;
  /** Returns false when the email already has an account. */
  createUser(email: string, passwordHash: string): Promise<boolean>;
  getPasswordHash(email: string): Promise<string | null>;
  /** Removes the account and signs it out everywhere. */
  deleteUser(email: string): Promise<void>;
  createAuthSession(tokenHash: string, email: string, expiresAt: Date): Promise<void>;
  getAuthSessionEmail(tokenHash: string): Promise<string | null>;
  deleteAuthSession(tokenHash: string): Promise<void>;
}

/** Model cooldown after consecutive failures so the chain skips sick models. */
export const MODEL_COOLDOWN_MS = 90_000;
