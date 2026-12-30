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
export type Policy = {
  allowed_card_types: string[];
  target_habits: string[];
  coach_rules: string[];
  approved_card_versions: string[];
  default_card_id: string;
};
export type State = {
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
export const example: Body = {
  claim: "We should switch every team to shorter meetings.",
  reason: "Our team finished 12 tasks instead of 8 after we cut meeting time.",
  risk: "We might miss important updates with less time to talk.",
};
export const labels: Body = {
  claim: "My decision or claim",
  reason: "Why I believe this",
  risk: "What could go wrong",
  answer: "What would you decide, and why?",
};
