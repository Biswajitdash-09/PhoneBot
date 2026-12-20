"use client";

import { formatRelativeTime, sessionStateLabel } from "@/lib/client/format";
import { useApp } from "./app-context";
import { MenuMap } from "./MenuMap";
import { Transcript } from "./Transcript";
import {
  ArrowRightIcon,
  BookIcon,
  BriefcaseIcon,
  CheckIcon,
  ChevronRightIcon,
  InstallIcon,
  MessageIcon,
  PhoneIcon,
  SmileIcon,
  SparklesIcon,
  WifiOffIcon,
} from "./icons";

const SHORTCUTS: Array<{ key: string; label: string; hint: string; steps: string[] }> = [
  { key: "1", label: "Ask anything", hint: "What is photosynthesis?", steps: ["1", "What is photosynthesis?"] },
  { key: "2", label: "Learn something", hint: "the water cycle", steps: ["2", "the water cycle"] },
  { key: "3", label: "Business assistant", hint: "pricing a product", steps: ["3", "3", "How should I price a product?"] },
  { key: "4", label: "Entertainment", hint: "tell me a joke", steps: ["4", "1"] },
];

const FEATURES = [
  {
    icon: <SparklesIcon size="md" />,
    title: "Ask anything",
    text: "Type a question and get a short answer from free OpenRouter models, streamed word by word into the dialog.",
  },
  {
    icon: <BookIcon size="md" />,
    title: "Learn with quizzes",
    text: "Choose a topic to learn or take a short A/B/C quiz, then ask a follow-up or get quizzed on the same topic.",
  },
  {
    icon: <BriefcaseIcon size="md" />,
    title: "Business assistant",
    text: "Practical help with business ideas, marketing and profit math, one readable screen at a time.",
  },
  {
    icon: <SmileIcon size="md" />,
    title: "Entertainment",
    text: "Jokes, riddles, fun facts, trivia and short stories when you want a quick break.",
  },
  {
    icon: <MessageIcon size="md" />,
    title: "182-character pages",
    text: "Answers are cleaned of markdown and split on word boundaries. Press 1. More for the next page without another model call.",
  },
  {
    icon: <WifiOffIcon size="md" />,
    title: "Never leaves you hanging",
    text: "Slow or busy models are skipped automatically. A built-in quiz bank and an offline demo keep the call alive when networks fail.",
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
    a: "No. Open the page, optionally install it to your home screen, and dial. Calls are linked to an anonymous device cookie that stores only a hashed ID with your recent sessions, and history is removed after 30 days.",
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

/** Hero: value proposition, primary actions and one-tap shortcut prompts. */
export function Hero() {
  const { ussd, runQuickPrompt, openInstall, config, online, installed } = useApp();

  const scrollToPhone = () => {
    document.getElementById("phone")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-badge-row">
        <span className="badge">
          <span className="badge-dot" aria-hidden="true" />
          AI over USSD
        </span>
        <span className="badge">Works on any phone</span>
        {config.demoMode ? <span className="badge badge-accent">Demo mode</span> : null}
        {!online ? <span className="badge">Offline</span> : null}
      </div>

      <h1 className="hero-title" id="hero-title">
        Free AI on any phone. <span className="hero-accent">No app, no data plan.</span>
      </h1>

      <p className="hero-lead">
        PhoneBot turns the classic USSD code into a pocket AI companion. Dial the code, pick a
        number, type a question and watch the answer stream into the dialog — then press 1 for more.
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
        <a className="btn btn-ghost" href="#how">
          How it works
          <ArrowRightIcon size="sm" />
        </a>
      </div>

      <ul className="hero-meta">
        <li className="hero-meta-item">
          <span className="hero-meta-icon" aria-hidden="true">
            <CheckIcon size="xs" />
          </span>
          60-second sessions
        </li>
        <li className="hero-meta-item">
          <span className="hero-meta-icon" aria-hidden="true">
            <CheckIcon size="xs" />
          </span>
          Free AI models
        </li>
        <li className="hero-meta-item">
          <span className="hero-meta-icon" aria-hidden="true">
            <CheckIcon size="xs" />
          </span>
          182-character screens
        </li>
        <li className="hero-meta-item">
          <span className="hero-meta-icon" aria-hidden="true">
            <CheckIcon size="xs" />
          </span>
          No account needed
        </li>
      </ul>

      <div>
        <p className="hero-shortcuts-title">Try a shortcut on the phone</p>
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
                <span className="hero-shortcut-key" aria-hidden="true">
                  {shortcut.key}
                </span>
                <span className="hero-shortcut-text">
                  <span className="hero-shortcut-label">{shortcut.label}</span>
                  <span className="hero-shortcut-hint">“{shortcut.hint}”</span>
                </span>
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
        <p className="eyebrow">Live call</p>
        <h2 className="section-title" id="live-title">
          Watch the session unfold
        </h2>
        <p className="section-lead">
          Every screen, streamed word and menu step from the phone appears here in real time.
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

/** Feature grid: what the USSD experience includes. */
export function FeaturesSection() {
  return (
    <section id="features" className="section" aria-labelledby="features-title">
      <div className="section-head">
        <p className="eyebrow">Features</p>
        <h2 className="section-title" id="features-title">
          Built like a phone network, not a chat box
        </h2>
        <p className="section-lead">
          Short screens, strict limits and fast fallbacks — every detail is tuned for a USSD-style
          call that feels real.
        </p>
      </div>
      <div className="feature-grid">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="card feature">
            <span className="feature-icon" aria-hidden="true">
              {feature.icon}
            </span>
            <h3 className="feature-title">{feature.title}</h3>
            <p className="feature-text">{feature.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Four-step explanation of a call. */
export function HowItWorksSection() {
  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <div className="section-head">
        <p className="eyebrow">How it works</p>
        <h2 className="section-title" id="how-title">
          One call, four simple moves
        </h2>
        <p className="section-lead">
          The same way you use a USSD service on any feature phone, with a little AI behind it.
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
  const { ussd, openRecent } = useApp();
  const { recents } = ussd;
  return (
    <section id="recents" className="section" aria-labelledby="recents-title">
      <div className="recents-head">
        <div className="section-head">
          <p className="eyebrow">Recents</p>
          <h2 className="section-title" id="recents-title">
            Your last calls
          </h2>
          <p className="section-lead">
            Saved for this device for 30 days. Open any call to replay its transcript on the phone.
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
  return (
    <section id="faq" className="section" aria-labelledby="faq-title">
      <div className="section-head">
        <p className="eyebrow">FAQ</p>
        <h2 className="section-title" id="faq-title">
          Questions, answered
        </h2>
      </div>
      <div className="faq-list">
        {FAQS.map((item) => (
          <details key={item.q} className="faq-item">
            <summary className="faq-q">
              <span>{item.q}</span>
              <ChevronRightIcon size="sm" className="faq-chevron" />
            </summary>
            <p className="faq-a">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Page footer with quick links and the data-retention note. */
export function Footer() {
  return (
    <footer className="footer">
      <p className="footer-text">
        PhoneBot is free AI over USSD: dial, choose, ask and get answers in short, readable
        screens. Works on any phone without an app or data plan.
      </p>
      <div className="footer-links">
        <a className="footer-link" href="#phone">
          Try it
        </a>
        <a className="footer-link" href="#features">
          Features
        </a>
        <a className="footer-link" href="#recents">
          Recents
        </a>
        <a className="footer-link" href="/design">
          Design QA
        </a>
        <a className="footer-link" href="/api/health">
          Health
        </a>
      </div>
      <p className="footer-text">
        Built with Next.js, MongoDB and free OpenRouter models. Demo mode uses built-in sample
        answers; call history is removed after 30 days.
      </p>
    </footer>
  );
}
