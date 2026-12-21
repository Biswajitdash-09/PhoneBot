# Mute toggle

## 1. Purpose

The mute toggle controls the dialer's DTMF key tones and haptic ticks. It sits beside the call button, persists the preference locally and reflects the setting through icon, label and pressed state.

## 2. Anatomy

1. Ghost icon button sized to the standard touch target.
2. Volume-on icon when tones are enabled, volume-off icon when muted.
3. Accessible name and tooltip that describe the next action.

## 3. Variants and states

- **Sound on**: volume-on icon, `aria-pressed="false"`, label "Mute key tones".
- **Muted**: volume-off icon, `aria-pressed="true"`, label "Unmute key tones".
- **Persisted**: stored in `localStorage` under `pb_muted`; storage failures fall back to sound on.
- **Restored sound**: unmuting plays one short confirmation tone and haptic tick.

## 4. Tokens and sizing

- Button: `.btn-ghost .btn-icon`, at least `--tap-min` 44 square.
- Icon: `--icon-md` 20 in `--color-muted`, ink on hover or focus.
- Focus: standard `--color-focus-ring` ring with `--focus-ring-offset`.
- No custom colours or sizes; state changes are icon and `aria-pressed` only.

## 5. Interaction and accessibility

- Native button with `aria-pressed` and a dynamic `aria-label`; the title attribute mirrors the label for pointer tooltips.
- Clicking or activating with Enter/Space toggles the setting immediately.
- Audio and haptics are wrapped so unsupported browsers or blocked audio contexts fail silently.
- The preference is read after mount to avoid a server/client mismatch.

## 6. Content and copy

- Labels: "Mute key tones" and "Unmute key tones".
- Do not use "Sound" alone; the label names the thing being muted.

## 7. Do and don't

- **Do** keep the icon in sync with the stored preference.
- **Do** keep the control reachable beside the call button on every phone layout.
- **Don't** use a coloured dot or badge to show muted state.
- **Don't** play a tone when the user is muting.
