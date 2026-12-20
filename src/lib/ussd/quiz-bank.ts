/**
 * Curated quiz bank: powers demo mode, offline mode and the last-resort
 * fallback when every free model fails to return valid quiz JSON.
 */
import type { QuizContext } from "./types";

export type QuizSeed = {
  topic: string;
  keywords: string[];
  question: string;
  choices: [string, string, string];
  answerIndex: 0 | 1 | 2;
  explanation: string;
};

export const QUIZ_BANK: QuizSeed[] = [
  {
    // Video-exact entry: the reference recording labels this plant question "football".
    topic: "football",
    keywords: ["football", "soccer"],
    question: "What powers plant food making?",
    choices: ["Moonlight", "Sunlight", "Wind"],
    answerIndex: 1,
    explanation: "Sunlight powers photosynthesis so plants turn water and air into food.",
  },
  {
    topic: "football",
    keywords: ["football", "soccer"],
    question: "How many players from one team start a match?",
    choices: ["Nine", "Ten", "Eleven"],
    answerIndex: 2,
    explanation: "Each football team starts with eleven players, including the goalkeeper.",
  },
  {
    topic: "plants",
    keywords: ["plant", "photosynth", "leaf", "leaves", "biology", "tree"],
    question: "Which gas do plants take in to make food?",
    choices: ["Oxygen", "Carbon dioxide", "Nitrogen"],
    answerIndex: 1,
    explanation: "Plants take in carbon dioxide and water, then use sunlight to make sugar and release oxygen.",
  },
  {
    topic: "space",
    keywords: ["space", "planet", "mars", "solar", "astronom", "star", "moon"],
    question: "Which planet is known as the Red Planet?",
    choices: ["Venus", "Jupiter", "Mars"],
    answerIndex: 2,
    explanation: "Mars looks red because its soil is rich in iron oxide, which is basically rust.",
  },
  {
    topic: "geography",
    keywords: ["geograph", "ocean", "earth", "continent", "country", "capital", "map"],
    question: "What is the largest ocean on Earth?",
    choices: ["Atlantic", "Indian", "Pacific"],
    answerIndex: 2,
    explanation: "The Pacific Ocean covers about a third of Earth's surface, more than all land combined.",
  },
  {
    topic: "animals",
    keywords: ["animal", "octopus", "nature", "wildlife", "bird", "fish"],
    question: "Which animal has three hearts?",
    choices: ["Octopus", "Dolphin", "Eagle"],
    answerIndex: 0,
    explanation: "An octopus has three hearts: two pump blood to the gills and one to the rest of its body.",
  },
  {
    topic: "business",
    keywords: ["business", "profit", "money", "startup", "finance", "econom"],
    question: "A product costs 60 and sells for 100. What is the profit?",
    choices: ["40", "60", "160"],
    answerIndex: 0,
    explanation: "Profit is selling price minus cost, so 100 minus 60 equals 40 per sale.",
  },
  {
    topic: "math",
    keywords: ["math", "maths", "number", "percent", "algebra", "fraction"],
    question: "What is 15 percent of 200?",
    choices: ["15", "30", "45"],
    answerIndex: 1,
    explanation: "Fifteen percent of 200 is 0.15 times 200, which equals 30.",
  },
  {
    topic: "water",
    keywords: ["water", "rain", "cloud", "weather", "river", "climate"],
    question: "What process turns water into vapour?",
    choices: ["Freezing", "Evaporation", "Melting"],
    answerIndex: 1,
    explanation: "Evaporation happens when heat gives water molecules enough energy to escape as vapour.",
  },
  {
    topic: "health",
    keywords: ["health", "sleep", "body", "food", "diet", "exercise", "cooking", "bread"],
    question: "How many hours of sleep do most adults need?",
    choices: ["3 to 4", "7 to 9", "12 to 14"],
    answerIndex: 1,
    explanation: "Most adults do best with seven to nine hours of sleep each night for memory and repair.",
  },
  {
    topic: "food",
    keywords: ["cook", "bread", "baking", "kitchen", "recipe", "food"],
    question: "Which ingredient makes bread rise?",
    choices: ["Salt", "Yeast", "Sugar"],
    answerIndex: 1,
    explanation: "Yeast eats sugars and releases carbon dioxide gas, which makes dough rise.",
  },
  {
    topic: "technology",
    keywords: ["tech", "computer", "ai", "internet", "robot", "software", "phone"],
    question: "What does AI stand for?",
    choices: ["Automatic Input", "Artificial Intelligence", "Active Internet"],
    answerIndex: 1,
    explanation: "AI stands for artificial intelligence: software that learns patterns from data to solve tasks.",
  },
  {
    topic: "history",
    keywords: ["history", "war", "wall", "ancient", "empire", "independence"],
    question: "Which wall fell in 1989?",
    choices: ["Great Wall", "Berlin Wall", "Hadrian's Wall"],
    answerIndex: 1,
    explanation: "The Berlin Wall fell in 1989, reuniting East and West Germany after 28 years.",
  },
  {
    topic: "general",
    keywords: [],
    question: "How many continents are there on Earth?",
    choices: ["Five", "Six", "Seven"],
    answerIndex: 2,
    explanation: "Earth has seven continents: Asia, Africa, North America, South America, Antarctica, Europe and Australia.",
  },
];

/** Convert a bank seed into the quiz context the FSM expects. */
export function seedToQuiz(seed: QuizSeed): QuizContext {
  const keys = ["A", "B", "C"];
  return {
    topic: seed.topic,
    question: seed.question,
    choices: seed.choices.map((label, index) => ({ key: keys[index], label })),
    answerKey: keys[seed.answerIndex],
    explanation: seed.explanation,
  };
}

/** Pick a quiz for `topic`; `variant` rotates between matching entries. */
export function pickQuiz(topic: string, variant = 0): QuizContext {
  const needle = topic.toLowerCase().trim();
  const matching = QUIZ_BANK.filter((seed) =>
    seed.keywords.some((keyword) => needle.includes(keyword)),
  );
  // Unknown topics fall back to the general-knowledge entry.
  if (matching.length === 0) return seedToQuiz(QUIZ_BANK[QUIZ_BANK.length - 1]);
  const index = ((variant % matching.length) + matching.length) % matching.length;
  return seedToQuiz(matching[index]);
}
