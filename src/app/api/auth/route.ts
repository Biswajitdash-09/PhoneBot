/**
 * GET /api/auth — who is signed in.
 * POST /api/auth — sign up, sign in, sign out or delete the account.
 */
import { z } from "zod";
import { currentUser, endAuthSession, hashPassword, startAuthSession, verifyPassword } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { getStore } from "@/lib/db";
import { extractClientIp, hashDevice, hashIp } from "@/lib/device";

const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const ATTEMPTS_PER_IP = 20;
const ATTEMPTS_PER_EMAIL = 8;
// Compared against when the email is unknown, so both failures take the same time
const DUMMY_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;

const credentials = {
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(8).max(128),
};
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("signup"), ...credentials }),
  z.object({ action: z.literal("signin"), ...credentials }),
  z.object({ action: z.literal("signout") }),
  z.object({ action: z.literal("delete"), password: credentials.password }),
]);

function reply(status: number, body: object, cookie?: string): Response {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (cookie) headers.append("Set-Cookie", cookie);
  return Response.json(body, { status, headers });
}

export async function GET(request: Request): Promise<Response> {
  try {
    return reply(200, { ok: true, email: await currentUser(request, await getStore()) });
  } catch (error) {
    console.error("[phonebot] auth lookup failed:", (error as Error).message);
    return reply(500, { ok: false, error: "internal_error" });
  }
}

export async function POST(request: Request): Promise<Response> {
  // Other sites cannot send JSON without a preflight, which blocks forged requests
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply(415, { ok: false, error: "invalid_request" });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400, { ok: false, error: "invalid_request" });
  const body = parsed.data;

  try {
    const store = await getStore();
    // An account saved only in memory would vanish, so refuse without a database when hosted
    if ((getConfig().mongoUri || process.env.VERCEL) && store.kind === "memory") {
      return reply(503, { ok: false, error: "unavailable" });
    }
    if (body.action === "signout") {
      return reply(200, { ok: true, email: null }, await endAuthSession(request, store));
    }

    // Deleting acts on the signed-in account, so the email never comes from the body
    const email = body.action === "delete" ? await currentUser(request, store) : body.email;
    if (!email) return reply(401, { ok: false, error: "signed_out" });

    // Both limits slow down password guessing
    const ip = hashIp(extractClientIp(request.headers));
    const byIp = await store.incrementRateLimit(`auth:ip:${ip}`, ATTEMPT_WINDOW_MS, ATTEMPTS_PER_IP);
    const byEmail = await store.incrementRateLimit(`auth:email:${email}`, ATTEMPT_WINDOW_MS, ATTEMPTS_PER_EMAIL);
    if (!byIp.allowed || !byEmail.allowed) return reply(429, { ok: false, error: "rate_limited" });

    if (body.action === "delete") {
      // Asking for the password again stops someone else using an open session
      const stored = await store.getPasswordHash(email);
      if (!stored || !(await verifyPassword(body.password, stored))) {
        return reply(403, { ok: false, error: "wrong_password" });
      }
      await store.deleteDeviceSessions(hashDevice(`user:${email}`));
      const cookie = await endAuthSession(request, store);
      await store.deleteUser(email);
      return reply(200, { ok: true, email: null }, cookie);
    }
    if (body.action === "signup") {
      const created = await store.createUser(email, await hashPassword(body.password));
      if (!created) return reply(409, { ok: false, error: "email_taken" });
    } else {
      const stored = await store.getPasswordHash(email);
      const valid = await verifyPassword(body.password, stored ?? DUMMY_HASH);
      if (!stored || !valid) return reply(401, { ok: false, error: "wrong_credentials" });
    }
    return reply(200, { ok: true, email }, await startAuthSession(request, store, email));
  } catch (error) {
    console.error("[phonebot] auth failed:", (error as Error).message);
    return reply(500, { ok: false, error: "internal_error" });
  }
}
