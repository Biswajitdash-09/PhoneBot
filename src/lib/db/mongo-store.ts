/**
 * MongoDB Store implementation (Atlas in production). Uses one collection per
 * concern with TTL indexes for history purge, rate limits and cached metadata.
 */
import type { Collection, Db, Document } from "mongodb";
import {
  MODEL_COOLDOWN_MS,
  type MessageDoc,
  type ModelHealth,
  type RateLimitResult,
  type SessionDoc,
  type Store,
} from "./store";

type SessionRecord = Omit<SessionDoc, "id"> & { _id: string };
type MessageRecord = Omit<MessageDoc, "id"> & { _id: string };
type RateLimitRecord = { _id: string; count: number; resetAt: Date; purgeAt: Date };
type ModelHealthRecord = Omit<ModelHealth, "model"> & { _id: string; purgeAt: Date };
type MetaRecord = { _id: string; value: unknown; expiresAt: Date };

function toSessionDoc(record: SessionRecord): SessionDoc {
  const { _id, ...rest } = record;
  return { id: _id, ...rest };
}

function toSessionRecord(doc: SessionDoc): SessionRecord {
  const { id, ...rest } = doc;
  return { _id: id, ...rest };
}

function toMessageDoc(record: MessageRecord): MessageDoc {
  const { _id, ...rest } = record;
  return { id: _id, ...rest };
}

export class MongoStore implements Store {
  readonly kind = "mongo" as const;
  private sessions: Collection<SessionRecord>;
  private messages: Collection<MessageRecord>;
  private rateLimits: Collection<RateLimitRecord>;
  private modelHealth: Collection<ModelHealthRecord>;
  private metaCollection: Collection<MetaRecord>;
  private indexesReady: Promise<void> | null = null;

  constructor(private db: Db) {
    this.sessions = db.collection<SessionRecord>("sessions");
    this.messages = db.collection<MessageRecord>("messages");
    this.rateLimits = db.collection<RateLimitRecord>("rate_limits");
    this.modelHealth = db.collection<ModelHealthRecord>("model_health");
    this.metaCollection = db.collection<MetaRecord>("meta");
  }

