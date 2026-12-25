"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "textarea:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

// Open modals, newest last, so only the top one handles keys when two overlap
const openModals: HTMLElement[] = [];

type ModalFocusOptions = {
  /** Element to focus when the modal opens; defaults to the container itself. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Called when Escape is pressed while the modal is open. */
  onEscape?: () => void;
};

/**
 * Keeps keyboard focus inside an open modal: focuses it on open, cycles Tab and
 * Shift+Tab within its controls, handles Escape and restores focus on close.
 */
export function useModalFocus<T extends HTMLElement>(
  active: boolean,
  options: ModalFocusOptions = {},
): RefObject<T | null> {
  const containerRef = useRef<T | null>(null);
  // Keep the latest callbacks in a ref so focus handling does not restart on every render.
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Focus the requested control, or the container itself, so focus never stays behind the modal.
    (optionsRef.current.initialFocus?.current ?? container).focus({ preventScroll: true });

    const focusable = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (node) => node.tabIndex !== -1 && node.getClientRects().length > 0,
      );

    openModals.push(container);
    const onKeyDown = (event: KeyboardEvent) => {
      // A modal covered by another one must not pull focus back to itself
      if (openModals[openModals.length - 1] !== container) return;
      if (event.key === "Escape") {
        optionsRef.current.onEscape?.();
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = focusable();
      if (nodes.length === 0) {
        event.preventDefault();
        container.focus({ preventScroll: true });
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const current = document.activeElement;
      const inside = current instanceof Node && container.contains(current);
      if (event.shiftKey) {
        if (!inside || current === first || current === container) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || current === last || current === container) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      openModals.splice(openModals.lastIndexOf(container), 1);
      // Return focus to the trigger that opened the modal when it is still on the page.
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [active]);

  return containerRef;
}
