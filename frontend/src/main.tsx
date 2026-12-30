import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowLeftRight,
  ArrowLeft,
  Layers,
  LockKeyhole,
  ChartNoAxesCombined,
  NotebookPen,
  Check,
  PenLine,
  Flag,
  RefreshCw,
  CircleHelp,
  EyeOff,
  X,
  ShieldCheck,
  ChevronRight,
  RotateCcw,
  LoaderCircle,
  PlayCircle,
  Lightbulb,
  Compass,
  Target,
  BookmarkCheck,
  ScanSearch,
  UserRound,
  Ellipsis,
} from "lucide-react";
import { api, storeTokens, sum, method, example, labels } from "./api";
import type { State, Mode, Body, Notice, Attempt } from "./api";
import { Cards, Landscape } from "./Art";
import { Coach, Progress } from "./Coach";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./style.css";

type Task = () => Promise<State>;
export type Run = (task: Task, message?: string, home?: boolean) => void;
const media = import.meta.env.VITE_VIDEO_URL || "/walkthrough.mp4";
const stepNames = ["Draft", "Reflect", "Compare"];

async function fetchCurrent() {
  const s: State = await api("/me");
  if (s.role === "learner" && !s.current)
    return api("/attempts", {
      kind: s.mode === "independent" ? "pre" : "practice",
    });
  return s;
}
async function initialize(mode: Mode, consent: boolean) {
  if (sessionStorage.owner) await api("/demo", undefined, "DELETE", true);
  sessionStorage.clear();
  storeTokens(await api("/demo", { mode, consent }));
  return fetchCurrent();
}

