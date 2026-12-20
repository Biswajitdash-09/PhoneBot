/**
 * PhoneBot's server-authoritative USSD state machine.
 * Pure and isomorphic: the API uses it on the server, the offline demo and
 * tests use the exact same transitions on the client.
 */
import {
  MAX_INPUT_CHARS,
  OPT_EXIT,
  OPT_MAIN,
  OPT_MORE,
  businessMenuScreen,
  endedScreen,
  entertainmentMenuScreen,
  expiredScreen,
  learnMenuScreen,
  mainMenuScreen,
  normalizeInput,
  optionsLength,
  quizFooter,
  screenText,
} from "./copy";
import {
  askPrompt,
  businessPrompt,
  businessPromptFor,
  entertainmentPrompt,
  followupPrompt,
  quizTopicPrompt,
  shortTopic,
  storyPrompt,
} from "./prompts";
import { paginateText, sanitizeForUssd, truncateWords } from "./text";
import type {
  FollowUp,
  FlowStep,
  LlmTask,
  MenuId,
  Phase,
  PromptKind,
  PromptSpec,
  QuizContext,
  ResponseContext,
  SessionCore,
  UssdChoice,
  UssdOption,
  UssdScreen,
} from "./types";

export const DEFAULT_MAX_CHARS = 182;
export const BUSY_MESSAGE = "All lines are busy. Please try again shortly.";

const PROMPT_STEP: Record<PromptKind, FlowStep> = {
  ask: "ask",
  quiz_topic: "quiz",
  followup: "answer",
  business: "business",
  business_ideas: "business",
  business_marketing: "business",
  business_pricing: "business",
  entertainment: "entertainment",
  entertainment_story: "entertainment",
};

/** Screen shown while a prompt waits for the user's typed reply. */
export function promptScreen(prompt: PromptSpec): UssdScreen {
  return {
    kind: "prompt",
    step: PROMPT_STEP[prompt.kind],
    text: prompt.hint ? `${prompt.label}\n${prompt.hint}` : prompt.label,
    options: [OPT_MAIN, OPT_EXIT],
    input: {
      type: "text",
      placeholder: prompt.placeholder ?? "Type your reply",
      maxLength: MAX_INPUT_CHARS,
    },
    action: "send",
  };
}

/** Options shown on the final page of an answer, derived from its follow-up. */
export function lastOptionsFor(followUp: FollowUp): UssdOption[] {
  if (followUp.type === "followup-or-quiz") {
    return [
      { key: "1", label: "Ask follow-up" },
      { key: "2", label: "Quiz me on this" },
      OPT_MAIN,
      OPT_EXIT,
    ];
  }
  return [{ key: "1", label: followUp.label }, OPT_MAIN, OPT_EXIT];
}

/** What pressing "1" on the last page of an answer should do next. */
export function followUpForTask(task: LlmTask): FollowUp {
  switch (task.kind) {
    case "ask":
      return { type: "prompt", label: "Ask another question", prompt: askPrompt() };
    case "learn":
      return { type: "followup-or-quiz", topic: task.topic };
    case "followup":
      return { type: "prompt", label: "Ask another question", prompt: followupPrompt(task.topic) };
    case "business":
      return { type: "prompt", label: "Ask another question", prompt: businessPromptFor(task.subtopic) };
    case "joke":
      return { type: "rerun", label: "Another one", task: { kind: "joke" } };
    case "fact":
      return { type: "rerun", label: "Another one", task: { kind: "fact" } };
    case "story":
      return { type: "rerun", label: "Another one", task: { kind: "story", theme: task.theme } };
    case "entertainment":
      return { type: "rerun", label: "Another one", task };
    case "quiz":
      return { type: "followup-or-quiz", topic: task.topic };
  }
}

