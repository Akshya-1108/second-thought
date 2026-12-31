"""Per-turn evidence, private review and approved projections. No generation here."""

from collections import defaultdict

from sqlalchemy import select

import intelligence as ai
import reflection_ai as model
from access import check
from db import GrowthSnapshot, Observation, Reflection, uid

HABITS = tuple(model.HABITS)
RUBRIC = "habits-1"
PROMPT = "sentences-1"


def record(db, r, items, findings):
    # Selection still runs after a skip, but the learner wrote nothing new.
    if not findings or (items and items[-1].action != "answer"):
        return
    index = items[-1].seq if items else 0
    if (
        index
        and not db.query(Observation).filter_by(reflection=r.id, turn_index=0).first()
    ):
        return  # pre-upgrade sessions
    for habit, (verdict, source) in findings.items():
        db.add(
            Observation(
                reflection=r.id,
                turn_index=index,
                habit=habit,
                verdict=verdict,
                sentence_index=source,
                provider=r.provider,
                model=ai.model(),
                rubric_version=RUBRIC,
                prompt_version=PROMPT,
            )
        )


def observations(db, r):
    return db.query(Observation).filter_by(reflection=r.id).all()


def batch(db, pair):
    grouped = defaultdict(list)
    grants = {}
    if model.growth_enabled():
        for o in db.scalars(
            select(Observation).join(Reflection).where(Reflection.pair == pair.id)
        ):
            grouped[o.reflection].append(o)
        for g in db.scalars(
            select(GrowthSnapshot).join(Reflection).where(Reflection.pair == pair.id)
        ):
            grants[g.reflection] = g
    return grouped, grants


def private_view(r, items, obs, grant):
    if not obs or r.state not in ("summary", "confirmed"):
        return {}
    turns = {0: r.original, **{t.seq: t.answer for t in items if t.answer}}
    evidence = []
    for o in sorted(obs, key=lambda o: (o.turn_index, HABITS.index(o.habit))):
        quote = None
        if o.sentence_index is not None:
            quote = model.sentences(turns[o.turn_index])[o.sentence_index]
        evidence.append(
            {
                "id": o.id,
                "turn": o.turn_index,
                "habit": o.habit,
                "verdict": o.verdict,
                "quote": quote,
                "disputed": o.disputed,
            }
        )
    return {
        "growth": {
            "observations": evidence,
            "initial": r.initial_confidence,
            "final": r.final_confidence,
            "shared": bool(grant and grant.shared),
            "includes_confidence": bool(
                grant and grant.shared and grant.include_confidence
            ),
        }
    }


def project(r, items, obs, mode, confidence=False):
    """Only controlled vocabulary, outcomes and optionally paired ratings."""
    first = next(o for o in obs if o.turn_index == 0)
    method = (first.provider, first.model, first.rubric_version, first.prompt_version)
    values = {
        (o.turn_index, o.habit): o.verdict == "observed"
        for o in obs
        if not o.disputed
        and o.verdict != "unclear"
        and (o.provider, o.model, o.rubric_version, o.prompt_version) == method
    }
    opening = {h: values.get((0, h)) for h in HABITS}
    answered = [t.seq for t in items if t.action == "answer"]
    later = {}
    for h in HABITS:
        valid = [values[i, h] for i in answered if (i, h) in values]
        later[h] = any(valid) if opening[h] is False and valid else None
    questions = []
    for t in items:
        previous = [0] + [i for i in answered if i < t.seq]
        eligible = t.action == "answer" and all(
            values.get((i, t.card)) is False for i in previous
        )
        questions.append(
            {
                "card": t.card,
                "tone": t.tone,
                "action": t.action,
                "shift": values.get((t.seq, t.card)) if eligible else None,
            }
        )
    data = {
        "method": list(method),
        "mode": "example" if r.used_example else mode,
        "opening": opening,
        "later": later,
        "questions": questions,
    }
    if (
        confidence
        and r.initial_confidence is not None
        and r.final_confidence is not None
    ):
        data["confidence"] = [r.initial_confidence, r.final_confidence]
    return data


