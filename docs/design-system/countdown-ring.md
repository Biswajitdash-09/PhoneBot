# Countdown ring

## 1. Purpose

The countdown ring shows the remaining time in the fixed 60-second USSD session window. It sits in the dialog header, warns when ten seconds remain and reads "Expired" when the window closes.

## 2. Anatomy

1. Circular SVG track in a subtle palette tone.
2. Progress arc that shrinks clockwise from the top as time passes.
3. Numeric label ("59s") in tabular numerals.
4. Accessible name describing the remaining seconds.

## 3. Variants and states

- **Normal**: primary progress arc on the track.
- **Warning**: at or below `warnAt` (10 seconds by default), the label and arc switch to the warning treatment while keeping text contrast.
- **Expired**: label reads "Expired" and the arc is empty; the ring remains visible beside the expired screen.
- **Hidden**: no ring on loading, ended or when the controller has no expiry yet.

## 4. Tokens and sizing

- Size: `--ring-size` 34 with `--ring-stroke` 3.
- Track: an 18% `--color-border` mix into transparent; progress: `--color-primary`; warning switches the arc to `--color-accent` and the label to weight 700 so it is not colour-only.
- Label: `--text-xs`, weight 600, `.tabular`.
- SVG viewBox and circumference are computed from the same radius constant; progress updates via `stroke-dashoffset`.
- Motion: the arc updates on a 250ms interval; under reduced motion the numeric label still updates without transitions.

## 5. Interaction and accessibility

- The wrapper is `role="img"` with `aria-label="Session expires in N seconds"` or "Session expired"; the SVG is `aria-hidden`.
- The label is visible text and never the only cue; the aria label carries the full sentence.
- The ring is read-only and never intercepts pointer events.
- The value is clamped between 0 and the total, and the total is guarded to at least 1.

## 6. Content and copy

- Visible label: `{seconds}s`, for example "59s"; expired label: "Expired".
- Accessible label: "Session expires in 59 seconds" / "Session expired".
- The warning threshold defaults to 10 seconds and matches the server's 60-second window.

## 7. Do and don't

- **Do** keep the ring aligned with the dialog header baseline.
- **Do** hide the ring when no session timer exists.
- **Don't** show a red warning colour; use the palette and the label.
- **Don't** let the ring keep counting after the session is marked expired.
