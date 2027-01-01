"""Short, asynchronous reflections. Only approved snapshots cross the role boundary."""

from typing import Literal

import httpx
from fastapi import APIRouter
from pydantic import Field
from sqlalchemy import select

import growth
import intelligence as ai
import reflection_ai as model
from access import DB, Auth, add, blueprint, check, identity
from db import (
    Applied,
    Attempt,
    Guide,
    Pair,
    Reflection,
    Snapshot,
    Turn,
    now,
)
from policy import Card, Strict, eligible

router = APIRouter(prefix="/api/v2")
PROVIDER_ERRORS = (httpx.HTTPError, ValueError, TypeError, IndexError, KeyError)
BUDGET = {"once": 1, "three": 3, "ongoing": None}


def one(db, pair, rid):
    r = db.query(Reflection).filter_by(pair=pair.id, id=rid).first()
    check(r, "Reflection not found.", 404)
    return r


def completed(db, pair):
    return db.query(Reflection).filter_by(pair=pair.id, state="confirmed").first()


def turns(db, r):
    return db.query(Turn).filter_by(reflection=r.id).order_by(Turn.seq).all()


def transcript(r, items):
    return {
        "opening": r.original,
        "turns": [
            {
                "question": t.question,
                "quote": t.anchor,
                "answer": t.answer,
                "action": t.action,
            }
            for t in items
        ],
    }


def learner_view(db, r, evidence=None):
    items = turns(db, r)
    if evidence is None:
        evidence = growth.batch(db, db.get(Pair, r.pair))
    obs, grants = evidence
    return dict(
        **growth.private_view(r, items, obs[r.id], grants.get(r.id)),
        id=r.id,
        state=r.state,
        revision=r.revision,
        limit=(r.analysis or {}).get("cap", 3),
        created=r.created,
        provider=r.provider,
        summary=r.summary,
        retries=r.retries,
        **transcript(r, items),
        snapshots={
            d.kind: {"shared": d.shared, "content": d.payload}
            for d in db.query(Snapshot).filter_by(reflection=r.id)
        },
    )


def guides(db, pair):
    return (
        db.query(Guide)
        .filter_by(pair=pair.id)
        .order_by(Guide.created.desc(), Guide.id.desc())
        .all()
    )


def workspace(db, pair, role):
    if role == "learner":
        evidence = growth.batch(db, pair)
        return {
            "growth_enabled": model.growth_enabled(),
            "reflections": [
                learner_view(db, r, evidence)
                for r in db.query(Reflection)
                .filter_by(pair=pair.id)
                .order_by(Reflection.created.desc(), Reflection.id.desc())
            ],
        }
    # No activity codes, private counts, timestamps, or expiry by usage in this response.
    shared = {}
    for d in db.scalars(
        select(Snapshot)
        .join(Reflection)
        .where(Reflection.pair == pair.id, Snapshot.shared.is_(True))
        .order_by(Reflection.created.desc(), Reflection.id.desc())
    ):
        entry = shared.setdefault(d.reflection, {"id": d.reflection})
        entry[d.kind] = {"id": d.id, "content": d.payload}
    return {
        "growth_enabled": model.growth_enabled(),
        "shared": list(shared.values()),
        "questions": model.QUESTIONS,
        "guides": [
            {
                "id": g.id,
                "source": g.snapshot,
                "passage": g.passage,
                "note": g.note,
                "settings": g.settings,
                "status": g.status,
            }
            for g in guides(db, pair)
        ],
    }


def result(db, pair, role="learner"):
    db.commit()
    return workspace(db, pair, role)


