"use client";

import { formatRelativeTime, sessionStateLabel } from "@/lib/client/format";
import type { SessionSummary } from "@/lib/ussd/types";
import { Keypad } from "./Keypad";
import { MuteToggle } from "./MuteToggle";
import { BackspaceIcon, MessageIcon, PhoneIcon } from "./icons";

export type DialerProps = {
  dialed: string;
  onDialedChange: (value: string) => void;
  onKey: (key: string) => void;
  onBackspace: () => void;
  onCall: () => void;
  muted: boolean;
  onToggleMute: () => void;
  recents: SessionSummary[];
  onOpenRecent: (id: string) => void;
  demoMode?: boolean;
  calling?: boolean;
};

/** Idle phone face: USSD code field, keypad, blue call button, mute and recent calls. */
export function Dialer({
  dialed,
  onDialedChange,
  onKey,
  onBackspace,
  onCall,
  muted,
  onToggleMute,
  recents,
  onOpenRecent,
  demoMode = false,
  calling = false,
}: DialerProps) {
  const shown = recents.slice(0, 3);
  return (
    <div className="dialer" data-testid="dialer">
      <div className="dialer-head">
        <div className="dialer-top">
          <span className="dialer-label">
            <PhoneIcon size="xs" />
            USSD call
          </span>
          {demoMode ? <span className="badge badge-accent">Demo</span> : null}
        </div>
        <p className="dialer-sub">Type a code or use the keypad, then press call.</p>
      </div>

      <div className="dialer-field">
        <label className="sr-only" htmlFor="dialer-number">
          USSD code
        </label>
        <input
          id="dialer-number"
          className="dialer-number"
          type="text"
          inputMode="tel"
          value={dialed}
          placeholder="*123#"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-label="USSD code"
          onChange={(event) => onDialedChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onCall();
            }
          }}
        />
        {dialed ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon dialer-backspace"
            aria-label="Delete last digit"
            onClick={onBackspace}
          >
            <BackspaceIcon size="md" />
          </button>
        ) : null}
      </div>

      <Keypad onKey={onKey} />

      <div className="dial-actions">
        <button
          type="button"
          className="call-btn"
          aria-label="Call USSD code"
          data-testid="call-button"
          disabled={!dialed.trim()}
          aria-busy={calling || undefined}
          onClick={onCall}
        >
          <PhoneIcon size="lg" />
        </button>
        <div className="dial-actions-side">
          <MuteToggle muted={muted} onToggle={onToggleMute} />
        </div>
      </div>

      <div className="recents-mini">
        <h2 className="recents-mini-title">Recents</h2>
        {shown.length === 0 ? (
          <p className="recents-empty">Your calls will show up here after you dial.</p>
        ) : (
          shown.map((session) => (
            <button
              key={session.id}
              type="button"
              className="recent-row"
              onClick={() => onOpenRecent(session.id)}
            >
              <span className="recent-icon" aria-hidden="true">
                <MessageIcon size="sm" />
              </span>
              <span className="recent-text">
                <span className="recent-title">{session.title}</span>
                <span className="recent-preview">{session.preview}</span>
              </span>
              <span className="recent-meta">
                <span>{formatRelativeTime(session.createdAt)}</span>
                <span className="recent-state">{sessionStateLabel(session.state, session.expired)}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
