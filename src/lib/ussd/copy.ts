import type { UssdChoice, UssdOption, UssdScreen } from "./types";

/** Option rows reused across screens. */
export const OPT_MAIN: UssdOption = { key: "9", label: "Main menu" };
export const OPT_EXIT: UssdOption = { key: "0", label: "Exit" };
export const OPT_MORE: UssdOption = { key: "1", label: "More" };

/** Longest free-text input accepted from a prompt (characters). */
export const MAX_INPUT_CHARS = 280;

export function optionLine(option: UssdOption): string {
  return `${option.key}. ${option.label}`;
}

export function choiceLine(choice: UssdChoice): string {
  return `${choice.key}) ${choice.label}`;
}

export function optionsText(options: UssdOption[]): string {
  return options.map(optionLine).join("\n");
}

/** Characters consumed by an options block including its leading newline. */
export function optionsLength(options: UssdOption[]): number {
  if (options.length === 0) return 0;
  return optionsText(options).length + 1;
}

/** The full plain-text form of a screen, exactly as a USSD gateway would send it. */
export function screenText(screen: UssdScreen): string {
  const parts: string[] = [screen.text];
  if (screen.choices?.length) parts.push(screen.choices.map(choiceLine).join("\n"));
  if (screen.options.length) parts.push(optionsText(screen.options));
  if (screen.footer) parts.push(screen.footer);
  return parts.filter(Boolean).join("\n");
}

/** Total length of a screen when serialised to a USSD message. */
export function screenLength(screen: UssdScreen): number {
  return screenText(screen).length;
}

export function mainMenuScreen(): UssdScreen {
  return {
    kind: "menu",
    step: "main",
    menu: "main",
    text: "Welcome to PhoneBot!\nYour AI companion.",
    options: [
      { key: "1", label: "Ask PhoneBot anything" },
      { key: "2", label: "Learn something" },
      { key: "3", label: "Business assistant" },
      { key: "4", label: "Entertainment" },
    ],
    input: { type: "numeric", placeholder: "Enter option", maxLength: 6 },
    action: "send",
  };
}

export function learnMenuScreen(): UssdScreen {
  return {
    kind: "menu",
    step: "learn",
    menu: "learn",
    text: "Learn Something\nType a topic to learn or choose:",
    options: [{ key: "1", label: "Take a short quiz" }, OPT_MAIN, OPT_EXIT],
    input: { type: "text", placeholder: "Topic or option", maxLength: MAX_INPUT_CHARS },
    action: "send",
  };
}

export function businessMenuScreen(): UssdScreen {
  return {
    kind: "menu",
    step: "business",
    menu: "business",
    text: "Business Assistant\nType a question or choose:",
    options: [
      { key: "1", label: "Business ideas & growth" },
      { key: "2", label: "Marketing & customers" },
      { key: "3", label: "Profit & pricing math" },
      OPT_MAIN,
      OPT_EXIT,
    ],
    input: { type: "text", placeholder: "Question or option", maxLength: MAX_INPUT_CHARS },
    action: "send",
  };
}

export function entertainmentMenuScreen(): UssdScreen {
  return {
    kind: "menu",
    step: "entertainment",
    menu: "entertainment",
    text: "PhoneBot Entertainment\nChoose an option or type a request:",
    options: [
      { key: "1", label: "Joke or riddle" },
      { key: "2", label: "Fun fact or trivia" },
      { key: "3", label: "Short story or game" },
      OPT_MAIN,
      OPT_EXIT,
    ],
    input: { type: "text", placeholder: "Request or option", maxLength: MAX_INPUT_CHARS },
    action: "send",
  };
}

export function quizFooter(): string {
  return "Reply with your answer, 9. Menu, 0. Exit";
}

export function expiredScreen(): UssdScreen {
  return {
    kind: "expired",
    step: "expired",
    text: "This session has expired",
    options: [],
    input: null,
    action: "ok",
    status: "info",
  };
}

export function endedScreen(): UssdScreen {
  return {
    kind: "ended",
    step: "ended",
    text: "Call ended",
    options: [],
    input: null,
    action: "ok",
  };
}

export function loadingScreen(): UssdScreen {
  return {
    kind: "loading",
    step: "loading",
    text: "USSD code running…",
    options: [],
    input: null,
    action: "ok",
  };
}

/** Error screens keep the caller in place; the dialog shows the message with OK. */
export function offlineScreen(): UssdScreen {
  return {
    kind: "error",
    step: "error",
    text: "No network\nCheck your connection and try again.",
    options: [{ key: "1", label: "Run offline demo" }],
    input: null,
    action: "ok",
    status: "error",
  };
}

export function busyScreen(): UssdScreen {
  return {
    kind: "error",
    step: "error",
    text: "All lines are busy. Please try again shortly.",
    options: [{ key: "1", label: "Try again" }, OPT_MAIN, OPT_EXIT],
    input: { type: "numeric", placeholder: "Enter option", maxLength: 6 },
    action: "send",
    status: "error",
  };
}

export function dialLimitScreen(): UssdScreen {
  return {
    kind: "error",
    step: "error",
    text: "Too many calls from this network. Please wait a minute and dial again.",
    options: [],
    input: null,
    action: "ok",
    status: "error",
  };
}

export function rateLimitScreen(): UssdScreen {
  return {
    kind: "error",
    step: "error",
    text: "Too many requests. Please wait a minute, then type again.",
    options: [OPT_MAIN, OPT_EXIT],
    input: { type: "text", placeholder: "Wait a minute", maxLength: MAX_INPUT_CHARS },
    action: "send",
    status: "error",
  };
}

/** Normalise user input: trim ends, collapse runs of whitespace into single spaces. */
export function normalizeInput(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}
