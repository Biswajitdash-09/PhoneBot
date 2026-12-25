import type { MessageView, SessionDetail, SessionSummary } from "@/lib/ussd/types";

const STORAGE_KEY = "pb_history_v1";
const CLEAR_PENDING_KEY = "pb_history_clear_pending";
const DAY_MS = 24 * 60 * 60 * 1000;
// Matches the server's HISTORY_TTL_DAYS default
const DEFAULT_TTL_DAYS = 30;
const MAX_SESSIONS = 20;

type LocalRecord = {
  session: SessionSummary;
  messages: MessageView[];
  screen: SessionDetail["screen"];
  expiresAt: string;
};

type LocalStore = { records: LocalRecord[] };

/** Reads stored calls, dropping entries older than the retention window or malformed data. */
function readRecords(ttlDays = DEFAULT_TTL_DAYS): LocalRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    if (!Array.isArray(parsed.records)) return [];
    const cutoff = Date.now() - ttlDays * DAY_MS;
    return parsed.records.filter((record) => {
      const created = Date.parse(record?.session?.createdAt ?? "");
      return Number.isFinite(created) && created >= cutoff;
    });
  } catch {
    return [];
  }
}

/** Persists the local call list, ignoring quota or private-mode storage errors. */
function writeRecords(records: LocalRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ records } satisfies LocalStore));
  } catch {
    // Local history is a best-effort mirror; the server remains the primary store.
  }
}

/** Lists locally saved calls, newest first, so Recents still work offline or without a database. */
export function listLocalSessions(ttlDays?: number): SessionSummary[] {
  return readRecords(ttlDays)
    .map((record) => record.session)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Returns one locally saved call with its transcript, or null when it is unknown or expired. */
export function getLocalDetail(id: string, ttlDays?: number): SessionDetail | null {
  const record = readRecords(ttlDays).find((item) => item.session.id === id);
  if (!record) return null;
  return {
    session: record.session,
    messages: record.messages,
    screen: record.screen,
    expiresAt: record.expiresAt,
  };
}

/** Saves or updates one call locally and keeps only the newest records within the retention window. */
export function saveLocalSession(detail: SessionDetail, ttlDays?: number): void {
  const records = readRecords(ttlDays).filter((item) => item.session.id !== detail.session.id);
  records.push({
    session: detail.session,
    messages: detail.messages,
    screen: detail.screen,
    expiresAt: detail.expiresAt,
  });
  records.sort((a, b) => Date.parse(b.session.createdAt) - Date.parse(a.session.createdAt));
  writeRecords(records.slice(0, MAX_SESSIONS));
}

/** Removes every locally saved call for this browser. */
export function clearLocalSessions(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be blocked; clearing the in-memory list still resets the UI.
  }
}

/** Records that a history clear still has to reach the server, or that it has. */
export function setClearPending(pending: boolean): void {
  try {
    if (pending) window.localStorage.setItem(CLEAR_PENDING_KEY, "1");
    else window.localStorage.removeItem(CLEAR_PENDING_KEY);
  } catch {
    // Storage may be blocked; the clear is then attempted once and not retried.
  }
}

/** True while a history clear is waiting for the server to confirm it. */
export function isClearPending(): boolean {
  try {
    return window.localStorage.getItem(CLEAR_PENDING_KEY) === "1";
  } catch {
    return false;
  }
}
