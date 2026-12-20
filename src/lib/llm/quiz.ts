/**
 * Validates the JSON a model returns for a quiz and converts it into the
 * sanitised QuizContext used by the USSD screens.
 */
import { sanitizeForUssd, truncateWords } from "@/lib/ussd/text";
import type { QuizContext } from "@/lib/ussd/types";
import { z } from "zod";

const quizJsonSchema = z.object({
  topic: z.string().min(1).max(80),
  question: z.string().min(4).max(240),
  choices: z.array(z.string().min(1).max(80)).length(3),
  answerIndex: z.number().int().min(0).max(2),
  explanation: z.string().min(4).max(320),
});

const CHOICE_KEYS = ["A", "B", "C"] as const;

/** Strip any "A)" / "1." style prefix a model may add to quiz text. */
function stripChoicePrefix(text: string): string {
  return text.replace(/^[A-Ca-c1-3][).:]\s*/, "").trim();
}

export function parseQuizJson(raw: unknown): QuizContext | null {
  const parsed = quizJsonSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { topic, question, choices, answerIndex, explanation } = parsed.data;

  const cleanTopic = truncateWords(sanitizeForUssd(topic), 24);
  const cleanQuestion = sanitizeForUssd(stripChoicePrefix(question));
  const cleanChoices = choices.map((choice) => sanitizeForUssd(stripChoicePrefix(choice)));
  const cleanExplanation = sanitizeForUssd(explanation);

  if (!cleanTopic || !cleanQuestion || !cleanExplanation) return null;
  if (cleanChoices.some((choice) => choice.length === 0)) return null;

  return {
    topic: cleanTopic,
    question: cleanQuestion,
    choices: cleanChoices.map((label, index) => ({ key: CHOICE_KEYS[index], label })),
    answerKey: CHOICE_KEYS[answerIndex],
    explanation: cleanExplanation,
  };
}
