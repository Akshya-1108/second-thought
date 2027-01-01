import { useEffect, useState } from "react";
import {
  ChartNoAxesCombined,
  Route,
  ShieldCheck,
  EyeOff,
  ChevronRight,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { api, method } from "./api";
import type {
  State,
  Group,
  GrowthPreview,
  Projection,
  Habit,
  Reflection,
} from "./api";
import type { Change } from "./Reflect";

const names = {
  assumption: "Assumptions",
  steelman: "Alternatives",
  evidence: "Evidence",
  premortem: "Risks",
};
const cards = {
  assumption: "Assumption Check",
  steelman: "Steelman the Opposite",
  evidence: "Evidence Check",
  premortem: "Pre-Mortem",
};
const habits = Object.keys(names) as Habit[];
const actions = {
  answer: "Answered",
  skip: "Skipped",
  mismatch: "Didn’t fit",
  finish: "Finished early",
};
const modeName = (s: string) =>
  ({
    tour: "Solo tour",
    example: "Example input",
    paired: "Paired practice",
    independent: "Assessment practice",
    sample: "Fictional sequence",
  })[s] || s;
const methodLabel = ([p, ...rest]: string[]) =>
  [p === "rules" ? "Rule-based example" : method(p), ...rest].join(" · ");
const signed = (n: number) => (n > 0 ? "+" : "") + n;
type ReviewProps = { r: Reflection; change: Change };

export function Confidence({
  value,
  set,
  closing = false,
}: {
  value: number | null;
  set: (x: number | null) => void;
  closing?: boolean;
}) {
  const label = closing ? "How sure are you now?" : "How sure are you?";
  return (
    <div className="confidence21">
      <div className="row between">
        <strong>
          {label}
          {value === null && <span className="optional">Optional</span>}
        </strong>
        {value == null ? (
          <button className="subtle" onClick={() => set(50)}>
            Set rating
          </button>
        ) : (
          <output>{value}%</output>
        )}
      </div>
      {value !== null && (
        <input
          type="range"
          min={0}
          max={100}
          value={value}
          aria-label={label}
          onChange={(e) => set(+e.target.value)}
        />
      )}
      <div className="row between small muted">
        {value !== null && (
          <>
            <span>0% · Unsure</span>
            <span>100% · Certain</span>
            <button className="subtle" onClick={() => set(null)}>
              Skip rating
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function ReasoningTrail({ r, change }: ReviewProps) {
  const g = r.growth!;
  if (!g) return null;
  const paired = g.initial !== null && g.final !== null;
  return (
    <section className="panel trail21 mt-5">
      <div className="row between flex-wrap">
        <h3>
          <Route />
          Your reasoning trail
        </h3>
        <span className="lock">
          {r.provider === "rules" ? "Rule-based example" : "AI interpretation"}{" "}
          · Private review
        </span>
      </div>
      <p className="hint">
        These are possible signs of a habit in your own words. Flag a finding to
        exclude it from your results.
        {g.shared &&
          " Changing a finding also withdraws growth access until you share again."}
      </p>
      {paired && (
        <div className="certainty21">
          Confidence{" "}
          <strong>
            {g.initial}% → {g.final}%
          </strong>{" "}
          ({signed(g.final! - g.initial!)} percentage points). Either direction
          can make sense.
        </div>
      )}
      {[null, ...r.turns].map((t, i) => {
        const observations = g.observations.filter((o) => o.turn === i);
        const found = observations.filter((o) => o.verdict === "observed");
        const rest = observations.filter((o) => o.verdict !== "observed");
        function render(o: (typeof observations)[number]) {
          return (
            <div
              className={"finding21" + (o.disputed ? " excluded21" : "")}
              key={o.id}
            >
              <div>
                <strong>{names[o.habit]}</strong>{" "}
                {o.disputed
                  ? "· Excluded"
                  : o.verdict === "unclear"
                    ? "· Unclear"
                    : o.verdict === "absent"
                      ? "· Not observed"
                      : "· Observed"}
                {o.quote && <p>“{o.quote}”</p>}
              </div>
              {o.verdict !== "unclear" && (
                <button
                  className="subtle"
                  onClick={() =>
                    change(
                      "/observations/" + o.id,
                      { disputed: !o.disputed },
                      g?.shared
                        ? "Growth withdrawn. Review before sharing again."
                        : o.disputed
                          ? "Finding restored"
                          : "Finding excluded",
                      "PUT",
                    )
                  }
                >
                  {o.disputed ? "Restore" : "This doesn’t fit"}
                </button>
              )}
            </div>
          );
        }
        return (
          <div key={i} className="stage21">
            <span className="stageNo21">{i === 0 ? "1" : i + 1}</span>
            <div>
              <b>{i ? "After question " + i : "Opening thought"}</b>
              {t && <div className="small muted">{t.question}</div>}
              {t && !t.answer ? (
                <p className="small">
                  {actions[t.action as keyof typeof actions]} · No assessment
                </p>
              ) : (
                <>
                  {!found.length && (
                    <p className="small muted">
                      {observations.some((o) => o.verdict === "absent")
                        ? "No clear habit identified."
                        : "Not enough evidence."}
                    </p>
                  )}
                  {found.map(render)}
                  {!!rest.length && (
                    <details>
                      <summary>Other habits ({rest.length})</summary>
                      {rest.map(render)}
                    </details>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Preview({ p }: { p: Projection }) {
  const result = (x: boolean | null) =>
    x === null ? "Excluded" : x ? "Observed" : "Not observed";
  return (
    <div className="projection21">
      <div className="small muted">
        {modeName(p.mode)} · {methodLabel(p.method)}
      </div>
      <div className="previewRow21">
        <b>Habit</b>
        <b>Opening</b>
        <b>First after a prompt</b>
      </div>
      {habits.map((h) => (
        <div key={h} className="previewRow21">
          <strong>{names[h]}</strong>
          <span>{result(p.opening[h])}</span>
          <span>{result(p.later[h])}</span>
        </div>
      ))}
      <p className="small muted">
        Excluded entries stay out of that rate. A habit already present in the
        opening cannot appear for the first time later.
      </p>
      {p.questions.map((q) => (
        <p key={q.card} className="small">
          <strong>{cards[q.card]}</strong> · {q.tone} · {actions[q.action]} ·{" "}
          {q.shift === null
            ? "No eligible comparison"
            : q.shift
              ? "First observed here"
              : "No new observation"}
        </p>
      ))}
      <strong>
        {p.confidence
          ? "Confidence " + p.confidence[0] + "% → " + p.confidence[1] + "%"
          : "Confidence stays private"}
      </strong>
    </div>
  );
}

export function GrowthSharing({ r, change }: ReviewProps) {
  const g = r.growth!;
  const [include, set] = useState(g.includes_confidence),
    [preview, view] = useState<GrowthPreview>(),
    [error, fail] = useState(""),
    [loading, wait] = useState(false);
  async function load() {
    if (preview) {
      view(undefined);
      return;
    }
    wait(true);
    fail("");
    try {
      view(
        await api("/v2/reflections/" + r.id + "/growth/preview", {
          revision: r.revision,
          include_confidence: include,
        }),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel shareGrowth21 mt-4">
      <div className="row between">
        <h3>
          <ChartNoAxesCombined />
          Growth data
        </h3>
        <span className={g.shared ? "badge" : "lock"}>
          {g.shared ? "Shared" : "Private"}
        </span>
      </div>
      <p className="hint">
        Your coach can see habit counts, the sequence of eligible openings and
        question results. With one entry, individual results can be inferred.
        Your words and corrections stay out of this view.
      </p>
      {g.initial !== null && g.final !== null && (
        <label className="checkrow small">
          <input
            type="checkbox"
            checked={include}
            disabled={loading || g.shared}
            onChange={(e) => {
              set(e.target.checked);
              view(undefined);
            }}
          />
          Include my confidence ratings
        </label>
      )}
      <div className="row flex-wrap">
        <button className="subtle" disabled={loading} onClick={load}>
          {loading
            ? "Preparing…"
            : preview
              ? "Hide growth preview"
              : "Preview growth"}
          <ChevronRight />
        </button>
        {g.shared && (
          <button
            className="outline"
            onClick={() =>
              change(
                "/growth/sharing",
                { share: false },
                "Growth access removed",
                "PUT",
              )
            }
          >
            <EyeOff />
            Revoke growth
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <>
          <Preview p={preview.payload} />
          {!g.shared && (
            <button
              className="primary"
              onClick={() =>
                change(
                  "/growth/sharing",
                  {
                    share: true,
                    include_confidence: include,
                    preview_id: preview.preview_id,
                  },
                  "Growth shared with your coach",
                  "PUT",
                )
              }
            >
              <ShieldCheck />
              Share growth
            </button>
          )}
        </>
      )}
    </section>
  );
}

// Fixed teaching example kept out of the API, permissions and real rates.
const sample: Group = {
  mode: "sample",
  method: ["sample"],
  habits: {
    assumption: {
      opening: [1, 4],
      later: [2, 3],
      sequence: [false, false, false, true],
    },
    steelman: {
      opening: [2, 4],
      later: [1, 2],
      sequence: [false, true, false, true],
    },
    evidence: {
      opening: [1, 3],
      later: [1, 2],
      sequence: [true, false, false],
    },
    premortem: {
      opening: [2, 3],
      later: [0, 0],
      sequence: [false, true, true],
    },
  },
  questions: [
    {
      card: "assumption",
      tone: "neutral",
      presented: 3,
      answer: 3,
      skip: 0,
      mismatch: 0,
      finish: 0,
      shift: [2, 3],
    },
    {
      card: "evidence",
      tone: "gentle",
      presented: 3,
      answer: 2,
      skip: 1,
      mismatch: 0,
      finish: 0,
      shift: [1, 2],
    },
  ],
  confidence: { count: 2, change: 5 },
};

function Rate({ value: [yes, n] }: { value: [number, number] }) {
  if (!n) return <span className="insufficient21">Not enough evidence</span>;
  const pct = Math.round((100 * yes) / n);
  return (
    <div className="rate21">
      <b>
        {yes}/{n}
      </b>
      <span>{pct}%</span>
      <div>
        <i style={{ width: pct + "%" }} />
      </div>
    </div>
  );
}
function Matrix({ group: g, s }: { group: Group; s: State }) {
  const coach = s.role === "coach";
  return (
    <article className="matrix21">
      <div className="row between flex-wrap">
        <span className="eyebrow">{modeName(g.mode)}</span>
        <span className="small muted">{methodLabel(g.method)}</span>
      </div>
      {g.mode === "sample" && (
        <p className="notice">
          Four fictional reflections. Assumptions appeared twice after a
          question, then in the last opening without a hint. These examples
          never enter your totals.
        </p>
      )}
      <div className="matrixRow21 headings21">
        <span>Habit</span>
        <span>In the opening</span>
        <span>First after guidance</span>
        <span>Openings in order</span>
      </div>
      {habits.map((h) => {
        const d = g.habits[h];
        return (
          <div className="matrixRow21" key={h}>
            <strong>{names[h]}</strong>
            <div>
              <small>In the opening</small>
              <Rate value={d.opening} />
            </div>
            <div>
              <small>First after guidance</small>
              <Rate value={d.later} />
            </div>
            <div className="dots21">
              <small>Openings in order</small>
              {!d.sequence.length
                ? "Not enough evidence"
                : d.sequence.map((on, i) => (
                    <span
                      key={i}
                      title={i + 1 + (on ? " · Observed" : " · Not observed")}
                      className={on ? "on" : ""}
                    >
                      <span className="sr-only">
                        {on ? "Observed" : "Not observed"}
                      </span>
                    </span>
                  ))}
            </div>
          </div>
        );
      })}
      <p className="small muted mt-3">
        ● Observed &nbsp; ○ Not observed &nbsp;·&nbsp; Earliest eligible opening
        first. The second rate includes only openings without that habit
        followed by an assessable answer.
      </p>
      <div className="resultGrid21">
        <div>
          <h3>Question results</h3>
          <p className="small muted">
            A shift counts only when the target habit first appears in the
            immediate answer. This cannot tell us what caused it.
          </p>
          {!g.questions.length && <p>Not enough evidence</p>}
          {g.questions.map((q) => (
            <div className="questionResult21" key={q.card + q.tone}>
              <div>
                {coach ? (
                  <details>
                    <summary>
                      {cards[q.card]} · {q.tone}
                    </summary>
                    <p className="small">{s.questions?.[q.tone]?.[q.card]}</p>
                  </details>
                ) : (
                  <strong>
                    {cards[q.card]} · {q.tone}
                  </strong>
                )}
                <p className="small muted">
                  {q.presented} shown · {q.answer} answered · {q.skip} skipped ·{" "}
                  {q.mismatch} didn’t fit · {q.finish} finished early
                </p>
              </div>
              <div>
                <span className="small muted">First appearance</span>
                <Rate value={q.shift} />
              </div>
            </div>
          ))}
        </div>
        <div className="certaintyCard21">
          <h3>Confidence change</h3>
          {g.confidence ? (
            <>
              <div className="change21">
                {signed(g.confidence.change)} <span>percentage points</span>
              </div>
              <p>
                Average across {g.confidence.count}{" "}
                {g.confidence.count === 1 ? "pair" : "pairs"} of ratings.
              </p>
            </>
          ) : (
            <p>Not enough evidence</p>
          )}
          <p className="small muted mt-3">
            Confidence can rise or fall. Neither direction tells us whether a
            decision was right.
          </p>
        </div>
      </div>
    </article>
  );
}
export function GrowthPanel({
  s,
  nav,
}: {
  s: State;
  nav: (page: string) => void;
}) {
  const coach = s.role === "coach";
  const [groups, show] = useState<Group[]>(),
    [example, toggle] = useState(false),
    [failure, fail] = useState(""),
    [tick, refresh] = useState(0);
  useEffect(() => {
    let current = true;
    show(undefined);
    fail("");
    api(coach ? "/v2/coach/progress" : "/v2/progress")
      .then((v) => {
        if (current) show(v.groups);
      })
      .catch((e) => {
        if (current) fail(e.message);
      });
    return () => {
      current = false;
    };
  }, [s, coach, tick]);
  return (
    <section className="panel progress21 mb-5">
      <div className="row between flex-wrap">
        <h2>Reasoning habits</h2>
        <div className="row flex-wrap">
          <button
            className="subtle"
            onClick={() => {
              toggle(!example);
              if (example) refresh(tick + 1);
            }}
          >
            {example ? "Back to workspace" : "See fictional example"}
            <ChevronRight />
          </button>
          {!example && (
            <button className="subtle" onClick={() => refresh(tick + 1)}>
              <RefreshCw />
              Refresh progress
            </button>
          )}
        </div>
      </div>
      <p className="hint">
        {coach
          ? "Only approved growth data from Jordan appears here."
          : "Your confirmed reflections include private ones."}{" "}
        These patterns depend on the topic and available responses.
      </p>
      {example ? (
        <Matrix group={sample} s={s} />
      ) : failure ? (
        <p role="alert">{failure}</p>
      ) : !groups ? (
        <p role="status">Loading progress…</p>
      ) : groups.length ? (
        groups.map((g) => (
          <Matrix group={g} key={g.mode + g.method.join()} s={s} />
        ))
      ) : (
        <div className="empty21">
          <ChartNoAxesCombined />
          <h3>{coach ? "No growth shared yet" : "No growth results yet"}</h3>
          <p>
            {coach
              ? "Jordan can approve growth separately. Reports and transcripts never count toward these totals."
              : "Confirm a reflection to see how your opening compares with what you noticed later."}
          </p>
        </div>
      )}
      {!example && coach && (
        <div className="row between flex-wrap mt-5">
          <p className="small muted">
            Review the approved wording above. Pins require a shared report or
            transcript.
          </p>
          <button className="subtle" onClick={() => nav("other")}>
            Review blueprint <ArrowRight />
          </button>
        </div>
      )}
      <details className="guideHelp">
        <summary>How to read these results</summary>
        <p>
          Each reflection contributes at most once per habit to each rate.
          Unclear and excluded findings drop out. Answering a question alone
          earns no credit. A rule-based example uses word cues and can miss
          context. Review a pattern across several topics before changing a
          coaching focus.
        </p>
        <p>
          The separate assessment checks a new case without hints. Neither view
          measures long-term retention in this 24-hour demo.
        </p>
      </details>
    </section>
  );
}
