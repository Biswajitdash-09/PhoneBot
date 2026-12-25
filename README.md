# PhoneBot

PhoneBot recreates the classic USSD phone experience for the web: dial a code, pick a number on the keypad, and chat with free AI inside a SIM-toolkit-style dialog that streams its answer token by token and pages long replies with `1. More`. It is a production-ready Next.js 16 PWA with a MongoDB backend, an OpenRouter free-model fallback chain, and a zero-config demo mode that runs without any secrets.

## What it does

- **Real phone feel** — a 390×844 device on desktop and tablet, a frameless full-screen phone on mobile, with DTMF key tones, haptics, a mute toggle and a 60-second session countdown ring.
- **USSD menu tree** — main menu, Ask PhoneBot anything, Learn something (explanation and a structured A/B/C quiz), Business assistant and Entertainment.
- **Streaming answers** — SSE tokens render live in the dialog after a minimum "USSD code running…" overlay. Long answers are sanitised and paginated to 182 characters per page; `1. More` serves the next buffered page without another model call.
- **Resilient AI** — OpenRouter free `:free` models only, ordered by health with cooldowns, per-model first-token timeouts, partial-answer retention with `1. Retry` on a dropped stream, a busy screen when every model fails, and a built-in quiz bank fallback.
- **Anonymous Recents** — an httpOnly device cookie links the last 20 calls, transcripts are kept for 30 days, a `localStorage` mirror keeps Recents and transcript replay working offline and in serverless demo mode, and users can clear them at any time.
- **PWA** — manifest, maskable icons, a cache-first service worker for the app shell, an install sheet for iOS/Android/desktop, an update toast, and an offline demo that runs the whole menu locally.
- **Showcase site** — responsive landing page with live transcript, menu map, features, how-it-works, Recents, FAQ and a `/design` QA gallery with every token, state and live frame.

## Quick start

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. With no environment file the app starts in **demo mode** using sample answers and an in-memory store, so every flow works immediately.

To use real free models, copy `.env.example` to `.env.local` and set `OPENROUTER_API_KEY`. To persist sessions across restarts and serverless instances, also set `MONGODB_URI` (MongoDB Atlas). Without a reachable database the app falls back to the in-memory store.

### Environment

| Variable | Default | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | `PhoneBot` | Brand name. |
| `NEXT_PUBLIC_USSD_CODE` | `*384*28168#` | Default dialed code; users can edit it on the phone. |
| `SESSION_TTL_SECONDS` | `60` | USSD session window. |
| `USSD_MAX_CHARS` | `182` | Maximum characters per USSD page (120–182). |
| `HISTORY_TTL_DAYS` | `30` | Transcript retention. |
| `OPENROUTER_API_KEY` | empty | Empty forces demo mode. |
| `OPENROUTER_MODELS` | four curated `:free` models | Non-`:free` IDs are dropped. |
| `DEMO_MODE` | off | Set to `1` to force demo mode even with a key. |
| `OPENROUTER_AUTO_DISCOVERY` | off | Set to `1` to refresh free models daily (cached 24h). |
| `LLM_FIRST_TOKEN_TIMEOUT_MS` | `9000` | Time to first token before moving to the next model. |
| `LLM_STREAM_TIMEOUT_MS` | `22000` | Total stream budget. |
| `LLM_QUIZ_TIMEOUT_MS` | `14000` | Quiz JSON timeout. |
| `MONGODB_URI` | empty | Atlas connection string; empty uses the memory store. |
| `MONGODB_DB` | `phonebot` | Database name. |
| `RATE_LIMIT_DIAL_PER_MINUTE` | `30` | Dials per device per minute. |
| `RATE_LIMIT_LLM_PER_MINUTE` | `12` | LLM turns per device per minute. |
| `RATE_LIMIT_LLM_PER_DAY` | `200` | LLM turns per device per day. |
| `RATE_LIMIT_LLM_PER_IP_PER_MINUTE` | `40` | LLM turns per IP per minute. |
| `NEXT_PUBLIC_APP_URL` | `https://phonebot.app` | Sent as OpenRouter `HTTP-Referer`. |

## Accounts

- Sign up and sign in at `/account`; guests can still call without an account.
- Accounts live in the MongoDB `users` and `auth_sessions` collections. Passwords are stored as salted scrypt hashes.
- A signed-in user's call history follows them across devices and expires after `HISTORY_TTL_DAYS`.
- Not built yet: password reset and email verification.

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the development server. |
| `pnpm build` | Production build. |
| `pnpm start` | Serve the production build. |
| `pnpm lint` | ESLint. |
| `pnpm typecheck` | TypeScript check. |
| `pnpm test` | Vitest unit tests (text, FSM, engine, OpenRouter, design-token guards). |
| `pnpm test:e2e` | Playwright end-to-end tests (starts a demo-mode dev server on port 3100). |
| `pnpm icons` | Regenerate PWA icons from `designTokens` with Sharp. |

If a dev server is already running on port 3000, point Playwright at it instead of starting a second one:

```bash
PLAYWRIGHT_BASE_URL=http://localhost:3000 pnpm test:e2e
```

