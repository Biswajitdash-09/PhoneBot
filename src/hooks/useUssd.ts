"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  clearLocalSessions,
  getLocalDetail,
  isClearPending,
  listLocalSessions,
  saveLocalSession,
  setClearPending,
} from "@/lib/client/local-history";
import { hapticTick, playDtmf } from "@/lib/client/tones";
import {
  endedScreen,
  expiredScreen,
  loadingScreen,
  normalizeInput,
  offlineScreen,
  screenText,
} from "@/lib/ussd/copy";
import { demoAnswer, demoQuiz, demoStreamText } from "@/lib/ussd/demo";
import {
  DEFAULT_MAX_CHARS,
  applyInput,
  completeAnswer,
  completeQuiz,
  expireCore,
  initialCore,
} from "@/lib/ussd/fsm";
import { sanitizeForUssd, truncateWords } from "@/lib/ussd/text";
import type {
  Phase,
  SessionCore,
  SessionDetail,
  SessionSummary,
  UssdJsonResponse,
  UssdScreen,
  UssdStreamEvent,
} from "@/lib/ussd/types";

/** Public runtime config handed from the server layout to the client app. */
export type PublicConfig = {
  appName: string;
  ussdCode: string;
  demoMode: boolean;
  sessionTtlSeconds: number;
  // Days a saved call is kept, so the browser copy expires with the server copy
  historyTtlDays: number;
};

export type CallStatus = "idle" | "dialing" | "open";

export type CallState = {
  status: CallStatus;
  sessionId: string | null;
  screen: UssdScreen | null;
  expiresAt: number | null;
  demo: boolean;
  offline: boolean;
  networkDown: boolean;
  model: string | null;
  /** Waiting for the server / showing the "USSD code running…" overlay. */
  pending: boolean;
  streaming: boolean;
  streamingText: string;
  /** True after the local 60s window closed; the next input shows "expired". */
  expired: boolean;
  /** True while a client-side partial answer with "1. Retry" is showing. */
  dropped: boolean;
};

export type TranscriptLine = {
  id: string;
  role: "user" | "bot";
  text: string;
  kind: string;
  at: number;
};

const INITIAL_CALL: CallState = {
  status: "idle",
  sessionId: null,
  screen: null,
  expiresAt: null,
  demo: false,
  offline: false,
  networkDown: false,
  model: null,
  pending: false,
  streaming: false,
  streamingText: "",
  expired: false,
  dropped: false,
};

const IDLE_PATCH: Partial<CallState> = {
  status: "idle",
  sessionId: null,
  screen: null,
  expiresAt: null,
  demo: false,
  offline: false,
  networkDown: false,
  model: null,
  pending: false,
  streaming: false,
  streamingText: "",
  expired: false,
  dropped: false,
};

const MIN_OVERLAY_MS = 400;
const MAX_DIAL_CHARS = 24;
const MAX_LINES = 60;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function lineId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const MUTE_KEY = "pb_muted";
const muteListeners = new Set<() => void>();
let muteCache: boolean | null = null;

/** Reads the saved key-tone preference once, falling back to sound on when storage is blocked. */
function getMutedSnapshot(): boolean {
  if (muteCache === null) {
    try {
      muteCache = window.localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      muteCache = false;
    }
  }
  return muteCache;
}

/** Server snapshot keeps the first client render in sync before the stored preference loads. */
function getServerMutedSnapshot(): boolean {
  return false;
}

/** Stores the key-tone preference and notifies every subscribed hook instance. */
function setMutedSnapshot(next: boolean): void {
  muteCache = next;
  try {
    window.localStorage.setItem(MUTE_KEY, next ? "1" : "0");
  } catch {
    // Storage can be unavailable in private mode; the in-memory preference still applies.
  }
  for (const listener of muteListeners) listener();
}

/** Subscribes to preference changes made by any PhoneBot hook instance. */
function subscribeMuted(listener: () => void): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

function parseFrame(frame: string): { event: string; data: unknown } | null {
  let event = "message";
  const dataLines: string[] = [];
  for (const rawLine of frame.split("\n")) {
    const line = rawLine.trimEnd();
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
  }
  if (dataLines.length === 0) return null;
  try {
    return { event, data: JSON.parse(dataLines.join("\n")) as unknown };
  } catch {
    return null;
  }
}

