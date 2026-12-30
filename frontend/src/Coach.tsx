import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ClipboardCheck,
  EyeOff,
  Flag,
  Layers,
  LockKeyhole,
  Pin,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  TrendingUp,
} from "lucide-react";
import type { State, Notice } from "./api";
import type { Run } from "./main";
import { api, method, sum } from "./api";
import { Scores } from "./main";

type Nav = (p: string) => void;
export function Coach({
  s,
  run,
  page,
  nav,
}: {
  s: State;
  run: Run;
  page: string;
  nav: Nav;
}) {
  const insights = s.entries.filter((x) => x.kind === "insight");
  const [open, expand] = useState(""),
    [choice, choose] = useState("");
  if (page !== "home")
    return <Blueprint key={s.version} s={s} run={run} nav={nav} />;
  return (
    <>
      <div className="title">
        <div className="row">
          <h1>Coach dashboard</h1>
          <span className="badge">Alex Morgan</span>
        </div>
        <button className="outline" onClick={() => nav("other")}>
          <SlidersHorizontal />
          Edit blueprint
        </button>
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
          <b>Next priority</b>
          <p>
            {s.pin
              ? s.catalog[s.pin.tag][0] +
                (s.policy.target_habits.includes(s.pin.tag)
                  ? " · Pinned"
                  : " · Paused")
              : "No pin yet"}
          </p>
        </div>
      </div>
      <div className="columns mt-5">
        <div className="grid gap-5">
          <History s={s} />
          <section className="panel">
            <h3>
              <Layers />
              Shared insights
            </h3>
            <p className="hint">
              Pin a priority to guide the next eligible draft. Only one pin can
              be active.
            </p>
            {!insights.length && (
              <p className="empty">No insights shared yet.</p>
            )}
            {insights.map((d) => (
              <div className="insight" key={d.id}>
                <div className="row between">
                  <span className="eyebrow">
                    {d.source === "sample"
                      ? "Sample insight"
                      : "Approved insight"}
                  </span>
                  {s.pin?.insight === d.id && (
                    <span className="badge">
                      <Pin />
                      Pinned
                    </span>
                  )}
                </div>
                <p>{d.summary}</p>
                {open !== d.id ? (
                  <button
                    className="subtle"
                    onClick={() => {
                      expand(d.id);
                      choose(
                        s.catalog[d.pattern]
                          ? d.pattern
                          : s.policy.default_card_id,
                      );
                    }}
                  >
                    <Pin />
                    {s.pin?.insight === d.id ? "Change pin" : "Pin a priority"}
                  </button>
                ) : (
                  <div className="grid gap-3">
                    <label>
                      Reasoning gap
                      <select
                        value={choice}
                        onChange={(e) => choose(e.target.value)}
                      >
                        {Object.entries(s.catalog).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v[2]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="small">
                      {s.policy.target_habits.includes(choice)
                        ? "Next eligible exercise: " + s.catalog[choice][0]
                        : "This pin will wait until the blueprint allows " +
                          s.catalog[choice][0] +
                          "."}
                    </p>
                    <div className="row">
                      <button
                        className="primary"
                        onClick={() =>
                          run(async () => {
                            const st = await api("/coach/pins", {
                              insight_id: d.id,
                              tag: choice,
                              replace: !!s.pin,
                            });
                            expand("");
                            return st;
                          }, "Priority saved")
                        }
                      >
                        <Pin />
                        {s.pin ? "Replace pin" : "Save pin"}
                      </button>
                      <button className="subtle" onClick={() => expand("")}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </section>
        </div>
        <aside>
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
              <strong>Drafts stay private</strong>You see only approved
              summaries and scores. Pins convey a skill, never your own words.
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
          {Object.entries(s.catalog).map(([k, v]) => (
            <label key={k} className="choice">
              <input
                type="checkbox"
                checked={allowed.includes(k)}
                onChange={() => toggle(k)}
              />
              <span>
                <strong>{v[0]}</strong>
                {v[1]}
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
        Sample and tour scores never count toward growth.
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
          ? "Baseline shift needs two comparable fresh attempts."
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
        <button className="subtle" onClick={() => nav("home")}>
          <ArrowLeft />
          Workbench
        </button>
      </div>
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
            {sessionStorage.owner && (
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
              practice. A new case checks how you reason without the map. One
              result can’t prove lasting improvement.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
