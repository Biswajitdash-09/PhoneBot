"use client";

import { useEffect, useState } from "react";
import { formatTimeOfDay } from "@/lib/client/format";
import { useApp } from "./app-context";
import { Dialer } from "./Dialer";
import { HistoryOverlay } from "./HistoryOverlay";
import { UssdDialog } from "./UssdDialog";
import { BatteryIcon, SignalIcon, WifiIcon } from "./icons";

/** The phone: status bar, dialer, USSD call layer, history overlay and home indicator. */
export function PhoneFrame() {
  const { ussd, config } = useApp();
  const { call } = ussd;
  const [clock, setClock] = useState("9:41");

  // Keep the status-bar clock in sync without causing a hydration mismatch.
  useEffect(() => {
    const tick = () => setClock(formatTimeOfDay(Date.now()) || "9:41");
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const open = call.status !== "idle" && call.screen !== null;

  return (
    <div className="phone-dock" id="phone" data-testid="phone">
      <div className="phone-frame">
        <div className="phone-screen">
          <div className="status-bar" aria-hidden="true">
            <span className="status-time tabular">{clock}</span>
            <span className="status-icons">
              <SignalIcon size="xs" />
              <WifiIcon size="xs" />
              <BatteryIcon size="sm" />
            </span>
          </div>

          <div className="phone-body">
            <Dialer
              dialed={ussd.dialed}
              onDialedChange={ussd.setDialed}
              onKey={ussd.pressKey}
              onBackspace={ussd.backspace}
              onCall={() => {
                void ussd.dial();
              }}
              muted={ussd.muted}
              onToggleMute={ussd.toggleMute}
              recents={ussd.recents}
              onOpenRecent={ussd.openSession}
              demoMode={config.demoMode || call.demo}
              calling={call.status === "dialing"}
            />

            {open && call.screen ? (
              <div className="call-layer" data-testid="call-layer">
                <UssdDialog
                  screen={call.screen}
                  pending={call.pending || call.status === "dialing"}
                  streaming={call.streaming}
                  streamingText={call.streamingText}
                  secondsLeft={ussd.secondsLeft}
                  totalSeconds={config.sessionTtlSeconds}
                  expired={call.expired}
                  onSubmit={(input) => {
                    void ussd.send(input);
                  }}
                  onCancel={ussd.cancel}
                />
              </div>
            ) : null}

            <HistoryOverlay />
            <span className="home-indicator" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
