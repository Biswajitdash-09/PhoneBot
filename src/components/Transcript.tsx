"use client";

import { useEffect, useRef } from "react";
import { MessageIcon } from "./icons";

export type TranscriptItem = {
  id: string;
  role: "user" | "bot";
  text: string;
};

export type TranscriptProps = {
  items: TranscriptItem[];
  /** True while a call is open. */
  live?: boolean;
  className?: string;
  headingLevel?: "h2" | "h3";
};

/** Live call transcript card: every screen and reply of the current call in order. */
export function Transcript({
  items,
  live = false,
  className,
  headingLevel = "h3",
}: TranscriptProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const Heading = headingLevel;

  // Follow the newest line as screens and streamed answers arrive.
  // Watch the last id, not the count, which stops changing once the transcript hits its cap
  const lastId = items[items.length - 1]?.id;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lastId]);

  return (
    <section
      className={["card transcript", className].filter(Boolean).join(" ")}
      aria-label="Live transcript"
      data-testid="transcript"
    >
      <header className="transcript-head">
        <div className="transcript-title-row">
          <MessageIcon size="sm" />
          <Heading className="transcript-title">Live transcript</Heading>
        </div>
        <span className="transcript-live">
          {live ? <span className="transcript-live-dot" aria-hidden="true" /> : null}
          {live ? "On call" : "Idle"}
        </span>
      </header>

      <div
        ref={listRef}
        className="transcript-list"
        role="log"
        aria-live="polite"
        aria-label="Call transcript"
      >
        {items.length === 0 ? (
          <p className="transcript-empty">
            Dial the USSD code to start a call. Every screen and reply appears here as it happens.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={`line ${item.role === "user" ? "line-user" : "line-bot"}`}
            >
              <span className="line-avatar" aria-hidden="true">
                {item.role === "user" ? "Me" : "PB"}
              </span>
              <div className="line-body">
                <span className="line-role">{item.role === "user" ? "You" : "PhoneBot"}</span>
                <p className="line-text">{item.text}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
