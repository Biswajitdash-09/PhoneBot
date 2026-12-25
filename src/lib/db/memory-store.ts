/**
 * In-memory Store implementation. Used by unit tests and whenever MONGODB_URI
 * is absent, so the whole app works locally with zero external services.
 */
import { MODEL_COOLDOWN_MS, type MessageDoc, type ModelHealth, type RateLimitResult, type SessionDoc, type Store } from "./store";

type MemoryState = {
  sessions: Map<string, SessionDoc>;
  messages: MessageDoc[];
  rateLimits: Map<string, { count: number; resetAt: Date }>;
  modelHealth: Map<string, ModelHealth>;
  meta: Map<string, { value: unknown; expiresAt: Date }>;
  users: Map<string, string>;
  authSessions: Map<string, { email: string; expiresAt: Date }>;
};

function freshState(): MemoryState {
  return {
    sessions: new Map(),
    messages: [],
    rateLimits: new Map(),
    modelHealth: new Map(),
    meta: new Map(),
    users: new Map(),
    authSessions: new Map(),
  };
}

export class MemoryStore implements Store {
  readonly kind = "memory" as const;
  private state: MemoryState;

  constructor(state?: MemoryState) {
    this.state = state ?? freshState();
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async createUser(email: string, passwordHash: string): Promise<boolean> {
    if (this.state.users.has(email)) return false;
    this.state.users.set(email, passwordHash);
    return true;
  }

  async getPasswordHash(email: string): Promise<string | null> {
    return this.state.users.get(email) ?? null;
  }

  async deleteUser(email: string): Promise<void> {
    this.state.users.delete(email);
    for (const [tokenHash, session] of this.state.authSessions) {
      if (session.email === email) this.state.authSessions.delete(tokenHash);
    }
  }

  async createAuthSession(tokenHash: string, email: string, expiresAt: Date): Promise<void> {
    this.state.authSessions.set(tokenHash, { email, expiresAt });
  }

  async getAuthSessionEmail(tokenHash: string): Promise<string | null> {
    const session = this.state.authSessions.get(tokenHash);
    return session && session.expiresAt.getTime() > Date.now() ? session.email : null;
  }

  async deleteAuthSession(tokenHash: string): Promise<void> {
    this.state.authSessions.delete(tokenHash);
  }

  async createSession(doc: SessionDoc): Promise<void> {
    this.state.sessions.set(doc.id, structuredClone(doc));
  }

  async getSession(id: string): Promise<SessionDoc | null> {
    const doc = this.state.sessions.get(id);
    if (!doc) return null;
    if (doc.purgeAt.getTime() <= Date.now()) {
      this.state.sessions.delete(id);
      return null;
    }
    return structuredClone(doc);
  }

  async updateSession(id: string, mutate: (doc: SessionDoc) => SessionDoc): Promise<SessionDoc | null> {
    const current = await this.getSession(id);
    if (!current) return null;
    const next = mutate(structuredClone(current));
    next.version = current.version + 1;
    this.state.sessions.set(id, structuredClone(next));
    return structuredClone(next);
  }

  async addMessage(message: MessageDoc): Promise<void> {
    this.state.messages.push(structuredClone(message));
  }

  async listSessions(deviceId: string, limit: number): Promise<SessionDoc[]> {
    const now = Date.now();
    return Array.from(this.state.sessions.values())
      .filter((doc) => doc.deviceId === deviceId && doc.purgeAt.getTime() > now)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((doc) => structuredClone(doc));
  }

  async listMessages(sessionId: string): Promise<MessageDoc[]> {
    return this.state.messages
      .filter((message) => message.sessionId === sessionId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((message) => structuredClone(message));
  }

  async deleteDeviceSessions(deviceId: string): Promise<number> {
    let removed = 0;
    const ids = new Set<string>();
    for (const [id, doc] of this.state.sessions) {
      if (doc.deviceId === deviceId) {
        ids.add(id);
        this.state.sessions.delete(id);
        removed += 1;
      }
    }
    this.state.messages = this.state.messages.filter((message) => !ids.has(message.sessionId));
    return removed;
  }

  async incrementRateLimit(key: string, windowMs: number, limit: number): Promise<RateLimitResult> {
    const now = Date.now();
    const entry = this.state.rateLimits.get(key);
    if (!entry || entry.resetAt.getTime() <= now) {
      const resetAt = new Date(now + windowMs);
      this.state.rateLimits.set(key, { count: 1, resetAt });
      return { allowed: 1 <= limit, count: 1, limit, resetAt };
    }
    entry.count += 1;
    return { allowed: entry.count <= limit, count: entry.count, limit, resetAt: entry.resetAt };
  }

  async recordModelResult(model: string, ok: boolean, firstTokenMs?: number | null): Promise<void> {
    const now = new Date();
    const current = this.state.modelHealth.get(model) ?? {
      model,
      successes: 0,
      failures: 0,
      lastFailureAt: null,
      lastSuccessAt: null,
      cooldownUntil: null,
      avgFirstTokenMs: null,
    };
    if (ok) {
      current.successes += 1;
      current.lastSuccessAt = now;
      current.cooldownUntil = null;
      if (typeof firstTokenMs === "number" && firstTokenMs >= 0) {
        current.avgFirstTokenMs =
          current.avgFirstTokenMs === null
            ? Math.round(firstTokenMs)
            : Math.round((current.avgFirstTokenMs * 3 + firstTokenMs) / 4);
      }
    } else {
      current.failures += 1;
      current.lastFailureAt = now;
      // Two quick failures put a model on cooldown so later calls skip it.
      if (current.failures >= 2) {
        current.cooldownUntil = new Date(now.getTime() + MODEL_COOLDOWN_MS);
        current.failures = 0;
      }
    }
    this.state.modelHealth.set(model, current);
  }

  async getModelHealth(): Promise<ModelHealth[]> {
    return Array.from(this.state.modelHealth.values()).map((entry) => ({ ...entry }));
  }

  async getMeta<T>(key: string): Promise<T | null> {
    const entry = this.state.meta.get(key);
    if (!entry) return null;
    if (entry.expiresAt.getTime() <= Date.now()) {
      this.state.meta.delete(key);
      return null;
    }
    return entry.value as T;
  }

  async setMeta<T>(key: string, value: T, ttlMs: number): Promise<void> {
    this.state.meta.set(key, { value, expiresAt: new Date(Date.now() + ttlMs) });
  }
}

const globalMemory = globalThis as { __pbMemoryState?: MemoryState };

/** Shared singleton so every route bundle in one process sees the same data. */
export function getMemoryStore(): MemoryStore {
  if (!globalMemory.__pbMemoryState) {
    globalMemory.__pbMemoryState = freshState();
  }
  return new MemoryStore(globalMemory.__pbMemoryState);
}

/** Fresh isolated store for tests. */
export function createMemoryStore(): MemoryStore {
  return new MemoryStore();
}
