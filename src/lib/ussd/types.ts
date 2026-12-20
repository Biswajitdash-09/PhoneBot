/**
 * Shared USSD types used by the server FSM, the API contract and the client
 * renderer. This module is isomorphic: no Node or DOM APIs.
 */

export type MenuId = "main" | "learn" | "business" | "entertainment";

export type FlowStep =
  | "idle"
  | "main"
  | "ask"
  | "learn"
  | "quiz"
  | "quiz-result"
  | "business"
  | "entertainment"
  | "answer"
  | "loading"
  | "expired"
  | "ended"
  | "error";

export type Phase =
  | "MENU"
  | "PROMPT"
  | "PROCESSING"
  | "QUIZ"
  | "QUIZ_RESULT"
  | "RESPONSE"
  | "EXPIRED"
  | "ENDED";

export type ScreenKind =
  | "menu"
  | "prompt"
  | "quiz"
  | "result"
  | "answer"
  | "expired"
  | "error"
  | "ended"
  | "loading";

export type UssdOption = { key: string; label: string };
export type UssdChoice = { key: string; label: string };

export type UssdInput = {
  type: "text" | "numeric";
  placeholder?: string;
  maxLength: number;
};

/** A single USSD screen: text + tappable option/choice rows + optional input line. */
export type UssdScreen = {
  kind: ScreenKind;
  text: string;
  options: UssdOption[];
  choices?: UssdChoice[];
  footer?: string;
  input: UssdInput | null;
  /** `ok` screens show a single OK button (expired / ended); `send` screens show Cancel + Send. */
  action: "send" | "ok";
  status?: "success" | "error" | "info";
  pagination?: { index: number; total: number };
  streaming?: boolean;
  incomplete?: boolean;
  step: FlowStep;
  menu?: MenuId;
};

export type PromptKind =
  | "ask"
  | "quiz_topic"
  | "followup"
  | "business"
  | "business_ideas"
  | "business_marketing"
  | "business_pricing"
  | "entertainment"
  | "entertainment_story";

export type PromptSpec = {
  kind: PromptKind;
  label: string;
  hint?: string;
  placeholder?: string;
  topic?: string;
};

export type BusinessSubtopic = "ideas" | "marketing" | "pricing";

export type LlmTask =
  | { kind: "ask"; question: string }
  | { kind: "learn"; topic: string }
  | { kind: "followup"; topic: string; question: string }
  | { kind: "business"; subtopic: BusinessSubtopic | null; question: string }
  | { kind: "joke" }
  | { kind: "fact" }
  | { kind: "story"; theme?: string }
  | { kind: "entertainment"; request: string }
  | { kind: "quiz"; topic: string };

export type FollowUp =
  | { type: "prompt"; label: string; prompt: PromptSpec }
  | { type: "rerun"; label: string; task: LlmTask }
  | { type: "followup-or-quiz"; topic: string };

export type ResponseContext = {
  task: LlmTask;
  pages: string[];
  pageIndex: number;
  moreOptions: UssdOption[];
  lastOptions: UssdOption[];
  followUp: FollowUp;
  incomplete: boolean;
  failed: boolean;
};

export type QuizContext = {
  topic: string;
  question: string;
  choices: UssdChoice[];
  answerKey: string;
  explanation: string;
};

/** The complete serialisable state of one USSD session (persisted as-is). */
export type SessionCore = {
  phase: Phase;
  menu: MenuId | null;
  prompt: PromptSpec | null;
  response: ResponseContext | null;
  quiz: QuizContext | null;
  pending: { task: LlmTask; followUp: FollowUp } | null;
  screen: UssdScreen;
  step: FlowStep;
  turns: number;
};

/** SSE events emitted by `POST /api/ussd` for LLM turns. */
export type UssdStreamEvent =
  | { event: "session"; data: { sessionId: string; model: string | null; expiresAt: string } }
  | { event: "delta"; data: { text: string } }
  | {
      event: "done";
      data: { screen: UssdScreen; state: Phase; expiresAt: string; model: string | null };
    }
  | {
      event: "error";
      data: { code: string; screen: UssdScreen; state: Phase; expiresAt: string };
    };

/** Session list row returned by `GET /api/sessions`. */
export type SessionSummary = {
  id: string;
  title: string;
  preview: string;
  createdAt: string;
  endedAt: string | null;
  endReason: string | null;
  state: Phase;
  expired: boolean;
  demo: boolean;
  model: string | null;
};

/** One transcript line returned with a session detail. */
export type MessageView = {
  id: string;
  role: "user" | "bot";
  text: string;
  kind: string;
  createdAt: string;
};

/** Full session detail returned by `GET /api/sessions/[id]`. */
export type SessionDetail = {
  session: SessionSummary;
  messages: MessageView[];
  screen: UssdScreen;
  expiresAt: string;
};

/** JSON response for non-streamed turns and for `dial`. */
export type UssdJsonResponse = {
  ok: boolean;
  sessionId: string | null;
  screen: UssdScreen;
  state: Phase;
  expiresAt: string | null;
  demo: boolean;
  model?: string | null;
  busy?: boolean;
  error?: string;
};
