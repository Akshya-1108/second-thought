import { confirmDiscard, useDraftGuard } from "./drafts";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowLeftRight,
  ArrowLeft,
  Layers,
  ChartNoAxesCombined,
  NotebookPen,
  Check,
  Flag,
  RefreshCw,
  CircleHelp,
  X,
  ShieldCheck,
  ChevronRight,
  RotateCcw,
  PlayCircle,
  Target,
  ScanSearch,
  UserRound,
  Compass,
} from "lucide-react";
import { api, storeTokens, sum, method } from "./api";
import type { State, Mode, Body, Notice } from "./api";
import { Reflect } from "./Reflect";
import { Cards, Landscape } from "./Art";
import { Coach, Progress } from "./Coach";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./style.css";
import "./reflect.css";
import "./growth.css";
import "./experience.css";

type Task = () => Promise<State>;
export type Run = (task: Task, message?: string, home?: boolean) => void;
const media = import.meta.env.VITE_VIDEO_URL || "/walkthrough.mp4";

const compactGuide = () => window.matchMedia("(max-width: 780px)").matches;

function DemoGuide({
  active,
  open,
  toggle,
  onStep,
}: {
  active: number;
  open: boolean;
  toggle: () => void;
  onStep: (step: number) => void;
}) {
  const steps = [
    {
      title: "Configure coach",
      detail: "Choose the allowed questions.",
      icon: Target,
    },
    {
      title: "Try a reflection",
      detail: "Answer a coach-approved question.",
      icon: NotebookPen,
    },
    {
      title: "Review progress",
      detail: "See only what the learner shares.",
      icon: ChartNoAxesCombined,
    },
  ];
  if (!open)
    return (
      <button
        aria-expanded={false}
        className="guide-reopen subtle"
        onClick={toggle}
      >
        <Compass /> Show demo guide
      </button>
    );
  return (
    <section className="demo-guide" aria-label="Guided demo">
      <div className="demo-guide-heading">
        <div>
          <span className="eyebrow">
            <Compass /> Guided demo
          </span>
          <strong>One journey. Two perspectives.</strong>
        </div>
        <div className="guide-actions">
          <button className="primary guide-start" onClick={() => onStep(0)}>
            Start guided demo <ArrowRight />
          </button>
          <button
            className="guide-hide"
            aria-expanded={true}
            aria-label="Hide demo guide"
            onClick={toggle}
          >
            <X />
          </button>
        </div>
      </div>
      <div className="guide-steps">
        {steps.map(({ title, detail, icon: Icon }, i) => (
          <button
            key={title}
            className={"guide-step" + (i === active ? " active" : "")}
            aria-current={i === active ? "step" : undefined}
            onClick={() => onStep(i)}
          >
            <span className="guide-number">0{i + 1}</span>
            <Icon />
            <span className="guide-step-copy">
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
            <ChevronRight className="guide-chevron" />
          </button>
        ))}
      </div>
    </section>
  );
}

