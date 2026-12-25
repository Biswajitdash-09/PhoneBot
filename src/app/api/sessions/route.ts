/**
 * GET /api/sessions — recent sessions for this anonymous device.
 * DELETE /api/sessions — erase this device's sessions and transcripts.
 */
import { getConfig } from "@/lib/config";
import { getStore } from "@/lib/db";
import { resolveIdentity, withDeviceCookie } from "@/lib/request-context";
import { clearDeviceSessions, listDeviceSessions } from "@/lib/ussd/engine";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<Response> {
  const config = getConfig();
  const store = await getStore();
  const reqCtx = await resolveIdentity(request, store, false);
  try {
    const sessions = await listDeviceSessions(store, config, reqCtx);
    return withDeviceCookie(
      Response.json({ ok: true, sessions, demo: config.demoMode }, { headers: NO_STORE }),
      reqCtx,
    );
  } catch (error) {
    console.error("[phonebot] list sessions failed:", (error as Error).message);
    return Response.json({ ok: false, error: "internal_error", sessions: [] }, { status: 500 });
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const store = await getStore();
  const reqCtx = await resolveIdentity(request, store, false);
  try {
    const deleted = await clearDeviceSessions(store, reqCtx);
    return Response.json({ ok: true, deleted }, { headers: NO_STORE });
  } catch (error) {
    console.error("[phonebot] clear sessions failed:", (error as Error).message);
    return Response.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
