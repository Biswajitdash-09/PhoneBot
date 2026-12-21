# Sidebar link

## 1. Purpose

Sidebar links are the desktop-only table of contents for the showcase. They jump to the phone, features, how it works, Recents and FAQ sections and mirror the top bar anchors without duplicating them on smaller screens.

## 2. Anatomy

1. Leading stroke icon sized `--icon-sm` inside a fixed square slot.
2. Section label in sentence case.
3. Full-row hover and focus surface with `--radius-lg`.
4. The enclosing sidebar also holds the Current call card and the Menu map card.

## 3. Variants and states

- **Rest**: muted icon and label on the canvas.
- **Hover**: `surface-2` row fill and ink text.
- **Focus-visible**: standard focus ring with offset.
- **Active section**: not tracked by script; anchors scroll to the section and the current call state is shown in the card below.
- **Hidden**: the entire sidebar is hidden below the desktop breakpoint.

## 4. Tokens and sizing

- Row height: at least `--control-sm` 36; padding `0 var(--space-6)`.
- Icon slot: `--icon-sm` with `--space-5` gap to the label.
- Colours: `--color-muted` at rest, `--color-ink-inverse` on hover or focus, `--color-surface-2` hover fill.
- Heading: "Explore" uses `--text-xs` uppercase tracking in muted.
- Sidebar width: `--sidebar-width` 248 and sticky below `--topbar-height`.

## 5. Interaction and accessibility

- Links are native anchors with `href="#section-id"` so they work without JavaScript and support middle-click.
- The nav has `aria-label="Showcase sections"`; the icon is `aria-hidden`.
- Focus moves to the target section through normal anchor behaviour; sections keep their `id` and heading.
- Hover and focus styles are identical in contrast so keyboard users see the same target.

## 6. Content and copy

- Labels match the top bar exactly: Try it, Features, How it works, Recents, FAQ.
- Keep labels to one or two words; the sidebar never wraps a link to two lines.

## 7. Do and don't

- **Do** use the sidebar only at the desktop breakpoint.
- **Do** keep the icon and label on one line with a fixed icon slot.
- **Don't** add primary blue to resting sidebar text on black.
- **Don't** nest links or turn the sidebar into a second primary navigation on tablet and mobile.
