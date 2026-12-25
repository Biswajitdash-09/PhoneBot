/**
 * GET /api/sessions/[id] — one session with its transcript.
 * Only the device that created the session may read it.
 */
import { getConfig } from "@/lib/config";
import { getStore } from "@/lib/db";
import { resolveIdentity } from "@/lib/request-context";
import { getSessionDetail } from "@/lib/ussd/engine";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(
  request: Request,
  routeCtx: RouteContext<"/api/sessions/[id]">,
): Promise<Response> {
  const { id } = await routeCtx.params;
  const config = getConfig();
  const store = await getStore();
  const reqCtx = await resolveIdentity(request, store, false);
  try {
    const detail = await getSessionDetail(store, config, reqCtx, id);
    if (!detail) {
      return Response.json(
        { ok: false, error: "not_found" },
        { status: 404, headers: NO_STORE },
      );
    }
    return Response.json({ ok: true, ...detail, demo: config.demoMode }, { headers: NO_STORE });
  } catch (error) {
    console.error("[phonebot] session detail failed:", (error as Error).message);
    return Response.json(
      { ok: false, error: "internal_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}
