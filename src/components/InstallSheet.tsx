"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { useModalFocus } from "@/hooks/useModalFocus";
import { CloseIcon, InstallIcon } from "./icons";

export type InstallSheetProps = {
  open: boolean;
  onClose: () => void;
  /** True when the browser exposed a native install prompt. */
  canPrompt?: boolean;
  onInstall?: () => Promise<boolean> | void;
  installed?: boolean;
  /** Renders the sheet card in place (design gallery) instead of as a modal overlay. */
  inline?: boolean;
};

type Platform = "ios" | "android" | "desktop";

const STEPS: Record<Platform, string[]> = {
  ios: [
    "Open this page in Safari.",
    "Tap the Share button, then Add to Home Screen.",
    "Tap Add and open PhoneBot from your home screen.",
  ],
  android: [
    "Open the browser menu (three dots).",
    "Choose Install app or Add to Home screen.",
    "Confirm and open PhoneBot from your home screen.",
  ],
  desktop: [
    "Look for the install icon in the address bar, or open the browser menu.",
    "Choose Install PhoneBot or Apps, then Install this site as an app.",
    "Launch PhoneBot from your dock, taskbar or app list.",
  ],
};

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

function getClientPlatform(): Platform {
  try {
    return detectPlatform();
  } catch {
    return "desktop";
  }
}

function getServerPlatform(): Platform {
  return "desktop";
}

function subscribePlatform(): () => void {
  return () => {};
}

/** Bottom sheet with install steps; uses the native prompt when the browser offers one. */
export function InstallSheet({
  open,
  onClose,
  canPrompt = false,
  onInstall,
  installed = false,
  inline = false,
}: InstallSheetProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  // Read the platform through an external store so hydration uses the desktop snapshot first.
  const platform = useSyncExternalStore(subscribePlatform, getClientPlatform, getServerPlatform);

  // Trap focus, close on Escape and restore focus to the trigger while the modal sheet is open.
  const sheetRef = useModalFocus<HTMLDivElement>(open && !inline, {
    initialFocus: closeRef,
    onEscape: onClose,
  });

  // Lock body scroll while the modal sheet is open.
  useEffect(() => {
    if (!open || inline) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, inline]);

  if (!open) return null;

  const card = (
    <div
      ref={sheetRef}
      className="sheet"
      role="dialog"
      aria-modal={inline ? undefined : true}
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <div className="sheet-head">
        <h2 className="sheet-title" id={titleId}>
          {installed ? "PhoneBot is installed" : "Install PhoneBot"}
        </h2>
        <button
          ref={closeRef}
          type="button"
          className="btn btn-ghost btn-sm btn-icon"
          aria-label="Close install steps"
          onClick={onClose}
        >
          <CloseIcon size="md" />
        </button>
      </div>

      {installed ? (
        <p className="sheet-text">
          PhoneBot is already on this device. Open it from your home screen or app list to get the
          full-screen call experience.
        </p>
      ) : (
        <>
          <p className="sheet-text">
            Add PhoneBot to your home screen for a full-screen, app-like call experience with
            offline support.
          </p>
          <ol className="sheet-steps">
            {STEPS[platform].map((step) => (
              <li key={step} className="sheet-step">
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      <div className="sheet-foot">
        {installed ? (
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Not now
            </button>
            {canPrompt && onInstall ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  void Promise.resolve(onInstall()).then((accepted) => {
                    if (accepted !== false) onClose();
                  });
                }}
              >
                <InstallIcon size="sm" />
                Install app
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );

  if (inline) return card;

  return (
    <div
      className="sheet-backdrop"
      data-testid="install-sheet"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {card}
    </div>
  );
}