function isTerminalState(state: Phase | null): boolean {
  return state === "EXPIRED" || state === "ENDED";
}

/** Tells the server to end a session; best effort because the session also expires on its own. */
function endServerSession(sessionId: string): void {
  void fetch("/api/ussd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "cancel", sessionId }),
    keepalive: true,
  }).catch(() => undefined);
}

/** Deletes this device's server history and reports whether the server confirmed it. */
async function deleteServerHistory(): Promise<boolean> {
  try {
    const response = await fetch("/api/sessions", { method: "DELETE" });
    return response.ok;
  } catch {
    return false;
  }
}

/** Derives a call title from the first non-numeric user line, matching the server rule. */
function localTitle(lines: TranscriptLine[]): string {
  const first = lines.find((line) => line.role === "user" && !/^\d+$/.test(line.text.trim()));
  return first ? truncateWords(first.text.trim(), 48) : "New call";
}

/** Builds the local Recents record for a closing call so history survives offline and demo mode. */
function buildLocalDetail(
  current: CallState,
  lines: TranscriptLine[],
  demoMode: boolean,
  screen: UssdScreen,
): SessionDetail {
  const now = Date.now();
  const createdAt = lines[0]?.at ?? now;
  const expired = current.expired || screen.kind === "expired";
  const lastAnswer = [...lines]
    .reverse()
    .find((line) => line.role === "bot" && line.kind !== "ended");
  const preview = (lastAnswer?.text ?? screenText(screen)).replace(/\s+/g, " ").trim().slice(0, 120);
  const id =
    current.sessionId ?? `local-${createdAt.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    session: {
      id,
      title: localTitle(lines),
      preview,
      createdAt: new Date(createdAt).toISOString(),
      endedAt: new Date(now).toISOString(),
      endReason: expired ? "expired" : screen.step === "ended" ? "exit" : "cancel",
      state: expired ? "EXPIRED" : "ENDED",
      expired,
      demo: current.demo || current.offline || current.networkDown || demoMode,
      model: current.model,
    },
    messages: lines.map((line) => ({
      id: line.id,
      role: line.role,
      text: line.text,
      kind: line.kind,
      createdAt: new Date(line.at).toISOString(),
    })),
    screen,
    expiresAt: new Date(current.expiresAt ?? now).toISOString(),
  };
}

/**
 * Client-side controller for one PhoneBot "call": dialer input, USSD dialog
 * state, SSE streaming, the 60-second session window, offline demo mode and
 * Recents. The server stays authoritative when online.
 */
export function useUssd(config: PublicConfig) {
  const [call, setCall] = useState<CallState>(INITIAL_CALL);
  const callRef = useRef<CallState>(INITIAL_CALL);
  const [dialed, setDialedState] = useState(config.ussdCode);
  const [liveLines, setLiveLines] = useState<TranscriptLine[]>([]);
  // Mirror live lines in a ref so closing callbacks can save the transcript without stale closures.
  const liveLinesRef = useRef<TranscriptLine[]>([]);
  const [recents, setRecents] = useState<SessionSummary[]>([]);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const muted = useSyncExternalStore(subscribeMuted, getMutedSnapshot, getServerMutedSnapshot);
  const mutedRef = useRef(false);
  // Start null so prerender never reads the clock; the countdown effect fills it after mount.
  const [now, setNow] = useState<number | null>(null);

  const coreRef = useRef<SessionCore | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const retryRef = useRef<{ input: string } | null>(null);
  const recentsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateCall = useCallback(
    (patch: Partial<CallState> | ((current: CallState) => CallState)) => {
      const current = callRef.current;
      const next = typeof patch === "function" ? patch(current) : { ...current, ...patch };
      callRef.current = next;
      setCall(next);
    },
    [],
  );

  const pushLine = useCallback((role: "user" | "bot", text: string, kind: string) => {
    const line: TranscriptLine = { id: lineId(), role, text, kind, at: Date.now() };
    const next = [...liveLinesRef.current.slice(-(MAX_LINES - 1)), line];
    liveLinesRef.current = next;
    setLiveLines(next);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Preferences (mute)                                                */
  /* ---------------------------------------------------------------- */

  // Keep the ref used by key and call callbacks aligned with the stored preference.
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMutedSnapshot(next);
    if (!next) {
      playDtmf("5", false);
      hapticTick(false);
    }
  }, []);

  /* ---------------------------------------------------------------- */
  /* Recents                                                           */
  /* ---------------------------------------------------------------- */

  const loadRecents = useCallback(async () => {
    const local = listLocalSessions(config.historyTtlDays);
    // A clear that failed earlier is retried first, so deleted server calls never reappear
    if (isClearPending()) {
      if (!(await deleteServerHistory())) {
        setRecents(local);
        return;
      }
      setClearPending(false);
    }
    try {
      const response = await fetch("/api/sessions", { cache: "no-store" });
      if (!response.ok) {
        setRecents(local);
        return;
      }
      const data = (await response.json()) as { ok: boolean; sessions?: SessionSummary[] };
      if (data.ok && Array.isArray(data.sessions)) {
        // Server sessions win on id collisions; local-only calls fill in offline and serverless demo history.
        const serverIds = new Set(data.sessions.map((session) => session.id));
        const merged = [...data.sessions, ...local.filter((session) => !serverIds.has(session.id))]
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .slice(0, 20);
        setRecents(merged);
      } else {
        setRecents(local);
      }
    } catch {
      // Offline or server unavailable: fall back to the locally saved calls for this device.
      setRecents(local);
    }
  }, [config.historyTtlDays]);

  const scheduleRecents = useCallback(
    (delay = 350) => {
      if (recentsTimerRef.current) clearTimeout(recentsTimerRef.current);
      recentsTimerRef.current = setTimeout(() => {
        void loadRecents();
      }, delay);
    },
    [loadRecents],
  );

  useEffect(() => {
    // Defer the first fetch so the mount effect itself does not trigger a synchronous state update.
    const initial = setTimeout(() => {
      void loadRecents();
    }, 0);
    return () => {
      clearTimeout(initial);
      if (recentsTimerRef.current) clearTimeout(recentsTimerRef.current);
      abortRef.current?.abort();
    };
  }, [loadRecents]);

  /* ---------------------------------------------------------------- */
  /* Countdown                                                         */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (call.status !== "open" || call.expiresAt === null) return;
    const tick = () => setNow(Date.now());
    const initial = setTimeout(tick, 0);
    const id = setInterval(tick, 250);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
    };
  }, [call.status, call.expiresAt]);

  const msLeft =
    call.status === "open" && call.expiresAt !== null && now !== null
      ? Math.max(0, call.expiresAt - now)
      : null;
  const secondsLeft = msLeft === null ? null : Math.ceil(msLeft / 1000);

  /* ---------------------------------------------------------------- */
  /* Dialer                                                            */
  /* ---------------------------------------------------------------- */

  const setDialed = useCallback((value: string) => {
    setDialedState(value.replace(/[^0-9*#+]/g, "").slice(0, MAX_DIAL_CHARS));
  }, []);

  const pressKey = useCallback((key: string) => {
    playDtmf(key, mutedRef.current);
    hapticTick(mutedRef.current);
    setDialedState((previous) =>
      previous.length >= MAX_DIAL_CHARS ? previous : previous + key,
    );
  }, []);

  const backspace = useCallback(() => {
    setDialedState((previous) => previous.slice(0, -1));
  }, []);

  /* ---------------------------------------------------------------- */
  /* Call lifecycle                                                    */
  /* ---------------------------------------------------------------- */

  // Numbers each history request so a slow or dismissed one cannot reopen the overlay
  const detailRequestRef = useRef(0);
  const closeDetail = useCallback(() => {
    detailRequestRef.current += 1;
    setDetail(null);
    setDetailLoading(false);
  }, []);

  const closeCall = useCallback(() => {
    const current = callRef.current;
    const lines = liveLinesRef.current;
    // Mirror the closing call into local history so Recents works offline and without a database.
    if (lines.length > 0 && current.screen) {
      saveLocalSession(
        buildLocalDetail(current, lines, config.demoMode, current.screen),
        config.historyTtlDays,
      );
    }
    abortRef.current?.abort();
    abortRef.current = null;
    coreRef.current = null;
    retryRef.current = null;
    updateCall(IDLE_PATCH);
    closeDetail();
  }, [closeDetail, config.demoMode, config.historyTtlDays, updateCall]);

  const startOfflineDemo = useCallback(() => {
    const core = initialCore();
    coreRef.current = core;
    retryRef.current = null;
    updateCall({
      status: "open",
      sessionId: null,
      screen: core.screen,
      expiresAt: Date.now() + config.sessionTtlSeconds * 1000,
      demo: true,
      offline: true,
      networkDown: false,
      model: "Offline demo",
      pending: false,
      streaming: false,
      streamingText: "",
      expired: false,
      dropped: false,
    });
    pushLine("bot", screenText(core.screen), core.screen.kind);
  }, [config.sessionTtlSeconds, pushLine, updateCall]);

  const dial = useCallback(async () => {
    if (callRef.current.status !== "idle") return;
    const code = dialed.trim() || config.ussdCode;
    closeDetail();
    abortRef.current?.abort();
    abortRef.current = null;
    retryRef.current = null;
    coreRef.current = null;
    liveLinesRef.current = [];
    setLiveLines([]);
    const startedAt = Date.now();
    updateCall({
      status: "dialing",
      sessionId: null,
      screen: loadingScreen(),
      expiresAt: null,
      demo: config.demoMode,
      offline: false,
      networkDown: false,
      model: null,
      pending: true,
      streaming: false,
      streamingText: "",
      expired: false,
      dropped: false,
    });

    const finish = async (patch: Partial<CallState>) => {
      const wait = MIN_OVERLAY_MS - (Date.now() - startedAt);
      if (wait > 0) await sleep(wait);
      if (callRef.current.status !== "dialing") return;
      updateCall({ ...patch, status: "open", pending: false });
    };

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      await finish({
        screen: offlineScreen(),
        networkDown: true,
        offline: false,
        sessionId: null,
        expiresAt: null,
      });
      return;
    }

    try {
      const response = await fetch("/api/ussd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dial", code }),
      });
      const data = (await response.json()) as UssdJsonResponse;
      if (data.ok && data.sessionId && data.screen) {
        const expiresAt = data.expiresAt
          ? Date.parse(data.expiresAt)
          : Date.now() + config.sessionTtlSeconds * 1000;
        await finish({
          screen: data.screen,
          sessionId: data.sessionId,
          expiresAt,
          demo: data.demo,
          offline: false,
          networkDown: false,
        });
        pushLine("bot", screenText(data.screen), data.screen.kind);
        scheduleRecents(200);
        return;
      }
      await finish({
        screen: data.screen ?? offlineScreen(),
        sessionId: null,
        expiresAt: null,
        demo: data.demo,
        offline: false,
        // An error with no screen shows the offline one, whose "1" only works when marked network-down
        networkDown: !data.screen,
      });
      if (data.screen) pushLine("bot", screenText(data.screen), data.screen.kind);
    } catch {
      await finish({
        screen: offlineScreen(),
        sessionId: null,
        expiresAt: null,
        networkDown: true,
        offline: false,
      });
    }
  }, [
    closeDetail,
    config.demoMode,
    config.sessionTtlSeconds,
    config.ussdCode,
    dialed,
    pushLine,
    scheduleRecents,
    updateCall,
  ]);

  const cancel = useCallback(() => {
    const current = callRef.current;
    const hadServerSession = Boolean(current.sessionId && !current.offline);
    const hadLines = liveLinesRef.current.length > 0;
    // Offline calls have no server session to end
    if (hadServerSession && current.sessionId) endServerSession(current.sessionId);
    closeCall();
    // Refresh Recents for both server sessions and locally mirrored calls.
    if (hadServerSession || hadLines) scheduleRecents(hadServerSession ? 700 : 0);
  }, [closeCall, scheduleRecents]);

  const ok = useCallback(() => {
    const hadSession = Boolean(callRef.current.sessionId);
    const hadLines = liveLinesRef.current.length > 0;
    closeCall();
    if (hadSession || hadLines) scheduleRecents(hadSession ? 500 : 0);
  }, [closeCall, scheduleRecents]);

  /* ---------------------------------------------------------------- */
  /* Offline demo turns (same FSM, canned answers)                     */
  /* ---------------------------------------------------------------- */

  const sendOffline = useCallback(
    async (input: string) => {
      const core = coreRef.current;
      if (!core) return;
      const current = callRef.current;

      if (current.expiresAt !== null && Date.now() >= current.expiresAt) {
        coreRef.current = expireCore(core);
        pushLine("user", input, "input");
        pushLine("bot", "This session has expired", "expired");
        updateCall({
          screen: expiredScreen(),
          expired: true,
          pending: false,
          streaming: false,
          streamingText: "",
        });
        return;
      }

      const result = applyInput(core, input, DEFAULT_MAX_CHARS);
      if (result.type === "screen") {
        coreRef.current = result.core;
        if (result.userText) pushLine("user", result.userText, "input");
        if (result.botText) pushLine("bot", result.botText, result.screen.kind);
        updateCall({
          screen: result.screen,
          expired: result.core.phase === "EXPIRED" || result.core.phase === "ENDED",
        });
        return;
      }

      coreRef.current = result.core;
      pushLine("user", result.userText, "input");
      const startedAt = Date.now();
      updateCall({ pending: true, streaming: false, streamingText: "", screen: loadingScreen() });
      const controller = new AbortController();
      abortRef.current = controller;

      if (result.task.kind === "quiz") {
        await sleep(650);
        if (controller.signal.aborted) return;
        const quiz = demoQuiz(result.task.topic, result.core.turns);
        const doneCore = completeQuiz(result.core, quiz, DEFAULT_MAX_CHARS);
        coreRef.current = doneCore;
        updateCall({ pending: false, streaming: false, screen: doneCore.screen });
        pushLine("bot", screenText(doneCore.screen), "quiz");
        return;
      }

      const answer = demoAnswer(result.task);
      const overlayWait = MIN_OVERLAY_MS - (Date.now() - startedAt);
      if (overlayWait > 0) await sleep(overlayWait);
      if (controller.signal.aborted) return;
      updateCall({ pending: false, streaming: true, streamingText: "" });

      let text = "";
      const streamed = await demoStreamText(
        answer,
        (delta) => {
          if (controller.signal.aborted) return;
          text += delta;
          updateCall({ streamingText: text });
        },
        // Match the server demo pace so offline streaming stays readable after the overlay minimum.
        { delayMs: 44, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      // Let the last chunk paint as streaming before the final screen replaces it.
      await sleep(160);
      if (controller.signal.aborted) return;
      const doneCore = completeAnswer(result.core, streamed || text, {
        maxChars: DEFAULT_MAX_CHARS,
      });
      coreRef.current = doneCore;
      updateCall({
        pending: false,
        streaming: false,
        streamingText: "",
        screen: doneCore.screen,
        model: "Offline demo",
      });
      pushLine("bot", screenText(doneCore.screen), doneCore.screen.kind);
    },
    [pushLine, updateCall],
  );

  /* ---------------------------------------------------------------- */
  /* Online turns (JSON for menus, SSE for streamed answers)           */
  /* ---------------------------------------------------------------- */

  const showDropped = useCallback(
    (text: string, retryInput: string) => {
      const clean = text.trim()
        ? truncateWords(sanitizeForUssd(text) || text.replace(/\s+/g, " ").trim(), 120)
        : "";
      const screen: UssdScreen = {
        kind: "answer",
        step: "answer",
        text: clean ? `${clean} ...` : "The line dropped before an answer arrived.",
        options: [
          { key: "1", label: "Retry" },
          { key: "9", label: "Main menu" },
          { key: "0", label: "Exit" },
        ],
        input: { type: "numeric", placeholder: "Enter option", maxLength: 6 },
        action: "send",
        incomplete: true,
      };
      retryRef.current = { input: retryInput };
      updateCall({
        pending: false,
        streaming: false,
        streamingText: "",
        screen,
        dropped: true,
        expired: false,
      });
      pushLine("bot", screenText(screen), "answer");
    },
    [pushLine, updateCall],
  );

  const send = useCallback(
    async (raw: string) => {
      const current = callRef.current;
      if (
        current.status !== "open" ||
        current.pending ||
        current.streaming ||
        current.screen?.kind === "loading"
      ) {
        return;
      }
      const input = normalizeInput(raw);

      // OK closes the call when nothing is selected or typed.
      if (!input) {
        if (current.screen?.action === "ok") ok();
        return;
      }

      if (current.offline) {
        await sendOffline(input);
        return;
      }

      if (current.networkDown) {
        if (input === "1") startOfflineDemo();
        return;
      }

      // Local expiry check: the next input always shows the expired screen.
      if (current.expiresAt !== null && Date.now() >= current.expiresAt) {
        pushLine("user", input, "input");
        pushLine("bot", "This session has expired", "expired");
        updateCall({
          screen: expiredScreen(),
          expired: true,
          pending: false,
          streaming: false,
          streamingText: "",
        });
        if (current.sessionId) {
          // Close the expired session on the server so Recents shows it as finished
          endServerSession(current.sessionId);
          scheduleRecents(600);
        }
        return;
      }

      if (!current.sessionId) return;

      // A synthetic "1. Retry" screen resends the original input.
      const retry = retryRef.current;
      const outgoing = current.dropped && input === "1" && retry ? retry.input : input;
      retryRef.current = null;

      const previousScreen = current.screen;
      const startedAt = Date.now();
      const overlayUntil = startedAt + MIN_OVERLAY_MS;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      pushLine("user", outgoing, "input");
      updateCall({
        pending: true,
        streaming: false,
        streamingText: "",
        screen: loadingScreen(),
        dropped: false,
      });

      let partial = "";
      let revealTimer: ReturnType<typeof setTimeout> | null = null;
      let revealed = false;
      const result: { screen: UssdScreen | null; state: Phase | null; model: string | null } = {
        screen: null,
        state: null,
        model: null,
      };
      const reveal = () => {
        if (revealed) return;
        revealed = true;
        updateCall({ pending: false, streaming: true });
      };
      const clearReveal = () => {
        if (revealTimer) clearTimeout(revealTimer);
        revealTimer = null;
      };
      const waitForOverlay = async () => {
        const wait = overlayUntil - Date.now();
        if (wait > 0) await sleep(wait);
      };

      try {
        const response = await fetch("/api/ussd", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify({ action: "input", sessionId: current.sessionId, input: outgoing }),
          signal: controller.signal,
        });
        const contentType = response.headers.get("content-type") ?? "";

        if (response.ok && contentType.includes("text/event-stream") && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let finished = false;
          while (!finished) {
            const chunk = await reader.read();
            if (chunk.done) break;
            buffer += decoder.decode(chunk.value, { stream: true });
            let boundary = buffer.indexOf("\n\n");
            while (boundary >= 0) {
              const frame = buffer.slice(0, boundary);
              buffer = buffer.slice(boundary + 2);
              boundary = buffer.indexOf("\n\n");
              const parsed = parseFrame(frame);
              if (!parsed) continue;
              if (parsed.event === "delta") {
                const delta = (parsed.data as { text?: string }).text ?? "";
                partial += delta;
                updateCall({ streamingText: partial });
                if (!revealed) {
                  const wait = overlayUntil - Date.now();
                  if (wait <= 0) reveal();
                  else if (!revealTimer) revealTimer = setTimeout(reveal, wait);
                }
              } else if (parsed.event === "done") {
                const data = parsed.data as Extract<UssdStreamEvent, { event: "done" }>["data"];
                result.screen = data.screen;
                result.state = data.state;
                result.model = data.model;
                finished = true;
                break;
              } else if (parsed.event === "error") {
                const data = parsed.data as Extract<UssdStreamEvent, { event: "error" }>["data"];
                result.screen = data.screen;
                result.state = data.state;
                finished = true;
                break;
              }
            }
          }
          clearReveal();
          if (controller.signal.aborted) return;
          if (result.screen) {
            const finalScreen = result.screen;
            updateCall({
              pending: false,
              streaming: false,
              streamingText: "",
              screen: finalScreen,
              model: result.model ?? callRef.current.model,
              expired: isTerminalState(result.state),
              dropped: false,
            });
            pushLine("bot", screenText(finalScreen), finalScreen.kind);
            scheduleRecents();
          } else if (partial.trim()) {
            showDropped(partial, outgoing);
          } else {
            await waitForOverlay();
            if (controller.signal.aborted) return;
            showDropped("", outgoing);
          }
          return;
        }

        // A server error may not be JSON; that is a failed turn, not a lost network
        const data = (await response.json().catch(() => null)) as UssdJsonResponse | null;
        await waitForOverlay();
        if (controller.signal.aborted) return;
        // Without a screen there is nothing to show, so offer a retry
        if (!data?.screen) {
          showDropped("", outgoing);
          return;
        }
        if (data.busy) {
          // Server is still finishing a retried turn: keep the local screen.
          updateCall({ pending: false, screen: previousScreen });
          return;
        }
        const nextExpired = isTerminalState(data.state);
        updateCall({
          pending: false,
          streaming: false,
          streamingText: "",
          screen: data.screen,
          sessionId: data.sessionId ?? callRef.current.sessionId,
          expiresAt: data.expiresAt ? Date.parse(data.expiresAt) : callRef.current.expiresAt,
          demo: data.demo,
          model: data.model ?? callRef.current.model,
          expired: nextExpired,
          dropped: false,
        });
        pushLine("bot", screenText(data.screen), data.screen.kind);
        scheduleRecents();
      } catch {
        if (controller.signal.aborted) return;
        clearReveal();
        if (partial.trim()) {
          showDropped(partial, outgoing);
          return;
        }
        const offline = offlineScreen();
        updateCall({
          pending: false,
          streaming: false,
          streamingText: "",
          screen: offline,
          networkDown: true,
          dropped: false,
        });
        pushLine("bot", screenText(offline), "error");
      }
    },
    [ok, pushLine, scheduleRecents, sendOffline, showDropped, startOfflineDemo, updateCall],
  );

  /* ---------------------------------------------------------------- */
  /* Recents detail                                                    */
  /* ---------------------------------------------------------------- */

  const openSession = useCallback(async (id: string) => {
    const request = ++detailRequestRef.current;
    setDetail(null);
    setDetailLoading(true);
    const local = getLocalDetail(id, config.historyTtlDays);
    // Offline-demo calls only exist locally, so open them without a pointless server round-trip.
    if (id.startsWith("local-") && local) {
      setDetail(local);
      setDetailLoading(false);
      return;
    }
    try {
      const response = await fetch(`/api/sessions/${id}`, { cache: "no-store" });
      if (response.ok) {
        const data = (await response.json()) as { ok: boolean } & SessionDetail;
        // Drop a reply the user has since closed or replaced with another call
        if (request !== detailRequestRef.current) return;
        if (data.ok) {
          setDetail(data);
          setDetailLoading(false);
          return;
        }
      }
    } catch {
      // Offline: fall through to the locally mirrored copy.
    }
    if (request !== detailRequestRef.current) return;
    // Serverless demo stores are ephemeral and offline calls have no server copy, so use local history.
    if (local) setDetail(local);
    setDetailLoading(false);
  }, [config.historyTtlDays]);

  const clearRecents = useCallback(async () => {
    // A refresh already queued would bring the old list back
    if (recentsTimerRef.current) clearTimeout(recentsTimerRef.current);
    clearLocalSessions();
    setRecents([]);
    // Remember the clear until the server confirms it, so an offline clear still happens later
    setClearPending(true);
    if (await deleteServerHistory()) setClearPending(false);
  }, []);

  const activeMenu = call.screen?.menu ?? null;
  const activeStep = call.screen?.step ?? null;

  return useMemo(
    () => ({
      call,
      dialed,
      setDialed,
      pressKey,
      backspace,
      dial,
      send,
      cancel,
      ok,
      muted,
      toggleMute,
      recents,
      detail,
      detailLoading,
      openSession,
      closeDetail,
      clearRecents,
      liveLines,
      secondsLeft,
      activeMenu,
      activeStep,
      endedScreen,
    }),
    [
      activeMenu,
      activeStep,
      backspace,
      call,
      cancel,
      clearRecents,
      closeDetail,
      detail,
      detailLoading,
      dial,
      dialed,
      liveLines,
      muted,
      ok,
      openSession,
      pressKey,
      recents,
      secondsLeft,
      send,
      setDialed,
      toggleMute,
    ],
  );
}

export type UssdController = ReturnType<typeof useUssd>;
