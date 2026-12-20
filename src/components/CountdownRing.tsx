import type { CSSProperties } from "react";

const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export type CountdownRingProps = {
  /** Whole seconds still available (clamped to 0..total). */
  secondsLeft: number;
  /** Full session window in seconds (60 by default). */
  total: number;
  /** True once the window closed; switches the label to "Expired". */
  expired?: boolean;
  /** Below or equal to this many seconds the ring switches to the warning tone. */
  warnAt?: number;
  /** Optional caption override for screen readers. */
  label?: string;
};

/** Circular session countdown shown in the USSD dialog header. */
export function CountdownRing({
  secondsLeft,
  total,
  expired = false,
  warnAt = 10,
  label,
}: CountdownRingProps) {
  const safeTotal = Math.max(1, total);
  const clamped = Math.max(0, Math.min(safeTotal, secondsLeft));
  const fraction = clamped / safeTotal;
  const offset = CIRCUMFERENCE * (1 - fraction);
  const warn = clamped <= warnAt;
  const classes = [
    "countdown",
    warn ? "countdown-warn" : "",
    expired || clamped === 0 ? "countdown-expired" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const text = expired || clamped === 0 ? "Expired" : `${clamped}s`;
  const aria = label ?? (expired ? "Session expired" : `Session expires in ${clamped} seconds`);

  return (
    <span className={classes} role="img" aria-label={aria} title={aria}>
      <svg className="countdown-ring" viewBox="0 0 34 34" aria-hidden="true" focusable="false">
        <circle className="countdown-track" cx="17" cy="17" r={RADIUS} fill="none" strokeWidth="3" />
        <circle
          className="countdown-progress"
          cx="17"
          cy="17"
          r={RADIUS}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform="rotate(-90 17 17)"
          style={{ "--ring-circumference": CIRCUMFERENCE } as CSSProperties}
        />
      </svg>
      <span className="countdown-label tabular">{text}</span>
    </span>
  );
}
