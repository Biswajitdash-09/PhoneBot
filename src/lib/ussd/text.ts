/**
 * Plain-text sanitiser and paginator for USSD answers.
 * USSD screens are GSM-7 text capped at 182 characters, so model output is
 * stripped of markdown, emoji and smart punctuation before it is paginated.
 */

/** Hard ceiling for a single model answer before pagination (characters). */
export const MAX_ANSWER_CHARS = 600;

const SMART_REPLACEMENTS: Array<[RegExp, string]> = [
  [/[\u2018\u2019\u201A\u201B\u2032]/g, "'"],
  [/[\u201C\u201D\u201E\u201F\u2033]/g, '"'],
  [/[\u2013\u2014\u2212]/g, "-"],
  [/[\u2026]/g, "..."],
  [/[\u00A0\u2007\u202F]/g, " "],
  [/[\u2022\u00B7\u25CF\u25AA]/g, " "],
];

/** Truncate text at a word boundary so it never exceeds `max` characters. */
export function truncateWords(text: string, max: number): string {
  if (max <= 0) return "";
  if (text.length <= max) return text;
  const slice = text.slice(0, max + 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > max * 0.5 ? lastSpace : max;
  return slice.slice(0, cut).replace(/[\s,;:.-]+$/, "");
}

/** Strip markdown, emoji, control characters and smart punctuation from model output. */
export function sanitizeForUssd(raw: string): string {
  if (!raw) return "";
  let text = raw.replace(/\r\n?/g, "\n");

  // Drop fenced-code markers but keep the words inside them.
  text = text.replace(/```[a-zA-Z0-9_-]*\n?/g, "");
  // Keep link labels, drop image syntax entirely.
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  // Unwrap inline emphasis and code spans.
  text = text.replace(/\*\*([^*]+)\*\*/g, "$1");
  text = text.replace(/__([^_]+)__/g, "$1");
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, "$1$2");
  text = text.replace(/`([^`]+)`/g, "$1");
  // Strip heading, quote and list markers at line starts.
  text = text.replace(/^[ \t]*#{1,6}[ \t]+/gm, "");
  text = text.replace(/^[ \t]*>[ \t]?/gm, "");
  text = text.replace(/^[ \t]*[-*+][ \t]+/gm, "");
  text = text.replace(/^[ \t]*\d{1,2}[.)][ \t]+/gm, "");

  for (const [pattern, replacement] of SMART_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }

  // Decompose accents, drop combining marks, then keep printable ASCII only.
  text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  text = text.replace(/[^\x20-\x7E\n]/g, "");
  // Collapse every whitespace run into one space so pagination is predictable.
  text = text.replace(/\s+/g, " ").trim();
  // Remove a leading speaker label such as "Answer:".
  text = text.replace(/^(answer|response|phonebot|assistant)\s*:\s*/i, "");
  return truncateWords(text, MAX_ANSWER_CHARS);
}

/** Preference threshold: sentence breaks in the last 45% of a page are used. */
const SENTENCE_BREAK_RATIO = 0.55;

/**
 * Split text into pages of at most `budget` characters. Breaks on word
 * boundaries and prefers finishing a sentence when one ends late in the page.
 */
export function paginateText(text: string, budget: number): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (budget < 16) throw new Error("Pagination budget must be at least 16 characters");
  if (clean.length <= budget) return [clean];

  const pages: string[] = [];
  let remaining = clean;

  while (remaining.length > budget) {
    let cut = -1;

    if (/\s/.test(remaining[budget] ?? "")) {
      cut = budget;
    } else {
      const window = remaining.slice(0, budget + 1);
      const lastSpace = window.lastIndexOf(" ");
      cut = lastSpace > 0 ? lastSpace : budget;
    }

    // Prefer ending the page on a sentence if one finishes late enough.
    const candidate = remaining.slice(0, cut);
    const sentenceEnd = Math.max(
      candidate.lastIndexOf(". "),
      candidate.lastIndexOf("! "),
      candidate.lastIndexOf("? "),
    );
    if (sentenceEnd > 0 && sentenceEnd + 1 >= budget * SENTENCE_BREAK_RATIO) {
      cut = sentenceEnd + 1;
    }

    const page = remaining.slice(0, cut).trim();
    if (page) pages.push(page);
    remaining = remaining.slice(cut).trimStart();
  }

  if (remaining) pages.push(remaining);
  return pages;
}
