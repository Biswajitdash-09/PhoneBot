"use client";

import { createContext, useContext } from "react";
import type { PublicConfig, UssdController } from "@/hooks/useUssd";

/** Everything the showcase sections, phone and sheets share from the app root. */
export type AppContextValue = {
  config: PublicConfig;
  ussd: UssdController;
  online: boolean;
  openInstall: () => void;
  canPromptInstall: boolean;
  installed: boolean;
  promptInstall: () => Promise<boolean>;
  /** Dial (when idle), return to the main menu and send each step, used by the hero shortcuts. */
  runQuickPrompt: (steps: string[]) => Promise<void>;
  /** Open a saved session detail inside the phone and bring the phone into view. */
  openRecent: (id: string) => void;
};

export const AppContext = createContext<AppContextValue | null>(null);

/** Access the shared PhoneBot app state; throws when used outside the provider. */
export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside PhoneBotApp");
  return value;
}