def choose(db, pair, r, items, analysis):
    """Re-read live approvals under the pair lock, after slow inference."""
    policy = blueprint(db, pair)
    asked = {t.card for t in items}
    options = [k for k in eligible(policy) if k not in asked]
    limit = policy.get("max_questions", 3)
    if not options or len(items) >= limit:
        return
    gaps = set(analysis["gaps"])
    ranked = []
    for g in guides(db, pair):
        cfg = g.settings
        tag = cfg["focus"]
        budget = BUDGET[cfg["duration"]]
        if g.status != "active" or (budget and g.uses >= budget) or tag not in options:
            continue
        if tag not in gaps and tag != analysis["focus"]:
            continue
        if db.query(Applied).filter_by(guide=g.id, reflection=r.id).first():
            continue
        ranked.append(g)
    ranked.sort(key=lambda g: (g.snapshot is None, g.settings["priority"] != "high"))
    guide = ranked[0] if ranked else None
    if items and not guide and not analysis["more"] and items[-1].action == "answer":
        return
    if guide:
        card = guide.settings["focus"]
        origin = "pin" if guide.snapshot else "note"
        guide.uses += 1
        db.add(Applied(guide=guide.id, reflection=r.id))
    else:
        fallback = policy["default_card_id"]
        order = [analysis["focus"], *analysis["gaps"], fallback, *options]
        card = next(k for k in order if k in options)
        origin = "selection"
    tone = policy.get("tone", "neutral")
    if guide and guide.note:
        tone = guide.settings["tone"]
    # A note's lower cap persists for the rest of the reflection.
    cap = min(
        limit, analysis.get("cap", 3), guide.settings["max_questions"] if guide else 3
    )
    r.analysis = {**analysis, "cap": cap}
    question = model.QUESTIONS[tone][card]
    db.add(
        Turn(
            reflection=r.id,
            seq=len(items) + 1,
            card=card,
            question=question,
            tone=tone,
            template_version=card + "_v1",
            anchor=None
            if items and items[-1].action == "mismatch"
            else analysis["quote"] or None,
            version=pair.version,
            origin=origin,
        )
    )
    r.state = "question"


def process(db, pair, r, operation):
    items = turns(db, r)
    texts = [r.original] + [t.answer for t in items if t.answer]
    asked = [t.card for t in items]
    options = [k for k in eligible(blueprint(db, pair)) if k not in asked]
    # Persist the stop instruction across a provider retry. Score a final answer
    # exactly like a normal answer, without consuming a further question or pin.
    score_turn = operation in ("next", "review")
    r.state = "pending"
    r.operation = operation
    r.revision += 1
    r.updated = now()
    pid, rid, rev = pair.id, r.id, r.revision
    cap = (r.analysis or {}).get("cap", 3)
    db.commit()
    # No open transaction or pair lock during provider I/O.
    boundary = next((why for v in texts if (why := model.screen(v))), None)
    try:
        analysis = (
            {"boundary": boundary}
            if boundary
            else model.classify(
                texts, asked, options, "next" if score_turn else operation
            )
        )
    except PROVIDER_ERRORS:
        analysis = None
    db.expire_all()
    pair = db.query(Pair).filter_by(id=pid).with_for_update().first()
    check(pair and pair.expires > now(), "Workspace expired.", 401)
    r = one(db, pair, rid)
    if r.revision != rev or r.state != "pending":
        return workspace(db, pair, "learner")
    if not analysis:
        r.state = "unavailable"
    elif analysis["boundary"] != "supported":
        r.state = "outside" if analysis["boundary"] == "outside" else "blocked"
        r.summary = None
        r.analysis = None
    else:
        findings = analysis.pop("observations", None)
        analysis["cap"] = cap
        r.analysis = analysis
        items = turns(db, r)
        if model.growth_enabled() and score_turn:
            growth.record(db, r, items, findings)
        if operation == "next" and len(items) < cap:
            choose(db, pair, r, items, analysis)
        if r.state == "pending":
            r.state = "summary"
            r.summary = analysis["extract"]
        r.retries = 0
    return result(db, pair)


