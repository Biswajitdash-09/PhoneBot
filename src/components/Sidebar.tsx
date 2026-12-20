"use client";

import { useApp } from "./app-context";
import { MenuMap } from "./MenuMap";
import {
  GridIcon,
  HistoryIcon,
  MessageIcon,
  PhoneIcon,
  SparklesIcon,
} from "./icons";

const NAV = [
  { href: "#phone", label: "Try it", icon: <PhoneIcon size="sm" /> },
  { href: "#features", label: "Features", icon: <SparklesIcon size="sm" /> },
  { href: "#how", label: "How it works", icon: <GridIcon size="sm" /> },
  { href: "#recents", label: "Recents", icon: <HistoryIcon size="sm" /> },
  { href: "#faq", label: "FAQ", icon: <MessageIcon size="sm" /> },
];

/** Desktop-only left sidebar: section navigation, menu map and live call status. */
export function Sidebar() {
  const { ussd, config } = useApp();
  const { call } = ussd;
  const onCall = call.status !== "idle";
  const statusText =
    call.status === "idle"
      ? "Dial the code on the phone to start a call."
      : call.expired
        ? "This session has expired."
        : call.status === "dialing"
          ? "Connecting to PhoneBot…"
          : call.streaming
            ? "Receiving a streamed answer."
            : call.pending
              ? "USSD code running…"
              : `Step: ${call.screen?.step ?? "main"}`;

  return (
    <aside className="sidebar" aria-label="Sidebar">
      <div className="side-group">
        <h2 className="side-heading">Explore</h2>
        <nav aria-label="Showcase sections">
          <ul className="side-nav">
            {NAV.map((item) => (
              <li key={item.href}>
                <a className="side-link" href={item.href}>
                  <span className="side-link-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="card side-card">
        <div className="side-card-head">
          <h2 className="side-card-title">Current call</h2>
          {onCall ? (
            <span className="badge badge-accent">On call</span>
          ) : (
            <span className="badge">Idle</span>
          )}
        </div>
        <p className="side-card-note">{statusText}</p>
        <p className="side-card-note">
          {call.demo || config.demoMode ? "Demo answers" : (call.model ?? "Free OpenRouter models")}
        </p>
      </div>

      <div className="card side-card">
        <div className="side-card-head">
          <h2 className="side-card-title">Menu map</h2>
        </div>
        <MenuMap activeMenu={ussd.activeMenu} activeStep={ussd.activeStep} />
      </div>
    </aside>
  );
}
