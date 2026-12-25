"use client";

import { useCallback, useMemo, useState } from "react";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { useOnline } from "@/hooks/useOnline";
import { useServiceWorker } from "@/hooks/useServiceWorker";
import { useUssd, type PublicConfig } from "@/hooks/useUssd";
import { AppContext, type AppContextValue } from "./app-context";
import { InstallSheet } from "./InstallSheet";
import { PhoneFrame } from "./PhoneFrame";
import {
  FaqSection,
  FeaturesSection,
  Footer,
  Hero,
  HowItWorksSection,
  LiveSection,
  RecentsSection,
} from "./sections";
import { StageSide } from "./StageSide";
import { TopBar } from "./TopBar";
import { UpdateToast } from "./UpdateToast";

/** Root client app: owns the USSD call state and lays out the responsive showcase. */
export function PhoneBotApp({ config }: { config: PublicConfig }) {
  const ussd = useUssd(config);
  const online = useOnline();
  const { canPrompt, installed, promptInstall } = useInstallPrompt();
  const { updateReady, applyUpdate, dismissUpdate } = useServiceWorker();
  const [installOpen, setInstallOpen] = useState(false);

  const openInstall = useCallback(() => setInstallOpen(true), []);
  const closeInstall = useCallback(() => setInstallOpen(false), []);

  // Bring the phone back into view on mobile before opening a saved call.
  const openRecent = useCallback(
    (id: string) => {
      document.getElementById("phone")?.scrollIntoView({ behavior: "smooth", block: "start" });
      void ussd.openSession(id);
    },
    [ussd],
  );

  // Run a hero shortcut: dial when idle, return to the main menu, then send each step.
  const runQuickPrompt = useCallback(
    async (steps: string[]) => {
      document.getElementById("phone")?.scrollIntoView({ behavior: "smooth", block: "start" });
      const current = ussd.call;
      // A finished, expired or failed call takes no more input, so close it and dial afresh
      const finished =
        current.status === "open" &&
        (current.screen?.action === "ok" ||
          current.expired ||
          (current.expiresAt !== null && Date.now() >= current.expiresAt));
      if (finished) ussd.ok();
      if (finished || current.status === "idle") {
        await ussd.dial();
      } else if (current.screen?.step !== "main") {
        await ussd.send("9");
      }
      for (const step of steps) {
        await ussd.send(step);
      }
    },
    [ussd],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      config,
      ussd,
      online,
      openInstall,
      canPromptInstall: canPrompt,
      installed,
      promptInstall,
      runQuickPrompt,
      openRecent,
    }),
    [
      canPrompt,
      config,
      installed,
      online,
      openInstall,
      openRecent,
      promptInstall,
      runQuickPrompt,
      ussd,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      <div className="app-root" id="top">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <TopBar />
        <div className="app-layout">
          <PhoneFrame />
          <StageSide />
          <main className="content" id="main">
            <Hero />
            <LiveSection />
            <FeaturesSection />
            <HowItWorksSection />
            <RecentsSection />
            <FaqSection />
            <Footer />
          </main>
        </div>
        <InstallSheet
          open={installOpen}
          onClose={closeInstall}
          canPrompt={canPrompt}
          onInstall={promptInstall}
          installed={installed}
        />
        <UpdateToast open={updateReady} onRefresh={applyUpdate} onDismiss={dismissUpdate} />
      </div>
    </AppContext.Provider>
  );
}
