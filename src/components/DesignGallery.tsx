"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { designTokens } from "@/lib/design-tokens";
import {
  busyScreen,
  dialLimitScreen,
  endedScreen,
  expiredScreen,
  loadingScreen,
  offlineScreen,
  rateLimitScreen,
} from "@/lib/ussd/copy";
import { demoAnswer, demoQuiz } from "@/lib/ussd/demo";
import {
  DEFAULT_MAX_CHARS,
  applyInput,
  completeAnswer,
  completeQuiz,
  initialCore,
  promptScreen,
} from "@/lib/ussd/fsm";
import { askPrompt } from "@/lib/ussd/prompts";
import type { SessionCore } from "@/lib/ussd/types";
import { CountdownRing } from "./CountdownRing";
import { InstallSheet } from "./InstallSheet";
import { MenuMap } from "./MenuMap";
import { Transcript } from "./Transcript";
import { UpdateToast } from "./UpdateToast";
import { UssdDialog } from "./UssdDialog";
import { CheckIcon, PhoneIcon, SparklesIcon } from "./icons";

const noop = () => undefined;

/** Feed menu inputs through the FSM to reach a known state for previews. */
function applySteps(inputs: string[]): SessionCore {
  let core = initialCore();
  for (const input of inputs) core = applyInput(core, input).core;
  return core;
}

const MAIN = initialCore().screen;
const ASK = promptScreen(askPrompt());
const QUIZ = demoQuiz("football");
const QUIZ_CORE = completeQuiz(applySteps(["2", "1", "football"]), QUIZ, DEFAULT_MAX_CHARS);
const CORRECT_CORE = applyInput(QUIZ_CORE, QUIZ.answerKey).core;
const WRONG_KEY = QUIZ.choices.find((choice) => choice.key !== QUIZ.answerKey)?.key ?? "A";
const WRONG_CORE = applyInput(QUIZ_CORE, WRONG_KEY).core;
const LONG_ANSWER = `${demoAnswer({ kind: "ask", question: "What is photosynthesis?" })} ${demoAnswer({ kind: "ask", question: "football" })}`;
const ANSWER_CORE = completeAnswer(applySteps(["1"]), LONG_ANSWER, { maxChars: DEFAULT_MAX_CHARS });
const STREAM_PREVIEW =
  "Photosynthesis is how plants make food. Using sunlight, they turn water and carbon dioxide into sugar";

const SWATCHES = [
  { name: "Primary", token: "--color-primary", value: designTokens.color.primary },
  { name: "Accent", token: "--color-accent", value: designTokens.color.accent },
  { name: "Ink inverse", token: "--color-ink-inverse", value: designTokens.color.inkInverse },
  { name: "White", token: "--color-white", value: designTokens.color.white },
  { name: "Muted", token: "--color-muted", value: designTokens.color.muted },
  { name: "Border", token: "--color-border", value: designTokens.color.border },
  { name: "Background", token: "--color-bg", value: designTokens.color.bg },
  { name: "Focus ring", token: "--color-focus-ring", value: designTokens.color.focusRing },
];

const TYPE_ROWS = [
  { cls: "text-xs", label: "xs · 11 / 16.5", sample: "Helper text and labels" },
  { cls: "text-sm", label: "sm · 13 / 19.5", sample: "Body copy, cards and transcript lines" },
  { cls: "text-base", label: "base · 16 / 24", sample: "Dialog text and lead paragraphs" },
  { cls: "text-lg", label: "lg · 20 / 28", sample: "Card and sheet titles" },
  { cls: "text-xl", label: "xl · 25 / 32", sample: "Keypad digits and section titles" },
  { cls: "text-2xl", label: "2xl · 31 / 36", sample: "Section headings on mobile" },
  { cls: "text-3xl", label: "3xl · 39 / 44", sample: "Section headings on desktop" },
  { cls: "text-4xl", label: "4xl · 49 / 52", sample: "Hero title on desktop" },
];

const SAMPLE_LINES = [
  { id: "l1", role: "user" as const, text: "1" },
  { id: "l2", role: "bot" as const, text: "Ask PhoneBot anything\nType your question below." },
  { id: "l3", role: "user" as const, text: "What is photosynthesis?" },
  {
    id: "l4",
    role: "bot" as const,
    text: "Photosynthesis is how plants make food. Using sunlight, they turn water and carbon dioxide into sugar and release oxygen.",
  },
];

const SAMPLE_RECENTS = [
  {
    id: "r1",
    title: "What is photosynthesis?",
    preview: "Photosynthesis is how plants make food. Using sunlight, they turn water and carbon…",
    meta: "Ended · 2m ago",
  },
  {
    id: "r2",
    title: "football",
    preview: "Quiz (football): What powers plant food making?",
    meta: "Expired · Demo · 1h ago",
  },
];

function DialogPreview({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="qa-dialog-stage">
      <span className="qa-stage-label">{label}</span>
      {children}
      {note ? <p className="qa-stage-note">{note}</p> : null}
    </div>
  );
}