function App() {
  const [s, set] = useState<State>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [page, go] = useState("home");
  const [dialog, show] = useState(""),
    [note, tell] = useState(""),
    [code, enter] = useState("");
  const [pairKeys, keys] = useState<Body>({});
  const [provider, prov] = useState(""),
    [slow, delay] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const run: Run = async (task, message = "", home = false) => {
    if (busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      const next = await task();
      set(next);
      show("");
      tell(message);
      if (home) {
        go("home");
        window.scrollTo(0, 0);
      }
    } catch (e) {
      fail((e as Error).message);
      show("");
    } finally {
      wait(false);
    }
  };
  async function boot() {
    const { provider: p } = await api("/health");
    prov(p);
    if (sessionStorage.token) return fetchCurrent();
    return initialize("tour", false);
  }
  useEffect(() => {
    run(boot);
    const timer = setTimeout(() => delay(true), 4500);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (dialog) modal.current?.showModal();
    else {
      modal.current?.close();
      keys({});
      enter("");
    }
  }, [dialog]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => tell(""), 3200);
    return () => clearTimeout(timer);
  }, [note]);
  useEffect(() => {
    if (!busy && s?.current?.state === "pending") {
      const t = setTimeout(() => run(fetchCurrent), 4000);
      return () => clearTimeout(t);
    }
  }, [busy, s]);
  const coach = s?.role === "coach",
    owner = !!sessionStorage.owner;
  const nav = (p: string) => {
    go(p);
    window.scrollTo(0, 0);
  };
  const start = (mode: Mode) => run(() => initialize(mode, true), "", true);
  const swap = () =>
    run(
      async () => {
        storeTokens(
          await api(
            "/demo/switch",
            { role: coach ? "learner" : "coach" },
            undefined,
            true,
          ),
        );
        return fetchCurrent();
      },
      "",
      true,
    );
  const confirm = () => {
    if (dialog === "process") start("tour");
    else if (dialog === "switch") swap();
    else if (dialog === "test") start("independent");
    else start("tour");
  };
  return (
    <>
      <header>
        <div className="shell top">
          <button className="brand" onClick={() => nav("home")}>
            <img src="/mark.svg" alt="" />
            Second Thought
          </button>
          <nav>
            {(coach
              ? ["Dashboard", "Blueprint"]
              : ["Workbench", "Progress"]
            ).map((name, i) => {
              const Icon = i
                ? coach
                  ? Target
                  : ChartNoAxesCombined
                : coach
                  ? Layers
                  : NotebookPen;
              return (
                <button
                  key={name}
                  className={(page === "home") === (i === 0) ? "selected" : ""}
                  onClick={() => nav(i ? "other" : "home")}
                >
                  <Icon />
                  {name}
                </button>
              );
            })}
          </nav>
          <div className="tools">
            {!owner && s && (
              <button
                className="switch"
                disabled={busy}
                onClick={() => run(fetchCurrent, "Up to date")}
              >
                <RefreshCw />
                Refresh
              </button>
            )}
            {owner && s && (
              <button
                className="switch"
                disabled={busy}
                onClick={() =>
                  s.mode === "independent" &&
                  !coach &&
                  !(s.current?.kind === "post" && s.current.state === "done")
                    ? show("switch")
                    : swap()
                }
              >
                <ArrowLeftRight />
                Switch to {coach ? "learner" : "coach"}
              </button>
            )}
            <button
              className="avatar"
              title="Demo options"
              aria-label="Demo options"
              onClick={() => show("menu")}
            >
              {coach ? "AM" : "JL"}
            </button>
          </div>
        </div>
      </header>
      {note && (
        <div className="toast" role="status">
          <Check />
          {note}
        </div>
      )}
      <main className="shell">
        {error && (
          <div className="error" role="alert">
            {error}
            <button onClick={() => run(boot)}>Refresh</button>
            <button aria-label="Dismiss error" onClick={() => fail("")}>
              <X />
            </button>
          </div>
        )}
        {!s ? (
          <div className="loading panel">
            <Cards />
            <h1>
              {error
                ? "Unable to open workspace"
                : slow
                  ? "Waking up the demo…"
                  : "Preparing your workspace…"}
            </h1>
            <p>
              {slow
                ? "The free server may take about a minute to start after inactivity."
                : "Each visitor gets a separate fictional coaching pair."}
            </p>
            <a
              className="primary"
              href={media}
              target="_blank"
              rel="noreferrer"
            >
              <PlayCircle />
              Watch the walkthrough
            </a>
          </div>
        ) : (
          <fieldset disabled={busy} key={s.role}>
            {coach ? (
              <Coach s={s} run={run} page={page} nav={nav} />
            ) : (
              <>
                <div hidden={page !== "home"}>
                  <Workbench
                    s={s}
                    key={s.current?.id}
                    run={run}
                    show={show}
                    busy={busy}
                    nav={nav}
                  />
                </div>
                {page === "other" && <Progress s={s} show={show} nav={nav} />}
              </>
            )}
          </fieldset>
        )}
        {s && (
          <footer>
            <span className="flex items-center gap-2">
              <i />
              {method(s.provider)}
              <span className="muted">·</span>
              {s.mode === "tour"
                ? "Fictional examples"
                : s.mode === "independent"
                  ? "Independent run"
                  : "Paired test"}
            </span>
            <div className="flex flex-wrap gap-5">
              <a href={media} target="_blank" rel="noreferrer">
                <PlayCircle />
                Watch tour
              </a>
              <button onClick={() => show("menu")}>
                <CircleHelp />
                How it works
              </button>
              {owner && (
                <button onClick={() => show("reset")}>
                  <RotateCcw />
                  Reset demo
                </button>
              )}
            </div>
          </footer>
        )}
      </main>
      <dialog ref={modal} onCancel={() => show("")}>
        <button className="close" aria-label="Close" onClick={() => show("")}>
          <X />
        </button>
        {dialog === "menu" ? (
          <>
            <h2>Explore Second Thought</h2>
            <p>
              A coach picks the practice goals and approves the questions. As
              the learner, revise your reasoning and choose what to share. Use
              fictional information only.
            </p>
            <p className="small">
              Demo access expires after 24 hours. Expired records are removed on
              the next demo creation. The role switch previews both sides of
              your fictional pair.
            </p>
            <p className="small">
              {provider === "rules"
                ? "Practice mode uses keyword cues, not AI. Only fictional examples should be entered."
                : "Analysis uses " +
                  method(provider) +
                  ". Decline processing by viewing the recorded example instead."}
            </p>
            <div className="actions">
              <a href={media} target="_blank" rel="noreferrer">
                <PlayCircle />
                Watch walkthrough <ChevronRight />
              </a>
              {owner && (
                <button onClick={() => show("test")}>
                  <ScanSearch />
                  Try an independent assessment
                  <ChevronRight />
                </button>
              )}
              <button onClick={() => show("pair")}>
                <Layers />
                Set up a two-person test
                <ChevronRight />
              </button>
              <button onClick={() => show("join")}>
                <UserRound />
                Join with a role code
                <ChevronRight />
              </button>
              {owner ? (
                <button onClick={() => show("reset")}>
                  <RotateCcw />
                  Reset this demo
                  <ChevronRight />
                </button>
              ) : (
                <button
                  onClick={() => {
                    sessionStorage.clear();
                    location.reload();
                  }}
                >
                  <ArrowLeft />
                  Leave paired test
                </button>
              )}
            </div>
          </>
        ) : dialog === "pair" ? (
          <>
            <h2>Two separate roles</h2>
            <p>
              A facilitator can give each tester one private code. Each code
              opens only its own role for 24 hours. Use fictional examples and
              separate windows for each tester.
            </p>
            {!pairKeys.coach ? (
              <button
                disabled={busy}
                className="primary"
                onClick={async () => {
                  try {
                    keys(await api("/pairs", {}));
                  } catch {
                    show("");
                    fail("Could not start the paired test. Please retry.");
                  }
                }}
              >
                Generate role codes
              </button>
            ) : (
              <>
                {["coach", "learner"].map((k) => (
                  <label key={k} className="field capitalize">
                    {k} code
                    <input
                      readOnly
                      value={pairKeys[k]}
                      onFocus={(e) => e.target.select()}
                    />
                  </label>
                ))}
                <p className="small">
                  Use Demo options → Join with a role code in each tab. Copy
                  these codes now. Closing this dialog clears them.
                </p>
              </>
            )}
          </>
        ) : dialog === "join" ? (
          <>
            <h2>Join a paired test</h2>
            <p>
              Use your facilitator’s private role code. Joining replaces this
              tab’s active demo.
            </p>
            <input
              type="password"
              aria-label="Role code"
              value={code}
              onChange={(e) => enter(e.target.value)}
            />
            <button
              className="primary mt-4"
              disabled={!code.trim() || busy}
              onClick={() =>
                run(
                  async () => {
                    const old = [sessionStorage.token, sessionStorage.owner];
                    sessionStorage.clear();
                    storeTokens({ token: code.trim() });
                    try {
                      const next = await fetchCurrent();
                      enter("");
                      return next;
                    } catch (e) {
                      sessionStorage.clear();
                      if (old[0]) storeTokens({ token: old[0], owner: old[1] });
                      throw e;
                    }
                  },
                  "",
                  true,
                )
              }
            >
              Join session
            </button>
          </>
        ) : (
          <>
            <h2>
              {
                {
                  switch: "Leave independent mode?",
                  reset: "Start a fresh demo?",
                  test: "Independent assessment",
                  process: "Before your first draft",
                }[dialog]
              }
            </h2>
            <p>
              {dialog === "switch"
                ? "You can continue as a coach, but the results will be labelled as a demonstration."
                : dialog === "test"
                  ? "Start a clean workspace with two unfamiliar cases and one guided practice round. This replaces your current demo. No example answers or hints appear during the checks."
                  : "This creates a fresh fictional pair and deletes this demo’s saved work."}
            </p>
            {dialog !== "switch" && (
              <p className="small">
                {provider === "rules"
                  ? "This version uses word cues to illustrate scoring. It cannot judge the quality of your reasoning."
                  : "Your fictional responses will be processed by " +
                    method(provider) +
                    "."}{" "}
                Only approved insights and scores reach the coach.
              </p>
            )}
            <div className="row mt-6">
              <button className="outline" onClick={() => show("")}>
                Cancel
              </button>
              <button className="primary" disabled={busy} onClick={confirm}>
                {dialog === "switch"
                  ? "Switch roles"
                  : dialog === "test"
                    ? "Begin assessment"
                    : "Start over"}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

function Workbench({
  s,
  run,
  busy,
  show,
  nav,
}: {
  s: State;
  run: Run;
  busy: boolean;
  show: (d: string) => void;
  nav: (p: string) => void;
}) {
  const a = s.current!,
    tour = s.mode === "tour",
    practice = a.kind === "practice";
  const [form, update] = useState<Body>(
    a.drafts.at(-1) || (tour && a.seq === 3 ? { ...example } : {}),
  );
  const [consent, allow] = useState(s.consent);
  const done = a.state === "done",
    revise = a.state === "revise",
    step = done ? 2 : revise ? 1 : 0;
  const keys = practice ? ["claim", "reason", "risk"] : ["answer"];
  const begin = (kind: string) =>
    run(() => api("/attempts", { kind }), "", true);
  const isAI = s.provider !== "rules";
  const active = ["open", "revise"].includes(a.state);
  const insight = a.disclosures.find((d) => d.kind === "insight"),
    result = a.disclosures.find((d) => d.kind === "result");
  const submit = () =>
    run(
      async () => {
        if (!s.consent && isAI) await api("/consent", { consent: true });
        return api("/attempts/" + a.id + "/drafts", {
          version: revise ? 2 : 1,
          body: form,
        });
      },
      "",
      true,
    );
  return (
    <>
      <div className="title">
        <div className="row">
          <h1>
            {practice
              ? done
                ? "Thought diff"
                : "Thought workbench"
              : a.kind === "pre"
                ? "First assessment"
                : "Final assessment"}
          </h1>
          <span className="badge">
            {tour
              ? "Session " + String(a.seq).padStart(2, "0")
              : s.mode === "paired"
                ? "Paired test"
                : "Step " + a.seq + " of 3"}
          </span>
        </div>
        {practice && (
          <div className="steps">
            {stepNames.map((v, i) => (
              <React.Fragment key={v}>
                {i !== 0 && <b />}
                <span className={i <= step ? "on" : ""}>
                  <i>{i < step ? <Check /> : i + 1}</i>
                  {v}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
      <div className="scenario">
        <Landscape />
        <div>
          <div className="eyebrow">
            <Flag /> {practice ? "Practice scenario" : "Independent case"}
          </div>
          <h2>{a.case[0]}</h2>
          <p>{a.case[1]}</p>
        </div>
      </div>
      {active ? (
        <div className={practice ? "columns" : "solo"}>
          <section className="panel editor">
            <div className="row between">
              <h3>
                <PenLine />
                {practice
                  ? revise
                    ? "Revise your argument"
                    : "Your argument"
                  : "Your decision"}
              </h3>
              {tour && a.seq === 3 && !revise && (
                <button
                  className="subtle"
                  onClick={() =>
                    update(
                      Object.values(form).some(Boolean) ? {} : { ...example },
                    )
                  }
                >
                  {Object.values(form).some(Boolean)
                    ? "Clear example"
                    : "Load example"}
                </button>
              )}
            </div>
            {revise && (
              <p className="hint">
                Your first draft is saved. Edit any field or keep your decision
                and strengthen the reason.
              </p>
            )}
            {keys.map((k, i) => (
              <label className="field" key={k}>
                <span>
                  {practice && <i>{i + 1}</i>}
                  {labels[k]}
                </span>
                <textarea
                  aria-label={labels[k]}
                  rows={practice ? 2 : 6}
                  maxLength={practice ? 500 : 1200}
                  value={form[k] || ""}
                  onChange={(e) => update({ ...form, [k]: e.target.value })}
                  placeholder={
                    practice
                      ? [
                          "What would you do?",
                          "What supports your decision?",
                          "Describe a possible downside.",
                        ][i]
                      : "Write your response here."
                  }
                />
              </label>
            ))}
            {!s.consent && isAI && (
              <label className="checkrow small">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => allow(e.target.checked)}
                />
                I agree to {method(s.provider)} processing this fictional draft.
                I can still keep it private from my coach.
              </label>
            )}
            {!revise && (
              <p className="small muted mt-3">
                Use fictional details only.{" "}
                {s.provider === "rules"
                  ? "This demo uses word cues, not AI."
                  : ""}
              </p>
            )}
            <div className="row between endform">
              <span className="small muted row">
                <LockKeyhole />
                Private by default
              </span>
              <button
                className="primary"
                disabled={
                  busy ||
                  (!consent && isAI) ||
                  keys.some((k) => !form[k]?.trim())
                }
                onClick={submit}
              >
                {busy ? (
                  <>
                    <LoaderCircle className="spin" />
                    Checking…
                  </>
                ) : (
                  <>
                    {practice
                      ? revise
                        ? "Compare drafts"
                        : "Save first draft"
                      : "Save response"}{" "}
                    <ArrowRight />
                  </>
                )}
              </button>
            </div>
          </section>
          {practice && (
            <aside>
              <section className={"panel puzzle " + (revise ? "unlocked" : "")}>
                <div className="row between">
                  <h3>
                    <Layers />
                    Puzzle card
                  </h3>
                  {!revise ? (
                    <span className="lock">
                      <LockKeyhole />
                      Locked
                    </span>
                  ) : (
                    <span className="lock">
                      <Check />
                      Approved
                    </span>
                  )}
                </div>
                {!revise ? (
                  <div className="cardbody">
                    <Cards />
                    <h4>One question at a time</h4>
                    <p>
                      Save your first draft to reveal a question your coach has
                      approved.
                    </p>
                  </div>
                ) : (
                  <div className="question">
                    <div className="eyebrow">
                      <Lightbulb />
                      {a.card?.title}
                    </div>
                    <h2>{a.card?.text}</h2>
                  </div>
                )}
                <div className="cardfoot">
                  <ShieldCheck />
                  Coach-approved exercise
                </div>
              </section>
              {insight ? (
                <Disclosure d={insight} run={run} />
              ) : (
                <div className="asidecopy">
                  <EyeOff />
                  <p>
                    <strong>You control what’s shared</strong>Your coach sees
                    only the insights and scores you approve. Your drafts stay
                    private.
                  </p>
                </div>
              )}
            </aside>
          )}
        </div>
      ) : done ? (
        <div className="grid gap-5">
          {practice ? (
            <Diff a={a} />
          ) : (
            <section className="panel">
              <h2>
                {a.kind === "pre"
                  ? "First response saved"
                  : "Independent comparison"}
              </h2>
              <p>
                {a.kind === "pre"
                  ? "Your response is locked. You’ll see both scores after the final case."
                  : !s.eligible
                    ? "Practice only. The coach view was opened during this run."
                    : "Two different cases, both answered without puzzle cards. One change does not establish lasting growth."}
              </p>
              {result && <Scores d={result} />}
            </section>
          )}
          <div className="sharegrid">
            {insight && <Disclosure d={insight} run={run} />}
            {result && <Disclosure d={result} run={run} />}
          </div>
          {a.kind !== "pre" && !result && (
            <p>Scores are not comparable for this run.</p>
          )}
          <div className="row between">
            <button className="outline" onClick={() => nav("other")}>
              <ChartNoAxesCombined />
              View progress
            </button>
            {s.mode === "independent" && a.kind === "post" ? (
              <button className="primary" onClick={() => show("reset")}>
                Back to demo <ArrowRight />
              </button>
            ) : (
              <button
                className="primary"
                onClick={() =>
                  begin(
                    s.mode === "independent" && practice ? "post" : "practice",
                  )
                }
              >
                {s.mode === "independent" && practice
                  ? "Final assessment"
                  : "Next practice"}
                <ArrowRight />
              </button>
            )}
          </div>
        </div>
      ) : (
        <section className="panel grid gap-4">
          <h2>
            {
              {
                pending: "Checking your draft…",
                unavailable: "Feedback unavailable",
                blocked: "Let’s pause this exercise",
                outside: "Try a different example",
              }[a.state]
            }
          </h2>
          <p>
            {a.state === "blocked"
              ? "This workbench is for fictional decisions. This entry will not be coached or sent to a coach. This demo is not monitored."
              : a.state === "outside"
                ? "This response falls outside the supported case. No feedback or score was generated."
                : "Your draft is saved. Missing scores are excluded from comparisons."}
          </p>
          {a.drafts.length === 2 && a.state === "unavailable" && <Diff a={a} />}
          {insight && <Disclosure d={insight} run={run} />}
          <div className="row">
            {["unavailable", "pending"].includes(a.state) && (
              <button
                className="primary"
                onClick={() =>
                  run(() => api("/attempts/" + a.id + "/retry", {}))
                }
              >
                Retry analysis
              </button>
            )}
            {s.mode !== "independent" &&
            ["outside", "blocked"].includes(a.state) ? (
              <button className="outline" onClick={() => begin("practice")}>
                Try another case
              </button>
            ) : (
              sessionStorage.owner && (
                <button className="outline" onClick={() => show("reset")}>
                  Reset demo
                </button>
              )
            )}
          </div>
        </section>
      )}
    </>
  );
}
function Diff({ a }: { a: Attempt }) {
  return (
    <section className="panel">
      <h3>
        <Layers />
        How your argument changed
      </h3>
      {Object.keys(labels)
        .slice(0, 3)
        .map((k) => (
          <div className="diff" key={k}>
            <div className="row between">
              <strong>{labels[k]}</strong>
              <span className="badge">
                {a.drafts[0][k] === a.drafts[1][k] ? "Unchanged" : "Revised"}
              </span>
            </div>
            <div>
              {a.drafts.map((v, i) => (
                <p key={i}>
                  <b>{i ? "V2 · REVISION" : "V1 · FIRST DRAFT"}</b>
                  {v[k]}
                </p>
              ))}
            </div>
          </div>
        ))}
      {a.disclosures.map(
        (d) => d.kind === "result" && <Scores key={d.id} d={d} />,
      )}
    </section>
  );
}
export function Scores({ d }: { d: Notice }) {
  return (
    <div className="scores">
      <table>
        <thead>
          <tr>
            <th>
              {d.metric === "practice"
                ? "Guided revision"
                : "Independent transfer"}
            </th>
            <th>Before</th>
            <th>After</th>
          </tr>
        </thead>
        <tbody>
          {["Facts vs assumptions", "Alternatives", "Uncertainty"].map(
            (v, i) => (
              <tr key={i}>
                <td>{v}</td>
                <td>{d.before[i]}/2</td>
                <td>{d.after[i]}/2</td>
              </tr>
            ),
          )}
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td>
            <td>{sum(d.before)}/6</td>
            <td>{sum(d.after)}/6</td>
          </tr>
        </tfoot>
      </table>
      <p className="small muted">
        {d.method === "rules"
          ? "Illustrative word cues only. The rule-based demo cannot judge reasoning quality."
          : "Experimental scores. A change on one case does not establish lasting growth."}
      </p>
    </div>
  );
}
function Disclosure({ d, run }: { d: Notice; run: Run }) {
  const choose = (decision: string) =>
    run(
      () =>
        api("/disclosures/" + d.id + "/decision", {
          decision,
          version: d.version,
        }),
      decision === "approve"
        ? "Shared with your coach"
        : decision === "private"
          ? "Kept private"
          : "New wording ready",
    );
  const insight = d.kind === "insight";
  return (
    <section className="panel disclose">
      <h3>
        <ShieldCheck />
        {insight ? "Insight preview" : "Score preview"}
      </h3>
      <p>
        {insight
          ? d.summary
          : "Share the three scores before and after, the scoring method and totals (" +
            sum(d.before) +
            "/6 → " +
            sum(d.after) +
            "/6). Your text stays private."}
      </p>
      {d.decision === "pending" ? (
        <div className="row flex-wrap">
          <button className="primary" onClick={() => choose("approve")}>
            Share {insight ? "insight" : "scores"}
          </button>
          <button className="subtle" onClick={() => choose("private")}>
            Keep private
          </button>
          {insight && d.version === 1 && (
            <button
              className="subtle"
              title="Reword insight"
              onClick={() => choose("regenerate")}
            >
              <RefreshCw />
              Reword
            </button>
          )}
        </div>
      ) : (
        <span className="badge">
          {d.decision === "approved" ? "Shared with coach" : "Kept private"}
        </span>
      )}
    </section>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
