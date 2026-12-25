/**
 * Runtime configuration parsed from environment variables. Everything has a
 * safe default so the app boots locally with zero configuration (demo mode).
 */

export const DEFAULT_FREE_MODELS = [
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
];

export const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
export const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";

export type RateLimits = {
  dialPerMinute: number;
  llmPerMinute: number;
  llmPerDay: number;
  llmPerIpPerMinute: number;
};

export type Config = {
  appName: string;
  ussdCode: string;
  sessionTtlSeconds: number;
  maxChars: number;
  historyTtlDays: number;
  recentsLimit: number;
  openrouterApiKey: string;
  openrouterModels: string[];
  demoMode: boolean;
  mongoUri: string;
  mongoDbName: string;
  firstTokenTimeoutMs: number;
  streamTimeoutMs: number;
  quizTimeoutMs: number;
  autoDiscovery: boolean;
  rateLimits: RateLimits;
  nodeEnv: string;
};

type EnvSource = Record<string, string | undefined>;

function readInt(source: EnvSource, name: string, fallback: number, min: number, max: number): number {
  const raw = source[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function readFlag(source: EnvSource, name: string): boolean {
  const raw = (source[name] ?? "").trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

/** Keep only free-tier model IDs; anything without `:free` is dropped by policy. */
export function parseModelList(raw: string | undefined): string[] {
  const fromEnv = (raw ?? "")
    .split(",")
    .map((model) => model.trim())
    .filter((model) => model.endsWith(":free"));
  const unique = Array.from(new Set(fromEnv));
  return unique.length > 0 ? unique : [...DEFAULT_FREE_MODELS];
}

export function parseConfig(source: EnvSource): Config {
  const openrouterApiKey = (source.OPENROUTER_API_KEY ?? "").trim();
  const forcedDemo = readFlag(source, "DEMO_MODE");
  return {
    appName: (source.NEXT_PUBLIC_APP_NAME ?? "PhoneBot").trim() || "PhoneBot",
    ussdCode: (source.NEXT_PUBLIC_USSD_CODE ?? "*384*28168#").trim() || "*384*28168#",
    sessionTtlSeconds: readInt(source, "SESSION_TTL_SECONDS", 60, 15, 600),
    maxChars: readInt(source, "USSD_MAX_CHARS", 182, 120, 182),
    historyTtlDays: readInt(source, "HISTORY_TTL_DAYS", 30, 1, 365),
    recentsLimit: 20,
    openrouterApiKey,
    openrouterModels: parseModelList(source.OPENROUTER_MODELS),
    demoMode: forcedDemo || openrouterApiKey.length === 0,
    mongoUri: (source.MONGODB_URI ?? "").trim(),
    mongoDbName: (source.MONGODB_DB ?? "phonebot").trim() || "phonebot",
    firstTokenTimeoutMs: readInt(source, "LLM_FIRST_TOKEN_TIMEOUT_MS", 9000, 1000, 25000),
    streamTimeoutMs: readInt(source, "LLM_STREAM_TIMEOUT_MS", 22000, 3000, 28000),
    quizTimeoutMs: readInt(source, "LLM_QUIZ_TIMEOUT_MS", 14000, 2000, 25000),
    autoDiscovery: readFlag(source, "OPENROUTER_AUTO_DISCOVERY"),
    rateLimits: {
      dialPerMinute: readInt(source, "RATE_LIMIT_DIAL_PER_MINUTE", 30, 1, 1000),
      llmPerMinute: readInt(source, "RATE_LIMIT_LLM_PER_MINUTE", 12, 1, 1000),
      llmPerDay: readInt(source, "RATE_LIMIT_LLM_PER_DAY", 200, 1, 100000),
      llmPerIpPerMinute: readInt(source, "RATE_LIMIT_LLM_PER_IP_PER_MINUTE", 40, 1, 1000),
    },
    nodeEnv: source.NODE_ENV ?? "development",
  };
}

const globalCache = globalThis as { __pbConfig?: Config };

/** Process-wide config, parsed lazily on first use. */
export function getConfig(): Config {
  if (!globalCache.__pbConfig) {
    globalCache.__pbConfig = parseConfig(process.env);
  }
  return globalCache.__pbConfig;
}

/** Public subset safe to hand to client components. */
export function getPublicConfig(): { appName: string; ussdCode: string; demoMode: boolean; sessionTtlSeconds: number; historyTtlDays: number } {
  const config = getConfig();
  return {
    appName: config.appName,
    ussdCode: config.ussdCode,
    demoMode: config.demoMode,
    sessionTtlSeconds: config.sessionTtlSeconds,
    // Shown in the page copy and used to expire the browser's history copy
    historyTtlDays: config.historyTtlDays,
  };
}
