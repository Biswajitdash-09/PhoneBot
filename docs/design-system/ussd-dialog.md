# USSD dialog

## 1. Purpose

The USSD dialog is the product. It reproduces the light SIM toolkit prompt that appears over a phone call: a short message, numbered option rows or quiz choices, a reply box and Cancel/Send or OK. It is used on the home phone, inside the tablet stage, in Recents review and on the `/design` gallery.

## 2. Anatomy

1. Header: purple brand dot, "PhoneBot" label and the optional countdown ring.
2. Body: loading overlay, live streaming text, or the settled screen text.
3. Choices or options: tappable rows that fill the reply box with their key.
4. Footer line: optional USSD footer such as the quiz hint.
5. Meta row: result label with icon and the page counter.
6. Reply box: native text input with numeric or text keyboard hints.
7. Actions: Cancel and Send, or a single OK when the screen ends the flow.

## 3. Variants and states

- **Loading**: spinner, "USSD code running…", no actions, held for at least `--duration-min-overlay`.
- **Streaming**: "PhoneBot is replying" status, sanitised text with a purple caret, quiet footer note instead of actions.
- **Menu**: message, option rows, reply box, Cancel/Send.
- **Prompt**: question text and a free-text reply box.
- **Quiz**: message, three answer rows labelled A, B and C, hint footer and numeric-style reply box.
- **Answer**: paginated text, "Page X of Y", "1. More" until the last page.
- **Result**: correct or wrong label with check or alert icon, explanation text and follow-up options.
- **Expired / Ended**: short message with a single OK action and no ring on Ended.
- **Error screens**: busy, rate limited, dial limit and offline variants, always with a clear next option.

## 4. Tokens and sizing

- Card: `--color-ink-inverse` background, `--color-border` text, `--radius-lg`, `--shadow-lg`.
- Sizes: `--dialog-max-width` 328 and `--dialog-max-height` 62%; the body scrolls when content grows.
- Primary action: `--color-primary` text on the light card; Cancel and OK use ink. Buttons have `--tap-min` 44 targets.
- Options: full-width rows with `--space-3` vertical padding, hover fill from the palette, pressed state with primary text.
- Caret: `--color-accent` (non-text), `--caret-width` 2, blinking disabled under reduced motion.
- Ring and meta: `.tabular` numerals; meta labels use weight 600 plus icon, never colour alone.
- Entry: the card rises over the call layer within `--duration-base`; backdrop uses `--color-overlay` and `--blur-dialog`.

## 5. Interaction and accessibility

- The dialog is `role="dialog"`, `aria-modal="true"`, labelled "PhoneBot USSD session".
- Focus moves into the dialog when it opens, Tab and Shift+Tab stay trapped inside it, and focus returns to the call button when the dialog closes.
- Tapping an option row or quiz choice fills the reply box with its key; it never auto-submits. Send stays disabled until the reply box has a value.
- Enter submits, Escape cancels when Cancel is available and the call is not busy.
- On fine pointers the reply box receives focus when a screen asks for input. On touch, the native keyboard opens only when the user taps the box.
- During loading and streaming the actions are replaced with status text; a visually hidden `role="status"` announces "USSD code running" and "PhoneBot is replying".
- Long text is sanitised and paginated server-side to 182 characters per page; the dialog never clips or truncates a settled page.

## 6. Content and copy

- Screen text is plain ASCII: no markdown, emoji, smart quotes or speaker labels.
- Actions use sentence case: "Cancel", "Send", "OK". Option labels are short phrases without trailing punctuation.
- Error copy states what happened and what to do next, for example "All lines are busy. Please try again shortly."
- The main menu always greets with "Welcome to PhoneBot!" and "Your AI companion."
- Page footers read "Page 1 of 2"; the last page offers "Ask another question" or the task-specific repeat action.

## 7. Do and don't

- **Do** keep every screen within the 182-character budget and test it.
- **Do** keep option rows tappable and let Send/OK confirm the choice.
- **Do** show partial streamed text with a Retry option when the line drops.
- **Don't** use green or red for success and error; use copy, icon and weight.
- **Don't** put muted or accent text on the light card.
- **Don't** issue a second model call for "1. More".