def rebuild(db, pair, r, items, obs):
    if not any(o.turn_index == 0 for o in obs):
        return
    g = db.get(GrowthSnapshot, r.id)
    if not g:
        g = GrowthSnapshot(reflection=r.id)
        db.add(g)
    g.revision = r.revision
    g.shared = g.include_confidence = False
    g.preview_confidence = g.preview_id = None
    g.payload = project(r, items, obs, pair.mode)


def preview(db, r, include):
    g = db.get(GrowthSnapshot, r.id)
    check(g and r.state == "confirmed", "Growth unavailable.", 404)
    payload = dict(g.payload)
    payload.pop("confidence", None)
    if include:
        check(
            None not in (r.initial_confidence, r.final_confidence),
            "Both ratings are required.",
            422,
        )
        payload["confidence"] = [r.initial_confidence, r.final_confidence]
    if not g.preview_id or g.revision != r.revision or g.preview_confidence != include:
        g.preview_id = uid()
    g.preview_confidence = include
    g.revision = r.revision
    out = {"preview_id": g.preview_id, "payload": payload, "revision": g.revision}
    db.commit()
    return out


def approve(db, pair, r, items, data):
    g = db.get(GrowthSnapshot, r.id)
    check(g and r.state == "confirmed", "Growth unavailable.", 404)
    if data.share:
        check(
            data.preview_id
            and g.preview_id == data.preview_id
            and g.revision == r.revision
            and g.preview_confidence == data.include_confidence,
            "Review a fresh growth preview before sharing.",
        )
    include = data.share and data.include_confidence
    payload = project(r, items, observations(db, r), pair.mode, include)
    if data.share:
        check(
            {k: v for k, v in g.payload.items() if k != "confidence"}
            == {k: v for k, v in payload.items() if k != "confidence"}
            and ("confidence" in payload) == include,
            "Review a fresh growth preview.",
        )
    r.revision += 1
    g.revision = r.revision
    g.shared = data.share
    g.payload = payload
    g.include_confidence = include
    g.preview_id = g.preview_confidence = None


def rate(values):
    valid = [v for v in values if v is not None]
    return [sum(valid), len(valid)]


def aggregate(rows):
    grouped = defaultdict(list)
    for row in rows:
        grouped[tuple(row["method"]), row["mode"]].append(row)
    groups = []
    for (method, mode), records in grouped.items():
        habits = {}
        for h in HABITS:
            sequence = [d["opening"][h] for d in records if d["opening"][h] is not None]
            habits[h] = {
                "opening": rate(sequence),
                "later": rate(d["later"][h] for d in records),
                "sequence": sequence,
            }
        actions = defaultdict(list)
        for d in records:
            for q in d["questions"]:
                actions[q["card"], q["tone"]].append(q)
        questions = []
        for (card, tone), qs in actions.items():
            counts = {
                a: sum(q["action"] == a for q in qs)
                for a in ("answer", "skip", "mismatch", "finish")
            }
            questions.append(
                dict(
                    card=card,
                    tone=tone,
                    presented=len(qs),
                    **counts,
                    shift=rate(q["shift"] for q in qs),
                )
            )
        group = {
            "method": list(method),
            "mode": mode,
            "habits": habits,
            "questions": questions,
        }
        pairs = [d["confidence"] for d in records if "confidence" in d]
        if pairs:
            group["confidence"] = {
                "count": len(pairs),
                "change": round(sum(b - a for a, b in pairs) / len(pairs), 1),
            }
        groups.append(group)
    return {"groups": groups}


def progress(db, pair, coach):
    query = (
        select(
            GrowthSnapshot, Reflection.initial_confidence, Reflection.final_confidence
        )
        .join(Reflection)
        .where(Reflection.pair == pair.id, Reflection.state == "confirmed")
        .order_by(GrowthSnapshot.created)
    )
    if coach:
        # Never fetch private ratings for a coach read.
        query = query.with_only_columns(
            GrowthSnapshot, maintain_column_froms=True
        ).where(GrowthSnapshot.shared.is_(True))
        return aggregate(g.payload for g in db.scalars(query))
    rows = []
    for g, a, b in db.execute(query):
        rows.append(
            {**g.payload, **({"confidence": [a, b]} if None not in (a, b) else {})}
        )
    return aggregate(rows)
