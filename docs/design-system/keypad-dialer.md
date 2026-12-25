# Keypad and dialer

## 1. Purpose

The dialer is the phone's idle screen. It shows the USSD code, a 3-by-4 DTMF keypad, a mute toggle, the call button and the local Recents list. It appears inside the device frame on tablet and desktop and as the full-screen phone on mobile.

## 2. Anatomy

1. Top row: phone icon, "USSD CALL" eyebrow and the Demo badge when applicable.
2. Helper line: "Type a code or use the keypad, then press call."
3. Number display: the dialed code with a backspace icon button.
4. Keypad: digits 1–9, `*`, `0`, `#` with letter groups on 2–9 and a small `+` hint on 0.
5. Call row: primary call button and the mute toggle.
6. Divider and Recents list with an empty state.

## 3. Variants and states

- **Idle**: call button is blue with a white phone icon; the code defaults to the configured USSD code.
- **Dialing**: call button shows a busy state (`aria-busy`), stays focusable, and the dialog's loading overlay opens; duplicate taps are ignored.
- **On call**: the call layer covers the dialer with a dimmed, blurred backdrop; the dialer stays mounted underneath.
- **Recents empty**: helper text explains that calls will appear after dialing.
- **Recents populated**: up to the most recent sessions, each a tappable row.
- **Muted**: the mute toggle switches icon and `aria-pressed`.
- **Demo mode**: a small purple-outlined "Demo" badge sits beside the eyebrow.

## 4. Tokens and sizing

- Keypad keys: `--key-size` 60 round targets, `--key-gap` 10, digit `--text-xl`, letter group `--text-xs` in muted.
- Call button: `--call-size` 64, `--color-primary` fill, white icon, `--shadow-xl`.
- Mute toggle: ghost icon button at least `--tap-min` 44; icon `--icon-md`.
- Code display: `--text-2xl` with `.tabular` and `letter-spacing` from the token scale.
- Phone geometry: `--phone-width` 390 and `--phone-height` 844; bezel `--phone-bezel` 10; inner radius `--phone-radius-inner` 38.
- Mobile removes the bezel and radius so the phone fills the viewport edge to edge.

## 5. Interaction and accessibility

- Every key is a real button with an accessible name (`1`, `*`, `0`, `#`, letter groups are decorative).
- Keys play a short DTMF tone and a haptic tick unless muted; both are best-effort and fail silently when unsupported.
- The code display is an editable text input filtered to digits, `*`, `#` and `+`, capped at 24 characters.
- The backspace control has `aria-label="Backspace"` and removes the last character.
- The call button is labelled "Call", is disabled only when the code is empty, and exposes `aria-busy` while dialing so focus can return to it when the dialog closes.
- The mute toggle exposes `aria-pressed` and switches its label between "Mute key tones" and "Unmute key tones".
- Recents rows are buttons with the call title and preview; they scroll the phone into view before opening the history overlay.

## 6. Content and copy

- The helper line is sentence case and ends with a period.
- Recents empty state: "Your calls will show up here after you dial."
- Titles in Recents come from the first free-text user message, truncated at a word boundary.
- Keep keypad letters uppercase and compact: ABC, DEF, GHI, JKL, MNO, PQRS, TUV, WXYZ.

## 7. Do and don't

- **Do** keep the default USSD code visible so the call can be placed with one tap.
- **Do** keep keys at least 44 units square and spaced for thumbs.
- **Don't** auto-dial when the code is edited.
- **Don't** use the accent purple as a keypad key colour or as text on the light dialog.
- **Don't** add a fake OS home screen or app grid around the dialer.
