/**
 * GET /api/health — liveness probe for the USSD line and its storage backend.
 */
import { connection } from "next/server";
import { getConfig } from "@/lib/config";
import { getStore } from "@/lib/db";
import { healthSnapshot } from "@/lib/ussd/engine";

export async function GET(): Promise<Response> {
  // Request-time only: the probe must run on every call, never at build time.
  await connection();
  const config = getConfig();
  const store = await getStore();
  try {
    const snapshot = await healthSnapshot(store, config);
    return Response.json(
      { ok: snapshot.ok, db: snapshot.db, demo: snapshot.demo, models: snapshot.models },
      { headers: { "Cache-Control": "no-store" }, status: snapshot.ok ? 200 : 503 },
    );
  } catch (error) {
    console.error("[phonebot] health failed:", (error as Error).message);
    return Response.json({ ok: false, error: "internal_error" }, { status: 503 });
  }
}
