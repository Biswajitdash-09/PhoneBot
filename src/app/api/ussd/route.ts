/**
 * POST /api/ussd — the single USSD gateway.
 * `dial` and `cancel` answer with JSON; `input` answers with JSON for menu /
 * quiz transitions and with an SSE stream (`session`, `delta`, `done`) for
 * LLM turns. The stream keeps generating and persists even if the caller leaves.
 */
import { after } from "next/server";
import { z } from "zod";
import { getConfig } from "@/lib/config";
import { getStore } from "@/lib/db";
import { resolveIdentity, withDeviceCookie } from "@/lib/request-context";
import {
  cancelSession,
  dialSession,
  executeLlmTurn,
  submitInput,
} from "@/lib/ussd/engine";
import type { UssdStreamEvent } from "@/lib/ussd/types";

// Streaming answers can take up to ~22s on the slowest free model chain.
export const maxDuration = 30;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("dial"),
    code: z.string().trim().max(40).optional(),
  }),
  z.object({
    action: z.literal("input"),
    sessionId: z.string().regex(UUID_PATTERN),
    input: z.string().max(1000),
  }),
  z.object({
    action: z.literal("cancel"),
    sessionId: z.string().regex(UUID_PATTERN),
  }),
]);

const SSE_HEADERS: Record<string, string> = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function encodeEvent(event: UssdStreamEvent): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`);
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return json({ ok: false, error: "invalid_request" }, 400);
  }

  const config = getConfig();
  const store = await getStore();
  const payload = parsed.data;
  const reqCtx = await resolveIdentity(request, store, payload.action === "dial");

  try {
    if (payload.action === "dial") {
      const result = await dialSession(store, config, reqCtx, payload.code || config.ussdCode);
      const response = json(result, result.ok ? 200 : result.busy ? 429 : 200);
      return withDeviceCookie(response, reqCtx);
    }

    if (payload.action === "cancel") {
      const result = await cancelSession(store, config, reqCtx, payload.sessionId);
      return withDeviceCookie(json(result), reqCtx);
    }

    const outcome = await submitInput(
      store,
      config,
      reqCtx,
      payload.sessionId,
      payload.input,
    );

    if (outcome.kind === "json") {
      return withDeviceCookie(json(outcome.response), reqCtx);
    }

    // LLM turn: stream SSE events as tokens arrive, then persist on completion.
    const session = outcome.session;
    let closed = false;
    let streamController: ReadableStreamDefaultController<Uint8Array> | null = null;
    let finished: Promise<unknown> | null = null;

    const emit = (event: UssdStreamEvent) => {
      if (closed || !streamController) return;
      try {
        streamController.enqueue(encodeEvent(event));
      } catch {
        closed = true;
      }
    };

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        streamController = controller;
        finished = executeLlmTurn(store, config, session, emit).finally(() => {
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Stream already closed by the runtime.
            }
          }
        });
      },
      cancel() {
        // Client went away: keep generating so the answer is still saved.
        closed = true;
      },
    });

    // Keep the serverless invocation alive until generation + persistence finish.
    after(async () => {
      try {
        await finished;
      } catch (error) {
        console.error("[phonebot] background turn failed:", (error as Error).message);
      }
    });

    const response = new Response(stream, { headers: SSE_HEADERS });
    return withDeviceCookie(response, reqCtx);
  } catch (error) {
    console.error("[phonebot] ussd route failed:", (error as Error).message);
    return json({ ok: false, error: "internal_error" }, 500);
  }
}
