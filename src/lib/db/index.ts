/**
 * Store resolution: MongoDB Atlas when MONGODB_URI is configured, otherwise the
 * shared in-memory store. Connection failures degrade gracefully instead of
 * taking the USSD line down.
 */
import { setServers } from "node:dns";
import { MongoClient } from "mongodb";
import { getConfig } from "@/lib/config";
import { getMemoryStore } from "./memory-store";
import { MongoStore } from "./mongo-store";
import type { Store } from "./store";

const globalStore = globalThis as {
  __pbMongoClient?: Promise<MongoClient>;
  __pbMongoStore?: { key: string; store: MongoStore };
};

function openClient(uri: string): Promise<MongoClient> {
  return new MongoClient(uri, {
    serverSelectionTimeoutMS: 4000,
    connectTimeoutMS: 4000,
    maxPoolSize: 10,
  }).connect();
}

// Some home networks refuse the SRV lookup `mongodb+srv` needs, so retry it on public DNS
async function openClientWithDnsFallback(uri: string): Promise<MongoClient> {
  try {
    return await openClient(uri);
  } catch (error) {
    if ((error as { syscall?: string }).syscall !== "querySrv") throw error;
    setServers(["8.8.8.8", "1.1.1.1"]);
    return openClient(uri);
  }
}

async function connectMongo(uri: string, dbName: string): Promise<MongoStore> {
  const cacheKey = `${uri}|${dbName}`;
  if (globalStore.__pbMongoStore?.key === cacheKey) return globalStore.__pbMongoStore.store;
  if (!globalStore.__pbMongoClient) {
    globalStore.__pbMongoClient = openClientWithDnsFallback(uri);
  }
  try {
    const client = await globalStore.__pbMongoClient;
    const store = new MongoStore(client.db(dbName));
    globalStore.__pbMongoStore = { key: cacheKey, store };
    return store;
  } catch (error) {
    // Reset the cached promise so a later request can retry the connection.
    globalStore.__pbMongoClient = undefined;
    throw error;
  }
}

export async function getStore(): Promise<Store> {
  const config = getConfig();
  if (!config.mongoUri) return getMemoryStore();
  try {
    return await connectMongo(config.mongoUri, config.mongoDbName);
  } catch (error) {
    console.error("[phonebot] MongoDB unavailable, falling back to memory store:", (error as Error).message);
    return getMemoryStore();
  }
}

/** True when the app is running on the in-memory fallback rather than Atlas. */
export function isMemoryFallback(store: Store): boolean {
  return store.kind === "memory";
}
