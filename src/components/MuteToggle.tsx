"use client";

import { VolumeOffIcon, VolumeOnIcon } from "./icons";

export type MuteToggleProps = {
  muted: boolean;
  onToggle: () => void;
  className?: string;
};

/** Toggles keypad DTMF tones and haptic ticks; the icon and pressed state mirror the setting. */
export function MuteToggle({ muted, onToggle, className }: MuteToggleProps) {
  const label = muted ? "Unmute key tones" : "Mute key tones";
  return (
    <button
      type="button"
      className={["btn btn-ghost btn-icon mute-toggle", className].filter(Boolean).join(" ")}
      aria-pressed={muted}
      aria-label={label}
      title={label}
      data-testid="mute-toggle"
      onClick={onToggle}
    >
      {muted ? <VolumeOffIcon size="md" /> : <VolumeOnIcon size="md" />}
    </button>
  );
}
