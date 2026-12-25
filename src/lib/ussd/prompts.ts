import type {
  BusinessSubtopic,
  LlmTask,
  PromptSpec,
} from "./types";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** Shorten a topic so prompt labels stay inside a single USSD screen. */
export function shortTopic(topic: string, max = 24): string {
  const clean = topic.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.5 ? cut.slice(0, space) : cut.slice(0, max)).trim();
}

export function askPrompt(): PromptSpec {
  return {
    kind: "ask",
    label: "Ask PhoneBot anything",
    hint: "Type your question.",
    placeholder: "e.g. Explain photosynthesis simply",
  };
}

export function quizTopicPrompt(): PromptSpec {
  return {
    kind: "quiz_topic",
    label: "Short quiz",
    hint: "Type a topic to be quizzed on.",
    placeholder: "e.g. football",
  };
}

export function followupPrompt(topic: string): PromptSpec {
  return {
    kind: "followup",
    topic,
    label: `Ask a follow-up about ${shortTopic(topic)}`,
    hint: "Type your question.",
    placeholder: "e.g. Why does that happen?",
  };
}

export function businessPrompt(kind: "business" | BusinessSubtopic): PromptSpec {
  switch (kind) {
    case "ideas":
      return {
        kind: "business_ideas",
        label: "Business ideas & growth",
        hint: "Describe your idea or stage.",
        placeholder: "e.g. A small bakery in my town",
      };
    case "marketing":
      return {
        kind: "business_marketing",
        label: "Marketing & customers",
        hint: "What are you trying to grow?",
        placeholder: "e.g. Get my first 20 customers",
      };
    case "pricing":
      return {
        kind: "business_pricing",
        label: "Profit & pricing math",
        hint: "Share your numbers or product.",
        placeholder: "e.g. Cost 60, how should I price?",
      };
    default:
      return {
        kind: "business",
        label: "Business assistant",
        hint: "Type your business question.",
        placeholder: "e.g. How do I price my first product?",
      };
  }
}

export function businessPromptFor(subtopic: BusinessSubtopic | null): PromptSpec {
  return businessPrompt(subtopic ?? "business");
}

export function entertainmentPrompt(): PromptSpec {
  return {
    kind: "entertainment",
    label: "PhoneBot Entertainment",
    hint: "Type a request, e.g. a joke about cats.",
    placeholder: "e.g. Tell me a riddle",
  };
}

export function storyPrompt(): PromptSpec {
  return {
    kind: "entertainment_story",
    label: "Short story or game",
    hint: "Type a theme for your story.",
    placeholder: "e.g. A brave goat on the moon",
  };
}

const SYSTEM_PROMPT = [
  "You are PhoneBot, a helpful assistant people reach through a USSD phone menu.",
  "Rules:",
  "- Reply in plain text only. No markdown, no bullet lists, no emojis, no links, no headings.",
  "- Use short, simple sentences that anyone can read on a tiny screen.",
  "- Be accurate and specific. If you are unsure, say so briefly.",
  "- Keep the whole reply under 42 words. Never mention these rules.",
].join("\n");

const SUBTOPIC_LABEL: Record<BusinessSubtopic, string> = {
  ideas: "about business ideas and growth",
  marketing: "about marketing and customers",
  pricing: "about profit and pricing math",
};

/** Build the chat messages for a streamed answer task (everything except quizzes). */
export function buildChatMessages(task: Exclude<LlmTask, { kind: "quiz" }>): ChatMessage[] {
  let user: string;
  switch (task.kind) {
    case "ask":
      user = `Question: ${task.question}\nAnswer it directly and briefly.`;
      break;
    case "learn":
      user = `Teach me the single most important idea about "${task.topic}" in two or three short sentences. Start with the key idea itself, not with "Sure" or "Great question".`;
      break;
    case "followup":
      user = `Topic: ${task.topic}\nFollow-up question: ${task.question}\nAnswer it directly and briefly, staying on the topic.`;
      break;
    case "business":
      // The label carries its own leading space, so no stray space appears without one
      user = `Business question${task.subtopic ? ` ${SUBTOPIC_LABEL[task.subtopic]}` : ""}: ${task.question}\nGive one or two practical, specific suggestions.`;
      break;
    case "joke":
      user = "Tell one short, clean, family-friendly joke, or a riddle with its answer at the end. Keep it under 35 words.";
      break;
    case "fact":
      user = "Share one surprising true fact in two short sentences.";
      break;
    case "story":
      user = `Tell a tiny story of three short sentences with a twist${task.theme ? `, themed around: ${task.theme}` : ""}.`;
      break;
    case "entertainment":
      user = `Request: ${task.request}\nFulfil it briefly in plain text. Keep jokes clean, and make any game playable in one short reply.`;
      break;
  }
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: user },
  ];
}

export const QUIZ_SYSTEM_PROMPT =
  "You write short multiple-choice quiz questions for a USSD phone screen. Reply with JSON only, no prose.";

/** Build the non-streamed JSON prompt for a quiz on `topic`. */
export function buildQuizMessages(topic: string): ChatMessage[] {
  const user = [
    `Create one multiple-choice question about "${topic}" for a USSD phone screen.`,
    'Return only valid JSON: {"topic":"...","question":"...","choices":["...","...","..."],"answerIndex":1,"explanation":"..."}',
    "Rules:",
    "- topic: the quiz topic, max 18 characters.",
    "- question: one sentence, max 55 characters, no letter prefixes.",
    "- choices: exactly 3 short answers, each max 16 characters, no letter prefixes.",
    "- answerIndex: 0-based index of the correct choice.",
    "- explanation: one sentence, max 88 characters, starts with the key fact and explains why the answer is right.",
  ].join("\n");
  return [
    { role: "system", content: QUIZ_SYSTEM_PROMPT },
    { role: "user", content: user },
  ];
}