class Opening(Strict):
    initial_confidence: int | None = Field(default=None, ge=0, le=100)
    used_example: bool = False
    text: str = Field(min_length=3, max_length=1200)
    request_id: str = Field(min_length=8, max_length=64)


class Revision(Strict):
    revision: int


class Answer(Revision):
    action: Literal["answer", "answer_and_finish", "skip", "mismatch", "finish"]
    text: str = Field(default="", max_length=800)


class Confirmation(Revision):
    final_confidence: int | None = Field(default=None, ge=0, le=100)
    summary: str = Field(min_length=1, max_length=3600)


class Consent(Revision):
    kind: Literal["report", "transcript"]
    share: bool


def allowed(pair):
    check(
        pair.consent or ai.provider() == "rules",
        "Confirm processing before sending text.",
        403,
    )


def editable(db, auth, rid, data):
    pair, _ = identity(db, auth, "learner", lock=True)
    r = one(db, pair, rid)
    check(
        r.revision == data.revision,
        "This step has changed. Refresh to see your saved work.",
    )
    return pair, r


@router.post("/reflections")
def start(data: Opening, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "learner", lock=True)
    allowed(pair)
    existing = db.query(Reflection).filter_by(pair=pair.id)
    old = existing.filter_by(request_id=data.request_id).first()
    if old:
        check(
            old.original == data.text
            and (
                not model.growth_enabled()
                or (
                    old.initial_confidence == data.initial_confidence
                    and bool(old.used_example) == data.used_example
                )
            )
        )
        return workspace(db, pair, "learner")
    check(
        existing.count() < 16,
        "This workspace is full. Delete a reflection or start a new demo.",
    )
    check(
        not existing.filter(
            ~Reflection.state.in_(["confirmed", "blocked", "outside"])
        ).first(),
        "Finish your open reflection first.",
    )
    if pair.mode == "independent":
        check(
            db.query(Attempt).filter_by(pair=pair.id, kind="pre", state="done").first()
            and not db.query(Attempt)
            .filter(Attempt.pair == pair.id, Attempt.kind != "pre")
            .first()
            and not completed(db, pair)
        )
    r = add(
        db,
        Reflection(
            pair=pair.id,
            original=data.text,
            initial_confidence=data.initial_confidence
            if model.growth_enabled()
            else None,
            used_example=data.used_example,
            request_id=data.request_id,
            provider=ai.provider(),
        ),
    )
    return process(db, pair, r, "next")


@router.get("/reflections/{rid}")
def read(rid: str, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "learner")
    return learner_view(db, one(db, pair, rid))


@router.delete("/reflections/{rid}")
def remove(rid: str, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "learner", lock=True)
    db.delete(one(db, pair, rid))
    return result(db, pair)


@router.post("/reflections/{rid}/responses")
def respond(rid: str, data: Answer, authorization: str = Auth, db=DB):
    pair, r = editable(db, authorization, rid, data)
    allowed(pair)
    check(r.state == "question" and r.provider == ai.provider())
    answering = data.action in ("answer", "answer_and_finish")
    check(bool(data.text) == answering, "Write an answer or skip.", 422)
    t = turns(db, r)[-1]
    check(not t.action)
    t.action = "answer" if answering else data.action
    t.answer = data.text or None
    if data.action == "finish":
        r.state = "summary"
        r.summary = r.analysis["extract"]
        r.revision += 1
        return result(db, pair)
    return process(
        db, pair, r, "review" if data.action == "answer_and_finish" else "next"
    )


@router.post("/reflections/{rid}/retry")
def retry(rid: str, data: Revision, authorization: str = Auth, db=DB):
    pair, r = editable(db, authorization, rid, data)
    allowed(pair)
    check(
        r.state == "unavailable" or (r.state == "pending" and now() - r.updated >= 100),
        "Still processing. Refresh shortly.",
    )
    check(
        r.retries < 2 and r.provider == ai.provider(),
        "Retry limit reached. Start a new reflection.",
    )
    r.retries += 1
    return process(db, pair, r, r.operation)


