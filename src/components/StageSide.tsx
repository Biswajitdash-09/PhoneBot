"use client";

import { useApp } from "./app-context";
import { MenuMap } from "./MenuMap";
import { Transcript } from "./Transcript";

/** Tablet-only right column: live transcript and menu map beside the phone. */
export function StageSide() {
  const { ussd } = useApp();
  return (
    <aside className="stage-side" aria-label="Live call panel">
      <div className="stage-side-head">
        <p className="eyebrow">Live call</p>
        <h2 className="stage-side-title">Watch the USSD session</h2>
        <p className="stage-side-lead">
          Every screen, streamed word and menu step appears here while you use the phone.
        </p>
      </div>
      <Transcript items={ussd.liveLines} live={ussd.call.status === "open"} />
      <div className="card side-card">
        <div className="side-card-head">
          <h2 className="side-card-title">Menu map</h2>
        </div>
        <MenuMap activeMenu={ussd.activeMenu} activeStep={ussd.activeStep} />
      </div>
    </aside>
  );
}
