import { describe, expect, it } from "vitest";
import { MAX_ANSWER_CHARS, paginateText, sanitizeForUssd, truncateWords } from "@/lib/ussd/text";

describe("sanitizeForUssd", () => {
  it("strips markdown, emoji and smart punctuation", () => {
    const raw = "**Bold** and _italic_ — “quoted” 🚀\n\n# Heading\n- item one\n1. item two";
    const clean = sanitizeForUssd(raw);
    expect(clean).not.toMatch(/[*#“”—🚀]/);
    expect(clean).toContain("Bold and _italic_");
    expect(clean).toContain("Heading");
    expect(clean).toContain("item one");
    expect(clean).toContain("item two");
  });

  it("keeps link labels, drops images, and removes a leading speaker label", () => {
    expect(sanitizeForUssd("Answer: see [the docs](https://example.com) ![pic](x.png)")).toBe(
      "see the docs",
    );
  });

  it("collapses whitespace, strips accents and caps length", () => {
    const long = "café ".repeat(300);
    const clean = sanitizeForUssd(long);
    expect(clean.startsWith("cafe cafe")).toBe(true);
    expect(clean.length).toBeLessThanOrEqual(MAX_ANSWER_CHARS);
  });

  it("returns an empty string for empty input", () => {
    expect(sanitizeForUssd("")).toBe("");
    expect(sanitizeForUssd("🚀🚀")).toBe("");
  });
});

describe("paginateText", () => {
  const long =
    "Photosynthesis is how plants make food. Using sunlight, they turn water and carbon dioxide into sugar and release oxygen. This process happens in the leaves and powers almost every food chain on Earth.";

  it("returns one page when the text fits", () => {
    expect(paginateText("Short answer.", 182)).toEqual(["Short answer."]);
  });

  it("splits on word boundaries within the budget", () => {
    const pages = paginateText(long, 80);
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      expect(page.length).toBeLessThanOrEqual(80);
      expect(page.startsWith(" ")).toBe(false);
      expect(page.endsWith(" ")).toBe(false);
    }
    expect(pages.join(" ")).toBe(long);
  });

  it("prefers finishing a sentence late in the page", () => {
    const pages = paginateText(long, 70);
    expect(pages[0].endsWith(".")).toBe(true);
    expect(pages[0].length).toBeLessThanOrEqual(70);
  });

  it("handles empty text and rejects tiny budgets", () => {
    expect(paginateText("   ", 182)).toEqual([]);
    expect(() => paginateText(long, 8)).toThrow();
  });
});

describe("truncateWords", () => {
  it("cuts at a space when possible and trims trailing punctuation", () => {
    expect(truncateWords("hello wonderful world", 12)).toBe("hello wonder");
    expect(truncateWords("hello, world", 6)).toBe("hello");
    expect(truncateWords("short", 12)).toBe("short");
    expect(truncateWords("anything", 0)).toBe("");
  });
});
