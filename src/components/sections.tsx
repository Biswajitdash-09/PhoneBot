"use client";

import { formatRelativeTime, sessionStateLabel } from "@/lib/client/format";
import Link from "next/link";
import * as Accordion from "@radix-ui/react-accordion";
import { useApp } from "./app-context";
import { MenuMap } from "./MenuMap";
import { Transcript } from "./Transcript";
import {
  ArrowRightIcon,
  ChevronRightIcon,
  InstallIcon,
  PhoneIcon,
} from "./icons";

const SHORTCUTS: Array<{ key: string; label: string; hint: string; steps: string[] }> = [
  { key: "1", label: "Ask anything", hint: "What is photosynthesis?", steps: ["1", "What is photosynthesis?"] },
  { key: "2", label: "Learn something", hint: "the water cycle", steps: ["2", "the water cycle"] },
  { key: "3", label: "Business assistant", hint: "pricing a product", steps: ["3", "3", "How should I price a product?"] },
  { key: "4", label: "Entertainment", hint: "tell me a joke", steps: ["4", "1"] },
];

// Each sample is a real screen the phone shows, so the page demonstrates instead of describing
const SAMPLES = [
  {
    title: "Long answers split into pages",
    text: "A page holds 182 characters. Press 1 for the next one; it comes from the same answer.",
    screen: "Photosynthesis is how plants make food. Using sunlight, they turn water and carbon dioxide into sugar.",
    options: ["1. More", "9. Main menu", "0. Exit"],
  },
  {
    title: "Three-choice quizzes",
    text: "Pick a topic, answer A, B or C and see at once whether you were right.",
    screen: "Which gas do plants take in from the air?",
    options: ["A. Oxygen", "B. Carbon dioxide", "C. Helium"],
  },
  {
    title: "An offline demo",
    text: "Without a connection the same menu runs with built-in sample answers.",
    screen: "No network\nCheck your connection and try again.",
    options: ["1. Run offline demo"],
  },
];

const STEPS = [
  {
    title: "Dial the code",
    text: "Tap the blue call button to dial *384*28168#, or type any USSD code you like.",
  },
  {
    title: "Choose a menu option",
    text: "Tap a row or type its number. 9 always returns to the main menu and 0 ends the call.",
  },
  {
    title: "Type your question",
    text: "The answer streams into the light USSD dialog and paginates automatically at word boundaries.",
  },
  {
    title: "Keep going or hang up",
    text: "Press 1 for more or a follow-up, 2 for a quiz on the topic, or Cancel to end the 60-second session.",
  },
];

const FAQS = [
  {
    q: "What is PhoneBot?",
    a: "PhoneBot is a web app that recreates the USSD phone experience: a dialer, a 60-second session and a light dialog with short 182-character screens, powered by free AI models through OpenRouter.",
  },
  {
    q: "Do I need an account or an app?",
    a: "No. Open the page, optionally install it to your home screen, and dial. Calls are linked to an anonymous device cookie that stores only a hashed ID with your recent sessions, and history is removed after {days} days.",
  },
  {
    q: "How does demo mode work?",
    a: "When no OpenRouter API key is configured, PhoneBot answers with built-in sample content so every screen and flow can be tried for free. Add OPENROUTER_API_KEY to switch to live free models.",
  },
  {
    q: "Why do answers come in pages?",
    a: "Real USSD screens are capped at 182 characters. PhoneBot cleans each model answer and splits it on word boundaries; 1. More shows the next page from the same answer with no extra model call.",
  },
  {
    q: "What happens when the 60-second timer ends?",
    a: "The countdown ring switches to a warning for the last 10 seconds. When it reaches zero the session expires: an answer already in flight still finishes and is saved, and your next input shows “This session has expired”.",
  },
  {
    q: "Does it work offline?",
    a: "Once installed, the app shell is cached by a service worker. If the network drops, PhoneBot offers an offline demo that runs the same USSD menu with built-in answers.",
  },
];

/** Hero: what PhoneBot is, one main action and four questions to try on the phone. */
export function Hero() {
  const { ussd, runQuickPrompt, openInstall, config, online, installed } = useApp();

  const scrollToPhone = () => {
    document.getElementById("phone")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="hero" aria-labelledby="hero-title">
      {!online ? <p className="badge">You are offline</p> : null}

      <h1 className="hero-title" id="hero-title">
        Free AI chat inside a USSD menu
      </h1>

      <p className="hero-lead">
        Dial <span className="hero-code tabular">{config.ussdCode}</span> on the phone, pick a
        number and read a short answer. It runs in your browser with no account.
      </p>

      <div className="hero-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            scrollToPhone();
            void ussd.dial();
          }}
          disabled={ussd.call.status === "dialing"}
        >
          <PhoneIcon size="sm" />
          Start a call
        </button>
        <button type="button" className="btn btn-secondary" onClick={openInstall}>
          <InstallIcon size="sm" />
          {installed ? "Installed" : "Install app"}
        </button>
      </div>

      <div className="hero-try">
        <p className="hero-try-title">Or send one of these</p>
        <ul className="hero-shortcuts">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.key}>
              <button
                type="button"
                className="hero-shortcut"
                onClick={() => {
                  void runQuickPrompt(shortcut.steps);
                }}
              >
                <span className="hero-shortcut-label">{shortcut.label}</span>
                <span className="hero-shortcut-hint">{shortcut.hint}</span>
                <ArrowRightIcon size="sm" className="hero-shortcut-arrow" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Live transcript + menu map shown in the content column on mobile and desktop. */
