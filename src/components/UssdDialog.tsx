"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { sanitizeForUssd } from "@/lib/ussd/text";
import type { UssdScreen } from "@/lib/ussd/types";
import { useModalFocus } from "@/hooks/useModalFocus";
import { CountdownRing } from "./CountdownRing";
import { AlertIcon, CheckIcon } from "./icons";

export type UssdDialogProps = {
  screen: UssdScreen;
  /** Waiting for the first server event: shows the "USSD code running…" overlay. */
  pending?: boolean;
  /** Tokens are arriving: shows the live text with a caret. */
  streaming?: boolean;
  streamingText?: string;
  /** Seconds left in the 60s session window, or null to hide the ring. */
  secondsLeft?: number | null;
  totalSeconds?: number;
  expired?: boolean;
  /** Locks inputs while a turn is in flight. */
  busy?: boolean;
  /** Design gallery previews disable autofocus and entry animations. */
  preview?: boolean;
  onSubmit: (input: string) => void;
  onCancel: () => void;
};

function metaLabelFor(screen: UssdScreen): string | null {
  if (screen.kind === "result") return screen.status === "success" ? "Correct" : "Not quite";
  if (screen.kind === "error") return "Error";
  return null;
}

/** The light USSD dialog card: text, tappable option rows, input and SEND/CANCEL or OK. */
export function UssdDialog({
  screen,
  pending = false,
  streaming = false,
  streamingText = "",
  secondsLeft = null,
  totalSeconds = 60,
  expired = false,
  busy = false,
  preview = false,
  onSubmit,
  onCancel,
}: UssdDialogProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  // Trap Tab inside the live dialog; gallery previews are static so they skip the trap.
  const dialogRef = useModalFocus<HTMLElement>(!preview);
  // Draft reply and highlighted row are tagged with their screen, so a new screen starts empty without an effect.
  const [draft, setDraft] = useState<{ screen: UssdScreen; value: string; selected: string | null }>({
    screen,
    value: "",
    selected: null,
  });
  const value = draft.screen === screen ? draft.value : "";
  const selected = draft.screen === screen ? draft.selected : null;

  // Streaming takes over the body once the overlay minimum has passed, even while the old screen is still "loading".
  const isLoading = screen.kind === "loading" ? !streaming : pending && !streaming;
  const showStreaming = !isLoading && streaming;
  const showRing =
    secondsLeft !== null && screen.kind !== "loading" && screen.kind !== "expired" && screen.kind !== "ended";
  const showInput = !isLoading && !showStreaming && (screen.input !== null || screen.options.length > 0);
  const inputConfig =
    screen.input ?? { type: "numeric" as const, placeholder: "Enter option", maxLength: 6 };
  const isOk = screen.action === "ok";
  const canCancel = !isOk;
  const metaLabel = showStreaming ? null : metaLabelFor(screen);
  const cleanStream = sanitizeForUssd(streamingText);

  // On desktop pointers, focus the reply box when a screen asks for input.
  useEffect(() => {
    if (preview || !showInput) return;
    if (typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    inputRef.current?.focus({ preventScroll: true });
  }, [screen, showInput, preview]);

  const select = (key: string) => {
    if (busy) return;
    setDraft({ screen, value: key, selected: key });
  };

  const submit = (raw: string) => {
    if (busy) return;
    const text = raw.trim();
    if (!text && !isOk) return;
    setDraft({ screen, value: "", selected: null });
    onSubmit(text);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && canCancel && !busy) {
      event.preventDefault();
      onCancel();
    }
  };

  return (
    <section
      ref={dialogRef}
      className="ussd-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="PhoneBot USSD session"
      tabIndex={-1}
      data-kind={screen.kind}
      data-step={screen.step}
      onKeyDown={handleKeyDown}
    >
      <header className="ussd-head">
        <span className="ussd-brand">
          <span className="ussd-brand-dot" aria-hidden="true" />
          PhoneBot
        </span>
        {showRing ? (
          <CountdownRing secondsLeft={secondsLeft ?? 0} total={totalSeconds} expired={expired} />
        ) : null}
      </header>

      <div className="ussd-body">
        <span className="sr-only" role="status">
          {isLoading ? "USSD code running" : showStreaming ? "PhoneBot is replying" : ""}
        </span>

        {isLoading ? (
          <div className="ussd-loading" data-testid="ussd-loading">
            <span className="spinner" aria-hidden="true" />
            <p className="ussd-loading-text">{screen.text || "USSD code running…"}</p>
          </div>
        ) : showStreaming ? (
          <>
            <div className="ussd-status">
              <span className="spinner spinner-sm" aria-hidden="true" />
              PhoneBot is replying
            </div>
            <p className="ussd-text" data-testid="ussd-stream">
              {cleanStream}
              <span className="ussd-caret" aria-hidden="true" />
            </p>
          </>
        ) : (
          <>
            <p className="ussd-text" data-testid="ussd-text">
              {screen.text}
            </p>

            {screen.choices && screen.choices.length > 0 ? (
              <div className="ussd-options" role="group" aria-label="Answer choices">
                {screen.choices.map((choice) => (
                  <button
                    key={choice.key}
                    type="button"
                    className="ussd-option"
                    aria-pressed={selected === choice.key}
                    disabled={busy}
                    onClick={() => select(choice.key)}
                  >
                    <span className="ussd-option-key">{choice.key})</span>
                    <span className="ussd-option-label">{choice.label}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {screen.options.length > 0 ? (
              <div className="ussd-options" role="group" aria-label="Options">
                {screen.options.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    className="ussd-option"
                    aria-pressed={selected === option.key}
                    disabled={busy}
                    onClick={() => select(option.key)}
                  >
                    <span className="ussd-option-key">{option.key}.</span>
                    <span className="ussd-option-label">{option.label}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {screen.footer ? <p className="ussd-footer">{screen.footer}</p> : null}

            {metaLabel || screen.pagination ? (
              <div className="ussd-meta">
                {metaLabel ? (
                  <span className="ussd-meta-label">
                    {screen.kind === "result" && screen.status === "success" ? (
                      <CheckIcon size="xs" />
                    ) : (
                      <AlertIcon size="xs" />
                    )}
                    {metaLabel}
                  </span>
                ) : (
                  <span />
                )}
                {screen.pagination ? (
                  <span className="tabular">
                    Page {screen.pagination.index} of {screen.pagination.total}
                  </span>
                ) : null}
              </div>
            ) : null}

            {showInput ? (
              <div className="ussd-input-row">
                <label className="sr-only" htmlFor={inputId}>
                  {inputConfig.placeholder ?? "Type your reply"}
                </label>
                <input
                  ref={inputRef}
                  id={inputId}
                  className="ussd-input"
                  type="text"
                  inputMode={inputConfig.type === "numeric" ? "numeric" : "text"}
                  pattern={inputConfig.type === "numeric" ? "[0-9]*" : undefined}
                  value={value}
                  maxLength={inputConfig.maxLength}
                  placeholder={inputConfig.placeholder ?? "Type your reply"}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="send"
                  disabled={busy}
                  onChange={(event) => {
                    setDraft({
                      screen,
                      value: event.target.value.slice(0, inputConfig.maxLength),
                      selected: null,
                    });
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      submit(value);
                    }
                  }}
                />
              </div>
            ) : null}
          </>
        )}
      </div>

      {isLoading ? null : showStreaming ? (
        <div className="ussd-actions ussd-actions-quiet">
          <span className="ussd-actions-note">Receiving reply…</span>
        </div>
      ) : (
        <footer className="ussd-actions">
          {canCancel ? (
            <button
              type="button"
              className="ussd-btn ussd-btn-cancel"
              disabled={busy}
              onClick={onCancel}
            >
              Cancel
            </button>
          ) : null}
          {isOk ? (
            <button
              type="button"
              className="ussd-btn ussd-btn-ok"
              disabled={busy}
              onClick={() => submit(value)}
            >
              OK
            </button>
          ) : (
            <button
              type="button"
              className="ussd-btn ussd-btn-send"
              disabled={busy || value.trim().length === 0}
              onClick={() => submit(value)}
            >
              Send
            </button>
          )}
        </footer>
      )}
    </section>
  );
}
