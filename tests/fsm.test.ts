import { describe, expect, it } from "vitest";
import {
  BUSY_MESSAGE,
  DEFAULT_MAX_CHARS,
  applyInput,
  completeAnswer,
  completeFailure,
  completeQuiz,
  expireCore,
  initialCore,
  screenFits,
  type FsmResult,
} from "@/lib/ussd/fsm";
import { screenLength, screenText } from "@/lib/ussd/copy";
import { demoAnswer, demoQuiz } from "@/lib/ussd/demo";
import type { SessionCore, UssdScreen } from "@/lib/ussd/types";

function run(core: SessionCore, ...inputs: string[]): SessionCore {
  let next = core;
  for (const input of inputs) next = applyInput(next, input).core;
  return next;
}

/** Narrow an FSM result to its screen for assertions that expect no LLM task. */
function screenOf(result: FsmResult): UssdScreen {
  if (result.type !== "screen") throw new Error(`expected screen result, got ${result.type}`);
  return result.screen;
}

const LONG =
  "Photosynthesis is how plants make food. Using sunlight, they turn water and carbon dioxide into sugar and release oxygen. This process happens in the leaves and powers almost every food chain on Earth.";

describe("main menu", () => {
  it("starts with the PhoneBot greeting and the four options", () => {
    const core = initialCore();
    expect(core.phase).toBe("MENU");
    expect(core.screen.text).toContain("Welcome to PhoneBot!");
    expect(core.screen.text).toContain("Your AI companion.");
    expect(core.screen.options.map((option) => option.key)).toEqual(["1", "2", "3", "4"]);
    expect(screenFits(core.screen)).toBe(true);
  });

  it("repeats the screen on an invalid option", () => {
    const core = initialCore();
    const result = applyInput(core, "7");
    expect(result.type).toBe("screen");
    expect(screenOf(result)).toBe(core.screen);
    expect(result.core).toBe(core);
  });

  it("returns to the main menu with 9 and exits with 0", () => {
    const learn = run(initialCore(), "2");
    expect(learn.phase).toBe("MENU");
    expect(learn.menu).toBe("learn");
    expect(run(learn, "9").step).toBe("main");
    const ended = run(learn, "0");
    expect(ended.phase).toBe("ENDED");
    expect(ended.screen.action).toBe("ok");
  });

  it("ends on Cancel via expireCore only from the engine, and expiry locks input", () => {
    const core = run(initialCore(), "1");
    const expired = expireCore(core);
    expect(expired.phase).toBe("EXPIRED");
    expect(expired.screen.kind).toBe("expired");
    const after = applyInput(expired, "hello");
    expect(after.type).toBe("screen");
    expect(after.core).toBe(expired);
  });
});