export function LiveSection() {
  const { ussd } = useApp();
  return (
    <section id="try" className="section live-section" aria-labelledby="live-title">
      <div className="section-head">
        <h2 className="section-title" id="live-title">
          Your call transcript
        </h2>
        <p className="section-lead">
          Each screen and reply from the phone is listed here as it arrives.
        </p>
      </div>
      <div className="live-grid">
        <Transcript items={ussd.liveLines} live={ussd.call.status === "open"} />
        <div className="card side-card">
          <div className="side-card-head">
            <h2 className="side-card-title">Menu map</h2>
            <span className="side-card-note">
              {ussd.call.status === "idle" ? "Waiting for a call" : "Following the call"}
            </span>
          </div>
          <MenuMap activeMenu={ussd.activeMenu} activeStep={ussd.activeStep} />
        </div>
      </div>
    </section>
  );
}

/** Three real phone screens that show what a call can do. */
export function FeaturesSection() {
  return (
    <section id="features" className="section" aria-labelledby="features-title">
      <div className="section-head">
        <h2 className="section-title" id="features-title">
          PhoneBot call screens
        </h2>
      </div>
      <ul className="samples">
        {SAMPLES.map((sample) => (
          <li key={sample.title} className="sample">
            {/* A still copy of a phone screen; it is not a second dialog */}
            <div className="sample-stage" aria-hidden="true">
              <div className="sample-screen">
                <p className="sample-text">{sample.screen}</p>
                {sample.options.map((option) => (
                  <span key={option} className="sample-option">
                    {option}
                  </span>
                ))}
              </div>
            </div>
            <h3 className="sample-title">{sample.title}</h3>
            <p className="sample-note">{sample.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Four-step explanation of a call. */
export function HowItWorksSection() {
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <div className="section-head">
        <h2 className="section-title" id="how-title">
          How a call works
        </h2>
        <p className="section-lead">
          It behaves like the USSD services on a feature phone, with an AI model answering.
        </p>
      </div>
      <ol className="steps">
        {STEPS.map((step, index) => (
          <li key={step.title} className="step">
            <span className="step-num tabular" aria-hidden="true">
              {index + 1}
            </span>
            <div className="step-body">
              <h3 className="step-title">{step.title}</h3>
              <p className="step-text">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Saved calls for this device, newest first. */
export function RecentsSection() {
  const { ussd, openRecent, config } = useApp();
  const { recents } = ussd;
  return (
    <section id="recents" className="section" aria-labelledby="recents-title">
      <div className="recents-head">
        <div className="section-head">
          <h2 className="section-title" id="recents-title">
            Your last calls
          </h2>
          <p className="section-lead">
            {/* Retention follows HISTORY_TTL_DAYS rather than a fixed number */}
            Saved for this device for {config.historyTtlDays} days. Open any call to replay its transcript on the phone.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={recents.length === 0}
          onClick={() => {
            void ussd.clearRecents();
          }}
        >
          Clear history
        </button>
      </div>

      {recents.length === 0 ? (
        <div className="card recents-empty-card">
          <p className="card-text">
            No calls yet. Dial the code on the phone and your session will appear here when it
            ends.
          </p>
        </div>
      ) : (
        <ul className="recents-list">
          {recents.map((session) => (
            <li key={session.id}>
              <button
                type="button"
                className="recents-item"
                onClick={() => openRecent(session.id)}
              >
                <span className="recents-item-main">
                  <span className="recents-item-title">{session.title}</span>
                  <span className="recents-item-preview">{session.preview}</span>
                </span>
                <span className="recents-item-meta">
                  <span>
                    {sessionStateLabel(session.state, session.expired)}
                    {session.demo ? " · Demo" : ""}
                  </span>
                  <span>{formatRelativeTime(session.createdAt)}</span>
                </span>
                <ChevronRightIcon size="sm" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Frequently asked questions as native disclosure widgets. */
export function FaqSection() {
  const { config } = useApp();
  return (
    <section id="faq" className="section" aria-labelledby="faq-title">
      <div className="section-head">
        <h2 className="section-title" id="faq-title">
          Questions about PhoneBot
        </h2>
      </div>
      {/* Radix handles the keyboard behaviour and open state of each question */}
      <Accordion.Root type="single" collapsible className="faq-list">
        {FAQS.map((item) => (
          <Accordion.Item key={item.q} value={item.q} className="faq-item">
            <Accordion.Header className="faq-head">
              <Accordion.Trigger className="faq-q">
                {item.q}
                <ChevronRightIcon size="sm" className="faq-chevron" />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="faq-a">
              {/* Fill in the configured retention period where an answer mentions it */}
              <p>{item.a.replace("{days}", String(config.historyTtlDays))}</p>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </section>
  );
}

/** Closing action and a short footer with the retention note. */
export function Footer() {
  const { ussd, config } = useApp();
  return (
    <footer className="footer">
      <div className="close">
        <h2 className="section-title">Dial {config.ussdCode} and ask something</h2>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            document.getElementById("phone")?.scrollIntoView({ behavior: "smooth", block: "start" });
            void ussd.dial();
          }}
        >
          <PhoneIcon size="sm" />
          Start a call
        </button>
      </div>
      {/* The top bar is hidden on small screens, so the account link also lives here */}
      <Link className="footer-text" href="/account">
        Sign in or create an account
      </Link>
      <p className="footer-text">
        PhoneBot answers with free OpenRouter models. Call history is removed after{" "}
        {config.historyTtlDays} days.
      </p>
    </footer>
  );
}