Playwright uses its bundled Chromium after `pnpm exec playwright install chromium`; set `PLAYWRIGHT_CHANNEL=chrome` to reuse a system Chrome.

## Architecture

```
src/
  app/                     App Router pages, manifest, API routes
    api/ussd/route.ts      Single USSD gateway: dial | input | cancel
    api/sessions/          Anonymous device history list and clear
    api/health/            Store, demo and model-chain probe
    design/                /design QA gallery
  components/              Presentational phone, dialog, sections, overlays
  hooks/                   useUssd controller, online, install prompt, SW
  lib/
    config.ts              Env parsing with safe defaults
    db/                    Store interface, MongoDB store, memory store
    llm/                   OpenRouter streaming/JSON chain, quiz validation
    ussd/                  FSM, prompts, copy, demo content, text tools, engine
    client/                Tones, formatting
    design-tokens.ts       Typed token mirror + contrast table
  proxy.ts                 CSP and security headers (Next 16 proxy)
  styles/                  tokens.css, components.css, globals.css
public/sw.js               App-shell service worker
docs/design-system/        Component guidelines and definition of done
e2e/                       Playwright specs
tests/                     Vitest unit tests
```

### USSD protocol

`POST /api/ussd` accepts one JSON body:

- `{ "action": "dial", "code": "*384*28168#" }` → JSON with the new session and main-menu screen.
- `{ "action": "input", "sessionId": "...", "input": "..." }` → JSON for menu/quiz transitions, or an SSE stream for LLM turns with `session`, `delta`, `done` and `error` events.
- `{ "action": "cancel", "sessionId": "..." }` → JSON ending the session.

The stream keeps generating server-side via `after()` even if the client disconnects, so the answer is persisted and appears in Recents. Menu input, invalid input, `9` (main menu) and `0` (exit) are resolved without a model call. A 60-second session window is tracked from dial: in-flight answers finish, and the next input after expiry shows "This session has expired" with an OK action. Re-dialing always starts a fresh main menu.

### Demo mode

When `OPENROUTER_API_KEY` is empty or `DEMO_MODE=1`, the engine routes LLM turns through `src/lib/ussd/demo.ts`, which streams canned answers for the demo topics, generates quizzes from `quiz-bank.ts`, and paces chunks so live text is visible after the minimum overlay. The UI shows a "Demo mode" badge. The offline dialog uses the same demo content in the browser without any network request.

### Persistence and privacy

Sessions store the screen history, paginated answer buffer, model used and timestamps. The device cookie is an anonymous random ID stored httpOnly; only a hash is written to MongoDB. Transcripts expire via TTL indexes after `HISTORY_TTL_DAYS`. No accounts, emails or personal data are collected.

## Design system

The visual contract lives in `docs/design-system/` and in the live gallery at `/design`.

- The page is light (cool grey, one cobalt accent, Host Grotesk) and the phone stays dark. Icons come from Lucide and the FAQ uses the Radix accordion.
- `src/styles/tokens.css` is the only file allowed to declare raw hex, pixel or millisecond values. Components consume CSS variables or Tailwind theme utilities derived from them.
- `src/lib/design-tokens.ts` mirrors the palette, radii and breakpoints for TypeScript and holds the contrast table.
- `tests/tokens.test.ts` fails if raw values leak into `src/`, if the mirror drifts, or if the contrast never-list is violated.
- Breakpoints: mobile up to 640, tablet 641–1023 (phone left, live stage right), desktop 1024+ (top bar, sidebar, content, sticky scaled phone).
- Component guidelines cover the USSD dialog, keypad and dialer, buttons, sidebar link, Recents thread, menu map, transcript, install sheet, update toast, countdown ring and mute toggle, plus a definition-of-done checklist.

## Deployment

The app targets Vercel with MongoDB Atlas.

1. Create an Atlas cluster, a database user and a network rule for Vercel, then set `MONGODB_URI` and `MONGODB_DB` in the project environment.
2. Add `OPENROUTER_API_KEY` and optionally `NEXT_PUBLIC_APP_URL` and any rate-limit overrides.
3. Deploy with the default Next.js preset. `maxDuration = 30` is set on the USSD route for streamed answers.
4. Verify `GET /api/health` returns `ok: true`, `demo: false` and `db: "mongo"`.

## Deploy to Vercel

1. Push the repository to GitHub and import it in Vercel. The defaults detect Next.js and pnpm.
2. Add `MONGODB_URI`, `MONGODB_DB`, `OPENROUTER_API_KEY` and `NEXT_PUBLIC_APP_URL` under Settings, Environment Variables. Enter values without quotes.
3. In MongoDB Atlas, under Network Access, allow `0.0.0.0/0`: Vercel has no fixed IP address. Use a strong database password.
4. Deploy, then open `/api/health`. It should report `"db":"mongo"` and `"demo":false`.

## Quality gates

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

End-to-end tests cover dialing and cancelling, keyboard focus trapping in the dialog and install sheet, streamed answers with `1. More` pagination and `9` back to the menu, the non-streamed quiz flow, exit and Recents history, the offline demo with locally saved Recents, mobile/tablet/desktop layout and overflow, the install sheet, API/manifest/service worker endpoints and the `/design` gallery.