describe("ask flow", () => {
  it("moves from option 1 to a text prompt and then to an LLM task", () => {
    const prompt = applyInput(initialCore(), "1");
    expect(prompt.type).toBe("screen");
    expect(prompt.core.phase).toBe("PROMPT");
    expect(screenOf(prompt).input?.type).toBe("text");

    const ask = applyInput(prompt.core, "What is photosynthesis?");
    expect(ask.type).toBe("llm");
    if (ask.type !== "llm") return;
    expect(ask.task).toEqual({ kind: "ask", question: "What is photosynthesis?" });
    expect(ask.core.phase).toBe("PROCESSING");
    expect(ask.userText).toBe("What is photosynthesis?");
  });

  it("paginates long answers with 1. More and keeps the last page options", () => {
    const ask = applyInput(run(initialCore(), "1"), "Explain photosynthesis");
    if (ask.type !== "llm") throw new Error("expected llm");
    const answered = completeAnswer(ask.core, LONG, { maxChars: DEFAULT_MAX_CHARS });
    expect(answered.phase).toBe("RESPONSE");
    expect(screenFits(answered.screen)).toBe(true);
    expect(answered.screen.options.map((option) => option.key)).toEqual(["1", "9", "0"]);
    expect(answered.screen.options[0].label).toBe("More");
    expect(answered.screen.pagination?.index).toBe(1);

    let core = answered;
    const seen = new Set<string>([core.screen.text]);
    while (core.response && core.response.pageIndex < core.response.pages.length - 1) {
      const next = applyInput(core, "1");
      expect(next.type).toBe("screen");
      core = next.core;
      expect(screenFits(core.screen)).toBe(true);
      seen.add(core.screen.text);
    }
    expect(core.screen.options[0].label).toBe("Ask another question");
    expect(core.response?.pages.length).toBe(seen.size);

    // 1 on the last page opens the next prompt; 2 on a learn answer starts a quiz.
    const another = applyInput(core, "1");
    expect(another.core.phase).toBe("PROMPT");
  });

  it("keeps partial text with a Retry option when the stream dropped", () => {
    const ask = applyInput(run(initialCore(), "1"), "Explain photosynthesis");
    if (ask.type !== "llm") throw new Error("expected llm");
    const partial = completeAnswer(ask.core, "Plants make food from sunlight", {
      incomplete: true,
      maxChars: DEFAULT_MAX_CHARS,
    });
    expect(partial.screen.text.endsWith("...")).toBe(true);
    expect(partial.screen.options[0].label).toBe("Retry");
    const retry = applyInput(partial, "1");
    expect(retry.type).toBe("llm");
    if (retry.type === "llm") expect(retry.task.kind).toBe("ask");
  });

  it("turns an empty or failed answer into the busy screen with Retry", () => {
    const ask = applyInput(run(initialCore(), "1"), "anything");
    if (ask.type !== "llm") throw new Error("expected llm");
    const failed = completeFailure(ask.core, BUSY_MESSAGE);
    expect(failed.screen.kind).toBe("error");
    expect(failed.screen.text).toBe(BUSY_MESSAGE);
    expect(failed.screen.options[0]).toEqual({ key: "1", label: "Retry" });
    expect(screenFits(failed.screen)).toBe(true);
  });
});

describe("learn and quiz flow", () => {
  it("accepts a topic directly on the learn menu", () => {
    const learn = run(initialCore(), "2");
    const result = applyInput(learn, "the water cycle");
    expect(result.type).toBe("llm");
    if (result.type === "llm") expect(result.task).toEqual({ kind: "learn", topic: "the water cycle" });
  });

  it("runs a quiz, marks correct and wrong answers, and offers a follow-up", () => {
    const prompt = applyInput(run(initialCore(), "2"), "1");
    expect(prompt.core.phase).toBe("PROMPT");
    const quizTask = applyInput(prompt.core, "football");
    expect(quizTask.type).toBe("llm");
    if (quizTask.type !== "llm") throw new Error("expected llm");
    expect(quizTask.task).toEqual({ kind: "quiz", topic: "football" });

    const quiz = demoQuiz("football");
    const core = completeQuiz(quizTask.core, quiz, DEFAULT_MAX_CHARS);
    expect(core.phase).toBe("QUIZ");
    expect(core.screen.choices?.map((choice) => choice.key)).toEqual(["A", "B", "C"]);
    expect(screenFits(core.screen)).toBe(true);

    // Lowercase and prefixed answers are accepted; invalid input repeats the question.
    expect(applyInput(core, "D").core).toBe(core);
    const correct = applyInput(core, quiz.answerKey.toLowerCase());
    expect(correct.core.phase).toBe("QUIZ_RESULT");
    const correctScreen = screenOf(correct);
    expect(correctScreen.kind).toBe("result");
    expect(correctScreen.status).toBe("success");
    expect(screenFits(correctScreen)).toBe(true);

    const wrongKey = quiz.choices.find((choice) => choice.key !== quiz.answerKey)!.key;
    const wrongScreen = screenOf(applyInput(core, wrongKey));
    expect(wrongScreen.status).toBe("error");
    expect(wrongScreen.text).toContain(quiz.choices.find((c) => c.key === quiz.answerKey)!.label);

    const followup = applyInput(correct.core, "1");
    expect(followup.core.phase).toBe("PROMPT");
    expect(applyInput(correct.core, "2").type).toBe("llm");
  });

  it("offers a quiz after a learn answer", () => {
    const learn = applyInput(run(initialCore(), "2"), "volcanoes");
    if (learn.type !== "llm") throw new Error("expected llm");
    const answered = completeAnswer(learn.core, "A volcano is an opening in the crust.", {
      maxChars: DEFAULT_MAX_CHARS,
    });
    expect(answered.screen.options[0].label).toBe("Ask follow-up");
    const quiz = applyInput(answered, "2");
    expect(quiz.type).toBe("llm");
    if (quiz.type === "llm") expect(quiz.task).toEqual({ kind: "quiz", topic: "volcanoes" });
  });
});