async function fetchCurrent() {
  const s: State = await api("/me");
  if (s.role === "learner" && !s.current && s.mode === "independent")
    return api("/attempts", {
      kind: "pre",
    });
  return s;
}
async function initialize(mode: Mode, consent: boolean) {
  const backup =
    mode === "independent" && sessionStorage.owner
      ? JSON.stringify({
          owner: sessionStorage.owner,
          token: sessionStorage.token,
        })
      : sessionStorage.getItem("returnDemo");
  if (sessionStorage.owner && mode === "tour")
    await api("/demo", undefined, "DELETE", true);
  sessionStorage.clear();
  if (backup && mode === "tour") {
    storeTokens(JSON.parse(backup));
    return fetchCurrent();
  }
  if (backup) sessionStorage.setItem("returnDemo", backup);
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
  const [pairedAssessment, setPairedAssessment] = useState(false);
  const [guideOpen, setGuideOpen] = useState(() => !compactGuide());
  useEffect(() => {
    const screen = window.matchMedia("(max-width: 780px)");
    const collapse = () => {
      if (screen.matches) setGuideOpen(false);
    };
    screen.addEventListener("change", collapse);
    return () => screen.removeEventListener("change", collapse);
  }, []);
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
        if (compactGuide()) setGuideOpen(false);
        go("home");
        window.scrollTo(0, 0);
      }
    } catch (e) {
      fail((e as Error).message);
      window.scrollTo(0, 0);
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
      setPairedAssessment(false);
      enter("");
    }
  }, [dialog]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => tell(""), 3200);
    return () => clearTimeout(timer);
  }, [note]);
  useEffect(() => {
    if (
      !busy &&
      (s?.current?.state === "pending" ||
        s?.reflections?.some((r) => r.state === "pending"))
    ) {
      const t = setTimeout(() => run(fetchCurrent), 4000);
      return () => clearTimeout(t);
    }
  }, [busy, s]);
  const coach = s?.role === "coach",
    owner = !!sessionStorage.owner;
  const navigate = (p: string) => {
    if (compactGuide()) setGuideOpen(false);
    go(p);
    window.scrollTo(0, 0);
  };
  const nav = (p: string) => {
    if (coach && p !== page && !confirmDiscard()) return;
    navigate(p);
  };
  const start = (mode: Mode) => {
    if (confirmDiscard()) run(() => initialize(mode, false), "", true);
    else show("");
  };
  const swap = (destination = "home") => {
    if (!confirmDiscard()) return show("");
    run(async () => {
      storeTokens(
        await api(
          "/demo/switch",
          { role: coach ? "learner" : "coach" },
          undefined,
          true,
        ),
      );
      const next = await fetchCurrent();
      navigate(destination);
      return next;
    }, "");
  };
  const demoStep = (step: number) => {
    if (!owner || s?.mode !== "tour" || busy) return;
    const needsCoach = step !== 1;
    const destination =
      step === 0
        ? "other"
        : step === 1
          ? "home"
          : s.growth_enabled
            ? "growth"
            : "home";
    if (coach === needsCoach) nav(destination);
    else swap(destination);
  };
  const confirm = () => {
    if (dialog === "switch") swap();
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
              ? [
                  "Dashboard",
                  "Blueprint",
                  ...(s?.growth_enabled ? ["Progress"] : []),
                ]
              : ["Workbench", "Progress"]
            ).map((name, i) => {
              const target = ["home", "other", "growth"][i];
              const Icon =
                i === 2
                  ? ChartNoAxesCombined
                  : i
                    ? coach
                      ? Target
                      : ChartNoAxesCombined
                    : coach
                      ? Layers
                      : NotebookPen;
              return (
                <button
                  key={name}
                  disabled={busy}
                  className={page === target ? "selected" : ""}
                  onClick={() => nav(target)}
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
            {owner && s.mode === "tour" && (
              <DemoGuide
                active={
                  coach ? (page === "growth" ? 2 : 0) : page === "other" ? 2 : 1
                }
                open={guideOpen}
                toggle={() => setGuideOpen(!guideOpen)}
                onStep={demoStep}
              />
            )}
            {coach ? (
              <Coach
                s={s}
                run={run}
                page={page}
                nav={nav}
                showAssessment={
                  owner && s.mode === "tour" ? () => show("test") : undefined
                }
              />
            ) : (
              <>
                <div hidden={page !== "home"}>
                  {s.mode === "independent" &&
                  !(s.current?.kind === "pre" && s.current.state === "done") ? (
                    <>
                      <Assessment
                        s={s}
                        run={run}
                        show={show}
                        key={s.current?.id}
                        busy={busy}
                      />
                      {s.current?.kind === "post" &&
                        s.current.state === "done" &&
                        s.reflections.some((r) => r.state === "confirmed") && (
                          <details className="panel practiceAccess">
                            <summary>
                              Review practice and manage sharing
                            </summary>
                            <Reflect s={s} run={run} busy={busy} />
                          </details>
                        )}
                    </>
                  ) : (
                    <Reflect s={s} run={run} busy={busy} />
                  )}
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
                  {s.mode === "independent" ? "Leave assessment" : "Reset demo"}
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
              A coach picks the practice goals and approves the questions. Start
              with your own words, reflect on up to three questions and choose
              what to share. Use fictional information only.
            </p>
            <p className="small">
              Demo access expires after 24 hours. Expired records are removed on
              the next demo creation. The role switch previews both sides of
              your fictional pair.
            </p>
            <p className="small">
              {provider === "rules"
                ? "This demo uses keyword cues and extracts sentences from your text. It can miss context."
                : "Analysis uses " +
                  method(provider) +
                  ". Decline processing by viewing the recorded example instead."}
            </p>
            <div className="actions">
              <a href={media} target="_blank" rel="noreferrer">
                <PlayCircle />
                Watch walkthrough <ChevronRight />
              </a>
              {owner && s?.mode !== "independent" && (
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
                  {s?.mode === "independent"
                    ? "Leave assessment"
                    : "Reset this demo"}
                  <ChevronRight />
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (!confirmDiscard()) return;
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
            {!pairKeys.coach && (
              <label className="checkrow small mb-4">
                <input
                  type="checkbox"
                  checked={pairedAssessment}
                  onChange={(e) => setPairedAssessment(e.target.checked)}
                />
                Include two independent cases around one reflection
              </label>
            )}
            {!pairKeys.coach ? (
              <button
                disabled={busy}
                className="primary"
                onClick={async () => {
                  try {
                    keys(
                      await api(
                        "/pairs" + (pairedAssessment ? "?assessment=true" : ""),
                        {},
                      ),
                    );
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
                    if (!confirmDiscard()) return s!;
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
                  reset:
                    s?.mode === "independent"
                      ? "Return to your demo?"
                      : "Start a fresh demo?",
                  test: "Independent assessment",
                  process: "Before your first draft",
                }[dialog]
              }
            </h2>
            <p>
              {dialog === "switch"
                ? "You can continue as a coach, but the results will be labelled as a demonstration."
                : dialog === "test"
                  ? "Start a clean workspace with two unfamiliar cases and one guided practice round. Your original demo will be saved in this tab. No example answers or hints appear during the checks."
                  : s?.mode === "independent"
                    ? "Leaving deletes this assessment and its scores. Your previous demo will reopen."
                    : "This creates a fresh fictional pair and deletes this demo’s saved work."}
            </p>
            {dialog !== "switch" && (
              <p className="small">
                {provider === "rules"
                  ? "This version uses word cues to illustrate scoring. It cannot judge the quality of your reasoning."
                  : "Your fictional responses will be processed by " +
                    method(provider) +
                    "."}{" "}
                {s?.growth_enabled
                  ? "Reports, transcripts, growth and scores each need separate approval."
                  : "Reports, transcripts and scores each need separate approval."}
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
                    : s?.mode === "independent"
                      ? "Return to demo"
                      : "Start over"}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

function Assessment({
  s,
  run,
  show,
  busy,
}: {
  s: State;
  run: Run;
  show: (v: string) => void;
  busy: boolean;
}) {
  const a = s.current!,
    pre = a.kind === "pre",
    result = a.disclosures.find((d) => d.kind === "result");
  const [text, set] = useState(""),
    [allow, consent] = useState(s.consent || s.provider === "rules");
  useDraftGuard(a.state === "open" && !!text.trim());
  return (
    <>
      <div className="title">
        <h1>{pre ? "First assessment" : "Final assessment"}</h1>
        <span className="badge">Independent · No hints</span>
      </div>
      <div className="scenario">
        <Landscape />
        <div>
          <span className="eyebrow">
            <Flag />
            Independent case
          </span>
          <h2>{a.case[0]}</h2>
          <p>{a.case[1]}</p>
        </div>
      </div>
      <section className="panel grid gap-4">
        {a.state === "open" ? (
          <>
            <h3>Your decision</h3>
            <p className="hint">
              Write freely. Your response locks when saved. Both scores appear
              after the final case.
            </p>
            <textarea
              rows={6}
              aria-label="Your decision"
              placeholder="What would you decide, and why?"
              maxLength={1200}
              value={text}
              onChange={(e) => set(e.target.value)}
            />
            {s.provider !== "rules" && !s.consent && (
              <label className="checkrow">
                <input
                  type="checkbox"
                  checked={allow}
                  onChange={(e) => consent(e.target.checked)}
                />{" "}
                I agree to {method(s.provider)} processing my fictional
                responses for this run.
              </label>
            )}
            <div>
              <button
                className="primary"
                disabled={!allow || !text.trim()}
                onClick={() =>
                  run(
                    async () => {
                      if (!s.consent && s.provider !== "rules")
                        await api("/consent", { consent: true });
                      return api("/attempts/" + a.id + "/drafts", {
                        version: 1,
                        body: { answer: text },
                      });
                    },
                    "",
                    true,
                  )
                }
              >
                {busy ? "Checking…" : "Save response"}
                <ArrowRight />
              </button>
            </div>
          </>
        ) : a.state === "done" ? (
          <>
            <h2>Independent comparison</h2>
            <p>
              {!s.eligible
                ? "Demo only. The coach view was opened during this run."
                : "Both responses were locked before scoring was shown."}
            </p>
            {result ? (
              <>
                <Scores d={result} />
                <Disclosure d={result} run={run} />
              </>
            ) : (
              <p>Different scoring methods prevent comparison.</p>
            )}
          </>
        ) : (
          <>
            <h3>
              {a.state === "pending"
                ? "Checking your response…"
                : a.state === "unavailable"
                  ? "Scoring unavailable"
                  : "This case has paused"}
            </h3>
            <p>
              This demo is for fictional cases. Your answer stays private. No
              coach monitors this exercise.
            </p>
            {["pending", "unavailable"].includes(a.state) && (
              <button
                className="primary"
                onClick={() =>
                  run(() => api("/attempts/" + a.id + "/retry", {}))
                }
              >
                Retry analysis
              </button>
            )}
          </>
        )}
        <div>
          {sessionStorage.owner ? (
            <button className="outline" onClick={() => show("reset")}>
              Back to demo
            </button>
          ) : (
            <button className="outline" onClick={() => show("menu")}>
              Paired test options
            </button>
          )}
        </div>
      </section>
    </>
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
          : decision === "revoke"
            ? "Score access removed"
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
          {d.decision === "approved" ? (
            <>
              Shared with coach{" "}
              <button className="subtle" onClick={() => choose("revoke")}>
                Revoke scores
              </button>
            </>
          ) : (
            "Kept private"
          )}
        </span>
      )}
    </section>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