/** Render the current page of a response context into a USSD screen. */
export function answerScreen(response: ResponseContext): UssdScreen {
  const isLast = response.pageIndex >= response.pages.length - 1;
  const screen: UssdScreen = {
    kind: response.failed && isLast ? "error" : "answer",
    step: response.failed && isLast ? "error" : "answer",
    text: response.pages[response.pageIndex] ?? "",
    options: isLast ? response.lastOptions : response.moreOptions,
    input: { type: "numeric", placeholder: "Enter option", maxLength: 6 },
    action: "send",
    incomplete: response.incomplete || undefined,
    status: response.failed && isLast ? "error" : undefined,
  };
  if (response.pages.length > 1) {
    screen.pagination = { index: response.pageIndex + 1, total: response.pages.length };
  }
  return screen;
}

/** Render a quiz question screen (question + A/B/C choices + reply hint). */
export function quizScreen(quiz: QuizContext): UssdScreen {
  return {
    kind: "quiz",
    step: "quiz",
    menu: "learn",
    text: `Quiz (${quiz.topic}): ${quiz.question}`,
    choices: quiz.choices,
    footer: quizFooter(),
    options: [],
    input: { type: "text", placeholder: "Type A, B or C", maxLength: 60 },
    action: "send",
  };
}

function measureQuiz(quiz: QuizContext): number {
  return screenText(quizScreen(quiz)).length;
}

/** Trim topic, question and choice labels so the whole quiz screen fits `maxChars`. */
export function fitQuizToScreen(quiz: QuizContext, maxChars = DEFAULT_MAX_CHARS): QuizContext {
  const fitted: QuizContext = {
    ...quiz,
    topic: shortTopic(quiz.topic, 18),
    choices: quiz.choices.map((choice) => ({ ...choice })),
  };
  if (measureQuiz(fitted) <= maxChars) return fitted;

  const choicesLen =
    fitted.choices.reduce((sum, choice) => sum + choice.key.length + 2 + choice.label.length, 0) +
    Math.max(0, fitted.choices.length - 1);
  const prefix = `Quiz (${fitted.topic}): `;
  const textBudget = maxChars - quizFooter().length - 1 - 1 - choicesLen;
  fitted.question = truncateWords(fitted.question, Math.max(20, textBudget - prefix.length));
  if (measureQuiz(fitted) <= maxChars) return fitted;

  const over = measureQuiz(fitted) - maxChars;
  const perChoice = Math.ceil(over / Math.max(1, fitted.choices.length)) + 1;
  fitted.choices = fitted.choices.map((choice) => ({
    ...choice,
    label: truncateWords(choice.label, Math.max(6, choice.label.length - perChoice)),
  }));
  if (measureQuiz(fitted) <= maxChars) return fitted;

  fitted.question = truncateWords(fitted.question, 16);
  return fitted;
}

/** Match a typed answer ("B", "2", "sunlight", "I think sunlight") to a choice. */
export function matchQuizAnswer(quiz: QuizContext, input: string): UssdChoice | null {
  const raw = input.trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const byKey = quiz.choices.find((choice) => choice.key.toUpperCase() === upper);
  if (byKey) return byKey;
  if (/^[1-9]$/.test(raw)) {
    const index = Number(raw) - 1;
    if (index < quiz.choices.length) return quiz.choices[index];
  }
  const lower = raw.toLowerCase();
  const byLabel = quiz.choices.find((choice) => choice.label.toLowerCase() === lower);
  if (byLabel) return byLabel;
  return (
    quiz.choices.find(
      (choice) => choice.label.length >= 3 && lower.includes(choice.label.toLowerCase()),
    ) ?? null
  );
}

function quizResultScreen(quiz: QuizContext, correct: boolean, maxChars: number): UssdScreen {
  const answer = quiz.choices.find((choice) => choice.key === quiz.answerKey) ?? quiz.choices[0];
  const prefix = correct
    ? "Correct! "
    : `Not quite. The answer is ${answer?.key ?? "A"}) ${answer?.label ?? ""}. `;
  const options = lastOptionsFor({ type: "followup-or-quiz", topic: quiz.topic });
  const budget = maxChars - optionsLength(options) - 1;
  const explanation = truncateWords(quiz.explanation, Math.max(12, budget - prefix.length));
  return {
    kind: "result",
    step: "quiz-result",
    menu: "learn",
    text: `${prefix}${explanation}`,
    options,
    input: { type: "numeric", placeholder: "Enter option", maxLength: 6 },
    action: "send",
    status: correct ? "success" : "error",
  };
}