describe("business and entertainment", () => {
  it("routes business options to sub-prompts and free text to an LLM task", () => {
    const business = run(initialCore(), "3");
    expect(applyInput(business, "1").core.phase).toBe("PROMPT");
    const marketing = applyInput(business, "2");
    expect(marketing.type).toBe("screen");
    const pricing = applyInput(business, "3");
    const task = applyInput(pricing.core, "How should I price a product?");
    expect(task.type).toBe("llm");
    if (task.type === "llm") {
      expect(task.task).toEqual({
        kind: "business",
        subtopic: "pricing",
        question: "How should I price a product?",
      });
    }
  });

  it("routes entertainment options 1-3 and free-text requests", () => {
    const fun = run(initialCore(), "4");
    for (const [key, kind] of [
      ["1", "joke"],
      ["2", "fact"],
    ] as const) {
      const result = applyInput(fun, key);
      expect(result.type).toBe("llm");
      if (result.type === "llm") expect(result.task.kind).toBe(kind);
    }
    const story = applyInput(fun, "3");
    expect(story.core.phase).toBe("PROMPT");
    const storyTask = applyInput(story.core, "space");
    if (storyTask.type === "llm") expect(storyTask.task).toEqual({ kind: "story", theme: "space" });
    const free = applyInput(fun, "tell me a riddle");
    if (free.type === "llm") {
      expect(free.task).toEqual({ kind: "entertainment", request: "tell me a riddle" });
    }
  });

  it("re-runs entertainment with 1 on the last page", () => {
    const joke = applyInput(run(initialCore(), "4"), "1");
    if (joke.type !== "llm") throw new Error("expected llm");
    const answered = completeAnswer(joke.core, "Why did the scarecrow win? He was outstanding in his field.");
    expect(answered.screen.options[0].label).toBe("Another one");
    const again = applyInput(answered, "1");
    expect(again.type).toBe("llm");
    if (again.type === "llm") expect(again.task.kind).toBe("joke");
  });
});

describe("182-character budget", () => {
  const screens: UssdScreen[] = [
    initialCore().screen,
    screenOf(applyInput(initialCore(), "1")),
    screenOf(applyInput(initialCore(), "2")),
    screenOf(applyInput(initialCore(), "3")),
    screenOf(applyInput(initialCore(), "4")),
    screenOf(applyInput(run(initialCore(), "2"), "1")),
    completeQuiz(
      applyInput(run(initialCore(), "2"), "1").core as SessionCore,
      demoQuiz("space"),
    ).screen,
  ];

  it("every menu, prompt, answer, quiz and error screen fits the limit", () => {
    const ask = applyInput(run(initialCore(), "1"), "What is photosynthesis?");
    if (ask.type !== "llm") throw new Error("expected llm");
    const answered = completeAnswer(ask.core, demoAnswer({ kind: "ask", question: "photosynthesis" }), {
      maxChars: DEFAULT_MAX_CHARS,
    });
    screens.push(answered.screen, completeFailure(ask.core, BUSY_MESSAGE).screen);
    screens.push(expireCore(answered).screen);
    for (const screen of screens) {
      expect(screenLength(screen), screenText(screen)).toBeLessThanOrEqual(DEFAULT_MAX_CHARS);
      expect(screenText(screen).length).toBeLessThanOrEqual(DEFAULT_MAX_CHARS);
    }
  });
});
