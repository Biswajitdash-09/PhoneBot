/**
 * Per-request identity helpers for route handlers: resolves the anonymous
 * device cookie (creating one when missing) and the hashed client IP.
 */
import { currentUser } from "@/lib/auth";
import type { Store } from "@/lib/db/store";
import {
  DEVICE_COOKIE,
  deviceCookieHeader,
  extractClientIp,
  hashDevice,
  hashIp,
  isValidDeviceId,
  newDeviceId,
} from "@/lib/device";

export type RequestContext = {
  /** Raw anonymous UUID (never stored) — null when the cookie was absent/invalid. */
  deviceId: string | null;
  /** Hash stored on sessions and rate limits. */
  deviceHash: string;
  ipHash: string;
  /** Set-Cookie header to attach when a new device cookie was minted. */
  setCookie: string | null;
};

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=").trim() || null;
  }
  return null;
}

/** True when the request arrived over HTTPS or from a local tunnel/proxy. */
function isSecureRequest(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Resolve the caller's device + IP hashes. A new device UUID is minted when the
 * cookie is missing so every caller gets a stable, anonymous Recents list.
 */
export function resolveRequestContext(request: Request, createIfMissing = true): RequestContext {
  const existing = readCookie(request, DEVICE_COOKIE);
  const ipHash = hashIp(extractClientIp(request.headers));

  if (isValidDeviceId(existing)) {
    return {
      deviceId: existing,
      deviceHash: hashDevice(existing),
      ipHash,
      setCookie: null,
    };
  }

  if (!createIfMissing) {
    // Unknown callers share one rate-limit bucket and cannot own sessions.
    return { deviceId: null, deviceHash: "", ipHash, setCookie: null };
  }

  const deviceId = newDeviceId();
  return {
    deviceId,
    deviceHash: hashDevice(deviceId),
    ipHash,
    setCookie: deviceCookieHeader(deviceId, isSecureRequest(request)),
  };
}

/**
 * Like `resolveRequestContext`, but a signed-in caller owns calls and limits by
 * account, so history follows them across devices.
 */
export async function resolveIdentity(
  request: Request,
  store: Store,
  createIfMissing = true,
): Promise<RequestContext> {
  const context = resolveRequestContext(request, createIfMissing);
  const email = await currentUser(request, store);
  return email ? { ...context, deviceHash: hashDevice(`user:${email}`) } : context;
}

/** Attach a freshly minted device cookie to an outgoing response. */
export function withDeviceCookie(response: Response, ctx: RequestContext): Response {
  if (ctx.setCookie) response.headers.append("Set-Cookie", ctx.setCookie);
  return response;
}
