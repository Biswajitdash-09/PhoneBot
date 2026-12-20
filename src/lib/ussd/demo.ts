/**
 * Demo mode content: deterministic answers and quizzes used when no
 * OpenRouter key is configured, plus the shared word-by-word streamer that
 * simulates token streaming for demo and offline mode.
 */
import { pickQuiz } from "./quiz-bank";
import type { LlmTask, QuizContext } from "./types";

const PHOTOSYNTHESIS =
  "Photosynthesis is how plants make food. Using sunlight, they turn water and carbon dioxide into sugar and release oxygen. Chlorophyll in the leaves captures the light energy that powers it.";

const FOOTBALL =
  "Football is a team sport where two sides of eleven players try to score by getting the ball into the other team's goal. Most of the world calls it football; in the US it is soccer.";

const BUSINESS_IDEAS =
  "Start with a problem you can see around you. Test a small paid offer with ten real customers before you spend on stock or ads. Growth comes from repeat buyers, not one-off sales.";

const MARKETING =
  "Pick one customer group and one channel where they already spend time. Say clearly what you solve and show proof. Ask every happy customer for a referral or a review.";

const PRICING =
  "Price equals costs plus the margin you deserve. If a product costs 60 to make and sells for 100, your profit is 40 and your margin is 40 percent. Track that number for every sale.";

const JOKE = "Why did the phone go to therapy? It had too many unresolved calls.";

const FACT =
  "Octopuses have three hearts and blue blood. Two hearts pump blood to the gills, while the third pumps it to the rest of the body.";

const STORY =
  "The robot opened a bakery. Every loaf came out perfect, but nobody visited. On day three it added one burnt loaf to the window, and by noon the shop was full.";

const AI_ANSWER =
  "AI is software that learns patterns from examples instead of following only fixed rules. Large language models like the free ones behind PhoneBot predict text to answer your questions.";

const WATER_CYCLE =
  "Water evaporates from oceans and lakes, rises, cools into clouds, then falls as rain or snow. That loop, powered by the sun, moves fresh water around the planet.";

const SLEEP =
  "Sleep is when your brain sorts memories and your body repairs itself. Most adults do best with seven to nine hours, at regular times.";

const MONEY =
  "Save money by paying yourself first: move a small fixed amount aside the day you get paid. Then track three weeks of spending to see where the rest leaks.";

const CLIMATE =
  "Climate change is the long-term warming of Earth caused mainly by burning fossil fuels, which adds carbon dioxide to the air. It shifts rainfall, heatwaves and sea levels.";

const SPACE =
  "Space is the near-vacuum between stars and planets. It has no air, so sound cannot travel through it, and satellites stay in orbit by falling around Earth.";

const UNKNOWN_ASK =
  "Demo mode only has a few canned answers. Add an OPENROUTER_API_KEY to let free AI models answer this for real.";

type KeywordAnswer = { keywords: string[]; text: string };

const KEYWORD_ANSWERS: KeywordAnswer[] = [
  { keywords: ["photosynth", "plant"], text: PHOTOSYNTHESIS },
  { keywords: ["football", "soccer"], text: FOOTBALL },
  { keywords: ["business idea", "startup", "start a business", "new business"], text: BUSINESS_IDEAS },
  { keywords: ["marketing", "customer", "advertis", "sell more"], text: MARKETING },
  { keywords: ["price", "pricing", "profit", "margin", "cost"], text: PRICING },
  { keywords: ["water cycle", "rain", "cloud"], text: WATER_CYCLE },
  { keywords: ["sleep", "tired"], text: SLEEP },
  { keywords: ["save money", "saving", "budget"], text: MONEY },
  { keywords: ["climate", "global warming"], text: CLIMATE },
  { keywords: ["space", "planet", "solar system"], text: SPACE },
  { keywords: ["artificial intelligence", "what is ai", " ai ", "chatbot", "llm"], text: AI_ANSWER },
];

function keywordAnswer(question: string): string | null {
  const haystack = ` ${question.toLowerCase()} `;
  for (const entry of KEYWORD_ANSWERS) {
    if (entry.keywords.some((keyword) => haystack.includes(keyword))) return entry.text;
  }
  return null;
}

/** Deterministic canned answer for a task (demo mode and offline demo). */
export function demoAnswer(task: LlmTask): string {
  switch (task.kind) {
    case "ask":
      return keywordAnswer(task.question) ?? UNKNOWN_ASK;
    case "learn":
      return keywordAnswer(` ${task.topic} `) ?? UNKNOWN_ASK;
    case "followup": {
      const topicAnswer = keywordAnswer(` ${task.topic} `);
      return topicAnswer ?? UNKNOWN_ASK;
    }
    case "business": {
      if (task.subtopic === "ideas") return BUSINESS_IDEAS;
      if (task.subtopic === "marketing") return MARKETING;
      if (task.subtopic === "pricing") return PRICING;
      return keywordAnswer(` ${task.question} `) ?? BUSINESS_IDEAS;
    }
    case "joke":
      return JOKE;
    case "fact":
      return FACT;
    case "story":
      return STORY;
    case "entertainment": {
      const request = task.request.toLowerCase();
      if (request.includes("joke") || request.includes("riddle")) return JOKE;
      if (request.includes("fact") || request.includes("trivia")) return FACT;
      if (request.includes("story")) return STORY;
      return keywordAnswer(` ${request} `) ?? JOKE;
    }
    case "quiz":
      return "";
  }
}

/** Deterministic quiz for a topic; `variant` rotates entries for "Quiz me on this". */
export function demoQuiz(topic: string, variant = 0): QuizContext {
  return pickQuiz(topic, variant);
}

export type DemoStreamOptions = {
  /** Milliseconds between word chunks. */
  delayMs?: number;
  /** Abort signal to stop early (used by tests). */
  signal?: AbortSignal;
};

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

/**
 * Emit text word by word (1-2 words per chunk) to mimic token streaming.
 * Resolves with the complete text that was emitted.
 */
export async function demoStreamText(
  text: string,
  onDelta: (delta: string) => void,
  opts: DemoStreamOptions = {},
): Promise<string> {
  const delayMs = opts.delayMs ?? 26;
  const words = text.split(/\s+/).filter(Boolean);
  let emitted = "";
  let index = 0;
  while (index < words.length) {
    if (opts.signal?.aborted) break;
    const step = index % 3 === 0 ? 2 : 1;
    const chunk = words.slice(index, index + step).join(" ");
    index += step;
    const piece = emitted ? ` ${chunk}` : chunk;
    emitted += piece;
    onDelta(piece);
    if (index < words.length) await sleep(delayMs, opts.signal);
  }
  return emitted;
}
