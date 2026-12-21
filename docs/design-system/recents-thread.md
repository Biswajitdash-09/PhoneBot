# Recents thread

## 1. Purpose

The Recents thread lists the anonymous device's recent calls on the dialer and in the Recents section. Each row is a tappable summary that opens the saved transcript over the phone.

## 2. Anatomy

1. Title: the first free-text message of the call, or "New call" when the call never left the menus.
2. Preview: the latest screen preview, truncated to one line.
3. Meta: relative time and call state (ended, expired, open) or Demo marker.
4. In the Recents section, a header with "Clear" appears above the list; on the dialer the list follows the keypad divider.

## 3. Variants and states

- **Empty**: "Your calls will show up here after you dial." in a muted card on the page; the dialer shows a single muted line.
- **Populated**: rows with title, preview and meta.
- **Hover / focus**: row surface lifts to `surface-2` with a visible focus ring.
- **Clearing**: Clear is disabled when the list is empty and removes the device's sessions after the API confirms.
- **Detail open**: the history overlay slides over the phone with the full transcript.

## 4. Tokens and sizing

- Row: full width, `--radius-lg`, `--space-3`/`--space-4` padding, `--tap-min` 44 minimum height.
- Title: `--text-sm` or `--text-base` ink with weight 600; preview and meta use muted `--text-xs` or `--text-sm`.
- Colours: card `--color-surface-1`, border `--color-border`, hover `--color-surface-2`.
- Timestamps use relative wording from `formatRelativeTime`; avoid raw dates in the list.

## 5. Interaction and accessibility

- Each row is a button with an accessible name combining title and preview.
- Clicking a row in the page section scrolls the phone into view, then opens the history overlay.
- The history overlay is `role="dialog"`, `aria-modal="true"`, labelled "Call details"; Escape and the Close button dismiss it.
- The transcript list uses `role="log"` and `aria-label="Saved call transcript"`.
- Clear is a button with a text label, disabled while empty; deletion requires a server round-trip before the list empties.

## 6. Content and copy

- Empty state: "Your calls will show up here after you dial."
- History loading: "Loading call…"; no saved messages: "No messages were saved for this call."
- Meta uses middle dots between state, relative time and model or "Demo answer".
- Titles are word-boundary truncated, never cut mid-word.

## 7. Do and don't

- **Do** keep the list to the most recent sessions for the device cookie.
- **Do** show the call title, a preview and a time so rows are distinguishable.
- **Don't** show recents from another device or an unscoped global list.
- **Don't** use colour alone to show whether a call ended or expired; include the state text.
