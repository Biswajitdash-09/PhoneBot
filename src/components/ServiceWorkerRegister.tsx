"use client";

import { useEffect } from "react";

/**
 * Registers the PWA service worker in production builds. Updates are surfaced
 * by the shared update hook so the UI can offer a one-tap refresh.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    let cancelled = false;

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        if (cancelled) return;
        // Tell the update toast hook that a waiting worker exists.
        // Without a controller this is the first install, not an update to announce
        if (registration.waiting && navigator.serviceWorker.controller) {
          window.dispatchEvent(new CustomEvent("pb:sw-update"));
        }
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent("pb:sw-update"));
            }
          });
        });
      } catch (error) {
        console.warn("[phonebot] service worker registration failed:", error);
      }
    };

    void register();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