@router.post("/reflections/{rid}/summary/regenerate")
def regenerate(rid: str, data: Revision, authorization: str = Auth, db=DB):
    pair, r = editable(db, authorization, rid, data)
    allowed(pair)
    check(r.state == "summary" and r.provider == ai.provider() and r.revision < 10)
    return process(db, pair, r, "regenerate")


def report(r, items):
    # Only a controlled vocabulary crosses into a report. No free text, even on correction.
    practiced = [model.HABITS[t.card] for t in items if t.answer]
    observed = {
        "assumption": "The opening thought leaves a premise to check.",
        "steelman": "There may be another way to see the decision.",
        "premortem": "A downside may need more attention.",
        "evidence": "A way to test the decision may still be missing.",
    }
    focus = items[0].card if items else r.analysis["focus"]
    suggested = next(
        (k for k in r.analysis["gaps"] if model.HABITS[k] not in practiced),
        r.analysis["focus"],
    )
    return {
        "category": r.analysis["category"],
        "pattern": (
            observed[suggested]
            if r.analysis["gaps"]
            else "The response contains several reasoning cues."
        ),
        "focus": model.HABITS[focus],
        "practice": ", ".join(practiced) or "No follow-up answered",
        "next": model.HABITS[suggested],
        "method": r.provider,
    }


@router.post("/reflections/{rid}/summary/confirm")
def confirm(rid: str, data: Confirmation, authorization: str = Auth, db=DB):
    pair, r = editable(db, authorization, rid, data)
    check(r.state == "summary")
    check(
        not model.screen(data.summary),
        "This summary falls outside the demo. Remove sensitive details or delete this reflection.",
        422,
    )
    r.summary = data.summary
    r.state = "confirmed"
    r.revision += 1
    items = turns(db, r)
    if model.growth_enabled():
        obs = growth.observations(db, r)
        if obs:
            r.final_confidence = data.final_confidence
            growth.rebuild(db, pair, r, items, obs)
    for kind, payload in [
        ("report", report(r, items)),
        ("transcript", transcript(r, items)),
    ]:
        db.add(Snapshot(reflection=r.id, kind=kind, payload=payload))
    return result(db, pair)


@router.post("/reflections/{rid}/sharing")
def share(rid: str, data: Consent, authorization: str = Auth, db=DB):
    pair, r = editable(db, authorization, rid, data)
    check(r.state == "confirmed")
    d = db.query(Snapshot).filter_by(reflection=r.id, kind=data.kind).one()
    d.shared = data.share
    if not data.share:
        db.query(Guide).filter_by(snapshot=d.id).delete(synchronize_session=False)
    r.revision += 1
    return result(db, pair)


@router.get("/coach/dashboard")
def dashboard(authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "coach")
    return workspace(db, pair, "coach")


class Pin(Strict):
    source: str
    passage: int = Field(ge=0, le=3)
    focus: Card
    priority: model.Priority
    duration: model.Duration


@router.post("/coach/pins")
def pin(data: Pin, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "coach", lock=True)
    d = (
        db.query(Snapshot)
        .join(Reflection)
        .filter(
            Reflection.pair == pair.id,
            Snapshot.id == data.source,
            Snapshot.shared.is_(True),
        )
        .first()
    )
    check(d, "Shared source unavailable.", 404)
    if data.passage:
        check(
            d.kind == "transcript"
            and data.passage <= len(d.payload["turns"])
            and d.payload["turns"][data.passage - 1]["answer"],
            "Select a shared answer.",
            422,
        )
    cfg = model.Strategy(
        focus=data.focus,
        priority=data.priority,
        duration=data.duration,
        tone="neutral",
        max_questions=3,
    )
    check(len(guides(db, pair)) < 30, "Retire a guide to make space.")
    db.add(
        Guide(
            pair=pair.id,
            snapshot=d.id,
            passage=data.passage,
            settings=cfg.model_dump(),
            status="active",
        )
    )
    return result(db, pair, "coach")


