"use client";

import Link from "next/link";
import { useApp } from "./app-context";
import { InstallIcon, PhoneIcon } from "./icons";

const NAV = [
  { href: "#phone", label: "Try it" },
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#recents", label: "Recents" },
  { href: "#faq", label: "FAQ" },
];

/** Desktop/tablet top bar with section links, demo badge and install button. */
export function TopBar() {
  const { config, openInstall, installed } = useApp();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="#top" aria-label="PhoneBot home">
          <span className="brand-mark" aria-hidden="true">
            <PhoneIcon size="sm" />
          </span>
          PhoneBot
        </a>

        <nav className="topbar-nav" aria-label="Page sections">
          {NAV.map((item) => (
            <a key={item.href} className="topbar-link" href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="topbar-actions">
          {config.demoMode ? (
            <span className="badge" title="No OpenRouter key configured: sample answers are used">
              <span className="badge-dot" aria-hidden="true" />
              Demo mode
            </span>
          ) : null}
          <Link className="btn btn-ghost btn-sm" href="/account">
            Account
          </Link>
          <button type="button" className="btn btn-secondary btn-sm" onClick={openInstall}>
            <InstallIcon size="sm" />
            {installed ? "Installed" : "Install"}
          </button>
        </div>
      </div>
    </header>
  );
}
