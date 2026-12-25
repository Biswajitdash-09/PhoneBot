/** Accounts: password hashing and the signed-in session cookie. */
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Store } from "@/lib/db/store";

export const AUTH_COOKIE = "pb_auth";
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const KEY_BYTES = 64;

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

/** Salted scrypt hash, stored as `salt:key` so the password itself is never kept. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt)).toString("hex")}`;
}

/** Compares in constant time so response timing does not leak how close a guess was. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const expected = Buffer.from(key, "hex");
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Only the hash of a session token is stored, so a database leak cannot be replayed
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readToken(request: Request): string | null {
  const header = request.headers.get("cookie") ?? "";
  const match = new RegExp(`(?:^|;\\s*)${AUTH_COOKIE}=([a-f0-9]{64})`).exec(header);
  return match?.[1] ?? null;
}

function authCookie(request: Request, value: string, maxAge: number): string {
  const https =
    request.headers.get("x-forwarded-proto")?.startsWith("https") ||
    new URL(request.url).protocol === "https:";
  return `${AUTH_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${https ? "; Secure" : ""}`;
}

/** Starts a signed-in session and returns the Set-Cookie header for it. */
export async function startAuthSession(request: Request, store: Store, email: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await store.createAuthSession(hashToken(token), email, new Date(Date.now() + SESSION_SECONDS * 1000));
  return authCookie(request, token, SESSION_SECONDS);
}

/** Ends the current session, if any, and returns the header that clears the cookie. */
export async function endAuthSession(request: Request, store: Store): Promise<string> {
  const token = readToken(request);
  if (token) await store.deleteAuthSession(hashToken(token));
  return authCookie(request, "", 0);
}

/** Email of the signed-in caller, or null for a guest. */
export async function currentUser(request: Request, store: Store): Promise<string | null> {
  const token = readToken(request);
  return token ? store.getAuthSessionEmail(hashToken(token)) : null;
}