export type FsmResult =
  | {
      type: "screen";
      core: SessionCore;
      screen: UssdScreen;
      userText: string | null;
      botText: string | null;
    }
  | { type: "llm"; core: SessionCore; userText: string; task: LlmTask };

export function initialCore(): SessionCore {
  const screen = mainMenuScreen();
  return {
    phase: "MENU",
    menu: "main",
    prompt: null,
    response: null,
    quiz: null,
    pending: null,
    screen,
    step: "main",
    turns: 0,
  };
}

export function expireCore(core: SessionCore): SessionCore {
  return {
    ...core,
    phase: "EXPIRED",
    pending: null,
    screen: expiredScreen(),
    step: "expired",
  };
}

function withScreen(
  core: SessionCore,
  patch: Partial<SessionCore>,
  screen: UssdScreen,
  userText: string | null,
  botText: string | null,
): FsmResult {
  const next: SessionCore = { ...core, ...patch, screen, step: screen.step };
  return { type: "screen", core: next, screen, userText, botText };
}

function repeat(core: SessionCore, input: string | null): FsmResult {
  if (input === null) {
    return { type: "screen", core, screen: core.screen, userText: null, botText: null };
  }
  return {
    type: "screen",
    core,
    screen: core.screen,
    userText: input,
    botText: screenText(core.screen),
  };
}

function mainMenuResult(core: SessionCore, input: string): FsmResult {
  const screen = mainMenuScreen();
  return withScreen(
    core,
    { phase: "MENU", menu: "main", prompt: null, response: null, quiz: null, pending: null },
    screen,
    input,
    screenText(screen),
  );
}

function menuResult(core: SessionCore, menu: MenuId, screen: UssdScreen, input: string): FsmResult {
  return withScreen(
    core,
    { phase: "MENU", menu, prompt: null, response: null, quiz: null, pending: null },
    screen,
    input,
    screenText(screen),
  );
}

function promptResult(core: SessionCore, prompt: PromptSpec, input: string): FsmResult {
  const screen = promptScreen(prompt);
  return withScreen(
    core,
    { phase: "PROMPT", menu: null, prompt, response: null, quiz: null, pending: null },
    screen,
    input,
    screenText(screen),
  );
}

function endedResult(core: SessionCore, input: string): FsmResult {
  const screen = endedScreen();
  return withScreen(
    core,
    { phase: "ENDED", prompt: null, response: null, quiz: null, pending: null },
    screen,
    input,
    screenText(screen),
  );
}

function llmResult(core: SessionCore, userText: string, task: LlmTask): FsmResult {
  const followUp = followUpForTask(task);
  const next: SessionCore = {
    ...core,
    phase: "PROCESSING",
    prompt: null,
    response: null,
    quiz: null,
    pending: { task, followUp },
    turns: core.turns + 1,
  };
  return { type: "llm", core: next, userText, task };
}

function applyMenuInput(core: SessionCore, input: string, isNumeric: boolean): FsmResult {
  const menu = core.menu ?? "main";

  if (menu === "main") {
    if (isNumeric) {
      if (input === "1") return promptResult(core, askPrompt(), input);
      if (input === "2") return menuResult(core, "learn", learnMenuScreen(), input);
      if (input === "3") return menuResult(core, "business", businessMenuScreen(), input);
      if (input === "4") return menuResult(core, "entertainment", entertainmentMenuScreen(), input);
    }
    return repeat(core, input);
  }

  if (menu === "learn") {
    if (isNumeric) {
      if (input === "1") return promptResult(core, quizTopicPrompt(), input);
      return repeat(core, input);
    }
    return llmResult(core, input, { kind: "learn", topic: input });
  }

  if (menu === "business") {
    if (isNumeric) {
      if (input === "1") return promptResult(core, businessPrompt("ideas"), input);
      if (input === "2") return promptResult(core, businessPrompt("marketing"), input);
      if (input === "3") return promptResult(core, businessPrompt("pricing"), input);
      return repeat(core, input);
    }
    return llmResult(core, input, { kind: "business", subtopic: null, question: input });
  }

  // entertainment menu
  if (isNumeric) {
    if (input === "1") return llmResult(core, input, { kind: "joke" });
    if (input === "2") return llmResult(core, input, { kind: "fact" });
    if (input === "3") return promptResult(core, storyPrompt(), input);
    return repeat(core, input);
  }
  return llmResult(core, input, { kind: "entertainment", request: input });
}