/** Design QA gallery: tokens, components and every USSD state at a glance. */
export function DesignGallery() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  return (
    <main className="qa" id="main">
      <header className="qa-head">
        <p className="eyebrow">Design QA</p>
        <h1 className="qa-title">PhoneBot component gallery</h1>
        <p className="qa-lead">
          Every token, component and USSD dialog state in one place, plus live previews of the app
          at phone (390), tablet (820) and desktop (1440) widths.
        </p>
        <div className="qa-row">
          <Link className="btn btn-secondary btn-sm" href="/">
            <PhoneIcon size="sm" />
            Back to PhoneBot
          </Link>
        </div>
      </header>

      <section className="qa-section" aria-labelledby="qa-frames-title">
        <h2 className="qa-section-title" id="qa-frames-title">
          Responsive frames
        </h2>
        <p className="qa-section-note">
          Live iframes of the home page. The phone frame is full size; tablet and desktop are scaled
          to half so the whole viewport fits on a laptop screen.
        </p>
        <div className="qa-frames">
          <div className="qa-frame qa-frame-390">
            <span className="qa-frame-label">Phone · 390 × 844</span>
            <div className="qa-frame-clip">
              <iframe className="qa-iframe" src="/" title="PhoneBot at 390 pixels wide" loading="lazy" />
            </div>
          </div>
          <div className="qa-frame qa-frame-820">
            <span className="qa-frame-label">Tablet · 820 × 900 (50%)</span>
            <div className="qa-frame-clip">
              <iframe className="qa-iframe" src="/" title="PhoneBot at 820 pixels wide" loading="lazy" />
            </div>
          </div>
          <div className="qa-frame qa-frame-1440">
            <span className="qa-frame-label">Desktop · 1440 × 900 (50%)</span>
            <div className="qa-frame-clip">
              <iframe className="qa-iframe" src="/" title="PhoneBot at 1440 pixels wide" loading="lazy" />
            </div>
          </div>
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-colors-title">
        <h2 className="qa-section-title" id="qa-colors-title">
          Colour tokens
        </h2>
        <div className="qa-swatches">
          {SWATCHES.map((swatch) => (
            <div key={swatch.token} className="qa-swatch">
              <span
                className="qa-swatch-chip"
                style={{ background: swatch.value }}
                aria-hidden="true"
              />
              <span className="qa-swatch-meta">
                <span className="qa-swatch-name">{swatch.name}</span>
                <span className="qa-swatch-value">
                  {swatch.token} · {swatch.value}
                </span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-type-title">
        <h2 className="qa-section-title" id="qa-type-title">
          Type scale
        </h2>
        <div>
          {TYPE_ROWS.map((row) => (
            <div key={row.cls} className="qa-type-row">
              <p className={`qa-type-sample ${row.cls}`}>{row.sample}</p>
              <span className="qa-type-label tabular">{row.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-controls-title">
        <h2 className="qa-section-title" id="qa-controls-title">
          Buttons and badges
        </h2>
        <div className="qa-row">
          <button type="button" className="btn btn-primary">
            <SparklesIcon size="sm" />
            Primary
          </button>
          <button type="button" className="btn btn-secondary">
            Secondary
          </button>
          <button type="button" className="btn btn-ghost">
            Ghost
          </button>
          <button type="button" className="btn btn-primary btn-sm">
            Small primary
          </button>
          <button type="button" className="btn btn-secondary btn-sm">
            Small secondary
          </button>
          <button type="button" className="btn btn-primary" disabled>
            Disabled
          </button>
          <button type="button" className="btn btn-secondary btn-icon" aria-label="Call sample">
            <PhoneIcon size="md" />
          </button>
        </div>
        <div className="qa-row">
          <span className="badge">Idle</span>
          <span className="badge">
            <span className="badge-dot" aria-hidden="true" />
            Live
          </span>
          <span className="badge badge-primary">Primary</span>
          <span className="badge badge-accent">Demo</span>
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-dialogs-title">
        <h2 className="qa-section-title" id="qa-dialogs-title">
          USSD dialog states
        </h2>
        <p className="qa-section-note">
          Every screen shares one light dialog card: text, tappable rows that fill the reply box,
          a native input and SEND/CANCEL or OK. Feedback uses copy, an icon and weight only.
        </p>
        <div className="qa-dialog-grid">
          <DialogPreview label="Main menu" note="Dial result, 60s ring running">
            <UssdDialog screen={MAIN} secondsLeft={47} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Ask prompt" note="Waiting for typed input">
            <UssdDialog screen={ASK} secondsLeft={52} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="USSD code running" note="Minimum short overlay">
            <UssdDialog screen={loadingScreen()} pending preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Streaming answer" note="Tokens arrive with a caret">
            <UssdDialog
              screen={MAIN}
              streaming
              streamingText={STREAM_PREVIEW}
              preview
              onSubmit={noop}
              onCancel={noop}
            />
          </DialogPreview>
          <DialogPreview label="Answer · page 1" note="182-character pagination">
            <UssdDialog screen={ANSWER_CORE.screen} secondsLeft={41} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Quiz question" note="Choices fill A, B or C">
            <UssdDialog screen={QUIZ_CORE.screen} secondsLeft={38} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Quiz · correct" note="Copy + icon + weight, no colour">
            <UssdDialog screen={CORRECT_CORE.screen} secondsLeft={30} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Quiz · wrong" note="Shows the right answer">
            <UssdDialog screen={WRONG_CORE.screen} secondsLeft={30} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Expired" note="Next input after 60s">
            <UssdDialog screen={expiredScreen()} expired secondsLeft={0} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Ended" note="0 or Cancel">
            <UssdDialog screen={endedScreen()} secondsLeft={null} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Busy" note="Every model timed out">
            <UssdDialog screen={busyScreen()} secondsLeft={33} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Offline" note="Network dropped before dial">
            <UssdDialog screen={offlineScreen()} secondsLeft={null} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Rate limited" note="Per-device LLM budget spent">
            <UssdDialog screen={rateLimitScreen()} secondsLeft={44} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
          <DialogPreview label="Dial limit" note="Too many calls from one network">
            <UssdDialog screen={dialLimitScreen()} secondsLeft={null} preview onSubmit={noop} onCancel={noop} />
          </DialogPreview>
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-ring-title">
        <h2 className="qa-section-title" id="qa-ring-title">
          Countdown ring
        </h2>
        <div className="qa-dialog-stage">
          <div className="qa-row">
            <CountdownRing secondsLeft={60} total={60} />
            <CountdownRing secondsLeft={45} total={60} />
            <CountdownRing secondsLeft={10} total={60} />
            <CountdownRing secondsLeft={3} total={60} />
            <CountdownRing secondsLeft={0} total={60} expired />
          </div>
          <p className="qa-stage-note">
            Normal, warning at 10 seconds or fewer (accent stroke), and expired.
          </p>
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-map-title">
        <h2 className="qa-section-title" id="qa-map-title">
          Menu map
        </h2>
        <div className="qa-dialog-grid">
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Idle</span>
            <MenuMap activeMenu={null} activeStep={null} />
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Main menu</span>
            <MenuMap activeMenu="main" activeStep="main" />
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Learn · quiz</span>
            <MenuMap activeMenu="learn" activeStep="quiz" />
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Business</span>
            <MenuMap activeMenu="business" activeStep="business" />
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Entertainment</span>
            <MenuMap activeMenu="entertainment" activeStep="entertainment" />
          </div>
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-cards-title">
        <h2 className="qa-section-title" id="qa-cards-title">
          Transcript, recents, sheet and toast
        </h2>
        <div className="qa-dialog-grid">
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Transcript · on call</span>
            <Transcript items={SAMPLE_LINES} live />
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Transcript · idle</span>
            <Transcript items={[]} />
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Recent calls</span>
            <ul className="recents-list">
              {SAMPLE_RECENTS.map((item) => (
                <li key={item.id}>
                  <button type="button" className="recents-item">
                    <span className="recents-item-main">
                      <span className="recents-item-title">{item.title}</span>
                      <span className="recents-item-preview">{item.preview}</span>
                    </span>
                    <span className="recents-item-meta">
                      <span>{item.meta}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="card recents-empty-card">
              <p className="card-text">Empty state: no calls yet.</p>
            </div>
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Install sheet · inline</span>
            <InstallSheet open inline onClose={noop} />
          </div>
          <div className="qa-dialog-stage">
            <span className="qa-stage-label">Update toast</span>
            <div className="qa-toast-preview">
              <UpdateToast open onRefresh={noop} onDismiss={noop} />
            </div>
            <p className="qa-stage-note">Static preview. Use the buttons below for the live overlays.</p>
            <div className="qa-row">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSheetOpen(true)}>
                Open install sheet
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setToastOpen(true)}>
                Show update toast
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="qa-section" aria-labelledby="qa-dod-title">
        <h2 className="qa-section-title" id="qa-dod-title">
          Design definition of done
        </h2>
        <ul className="qa-checklist">
          {[
            "Only palette tokens and approved extensions are used; no raw hex, px or ms outside tokens.css and the typed mirror.",
            "Text contrast meets 4.5:1 (7:1 for body copy); the contrast never-list is enforced by unit tests.",
            "Every control has a comfortable minimum target, visible focus ring and a text or aria label.",
            "USSD dialog text stays within 182 characters per page and wraps without clipping.",
            "Feedback never relies on colour: copy, icon and weight carry success and error states.",
            "Motion respects prefers-reduced-motion and never exceeds the standard duration token.",
            "Phone, tablet and desktop layouts have no horizontal scroll at 390, 820 and 1440 widths.",
            "Offline, loading, empty, error and expired states each have a designed screen.",
          ].map((item) => (
            <li key={item} className="qa-checklist-item">
              <CheckIcon size="sm" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {sheetOpen ? (
        <InstallSheet open onClose={() => setSheetOpen(false)} />
      ) : null}
      {toastOpen ? (
        <UpdateToast
          open
          onRefresh={() => setToastOpen(false)}
          onDismiss={() => setToastOpen(false)}
        />
      ) : null}
    </main>
  );
}
