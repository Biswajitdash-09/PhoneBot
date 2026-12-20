"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Tracks service worker updates announced by ServiceWorkerRegister and applies
 * a waiting worker on request (the page reloads once it takes control).
 */
export function useServiceWorker() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const onUpdate = () => setUpdateReady(true);
    window.addEventListener("pb:sw-update", onUpdate);
    return () => window.removeEventListener("pb:sw-update", onUpdate);
  }, []);

  const applyUpdate = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      const waiting = registration?.waiting;
      if (!waiting) {
        window.location.reload();
        return;
      }
      let reloaded = false;
      const reload = () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener("controllerchange", reload, { once: true });
      waiting.postMessage({ type: "SKIP_WAITING" });
      // Safety net in case controllerchange never fires on this browser.
      window.setTimeout(reload, 1500);
    } catch {
      window.location.reload();
    }
  }, []);

  const dismissUpdate = useCallback(() => setUpdateReady(false), []);

  return { updateReady, applyUpdate, dismissUpdate };
}
