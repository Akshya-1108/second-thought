import { confirmDiscard, useDraftGuard } from "./drafts";
import { Confidence, ReasoningTrail, GrowthSharing } from "./Growth";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  EyeOff,
  History,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  Mic,
  MicOff,
  NotebookPen,
  PenLine,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Shuffle,
} from "lucide-react";
import { api, method } from "./api";
import type { Reflection, Report, State, Transcript } from "./api";
import { Terrain } from "./Art";
import type { Run } from "./main";

const example =
  "I’m thinking of leaving my job to join a bigger company. I’m sure I’ll learn faster if I work with more people.";
function exampleAnswer(question: string) {
  if (/fail|badly|difficulty/i.test(question))
    return "One risk is that mentors have less time for me on a bigger team.";
  if (/evidence|observation|certain/i.test(question))
    return "I could ask both teams how often junior colleagues get feedback before deciding.";
  if (/opposite|against|another way/i.test(question))
    return "Maybe a smaller team gives me more chances to own a project.";
  return "I’m assuming more people means more time with a mentor. That might not be true.";
}
const finished = ["confirmed", "blocked", "outside"];
type Props = { s: State; run: Run; busy: boolean; guide?: React.ReactNode };
export type Change = (
  path: string,
  data?: object,
  message?: string,
  method?: string,
) => void;
export function Reflect({ s, run, busy, guide }: Props) {
  const list = s.reflections ?? [];
  const [selected, pick] = useState<string | null>(null),
    [history, browse] = useState(false);
  const current = list.find((r) => !finished.includes(r.state));
  const r =
    selected === null
      ? current || list[0]
      : selected === ""
        ? current
        : list.find((r) => r.id === selected);
  const assessment = s.mode === "independent";
  const completedAssessment = assessment && s.current?.kind === "post";
  useEffect(() => {
    if (selected === "" && current) pick(current.id);
  }, [current?.id, selected]);
  const change: Change = (path, data, message = "", verb) =>
    run(
      async () => {
        const next = await api(
          "/v2/reflections" + (r ? "/" + r.id : "") + path,
          verb === "DELETE"
            ? undefined
            : { ...data, ...(r ? { revision: r.revision } : {}) },
          verb,
        );
        if (verb === "DELETE" || !r) pick(null);
        return { ...s, ...next };
      },
      message,
      !path.includes("/sharing") && !path.includes("/observations/"),
    );
  const go = (id: string) => {
    pick(id);
    browse(false);
    window.scrollTo(0, 0);
  };
  const idx = !r ? 0 : r.state === "question" ? 1 : 2;
  const opening = !r && !history;
  const historyControl = list.length > 0 && !assessment && (
    <button
      className="badge"
      onClick={() => {
        if (confirmDiscard()) browse(!history);
      }}
    >
      <History />
      {history ? "Back" : "History"}
    </button>
  );
  const steps = !history && (
    <div className="steps" aria-label="Reflection steps">
      {["Describe", "Reflect", "Review"].map((label, i) => (
        <React.Fragment key={label}>
          {i > 0 && <b />}
          <span
            className={i <= idx ? "on" : ""}
            aria-current={i === idx ? "step" : undefined}
          >
            <i>{i < idx ? <Check /> : "0" + (i + 1)}</i>
            {label}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
  return (
    <>
      {!opening && guide}
      {opening ? (
        <section className="work-intro">
          <Terrain />
          <div className="intro-copy">
            <div className="eyebrow">
              <span className="role-tag">Learner</span>
              <span aria-hidden="true">/</span>
              <span>
                {assessment ? "Guided practice" : "Thought workbench"}
              </span>
            </div>
            <h1>What’s on your mind?</h1>
            <p>
              Describe a decision you’re thinking through. Write it as you’d say
              it.
            </p>
          </div>
        </section>
      ) : (
        <div className="title">
          <div className="row">
            <h1>
              {history
                ? "Your reflections"
                : assessment
                  ? "Guided practice"
                  : r?.state === "confirmed"
                    ? "Thought diff"
                    : "Thought workbench"}
            </h1>
            {historyControl}
          </div>
          {steps}
        </div>
      )}
      {history ? (
        <section className="panel">
          <p className="hint">
            Saved for this 24-hour workspace. Open a reflection to review access
            or delete it.
          </p>
          {list.map((item) => (
            <button
              key={item.id}
              className="historyItem"
              onClick={() => go(item.id)}
            >
              <span>
                <small>
                  {item.state === "confirmed"
                    ? [
                        ...Object.keys(item.snapshots).filter(
                          (k) =>
                            item.snapshots[k as "report" | "transcript"].shared,
                        ),
                        ...(item.growth?.shared ? ["growth"] : []),
                      ].join(" + ") || "Private"
                    : item.state}
                </small>
                {item.opening.slice(0, 96)}
                {item.opening.length > 96 ? "…" : ""}
              </span>
              <ChevronRight />
            </button>
          ))}
        </section>
      ) : (
        <>
          {assessment && !completedAssessment && (
            <p className="notice">
              Your first response is locked. Reflect on a different, fictional
              choice before the final check. Your scores stay hidden until then.
            </p>
          )}
          {!r || r.state === "question" ? (
            <Editor
              key={r ? r.id + r.revision : "start"}
              {...{ s, run, busy, r, change, guide, onOpen: () => pick(null) }}
              progress={
                <div className="editor-progress">
                  {steps}
                  {historyControl}
                </div>
              }
            />
          ) : r.state === "summary" ? (
            <Review key={r.id} {...{ r, busy, change }} />
          ) : r.state === "confirmed" ? (
            <>
              <Comparison r={r} />
              <ReasoningTrail r={r} change={change} />
              <div className="row between mt-6 mb-3">
                <h3>
                  <ShieldCheck />
                  What can your coach see?
                </h3>
                <span className="small muted">
                  You decide separately each time
                </span>
              </div>
              <div className="sharegrid">
                {(["report", "transcript"] as const).map((kind) => (
                  <Sharing
                    key={r.id + kind}
                    kind={kind}
                    r={r}
                    change={change}
                  />
                ))}
              </div>
              {r.growth && (
                <GrowthSharing key={r.id + r.revision} r={r} change={change} />
              )}
              <p className="small muted mt-3">
                Revoking a report or transcript removes linked pins. It cannot
                undo what someone has already seen or saved.
              </p>
            </>
          ) : (
            <section className="panel grid gap-4">
              <h2>
                {
                  {
                    pending: "Preparing your reflection…",
                    unavailable: "The model couldn’t finish",
                    blocked: "Let’s pause here",
                    outside: "Try a different decision",
                  }[r.state]
                }
              </h2>
              <p>
                {r.state === "blocked"
                  ? "This topic needs more support than this fictional demo can provide. Nothing has been sent to a coach. This tool is not monitored."
                  : r.state === "outside"
                    ? "Try describing an everyday choice in your own words. No coach has been notified."
                    : "Your response is saved privately. You can refresh this page without submitting it again."}
              </p>
              {["unavailable", "pending"].includes(r.state) &&
                r.retries < 2 && (
                  <div>
                    <button
                      className="outline"
                      onClick={() => change("/retry", {})}
                    >
                      <RefreshCw />
                      Retry analysis
                    </button>
                  </div>
                )}
            </section>
          )}
          {r && (
            <div className="row between mt-6 flex-wrap">
              <button
                className="subtle danger"
                onClick={() => {
                  if (
                    window.confirm(
                      "Delete this reflection, its sharing permissions and linked pins for both roles?",
                    )
                  )
                    change("", undefined, "Reflection deleted", "DELETE");
                }}
              >
                <Trash2 />
                Delete reflection
              </button>
              {!completedAssessment &&
                finished.includes(r.state) &&
                (assessment && r.state === "confirmed" ? (
                  <button
                    className="primary"
                    onClick={() =>
                      run(() => api("/attempts", { kind: "post" }), "", true)
                    }
                  >
                    Final assessment
                    <ArrowRight />
                  </button>
                ) : (
                  <button
                    className="primary"
                    onClick={() => go(current?.id || "")}
                  >
                    {current
                      ? "Resume reflection"
                      : r.growth?.shared ||
                          Object.values(r.snapshots).some((d) => d.shared)
                        ? "New reflection"
                        : "Finish privately"}
                    <ArrowRight />
                  </button>
                ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

type Speech = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
function Dictation({
  value,
  set,
  limit,
  live,
  toggle,
}: {
  value: string;
  set: (v: string) => void;
  limit: number;
  live: boolean;
  toggle: (v: boolean) => void;
}) {
  const [msg, tell] = useState(""),
    engine = useRef<Speech | null>(null);
  const w = window as unknown as Record<string, new () => Speech>,
    Recognizer = w.SpeechRecognition || w.webkitSpeechRecognition;
  useEffect(
    () => () => {
      const x = engine.current;
      if (x) {
        x.onresult = x.onend = x.onerror = null;
        x.abort();
      }
    },
    [],
  );
  function record() {
    if (live) {
      engine.current?.stop();
      return;
    }
    if (
      !window.confirm(
        "Your browser may send audio to its speech service. Second Thought receives only the text you choose to submit. Start dictation?",
      )
    )
      return;
    const fail = () => {
      toggle(false);
      tell("Dictation unavailable. Continue by typing.");
    };
    try {
      const x = new Recognizer();
      engine.current = x;
      x.lang = "en-IN";
      x.continuous = false;
      x.interimResults = false;
      x.onresult = (e) => {
        const heard = Array.from(e.results, (r) => r[0].transcript).join(" ");
        const next = [value, heard].filter(Boolean).join(" ");
        set(next.slice(0, limit));
        tell(
          next.length > limit
            ? "Text shortened to fit. Check it before continuing."
            : "Check the text before continuing.",
        );
      };
      x.onend = () => toggle(false);
      x.onerror = fail;
      tell("");
      toggle(true);
      x.start();
    } catch {
      fail();
    }
  }
  return (
    <div className="voice">
      {Recognizer ? (
        <button type="button" className="subtle" onClick={record}>
          {live ? (
            <>
              <MicOff />
              Stop dictation
            </>
          ) : (
            <>
              <Mic />
              Speak
            </>
          )}
        </button>
      ) : (
        <span className="small muted">Voice unavailable in this browser</span>
      )}
      <span role="status" className="small muted">
        {msg}
      </span>
    </div>
  );
}

function Editor({
  s,
  r,
  run,
  change,
  busy,
  guide,
  progress,
  onOpen,
}: Props & {
  progress: React.ReactNode;
  onOpen: () => void;
  r?: Reflection;
  change: Change;
}) {
  const [initial, rate] = useState<number | null>(null),
    [usedExample, exampleUsed] = useState(false);
  const [text, set] = useState(""),
    [live, toggle] = useState(false),
    [consent, allow] = useState(s.consent || s.provider === "rules");
  const [key] = useState(() => crypto.randomUUID()),
    q = r?.turns.at(-1),
    limit = r ? 800 : 1200;
  const demo = s.mode === "tour",
    sample = !q
      ? example
      : r?.opening === example
        ? exampleAnswer(q.question)
        : null;
  const hasText = !!text.trim();
  useDraftGuard(hasText || live || initial !== null);
  function skip(action: "skip" | "mismatch") {
    if (!hasText || confirmDiscard()) change("/responses", { action });
  }
  function send() {
    if (r) return change("/responses", { action: "answer", text });
    run(
      async () => {
        if (!s.consent && s.provider !== "rules")
          await api("/consent", { consent: true });
        const next = await api("/v2/reflections", {
          text,
          request_id: key,
          ...(s.growth_enabled
            ? {
                initial_confidence: initial,
                used_example: usedExample || text === example,
              }
            : {}),
        });
        onOpen();
        return { ...s, ...next, consent: true };
      },
      "",
      true,
    );
  }
  return (
    <>
      <div className={q ? "columns" : "columns opening-grid"}>
        <section className="panel editor journal">
          {!q && progress}
          {q && (
            <div className="question">
              <span className="eyebrow">
                <Lightbulb />
                Coach-approved question {r!.turns.length} of up to{" "}
                {r!.limit || 3}
              </span>
              {q.quote && <blockquote>“{q.quote}”</blockquote>}
              <h2>{q.question}</h2>
            </div>
          )}
          <div className="row between">
            <h3>
              <PenLine />
              {q ? "Your response" : "In your own words"}
            </h3>
            {demo && sample && (
              <button
                className="subtle"
                disabled={live}
                onClick={() => {
                  if (hasText && text !== sample && !confirmDiscard()) return;
                  exampleUsed(text !== sample);
                  set(text === sample ? "" : sample);
                }}
              >
                <Shuffle />
                {text === sample ? "Clear example" : "Try an example"}
              </button>
            )}
          </div>
          <div className="writing">
            <textarea
              rows={4}
              readOnly={live}
              maxLength={limit}
              aria-label={q ? "Your response" : "In your own words"}
              value={text}
              onChange={(e) => set(e.target.value)}
              placeholder={
                live
                  ? "Listening…"
                  : q
                    ? "What comes to mind?"
                    : "I’m trying to decide whether to…"
              }
            />
            <div className="row between">
              <Dictation {...{ value: text, set, limit, live, toggle }} />
              <span className="counter small muted">
                {text.length} / {limit}
              </span>
            </div>
          </div>
          {!q && (s.provider === "rules" || s.consent) && (
            <p className="small muted mt-3">
              Use fictional details only.
              {s.provider === "rules" &&
                " This demo uses word cues to select questions."}
            </p>
          )}
          {!q && s.growth_enabled && <Confidence value={initial} set={rate} />}
          {!q && s.provider !== "rules" && !s.consent && (
            <label className="checkrow small">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => allow(e.target.checked)}
              />
              I agree to {method(s.provider)} processing my fictional responses
              in this workspace.
            </label>
          )}
          <div className="row between endform">
            {q ? (
              <button
                className="subtle"
                disabled={live}
                onClick={() =>
                  change(
                    "/responses",
                    hasText
                      ? { action: "answer_and_finish", text }
                      : { action: "finish" },
                  )
                }
              >
                {hasText ? "Save answer and review" : "Review my reflection"}
              </button>
            ) : (
              <span className="row small muted">
                <LockKeyhole />
                Private by default
              </span>
            )}
            <button
              className="primary"
              disabled={live || text.trim().length < (q ? 1 : 3) || !consent}
              onClick={send}
            >
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  Reviewing…
                </>
              ) : (
                <>
                  {q ? "Save answer & continue" : "Start reflecting"}
                  <ArrowRight />
                </>
              )}
            </button>
          </div>
          {q && (
            <p className="small muted mt-3">
              {hasText
                ? "Both options save your answer. Choose review to finish here."
                : "You can go straight to review without answering this question."}
            </p>
          )}
          {q && (
            <div className="row between mt-4">
              <button
                disabled={live}
                className="subtle"
                onClick={() => skip("mismatch")}
              >
                Question doesn’t fit
              </button>
              <button
                disabled={live}
                className="subtle"
                onClick={() => skip("skip")}
              >
                Skip this question
              </button>
            </div>
          )}
        </section>
        <aside className="reflect-aside">
          {!r && guide}
          {r ? (
            <section className="panel">
              <h3>
                <History />
                So far
              </h3>
              <TranscriptView data={{ ...r, turns: r.turns.slice(0, -1) }} />
            </section>
          ) : (
            <div className="asidecopy">
              <Lightbulb />
              <p>
                <strong>One question at a time</strong>
                {s.provider === "rules" ? "The demo" : "AI"} selects up to three
                questions your coach approved. Stop whenever you like.
              </p>
            </div>
          )}
          <div className="asidecopy">
            <EyeOff />
            <p>
              <strong>You choose what to share</strong>Your coach sees only what
              you approve. Your summary stays private.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

function Comparison({ r }: { r: Reflection }) {
  return (
    <section className="panel">
      <div className="row between mb-5">
        <h3>
          <NotebookPen />
          Your reflection
        </h3>
        <span className="lock">
          <LockKeyhole />
          Personal summary
        </span>
      </div>
      <div className="sharegrid">
        <div className="paper">
          <span className="eyebrow">Before</span>
          <p>{r.opening}</p>
        </div>
        <div className="paper now">
          <span className="eyebrow">After · Confirmed</span>
          <p>{r.summary}</p>
        </div>
      </div>
    </section>
  );
}
function Review({
  r,
  change,
  busy,
}: {
  r: Reflection;
  change: Change;
  busy: boolean;
}) {
  const [summary, edit] = useState(r.summary),
    [final, rate] = useState<number | null>(null);
  useDraftGuard(summary !== r.summary || final !== null);
  useEffect(() => edit(r.summary), [r.summary]);
  return (
    <>
      <div className="columns">
        <section className="panel">
          <span className="eyebrow">
            <Sparkles />
            {r.provider === "rules"
              ? "Sentence selection"
              : "AI-selected summary"}
          </span>
          <h2 className="mt-3">Does this capture your thinking?</h2>
          <p className="hint">
            This draft combines sentences from your reflection. Correct anything
            that lost context. Your coach won’t see this summary.
          </p>
          <textarea
            aria-label="Reflection summary"
            className="mt-4"
            maxLength={3600}
            rows={7}
            value={summary}
            onChange={(e) => edit(e.target.value)}
          />
          {r.growth && <Confidence value={final} set={rate} closing />}
          <div className="row between endform">
            {r.revision < 10 && (
              <button
                className="subtle"
                onClick={() => {
                  if (summary === r.summary || confirmDiscard())
                    change("/summary/regenerate", {});
                }}
              >
                <RefreshCw />
                New draft
              </button>
            )}
            <button
              className="primary"
              disabled={!summary.trim()}
              onClick={() =>
                change("/summary/confirm", {
                  summary,
                  ...(r.growth ? { final_confidence: final } : {}),
                })
              }
            >
              <Check />
              {busy ? "Saving…" : "Confirm summary"}
            </button>
          </div>
          <p className="small muted mt-3">
            Confirming saves this version privately. Review sharing options
            next.
          </p>
        </section>
        <aside>
          <section className="panel">
            <h3>
              <History />
              Your original words
            </h3>
            <TranscriptView data={r} />
          </section>
        </aside>
      </div>
      <ReasoningTrail r={r} change={change} />
    </>
  );
}
export function TranscriptView({
  data,
  pin,
}: {
  data: Transcript;
  pin?: (n: number) => React.ReactNode;
}) {
  return (
    <div className="reading">
      <b>Opening thought</b>
      <p>{data.opening}</p>
      {pin?.(0)}
      {data.turns.map((t, i) => (
        <div key={i}>
          <b>Question {i + 1}</b>
          {t.quote && <blockquote>“{t.quote}”</blockquote>}
          <p>{t.question}</p>
          <b>Response</b>
          <p>
            {t.answer ||
              ({
                skip: "Skipped",
                mismatch: "Didn’t fit",
                finish: "Finished early",
              }[t.action || ""] ??
                "Pending")}
          </p>
          {t.answer && pin?.(i + 1)}
        </div>
      ))}
    </div>
  );
}
export function ReportView({ data: d }: { data: Report }) {
  return (
    <div className="reading">
      <b>Context</b>
      <p>{d.category}</p>
      <b>Starting focus</b>
      <p>{d.focus}</p>
      <b>Questions answered</b>
      <p>{d.practice}</p>
      <b>Pattern to review</b>
      <p>{d.pattern}</p>
      <b>Possible next step</b>
      <p>{d.next}</p>
      <small>{method(d.method)} · Practice only</small>
    </div>
  );
}
function Sharing({
  r,
  kind,
  change,
}: {
  r: Reflection;
  kind: "report" | "transcript";
  change: Change;
}) {
  const [preview, view] = useState(false);
  const shared = r.snapshots[kind].shared,
    report = kind === "report";
  return (
    <section className="panel">
      <div className="row between">
        <h3>{report ? "Pattern report" : "Full transcript"}</h3>
        <span className={shared ? "badge" : "lock"}>
          {shared ? "Shared" : "Private"}
        </span>
      </div>
      <p className="hint">
        {report
          ? "A broad topic and reasoning habits. No direct quotes."
          : "Your original words, every question and your answers. Read-only."}
      </p>
      <button className="subtle" onClick={() => view(!preview)}>
        {preview ? "Hide preview" : "Preview " + kind}
        <ChevronRight />
      </button>
      {preview &&
        (report ? (
          <ReportView data={r.snapshots.report.content} />
        ) : (
          <TranscriptView data={r.snapshots.transcript.content} />
        ))}
      {(shared || preview) && (
        <div className="mt-4">
          <button
            className={shared ? "outline" : "primary"}
            onClick={() =>
              change(
                "/sharing",
                { kind, share: !shared },
                shared ? "Access removed" : "Shared with your coach",
              )
            }
          >
            {shared ? <EyeOff /> : <ShieldCheck />}
            {shared ? "Revoke " : "Share "}
            {kind}
          </button>
        </div>
      )}
    </section>
  );
}