function applyPromptInput(core: SessionCore, input: string): FsmResult {
  const prompt = core.prompt ?? askPrompt();
  switch (prompt.kind) {
    case "ask":
      return llmResult(core, input, { kind: "ask", question: input });
    case "quiz_topic":
      return llmResult(core, input, { kind: "quiz", topic: input });
    case "followup":
      return llmResult(core, input, {
        kind: "followup",
        topic: prompt.topic ?? "this topic",
        question: input,
      });
    case "business":
      return llmResult(core, input, { kind: "business", subtopic: null, question: input });
    case "business_ideas":
      return llmResult(core, input, { kind: "business", subtopic: "ideas", question: input });
    case "business_marketing":
      return llmResult(core, input, { kind: "business", subtopic: "marketing", question: input });
    case "business_pricing":
      return llmResult(core, input, { kind: "business", subtopic: "pricing", question: input });
    case "entertainment":
      return llmResult(core, input, { kind: "entertainment", request: input });
    case "entertainment_story":
      return llmResult(core, input, { kind: "story", theme: input });
  }
}

function applyQuizInput(core: SessionCore, input: string, maxChars: number): FsmResult {
  const quiz = core.quiz;
  if (!quiz) return repeat(core, input);
  const choice = matchQuizAnswer(quiz, input);
  if (!choice) return repeat(core, input);
  const correct = choice.key === quiz.answerKey;
  const screen = quizResultScreen(quiz, correct, maxChars);
  return withScreen(
    core,
    {
      phase: "QUIZ_RESULT",
      menu: "learn",
      prompt: null,
      response: null,
      pending: null,
      screen,
      step: "quiz-result",
    },
    screen,
    input,
    screenText(screen),
  );
}

function applyQuizResultInput(core: SessionCore, input: string): FsmResult {
  const quiz = core.quiz;
  const topic = quiz?.topic ?? "general";
  if (input === "1") return promptResult(core, followupPrompt(topic), input);
  if (input === "2") return llmResult(core, input, { kind: "quiz", topic });
  return repeat(core, input);
}

function applyResponseInput(core: SessionCore, input: string, maxChars: number): FsmResult {
  const response = core.response;
  if (!response) return repeat(core, input);

  if (input === "1") {
    if (response.pageIndex < response.pages.length - 1) {
      const nextResponse: ResponseContext = { ...response, pageIndex: response.pageIndex + 1 };
      const screen = answerScreen(nextResponse);
      return withScreen(
        core,
        { response: nextResponse, screen, step: screen.step },
        screen,
        input,
        screenText(screen),
      );
    }
    const followUp = response.followUp;
    if (followUp.type === "prompt") return promptResult(core, followUp.prompt, input);
    if (followUp.type === "rerun") return llmResult(core, input, followUp.task);
    return promptResult(core, followupPrompt(followUp.topic), input);
  }

  if (input === "2" && response.followUp.type === "followup-or-quiz") {
    return llmResult(core, input, { kind: "quiz", topic: response.followUp.topic });
  }

  // A stale maxChars never matters for a repeated screen: the page was already fitted.
  void maxChars;
  return repeat(core, input);
}

