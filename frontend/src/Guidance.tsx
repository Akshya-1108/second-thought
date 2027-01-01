import { useDraftGuard } from "./drafts";
import React, { useState } from "react";
import {
  Check,
  ChevronRight,
  FileText,
  NotebookPen,
  Pause,
  Pin,
  Play,
  Trash2,
} from "lucide-react";
import type { State, Strategy, Guide, Shared } from "./api";
import { api, method } from "./api";
import type { Run } from "./main";
import { ReportView, TranscriptView } from "./Reflect";

type Props = { s: State; run: Run };
const durations: Record<string, string> = {
  once: "Next relevant session",
  three: "Next 3 relevant sessions",
  ongoing: "Until paused",
};
const tones = { neutral: "Neutral", gentle: "Gentle", direct: "Direct" };
function save(
  { s, run }: Props,
  path: string,
  body: object,
  text: string,
  after?: () => void,
) {
  run(async () => {
    const next = await api("/v2/coach/" + path, body);
    after?.();
    return { ...s, ...next };
  }, text);
}
function Options({
  s,
  cfg,
  set,
  note,
}: {
  s: State;
  cfg: Strategy;
  set: (cfg: Strategy) => void;
  note?: boolean;
}) {
  function select(
    key: keyof Strategy,
    title: string,
    options: Record<string, string>,
  ) {
    return (
      <label className="field">
        {title}
        <select
          value={String(cfg[key])}
          onChange={(e) =>
            set({
              ...cfg,
              [key]:
                key === "max_questions"
                  ? Number(e.target.value)
                  : e.target.value,
            })
          }
        >
          {Object.entries(options).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div className="configuration">
      {select(
        "focus",
        "Focus",
        Object.fromEntries(
          Object.entries(s.catalog).map(([k, v]) => [k, v[0]]),
        ),
      )}
      {select("duration", "Duration", durations)}
      {select("priority", "Priority", { normal: "Normal", high: "High" })}
      {note && (
        <>
          {select("tone", "Tone", tones)}
          {select("max_questions", "Question limit", {
            1: "1",
            2: "2",
            3: "3",
          })}
        </>
      )}
      <div className="notice">
        {!s.policy.target_habits.includes(cfg.focus)
          ? "This focus waits until enabled in the blueprint."
          : s.questions[note ? cfg.tone : s.policy.tone || "neutral"][
              cfg.focus
            ]}
      </div>
    </div>
  );
}
function Session({
  item,
  s,
  run,
  index,
}: { item: Shared; index: number } & Props) {
  const [tab, view] = useState(""),
    [passage, point] = useState<number | null>(null);
  const [cfg, set] = useState<Strategy>({
    focus: s.policy.default_card_id,
    duration: "once",
    priority: "normal",
    tone: "neutral",
    max_questions: 3,
  });
  const source = tab === "report" ? item.report?.id : item.transcript?.id;
  function pin(n: number) {
    return passage === n ? (
      <div className="pinform">
        <strong>Diagnostic pin</strong>
        <Options s={s} cfg={cfg} set={set} />
        <div className="row mt-4">
          <button
            className="primary"
            onClick={() =>
              save(
                { s, run },
                "pins",
                {
                  source,
                  passage: n,
                  focus: cfg.focus,
                  priority: cfg.priority,
                  duration: cfg.duration,
                },
                "Pin saved",
                () => point(null),
              )
            }
          >
            <Pin />
            Save pin
          </button>
          <button className="subtle" onClick={() => point(null)}>
            Cancel
          </button>
        </div>
      </div>
    ) : (
      <button className="subtle mt-3" onClick={() => point(n)}>
        <Pin />
        {tab === "report" ? "Pin report" : "Pin passage"}
      </button>
    );
  }
  return (
    <article className="sessionLink">
      <div className="row between">
        <h4>
          {item.report?.content.category || "Reflection"} · {index}
        </h4>
        <span className="badge">
          <Check />
          Approved
        </span>
      </div>
      <div className="row flex-wrap mt-3">
        {["report", "transcript"]
          .filter((k) => item[k as "report" | "transcript"])
          .map((k) => (
            <button
              key={k}
              className={tab === k ? "primary" : "outline"}
              onClick={() => {
                view(tab === k ? "" : k);
                point(null);
              }}
            >
              {k === "report" ? "View report" : "View transcript"}
              <ChevronRight />
            </button>
          ))}
      </div>
      {tab === "report" && item.report && (
        <>
          <ReportView data={item.report.content} />
          {pin(0)}
        </>
      )}
      {tab === "transcript" && item.transcript && (
        <TranscriptView data={item.transcript.content} pin={pin} />
      )}
    </article>
  );
}
export function SharedSessions({ s, run }: Props) {
  return (
    <section className="panel">
      <div className="row between">
        <h3>
          <FileText />
          Shared reflections
        </h3>
        <span className="badge">{s.shared.length}</span>
      </div>
      <p className="hint">
        Jordan approves each report and transcript separately. Pin a reasoning
        skill to a shared report or passage.
      </p>
      {s.shared.length ? (
        s.shared.map((v, i) => (
          <Session
            key={v.id}
            item={v}
            index={s.shared.length - i}
            s={s}
            run={run}
          />
        ))
      ) : (
        <div className="empty">
          No reflections shared yet. Set your coaching focus in the blueprint
          while you wait.
        </div>
      )}
    </section>
  );
}

const fieldLabels: Record<string, string> = {
  focus: "focus",
  tone: "tone",
  duration: "duration",
  priority: "priority",
  max_questions: "question limit",
};
function GuideCard({ s, run, g }: { g: Guide } & Props) {
  const [cfg, set] = useState(g.settings);
  const [reviewed, confirmReview] = useState(false);
  const flagged =
    g.settings.review_fields?.map((k) => fieldLabels[k]).filter(Boolean) ?? [];

  const draft = g.status === "draft",
    on = g.status === "active";
  const action = (act: string) => {
    const { partial, review_fields, ...settings } = cfg;
    save(
      { s, run },
      "guides/" + g.id,
      {
        action: act,
        ...(act === "approve"
          ? { settings, ...(partial ? { reviewed } : {}) }
          : {}),
      },
      act === "retire" ? "Removed" : "Guidance updated",
    );
  };
  const idx = s.shared.findIndex(
    (i) => i.report?.id === g.source || i.transcript?.id === g.source,
  );
  return (
    <div className="guide">
      <div className="row between">
        <span className="eyebrow">
          {g.note ? "Private note" : "Diagnostic pin"}
        </span>
        <span className="badge">
          {draft
            ? "Review"
            : on
              ? s.policy.target_habits.includes(cfg.focus)
                ? "Enabled"
                : "Waiting"
              : "Paused"}
        </span>
      </div>
      {g.note ? (
        <p className="small mt-2">{g.note}</p>
      ) : (
        <p className="small mt-2">
          Reflection {s.shared.length - idx} ·{" "}
          {s.shared[idx]?.report?.id === g.source
            ? "Report"
            : g.passage
              ? "Answer " + g.passage
              : "Opening thought"}
        </p>
      )}
      {draft ? (
        <>
          {cfg.partial && (
            <p className="notice" role="status">
              {flagged.length
                ? "Check the " +
                  flagged.join(", ") +
                  ". Your wording and the AI suggestion may differ, or the instruction may be ambiguous."
                : "Some instructions could not be mapped. Review the settings before approving."}{" "}
              Only the settings below will apply.
            </p>
          )}
          <Options
            s={s}
            cfg={cfg}
            set={(next) => {
              set(next);
              confirmReview(false);
            }}
            note
          />
          {cfg.partial && (
            <label className="checkrow small">
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(e) => confirmReview(e.target.checked)}
              />
              I checked the proposed settings against my note.
            </label>
          )}
          <button
            className="primary w-full mt-3"
            disabled={cfg.partial && !reviewed}
            onClick={() => action("approve")}
          >
            <Check />
            Approve strategy
          </button>
        </>
      ) : (
        <>
          <h4 className="mt-3">{s.catalog[cfg.focus][0]}</h4>
          <p className="small muted mt-2">
            {durations[cfg.duration]} · {cfg.priority} priority{" "}
            {g.note && " · " + cfg.tone + " · up to " + cfg.max_questions}
          </p>
        </>
      )}
      <div className="row mt-3">
        {!draft && (
          <button
            className="subtle"
            onClick={() => action(on ? "pause" : "resume")}
          >
            {on ? <Pause /> : <Play />}
            {on ? "Pause" : "Resume"}
          </button>
        )}
        <button className="subtle danger" onClick={() => action("retire")}>
          <Trash2 />
          {draft ? "Discard" : "Retire"}
        </button>
      </div>
    </div>
  );
}

export function Guidance({ s, run }: Props) {
  const [open, toggle] = useState(false),
    [text, set] = useState(""),
    [consent, agree] = useState(false);
  useDraftGuard(!!text.trim());
  return (
    <section className="panel mb-5">
      <h3>
        <NotebookPen />
        Coach guidance
      </h3>
      <p className="hint">
        Turn an observation into settings you can review. Your words stay on the
        coach side.
      </p>
      {open ? (
        <>
          <textarea
            aria-label="Private note"
            value={text}
            onChange={(e) => set(e.target.value)}
            rows={4}
            maxLength={700}
            placeholder="They often overlook other explanations. Try a gentle question for three sessions."
          />
          <p className="small muted mt-2">
            Use fictional details.{" "}
            {s.provider === "rules"
              ? "Keyword matching suggests settings."
              : "Only approve a suggestion after checking every field."}
          </p>
          {s.provider !== "rules" && (
            <label className="checkrow small">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => agree(e.target.checked)}
              />
              Allow {method(s.provider)} to process this note.
            </label>
          )}
          <div className="row flex-wrap mt-3">
            <button
              className="primary"
              disabled={
                text.trim().length < 3 || (!consent && s.provider !== "rules")
              }
              onClick={() =>
                save(
                  { s, run },
                  "notes/interpret",
                  { text, consent },
                  "Review the proposed settings",
                  () => {
                    set("");
                    agree(false);
                    toggle(false);
                  },
                )
              }
            >
              Interpret note
            </button>
            <button className="subtle" onClick={() => toggle(false)}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <button className="outline w-full" onClick={() => toggle(true)}>
          Add private note
        </button>
      )}
      {s.guides.map((g) => (
        <GuideCard key={g.id} g={g} s={s} run={run} />
      ))}
      <details className="guideHelp">
        <summary>How priorities work</summary>
        <p>
          Safety and the blueprint come first. Relevant pins take priority over
          approved notes. High priority wins within each group. A guide applies
          at most once per reflection. Usage stays hidden to protect private
          sessions, so enabled guides can have exhausted their duration.
        </p>
      </details>
    </section>
  );
}
