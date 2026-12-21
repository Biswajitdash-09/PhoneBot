# Menu map

## 1. Purpose

The menu map is a compact diagram of the USSD tree. It sits in the desktop sidebar and in the tablet and desktop live stage so viewers can see where the current call sits as the phone moves through screens.

## 2. Anatomy

1. Root node: `#` key badge and "Main menu" label.
2. Child nodes: `1` Ask PhoneBot anything, `2` Learn something, `3` Business assistant, `4` Entertainment.
3. Nested child under Learn: `1` Short quiz, indented with a connector rule.
4. Footer note: "Dial the code to open the main menu. 9 returns to it; 0 exits."

## 3. Variants and states

- **Idle**: no node is highlighted; all nodes use muted key badges.
- **Active node**: the current node gets the primary key badge, an ink label and `aria-current="step"`.
- **Parent context**: an answer keeps its originating branch highlighted (ask for answers, quiz for quiz results, the branch menu for business and entertainment).
- **Loading**: highlights the main menu while the overlay is up.
- **Placement**: sidebar card on desktop; stage panel card on tablet and desktop; hidden on mobile.

## 4. Tokens and sizing

- Key badge: `--node-badge` 22 square with `--radius-pill` or `--radius-md`, `.tabular` numerals.
- Active badge: `--color-primary` fill with white text; inactive badge: `--color-surface-2` with muted text.
- Active row: `--color-surface-2` fill with `--radius-lg`.
- Indent: `--space-6` plus a `1px` connector rule from `--color-border`.
- Node label: `--text-sm`; footer note: `--text-xs` muted.

## 5. Interaction and accessibility

- The map is a static diagram, not a control surface; nodes are not focusable.
- The list uses `aria-label="USSD menu map"` and the active item carries `aria-current="step"`.
- State is conveyed by the fill, the key badge and the text label together; colour is never the only cue.
- The map updates from `activeMapNode(menu, step)` so every screen maps deterministically.

## 6. Content and copy

- Labels match the option labels on the phone exactly.
- Keep the footer note to two short sentences; it explains `9` and `0` once.

## 7. Do and don't

- **Do** keep the node order identical to the main menu.
- **Do** keep the active state in sync with the current USSD screen.
- **Don't** add nodes for error, expired or ended states.
- **Don't** make map nodes look like buttons if they do nothing.
