import { GrowthPanel } from "./Growth";
import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  EyeOff,
  LockKeyhole,
  Pin,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  TrendingUp,
} from "lucide-react";
import type { State } from "./api";
import type { Run } from "./main";
import { api, method, sum } from "./api";
import { SharedSessions, Guidance } from "./Guidance";
import { Scores } from "./main";

type Nav = (p: string) => void;
export function Coach({
  s,
  run,
  page,
  nav,
  showAssessment,
}: {
  s: State;
  run: Run;
  page: string;
  nav: Nav;
  showAssessment?: () => void;
}) {
  const active = s.guides?.filter((g) => g.status === "active") || [];
  if (page === "growth" && s.growth_enabled)
    return (
      <>
        <div className="title">
          <h1>Learner progress</h1>
          <div className="row flex-wrap">
            <button className="outline" onClick={() => nav("other")}>
              <SlidersHorizontal /> Edit blueprint
            </button>
            {showAssessment && <button className="primary" onClick={showAssessment}><ScanSearch /> Test thinking independently <ArrowRight /></button>}
          </div>
        </div>
        {showAssessment && <p className="assessment-hint small muted">Compare two unfamiliar cases without hints, before and after a practice round.</p>}
        <GrowthPanel s={s} nav={nav} />
      </>
    );
  if (page !== "home")
    return <Blueprint key={s.version} s={s} run={run} nav={nav} />;
  return (
    <>
      <div className="title">
        <div className="row">
          <h1>Coach dashboard</h1>
          <span className="badge">Alex Morgan</span>
        </div>
        <div className="row flex-wrap">
          {s.growth_enabled && (
            <button className="subtle" onClick={() => nav("growth")}>
              <TrendingUp />
              View progress
            </button>
          )}
          <button className="outline" onClick={() => nav("other")}>
            <SlidersHorizontal />
            Edit blueprint
          </button>
        </div>
      </div>
      <div className="coachbanner">
        <div className="row">
          <div className="avatar">JL</div>
          <div>
            <h3>Jordan Lee</h3>
            <p className="small">
              Learner · {s.mode === "tour" ? "Demo pair" : "Practice pair"}
            </p>
          </div>
        </div>
        <div>
          <b>Coaching focus</b>
          <p>
            {s.policy.target_habits.length === 4
              ? "All four reasoning habits"
              : s.policy.target_habits.map((k) => s.catalog[k][0]).join(" · ")}
          </p>
        </div>
        <div>
          <b>Guidance</b>
          <p>
            {active.length
              ? active.length +
                " enabled · " +
                (s.policy.max_questions || 3) +
                " questions max"
              : "Blueprint only"}
          </p>
        </div>
      </div>
      <div className="columns mt-5">
        <div className="grid gap-5">
          <SharedSessions s={s} run={run} />
          <History s={s} />
        </div>
        <aside>
          <Guidance s={s} run={run} />
          <section className="panel">
            <div className="row between">
              <h3>
                <Target />
                Blueprint
              </h3>
              <span className="badge">v{s.version}</span>
            </div>
            <p className="hint">Questions you’ve approved for Jordan.</p>
            {s.policy.allowed_card_types.map((k) => (
              <div key={k} className="approved row">
                <Check />
                {s.catalog[k][0]}
                {k === s.policy.default_card_id && (
                  <span className="small muted">Default</span>
                )}
              </div>
            ))}
            <button
              className="outline w-full mt-5"
              onClick={() => nav("other")}
            >
              Review questions
              <ArrowRight />
            </button>
          </section>
          <div className="asidecopy">
            <EyeOff />
            <p>
              <strong>Learner controls access</strong>Reports, transcripts and
              scores have separate permissions. Pins convey a skill, never your
              words.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
function Blueprint({ s, run, nav }: { s: State; run: Run; nav: Nav }) {
  const [allowed, enable] = useState(s.policy.allowed_card_types),
    [focus, target] = useState(s.policy.target_habits),
    [tone, setTone] = useState(s.policy.tone || "neutral"),
    [cap, setCap] = useState(s.policy.max_questions || 3),
    [fallback, setDefault] = useState(s.policy.default_card_id);
  const change = (a: string[], k: string) =>
    a.includes(k) ? a.filter((x) => x !== k) : [...a, k];
  function toggle(k: string) {
    const next = change(allowed, k);
    enable(next);
    if (!next.includes(k)) {
      target(focus.filter((x) => x !== k));
      if (fallback === k) setDefault("");
    } else target([...focus, k]);
  }
  const dirty =
    tone !== (s.policy.tone || "neutral") ||
    cap !== (s.policy.max_questions || 3) ||
    JSON.stringify([allowed, focus, fallback]) !==
      JSON.stringify([
        s.policy.allowed_card_types,
        s.policy.target_habits,
        s.policy.default_card_id,
      ]);
  return (
    <>
      <div className="title">
        <h1>Coaching blueprint</h1>
        <button className="subtle" onClick={() => nav("home")}>
          <ArrowLeft />
          Dashboard
        </button>
      </div>
      <div className="columns">
        <section className="panel">
          <h3>
            <ClipboardCheck />
            Approve the exact questions
          </h3>
          <p className="hint">
            Choose which cards Jordan can receive. Each card asks one question
            without suggesting an answer.
          </p>
          <label className="field mb-4">
            Question tone
            <select value={tone} onChange={(e) => setTone(e.target.value)}>
              <option value="neutral">Neutral</option>
              <option value="gentle">Gentle</option>
              <option value="direct">Direct</option>
            </select>
          </label>
          {Object.entries(s.catalog).map(([k, v]) => (
            <label key={k} className="choice">
              <input
                type="checkbox"
                checked={allowed.includes(k)}
                onChange={() => toggle(k)}
              />
              <span>
                <strong>{v[0]}</strong>
                {s.questions[tone][k]}
              </span>
            </label>
          ))}
          <div className="asidecopy">
            <LockKeyhole />
            <p>
              <strong>Always on</strong>Questions only · No advice · Supported
              cases only
            </p>
          </div>
        </section>
        <section className="panel">
          <h3>
            <Target />
            Target habits
          </h3>
          <p className="hint">
            Only checked habits can receive an approved card.
          </p>
          {allowed.map((k) => (
            <label key={k} className="checkrow">
              <input
                type="checkbox"
                checked={focus.includes(k)}
                onChange={() => {
                  target(change(focus, k));
                  if (k === fallback) setDefault("");
                }}
              />
              {
                {
                  assumption: "Check assumptions",
                  steelman: "Consider alternatives",
                  premortem: "Anticipate risks",
                  evidence: "Test evidence",
                }[k]
              }
            </label>
          ))}
          <label className="field">
            Question limit
            <select
              value={cap}
              onChange={(e) => setCap(Number(e.target.value))}
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n} per reflection
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Default exercise
            <select
              value={fallback}
              onChange={(e) => setDefault(e.target.value)}
            >
              <option value="" disabled>
                Choose an exercise
              </option>
              {focus.map((k) => (
                <option key={k} value={k}>
                  {s.catalog[k][0]}
                </option>
              ))}
            </select>
          </label>
          <p className="hint">
            Use the default only for a supported draft. Previously delivered
            cards stay the same.
          </p>
          <button
            className="primary w-full"
            disabled={!fallback || !dirty}
            onClick={() =>
              run(async () => {
                const st = await api(
                  "/coach/blueprint",
                  {
                    expected_version: s.version,
                    policy: {
                      ...s.policy,
                      tone,
                      max_questions: cap,
                      allowed_card_types: allowed,
                      target_habits: focus,
                      default_card_id: fallback,
                      approved_card_versions: allowed.map((k) => k + "_v1"),
                    },
                  },
                  "PUT",
                );
                nav("home");
                return st;
              }, "Blueprint saved")
            }
          >
            <Check />
            Approve blueprint
          </button>
          <p className="small muted mt-3">Applies to future reflections only. The learner receives approved questions, not your private notes.</p>
        </section>
      </div>
    </>
  );
}

function History({ s }: { s: State }) {
  const results = s.entries.filter((d) => d.kind === "result").reverse(),
    practice = results.filter((d) => d.metric === "practice");
  const fresh = practice.filter(
    (d) => d.source === "fresh" && d.method !== "rules",
  );
  const group = fresh.filter(
    (d) =>
      d.model === fresh.at(-1)?.model &&
      d.rubric === fresh.at(-1)?.rubric &&
      d.prompt === fresh.at(-1)?.prompt,
  );
  const delta =
    group.length > 1 ? sum(group.at(-1)!.before) - sum(group[0].before) : null;
  return (
    <section className="panel history">
      <div className="row between">
        <h3>
          <TrendingUp />
          First-draft scores
        </h3>
        <span className="badge">Out of 6</span>
      </div>
      <p className="hint">
        {s.role === "coach"
          ? "Shared scores before hints."
          : "First drafts before hints, including private results."}{" "}
        Personal reflections are never scored. Sample results illustrate the
        scale.
      </p>
      {practice.length === 0 ? (
        <p className="empty">No shared practice scores yet.</p>
      ) : (
        practice.map((d, i) => (
          <div key={d.id} className="bar">
            <span>
              {d.source === "sample"
                ? "Sample " + (i + 1)
                : d.source === "tour"
                  ? "Tour " + (i + 1)
                  : d.source === "repeat"
                    ? "Repeat " + (i + 1)
                    : "Practice " + (i + 1)}
            </span>
            <div>
              <span
                className={d.source}
                style={{ width: (100 * sum(d.before)) / 6 + "%" }}
              />
            </div>
            <b>{sum(d.before)}/6</b>
          </div>
        ))
      )}
      <p className="footnote">
        {delta === null
          ? "Use the independent check for two matched cases."
          : "First-draft change across comparable sessions: " +
            (delta >= 0 ? "+" : "") +
            delta +
            " points."}
      </p>
      {results
        .filter((d) => d.source !== "sample")
        .reverse()
        .map((d) => (
          <details key={d.id}>
            <summary>
              {d.metric === "practice"
                ? "Revision"
                : d.eligible
                  ? "Independent check"
                  : "Demo check"}{" "}
              · {sum(d.before)}/6 → {sum(d.after)}/6 · {method(d.method)}
              {s.role === "learner" && d.decision !== "approved"
                ? " · Private"
                : ""}
            </summary>
            <Scores d={d} />
          </details>
        ))}
    </section>
  );
}
export function Progress({
  s,
  show,
  nav,
}: {
  s: State;
  show: (v: string) => void;
  nav: Nav;
}) {
  return (
    <>
      <div className="title">
        <h1>Your progress</h1>
        <div className="row flex-wrap">
          <button className="subtle" onClick={() => nav("home")}><ArrowLeft /> Workbench</button>
          {sessionStorage.owner && s.mode !== "independent" && <button className="primary" onClick={() => show("test")}><ScanSearch /> Test thinking independently <ArrowRight /></button>}
        </div>
      </div>
      {s.growth_enabled &&
        !(s.mode === "independent" && s.current?.state !== "done") && (
          <GrowthPanel s={s} nav={nav} />
        )}
      <div className="columns">
        <History s={s} />
        <aside>
          <section className="panel">
            <h3>
              <ScanSearch />
              Try it without hints
            </h3>
            <p className="hint">
              Answer two unfamiliar cases with a practice round in between. See
              both scores only after your final decision.
            </p>
            {sessionStorage.owner && s.mode !== "independent" && (
              <button className="primary" onClick={() => show("test")}>
                Independent assessment
                <ArrowRight />
              </button>
            )}
          </section>
          <div className="asidecopy">
            <ShieldCheck />
            <p>
              <strong>What counts?</strong>A better revision shows guided
              practice. A new case checks how you reason without hints. One
              result can’t prove lasting improvement.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