/** Apply one user input to the session state. */
export function applyInput(
  core: SessionCore,
  rawInput: string,
  maxChars = DEFAULT_MAX_CHARS,
): FsmResult {
  if (core.phase === "EXPIRED" || core.phase === "ENDED" || core.phase === "PROCESSING") {
    return { type: "screen", core, screen: core.screen, userText: null, botText: null };
  }

  const input = normalizeInput(rawInput).slice(0, MAX_INPUT_CHARS);
  if (!input) return repeat(core, null);

  if (input === "0") return endedResult(core, input);
  if (input === "9") return mainMenuResult(core, input);

  switch (core.phase) {
    case "MENU":
      return applyMenuInput(core, input, /^\d+$/.test(input));
    case "PROMPT":
      return applyPromptInput(core, input);
    case "QUIZ":
      return applyQuizInput(core, input, maxChars);
    case "QUIZ_RESULT":
      return applyQuizResultInput(core, input);
    case "RESPONSE":
      return applyResponseInput(core, input, maxChars);
    default:
      return repeat(core, input);
  }
}

export type CompleteAnswerOptions = { maxChars?: number; incomplete?: boolean };

/** Finish a streamed answer: sanitise, paginate and move to RESPONSE. */
export function completeAnswer(
  core: SessionCore,
  rawText: string,
  opts: CompleteAnswerOptions = {},
): SessionCore {
  const maxChars = opts.maxChars ?? DEFAULT_MAX_CHARS;
  const pending = core.pending;
  if (!pending) return completeFailure(core, BUSY_MESSAGE, maxChars);

  const text = sanitizeForUssd(rawText);
  if (!text) return completeFailure(core, BUSY_MESSAGE, maxChars);

  const incomplete = Boolean(opts.incomplete);
  const followUp: FollowUp = incomplete
    ? { type: "rerun", label: "Retry", task: pending.task }
    : pending.followUp;
  const lastOptions = lastOptionsFor(followUp);
  const moreOptions = [OPT_MORE, OPT_MAIN, OPT_EXIT];
  const finalText = incomplete ? `${text} ...` : text;
  const budget = maxChars - Math.max(optionsLength(moreOptions), optionsLength(lastOptions)) - 1;
  const pages = paginateText(finalText, Math.max(16, budget));
  const response: ResponseContext = {
    task: pending.task,
    pages,
    pageIndex: 0,
    moreOptions,
    lastOptions,
    followUp,
    incomplete,
    failed: false,
  };
  const screen = answerScreen(response);
  return {
    ...core,
    phase: "RESPONSE",
    menu: null,
    prompt: null,
    quiz: null,
    pending: null,
    response,
    screen,
    step: screen.step,
  };
}

/** Turn a failed generation into a retryable USSD error screen. */
export function completeFailure(
  core: SessionCore,
  message: string,
  maxChars = DEFAULT_MAX_CHARS,
): SessionCore {
  const task: LlmTask = core.pending?.task ?? { kind: "ask", question: "" };
  const followUp: FollowUp = { type: "rerun", label: "Retry", task };
  const lastOptions: UssdOption[] = [{ key: "1", label: "Retry" }, OPT_MAIN, OPT_EXIT];
  const moreOptions = [OPT_MORE, OPT_MAIN, OPT_EXIT];
  const budget = maxChars - optionsLength(lastOptions) - 1;
  const response: ResponseContext = {
    task,
    pages: paginateText(message, Math.max(16, budget)),
    pageIndex: 0,
    moreOptions,
    lastOptions,
    followUp,
    incomplete: false,
    failed: true,
  };
  const screen = answerScreen(response);
  return {
    ...core,
    phase: "RESPONSE",
    menu: null,
    prompt: null,
    quiz: null,
    pending: null,
    response,
    screen,
    step: "error",
  };
}

/** Move a session to the quiz phase once a quiz has been generated. */
export function completeQuiz(
  core: SessionCore,
  quiz: QuizContext,
  maxChars = DEFAULT_MAX_CHARS,
): SessionCore {
  const fitted = fitQuizToScreen(quiz, maxChars);
  return {
    ...core,
    phase: "QUIZ",
    menu: "learn",
    prompt: null,
    response: null,
    pending: null,
    quiz: fitted,
    screen: quizScreen(fitted),
    step: "quiz",
  };
}

/** Default 182-character budget check used by tests and the engine. */
export function screenFits(screen: UssdScreen, maxChars = DEFAULT_MAX_CHARS): boolean {
  return screenText(screen).length <= maxChars;
}

export type { Phase };