class Note(Strict):
    text: str = Field(min_length=3, max_length=700)
    consent: bool = False


@router.post("/coach/notes/interpret")
def interpret(data: Note, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "coach")
    check(
        data.consent or ai.provider() == "rules", "Confirm note processing first.", 403
    )
    check(
        not model.screen(data.text),
        "Use a fictional observation without private details or instructions to the model.",
        422,
    )
    db.commit()
    try:
        cfg = model.interpret(data.text)
    except PROVIDER_ERRORS:
        check(
            False,
            "Could not interpret this note. Try again or set your blueprint directly.",
            503,
        )
    pair, _ = identity(db, authorization, "coach", lock=True)
    check(len(guides(db, pair)) < 30, "Retire a guide to make space.")
    db.add(
        Guide(pair=pair.id, note=data.text, settings=cfg.model_dump(), status="draft")
    )
    return result(db, pair, "coach")


class Change(Strict):
    action: Literal["approve", "pause", "resume", "retire"]
    settings: model.Strategy | None = None
    reviewed: bool = False


@router.post("/coach/guides/{gid}")
def change(gid: str, data: Change, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "coach", lock=True)
    g = db.query(Guide).filter_by(pair=pair.id, id=gid).first()
    check(g, "Guide unavailable.", 404)
    if data.action == "retire":
        db.delete(g)
    elif data.action == "approve":
        check(g.note and g.status == "draft" and data.settings)
        check(
            not g.settings.get("partial") or data.reviewed,
            "Check the flagged settings before approving this strategy.",
            422,
        )
        g.settings = data.settings.model_dump()
        g.status = "active"
    elif data.action == "pause":
        check(g.status == "active")
        g.status = "paused"
    else:
        check(g.status == "paused")
        g.status = "active"
    return result(db, pair, "coach")


class Correction(Revision):
    disputed: bool


class Preview(Revision):
    include_confidence: bool = False


class Grant(Preview):
    share: bool
    preview_id: str | None = None


def require_growth():
    check(model.growth_enabled(), "Growth unavailable.", 404)


@router.put("/reflections/{rid}/observations/{oid}")
def correct(rid: str, oid: str, data: Correction, authorization: str = Auth, db=DB):
    require_growth()
    pair, r = editable(db, authorization, rid, data)
    check(r.state in ("summary", "confirmed"))
    obs = growth.observations(db, r)
    o = next((x for x in obs if x.id == oid), None)
    check(o, "Observation not found.", 404)
    check(o.verdict != "unclear")
    if o.disputed != data.disputed:
        o.disputed = data.disputed
        r.revision += 1
        if r.state == "confirmed":
            growth.rebuild(db, pair, r, turns(db, r), obs)
    return result(db, pair)


@router.post("/reflections/{rid}/growth/preview")
def preview_growth(rid: str, data: Preview, authorization: str = Auth, db=DB):
    require_growth()
    _pair, r = editable(db, authorization, rid, data)
    return growth.preview(db, r, data.include_confidence)


@router.put("/reflections/{rid}/growth/sharing")
def share_growth(rid: str, data: Grant, authorization: str = Auth, db=DB):
    if data.share:
        require_growth()
    pair, r = editable(db, authorization, rid, data)
    growth.approve(db, pair, r, turns(db, r), data)
    return result(db, pair)


def totals(db, auth, role):
    require_growth()
    pair, _ = identity(db, auth, role)
    return growth.progress(db, pair, role == "coach")


@router.get("/progress")
def learner_progress(authorization: str = Auth, db=DB):
    return totals(db, authorization, "learner")


@router.get("/coach/progress")
def coach_progress(authorization: str = Auth, db=DB):
    return totals(db, authorization, "coach")
