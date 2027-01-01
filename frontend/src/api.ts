export type Role = "learner" | "coach";
export type Mode = "tour" | "independent" | "paired";
export type Body = Record<string, string>;
export type Notice = {
  id: string;
  kind: "result" | "insight";
  decision: string;
  version: number;
  pattern: string;
  summary: string;
  before: number[];
  after: number[];
  metric: string;
  method: string;
  eligible: boolean;
  source: string;
  model?: string;
  rubric?: string;
  prompt?: string;
};
export type Attempt = {
  id: string;
  kind: string;
  seq: number;
  state: string;
  case: [string, string];
  drafts: Body[];
  disclosures: Notice[];
  scores: number[][];
  card?: { id: string; title: string; text: string };
};
export type Report = {
  category: string;
  focus: string;
  practice: string;
  next: string;
  method: string;
  pattern: string;
};
export type Transcript = {
  opening: string;
  turns: {
    quote: string | null;
    question: string;
    answer: string | null;
    action: string | null;
  }[];
};
type Grant<T> = { shared: boolean; content: T };
export type Reflection = Transcript & {
  growth?: PrivateGrowth;
  id: string;
  created: number;
  summary: string;
  revision: number;
  limit: number;
  state: string;
  provider: string;
  retries: number;
  snapshots: { report: Grant<Report>; transcript: Grant<Transcript> };
};
export type Shared = {
  id: string;
  report?: { id: string; content: Report };
  transcript?: { id: string; content: Transcript };
};
export type Strategy = {
  focus: string;
  tone: string;
  priority: string;
  duration: string;
  max_questions: number;
  partial?: boolean;
  review_fields?: string[];
};
export type Guide = {
  id: string;
  note?: string;
  settings: Strategy;
  source?: string;
  passage: number;
  status: string;
};
export type Policy = {
  max_questions?: number;
  tone?: string;
  allowed_card_types: string[];
  target_habits: string[];
  coach_rules: string[];
  approved_card_versions: string[];
  default_card_id: string;
};
export type State = {
  growth_enabled?: boolean;
  reflections: Reflection[];
  shared: Shared[];
  questions: Record<string, Record<string, string>>;
  guides: Guide[];
  role: Role;
  mode: Mode;
  provider: string;
  consent: boolean;
  eligible: boolean;
  current?: Attempt;
  entries: Notice[];
  catalog: Record<string, [string, string, string]>;
  policy: Policy;
  version: number;
  pin?: { tag: string; insight: string };
};
export const apiBase =
  (import.meta.env.VITE_API_URL || "").replace(/\/$/, "") + "/api";
export async function api(
  path: string,
  data?: unknown,
  method?: string,
  owner = false,
) {
  const token = sessionStorage.getItem(owner ? "owner" : "token");
  let res: Response;
  try {
    res = await fetch(apiBase + path, {
      method: method || (data ? "POST" : "GET"),
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(data ? { "Content-Type": "application/json" } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(100000),
    });
  } catch {
    throw Error(
      "The server is taking a little longer. Retry to restore your last save.",
    );
  }
  if (res.status === 401) {
    sessionStorage.clear();
    throw Error("This session has ended. Refresh for a fresh workspace.");
  }
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.detail ||
        "Could not reach the workbench. Please retry.",
    );
  return res.json();
}
export function storeTokens(tokens: { token: string; owner?: string }) {
  sessionStorage.setItem("token", tokens.token);
  if (tokens.owner) sessionStorage.setItem("owner", tokens.owner);
}
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const method = (m: string) =>
  ({
    ollama: "Local AI · Ollama",
    cloudflare: "Cloudflare Workers AI",
    rules: "Rule-based demo",
    sample: "Sample data",
  })[m] || m;

export type Habit = "assumption" | "steelman" | "evidence" | "premortem";
export type Observation = {
  id: string;
  turn: number;
  habit: Habit;
  quote: string | null;
  verdict: "observed" | "absent" | "unclear";
  disputed: boolean;
};
export type PrivateGrowth = {
  observations: Observation[];
  initial: number | null;
  final: number | null;
  shared: boolean;
  includes_confidence: boolean;
};
type Action = "answer" | "skip" | "mismatch" | "finish";
type Metric = [number, number];
type Question = { card: Habit; tone: string };
export type Projection = {
  method: string[];
  mode: string;
  opening: Record<Habit, boolean | null>;
  later: Record<Habit, boolean | null>;
  questions: (Question & { action: Action; shift: boolean | null })[];
  confidence?: [number, number];
};
export type GrowthPreview = {
  revision: number;
  preview_id: string;
  payload: Projection;
};
export type Group = {
  method: string[];
  mode: string;
  habits: Record<
    Habit,
    { opening: Metric; later: Metric; sequence: boolean[] }
  >;
  questions: (Question &
    Record<Action, number> & { presented: number; shift: Metric })[];
  confidence?: { count: number; change: number };
};
