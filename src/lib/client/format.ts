/** Small display formatters shared by the phone, Recents and transcript views. */

/** "9:41" style clock for the phone status bar. */
export function formatTimeOfDay(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

/** Compact relative age: "Just now", "4m ago", "3h ago", "2d ago". */
export function formatRelativeTime(input: string | number, now = Date.now()): string {
  const ts = typeof input === "number" ? input : Date.parse(input);
  if (!Number.isFinite(ts)) return "";
  const diff = Math.max(0, now - ts);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

/** Human label for a saved session's lifecycle state. */
export function sessionStateLabel(state: string, expired: boolean): string {
  if (expired || state === "EXPIRED") return "Expired";
  if (state === "ENDED") return "Ended";
  if (state === "PROCESSING") return "Live";
  return "Active";
}
