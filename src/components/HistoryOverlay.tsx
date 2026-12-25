"use client";

import { useRef } from "react";
import { formatRelativeTime, sessionStateLabel } from "@/lib/client/format";
import { useModalFocus } from "@/hooks/useModalFocus";
import { useApp } from "./app-context";
import { ArrowLeftIcon } from "./icons";

/** Saved-call viewer that slides over the phone screen when a recent call is opened. */
export function HistoryOverlay() {
  const { ussd } = useApp();
  const { detail, detailLoading, closeDetail } = ussd;
  const open = Boolean(detail || detailLoading);
  const backRef = useRef<HTMLButtonElement | null>(null);
  // Trap focus inside the overlay and let Escape dismiss it, matching the documented dialog behavior.
  const layerRef = useModalFocus<HTMLDivElement>(open, {
    initialFocus: backRef,
    onEscape: closeDetail,
  });
  if (!open) return null;

  return (
    <div
      ref={layerRef}
      className="history-layer"
      role="dialog"
      aria-modal="true"
      aria-label="Call details"
      tabIndex={-1}
      data-testid="history-overlay"
    >
      <header className="history-head">
        <button
          ref={backRef}
          type="button"
          className="btn btn-ghost btn-sm btn-icon"
          aria-label="Back to dialer"
          onClick={closeDetail}
        >
          <ArrowLeftIcon size="md" />
        </button>
        <h2 className="history-title">{detail?.session.title ?? "Call details"}</h2>
      </header>

      {detailLoading || !detail ? (
        <p className="history-empty">Loading call…</p>
      ) : (
        <>
          <div className="history-summary">
            <p className="history-summary-title">{detail.session.title}</p>
            <p className="history-summary-meta">
              {sessionStateLabel(detail.session.state, detail.session.expired)} ·{" "}
              {formatRelativeTime(detail.session.createdAt)} ·{" "}
              {detail.session.demo ? "Demo answer" : (detail.session.model ?? "PhoneBot")}
            </p>
          </div>

          <div className="history-list" role="log" aria-label="Saved call transcript">
            {detail.messages.length === 0 ? (
              <p className="history-empty">No messages were saved for this call.</p>
            ) : (
              detail.messages.map((message) => (
                <div
                  key={message.id}
                  className={`line ${message.role === "user" ? "line-user" : "line-bot"}`}
                >
                  <span className="line-avatar" aria-hidden="true">
                    {message.role === "user" ? "Me" : "PB"}
                  </span>
                  <div className="line-body">
                    <span className="line-role">
                      {message.role === "user" ? "You" : "PhoneBot"}
                    </span>
                    <p className="line-text">{message.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      <div className="history-foot">
        <button type="button" className="btn btn-secondary" onClick={closeDetail}>
          Close
        </button>
      </div>
    </div>
  );
}