  /** Create TTL + query indexes once per store instance; failures never block traffic. */
  private ensureIndexes(): Promise<void> {
    if (!this.indexesReady) {
      this.indexesReady = (async () => {
        try {
          await Promise.all([
            this.sessions.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 }),
            this.sessions.createIndex({ deviceId: 1, createdAt: -1 }),
            this.messages.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 }),
            this.messages.createIndex({ sessionId: 1, createdAt: 1 }),
            this.rateLimits.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 }),
            this.metaCollection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
            this.authSessions.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 }),
          ]);
        } catch (error) {
          console.warn("[phonebot] index creation skipped:", (error as Error).message);
        }
      })();
    }
    return this.indexesReady;
  }

  // The email is the _id, so MongoDB itself rejects a duplicate account
  private get users() {
    return this.db.collection<{ _id: string; passwordHash: string; createdAt: Date }>("users");
  }

  private get authSessions() {
    return this.db.collection<{ _id: string; email: string; purgeAt: Date }>("auth_sessions");
  }

  async createUser(email: string, passwordHash: string): Promise<boolean> {
    try {
      await this.users.insertOne({ _id: email, passwordHash, createdAt: new Date() });
      return true;
    } catch (error) {
      // 11000 is MongoDB's duplicate key error
      if ((error as { code?: number }).code === 11000) return false;
      throw error;
    }
  }

  async getPasswordHash(email: string): Promise<string | null> {
    return (await this.users.findOne({ _id: email }))?.passwordHash ?? null;
  }

  async deleteUser(email: string): Promise<void> {
    await this.authSessions.deleteMany({ email });
    await this.users.deleteOne({ _id: email });
  }

  async createAuthSession(tokenHash: string, email: string, expiresAt: Date): Promise<void> {
    await this.ensureIndexes();
    await this.authSessions.insertOne({ _id: tokenHash, email, purgeAt: expiresAt });
  }

  async getAuthSessionEmail(tokenHash: string): Promise<string | null> {
    const record = await this.authSessions.findOne({ _id: tokenHash, purgeAt: { $gt: new Date() } });
    return record?.email ?? null;
  }

  async deleteAuthSession(tokenHash: string): Promise<void> {
    await this.authSessions.deleteOne({ _id: tokenHash });
  }

  async ping(): Promise<boolean> {
    try {
      await this.db.command({ ping: 1 });
      return true;
    } catch {
      return false;
    }
  }

  async createSession(doc: SessionDoc): Promise<void> {
    await this.ensureIndexes();
    await this.sessions.insertOne(toSessionRecord(doc));
  }

  async getSession(id: string): Promise<SessionDoc | null> {
    await this.ensureIndexes();
    const record = await this.sessions.findOne({ _id: id, purgeAt: { $gt: new Date() } });
    return record ? toSessionDoc(record) : null;
  }

  async updateSession(id: string, mutate: (doc: SessionDoc) => SessionDoc): Promise<SessionDoc | null> {
    await this.ensureIndexes();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const record = await this.sessions.findOne({ _id: id });
      if (!record) return null;
      const current = toSessionDoc(record);
      const next = mutate(current);
      next.version = current.version + 1;
      const result = await this.sessions.replaceOne(
        { _id: id, version: current.version },
        toSessionRecord(next),
      );
      if (result.matchedCount === 1) return next;
    }
    throw new Error("Session update conflict after retries");
  }

  async addMessage(message: MessageDoc): Promise<void> {
    await this.ensureIndexes();
    const { id, ...rest } = message;
    await this.messages.insertOne({ _id: id, ...rest });
  }

  async listSessions(deviceId: string, limit: number): Promise<SessionDoc[]> {
    await this.ensureIndexes();
    const records = await this.sessions
      .find({ deviceId, purgeAt: { $gt: new Date() } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return records.map(toSessionDoc);
  }

  async listMessages(sessionId: string): Promise<MessageDoc[]> {
    await this.ensureIndexes();
    const records = await this.messages.find({ sessionId }).sort({ createdAt: 1 }).toArray();
    return records.map(toMessageDoc);
  }

  async deleteDeviceSessions(deviceId: string): Promise<number> {
    await this.ensureIndexes();
    const ids = (await this.sessions.find({ deviceId }, { projection: { _id: 1 } }).toArray()).map(
      (record) => record._id,
    );
    if (ids.length === 0) return 0;
    await Promise.all([
      this.sessions.deleteMany({ deviceId }),
      this.messages.deleteMany({ sessionId: { $in: ids } }),
    ]);
    return ids.length;
  }

  async incrementRateLimit(key: string, windowMs: number, limit: number): Promise<RateLimitResult> {
    const now = new Date();
    const bumped = await this.rateLimits.findOneAndUpdate(
      { _id: key, resetAt: { $gt: now } },
      { $inc: { count: 1 } },
      { returnDocument: "after" },
    );
    if (bumped) {
      return { allowed: bumped.count <= limit, count: bumped.count, limit, resetAt: bumped.resetAt };
    }
    const resetAt = new Date(now.getTime() + windowMs);
    try {
      const replaced = await this.rateLimits.findOneAndUpdate(
        { _id: key },
        { $set: { count: 1, resetAt, purgeAt: new Date(resetAt.getTime() + 3_600_000) } },
        { upsert: true, returnDocument: "after" },
      );
      const count = replaced?.count ?? 1;
      return { allowed: count <= limit, count, limit, resetAt: replaced?.resetAt ?? resetAt };
    } catch {
      // A concurrent writer created the window first; count against that window.
      const retry = await this.rateLimits.findOneAndUpdate(
        { _id: key, resetAt: { $gt: now } },
        { $inc: { count: 1 } },
        { returnDocument: "after" },
      );
      if (retry) {
        return { allowed: retry.count <= limit, count: retry.count, limit, resetAt: retry.resetAt };
      }
      return { allowed: false, count: limit + 1, limit, resetAt };
    }
  }

  async recordModelResult(model: string, ok: boolean, firstTokenMs?: number | null): Promise<void> {
    const now = new Date();
    const record = await this.modelHealth.findOne({ _id: model });
    const current: ModelHealth = record
      ? {
          model,
          successes: record.successes,
          failures: record.failures,
          lastFailureAt: record.lastFailureAt,
          lastSuccessAt: record.lastSuccessAt,
          cooldownUntil: record.cooldownUntil,
          avgFirstTokenMs: record.avgFirstTokenMs,
        }
      : {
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
      if (current.failures >= 2) {
        current.cooldownUntil = new Date(now.getTime() + MODEL_COOLDOWN_MS);
        current.failures = 0;
      }
    }
    const update: Document = {
      $set: {
        successes: current.successes,
        failures: current.failures,
        lastFailureAt: current.lastFailureAt,
        lastSuccessAt: current.lastSuccessAt,
        cooldownUntil: current.cooldownUntil,
        avgFirstTokenMs: current.avgFirstTokenMs,
        purgeAt: new Date(now.getTime() + 7 * 86_400_000),
      },
    };
    await this.modelHealth.updateOne({ _id: model }, update, { upsert: true });
  }

  async getModelHealth(): Promise<ModelHealth[]> {
    const records = await this.modelHealth.find({}).toArray();
    return records.map((record) => ({
      model: record._id,
      successes: record.successes,
      failures: record.failures,
      lastFailureAt: record.lastFailureAt,
      lastSuccessAt: record.lastSuccessAt,
      cooldownUntil: record.cooldownUntil,
      avgFirstTokenMs: record.avgFirstTokenMs,
    }));
  }

  async getMeta<T>(key: string): Promise<T | null> {
    const record = await this.metaCollection.findOne({ _id: key, expiresAt: { $gt: new Date() } });
    return record ? (record.value as T) : null;
  }

  async setMeta<T>(key: string, value: T, ttlMs: number): Promise<void> {
    await this.metaCollection.updateOne(
      { _id: key },
      { $set: { value, expiresAt: new Date(Date.now() + ttlMs) } },
      { upsert: true },
    );
  }
}
