/**
 * Anonymous device identity: an opaque httpOnly cookie UUID that links a
 * browser to its recent sessions. The raw UUID never reaches the database —
 * only a SHA-256 hash does.
 */
import { createHash, randomUUID } from "node:crypto";

export const DEVICE_COOKIE = "pb_device";
export const DEVICE_COOKIE_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidDeviceId(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function newDeviceId(): string {
  return randomUUID();
}

function sha(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 40);
}

export function hashDevice(deviceId: string): string {
  return sha(`phonebot-device:${deviceId}`);
}

/** Rate-limit key for a client address; strips the IPv6-mapped IPv4 prefix. */
export function hashIp(ip: string): string {
  const normalized = ip.replace(/^::ffff:/, "").trim() || "local";
  return sha(`phonebot-ip:${normalized}`);
}

/** Read the first hop of X-Forwarded-For (Vercel sets this reliably). */
export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "local";
}

export function deviceCookieHeader(deviceId: string, secure: boolean): string {
  const parts = [
    `${DEVICE_COOKIE}=${deviceId}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${DEVICE_COOKIE_MAX_AGE_SECONDS}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}
