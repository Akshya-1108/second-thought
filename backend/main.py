"""Second Thought. All cross-role reads pass through approved snapshots."""

import hashlib
import os
import secrets
import threading
from collections import defaultdict
from time import monotonic
from typing import Literal

import httpx
import intelligence as ai
from db import (
    Assignment,
    Attempt,
    Blueprint,
    Disclosure,
    Draft,
    Evaluation,
    Pair,
    Pin,
    Session,
    Token,
    User,
    now,
)
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from policy import (
    CARDS,
    CASES,
    DEFAULT,
    SUMMARY,
    Card,
    Policy,
    Strict,
    decide,
    eligible,
)
from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

app = FastAPI(title="Second Thought", version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("APP_ORIGIN", "http://localhost:5173").split(","),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
limits = defaultdict(list)
mutex = threading.Lock()


def check(ok, reason="This step is no longer available.", code=409):
    if not ok:
        raise HTTPException(code, reason)


@app.middleware("http")
async def bound(request: Request, call_next):
    if request.method in ("POST", "PUT"):
        # Limit requests in this single-process demo. The platform enforces its own quota.
        if len(await request.body()) > 12000:
            return JSONResponse({"detail": "Shorten your response."}, 413)
        key = (
            request.client.host if request.client else "local",
            request.url.path in ("/api/demo", "/api/pairs"),
        )
        t = monotonic()
        with mutex:
            if len(limits) > 2000:
                for old in [k for k, v in limits.items() if not v or v[-1] < t - 60]:
                    del limits[old]
            limits[key] = [x for x in limits[key] if x > t - 60]
            if len(limits[key]) >= (15 if key[1] else 80):
                return JSONResponse(
                    {"detail": "Please wait a minute and try again."}, 429
                )
            limits[key].append(t)
    result = await call_next(request)
    result.headers["Cache-Control"] = "no-store"
    return result


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse(
        {"detail": "Check the required fields and allowed options."}, 422
    )


@app.exception_handler(IntegrityError)
async def conflict(request, exc):
    return JSONResponse(
        {"detail": "That step was already saved. Refresh to continue."}, 409
    )


def session():
    with Session() as db:
        yield db


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def issue(db, user, scope="role"):
    value = secrets.token_urlsafe(32)
    db.add(Token(user=user.id, digest=digest(value), scope=scope))
    return value


def identity(db, auth, role=None, owner=False, lock=False):
    check(auth.startswith("Bearer "), "Please start a new demo.", 401)
    key = digest(auth[7:])
    row = db.get(Token, key)
    check(
        row and row.scope == ("owner" if owner else "role"),
        "Session expired. Start again.",
        401,
    )
    user = db.get(User, row.user)
    q = db.query(Pair).filter_by(id=user.pair)
    pair = (q.with_for_update() if lock else q).first()
    check(pair and pair.expires > now(), "Session expired. Start again.", 401)
    check(not role or user.role == role, "This belongs to the other role.", 403)
    if lock:
        check(db.query(Token).filter_by(digest=key).count(), "Role changed.", 401)
    return pair, user


Auth = Header(default="")
DB = Depends(session)


def blueprint(db, pair):
    return (
        db.query(Blueprint).filter_by(pair=pair.id, version=pair.version).one().policy
    )


def pending(db, pair):
    return db.query(Pin).filter_by(pair=pair.id, consumed=None).first()


def attempt(db, pair, aid):
    item = db.query(Attempt).filter_by(id=aid, pair=pair.id).first()
    check(item, "Session not found.", 404)
    return item


def add(db, obj):
    db.add(obj)
    db.flush()
    return obj


def preview(pattern, version=1):
    return {"pattern": pattern, "summary": SUMMARY[pattern][version - 1]}


def provision(db, mode, consent):
    db.query(Pair).filter(Pair.expires <= now()).delete(synchronize_session=False)
    pair = add(
        db,
        Pair(
            mode=mode,
            consent=consent,
            eligible=mode != "tour",
            arm=secrets.randbelow(2),
        ),
    )
    learner = add(db, User(pair=pair.id, role="learner"))
    coach = add(db, User(pair=pair.id, role="coach"))
    db.add(Blueprint(pair=pair.id, version=1, policy=DEFAULT))
    if mode == "tour":
        for index, (case, gap, before, after) in enumerate(
            [
                ("library", "assumption", [1, 0, 0], [2, 1, 1]),
                ("cafe", "steelman", [1, 0, 1], [2, 2, 1]),
            ],
            start=1,
        ):
            a = add(
                db,
                Attempt(
                    pair=pair.id,
                    kind="practice",
                    seq=index,
                    source="sample",
                    case=case,
                    state="done",
                ),
            )
            db.add_all(
                [
                    Disclosure(
                        attempt=a.id,
                        kind="insight",
                        decision="approved",
                        payload=preview(gap),
                    ),
                    Disclosure(
                        attempt=a.id,
                        kind="result",
                        decision="approved",
                        payload={
                            "before": before,
                            "after": after,
                            "metric": "practice",
                            "method": "sample",
                        },
                    ),
                ]
            )
    return pair, learner, coach


class Start(Strict):
    mode: Literal["tour", "independent"] = "tour"
    consent: bool = False


class Switch(Strict):
    role: Literal["coach", "learner"]


class Stage(Strict):
    kind: Literal["pre", "practice", "post"]


class Submission(Strict):
    version: Literal[1, 2]
    body: dict[str, str]


class Choice(Strict):
    version: int
    decision: Literal["approve", "private", "regenerate"]


class Settings(Strict):
    expected_version: int
    policy: Policy


class Priority(Strict):
    insight_id: str
    tag: Card
    replace: bool = False


@app.get("/api/health")
def health(db=DB):
    db.execute(text("select 1"))
    return {"ready": True, "provider": ai.provider()}


@app.post("/api/demo")
def start(data: Start, db=DB):
    _pair, learner, _coach = provision(db, data.mode, data.consent)
    result = {"owner": issue(db, learner, "owner"), "token": issue(db, learner)}
    db.commit()
    return result


@app.post("/api/pairs")
def create_pair(db=DB):
    # A facilitator distributes each code once.
    _pair, learner, coach = provision(db, "paired", False)
    tokens = {"learner": issue(db, learner), "coach": issue(db, coach)}
    db.commit()
    return tokens


@app.post("/api/demo/switch")
def switch(data: Switch, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, owner=True, lock=True)
    check(pair.mode != "paired", "No switch in paired tests.", 403)
    users = db.query(User).filter_by(pair=pair.id).all()
    db.query(Token).filter(
        Token.user.in_([u.id for u in users]), Token.scope == "role"
    ).delete()
    if (
        data.role == "coach"
        and pair.mode == "independent"
        and (
            not db.query(Attempt)
            .filter_by(pair=pair.id, kind="post", state="done")
            .first()
        )
    ):
        pair.eligible = False
    token = issue(db, next(u for u in users if u.role == data.role))
    db.commit()
    return {"token": token}


@app.delete("/api/demo")
def reset(authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, owner=True, lock=True)
    db.delete(pair)
    db.commit()
    return {"reset": True}


def public_entries(db, pair, kind=None):
    rows = (
        db.query(Disclosure, Attempt)
        .join(Attempt)
        .filter(Attempt.pair == pair.id, Disclosure.decision == "approved")
        .order_by(Attempt.seq.desc())
    )
    return [
        {"id": d.id, "kind": d.kind, "source": a.source, "seq": i + 1, **d.payload}
        for i, (d, a) in enumerate(reversed(rows.all()))
        if not kind or d.kind == kind
    ][::-1]


def latest(db, pair):
    return (
        db.query(Attempt)
        .filter(Attempt.pair == pair.id, Attempt.source != "sample")
        .order_by(Attempt.seq.desc())
        .first()
    )


def score(db, a, v=1):
    return (
        db.query(Evaluation)
        .join(Draft)
        .filter(Draft.attempt == a.id, Draft.version == v)
        .first()
    )


def view(db, a, pair):
    item = db.query(Assignment).filter_by(attempt=a.id).first()
    drafts = db.query(Draft).filter_by(attempt=a.id).order_by(Draft.version).all()
    ratings = [score(db, a, d.version) for d in drafts]
    public = (
        db.query(Disclosure)
        .filter(Disclosure.attempt == a.id, Disclosure.decision != "replaced")
        .all()
    )
    return {
        "id": a.id,
        "seq": a.seq,
        "kind": a.kind,
        "case": CASES[a.case],
        "state": a.state,
        "drafts": [d.body for d in drafts],
        "card": {"id": item.card, "text": item.wording, "title": CARDS[item.card][0]}
        if item
        else None,
        "scores": [s.scores for s in ratings]
        if a.kind == "practice" and len(ratings) == 2
        else [],
        "disclosures": [
            {
                "id": d.id,
                "decision": d.decision,
                "kind": d.kind,
                "version": d.version,
                **d.payload,
            }
            for d in public
        ],
    }


def state(db, pair, user):
    data = {
        "mode": pair.mode,
        "role": user.role,
        "provider": ai.provider(),
        "catalog": CARDS if user.role == "coach" else {},
    }
    if user.role == "coach":
        pin = pending(db, pair)
        data.update(
            entries=public_entries(db, pair),
            policy=blueprint(db, pair),
            version=pair.version,
            pin={"tag": pin.tag, "insight": pin.insight} if pin else None,
        )
    else:
        a = latest(db, pair)
        history = public_entries(db, pair, "result")
        private_results = (
            db.query(Disclosure, Attempt)
            .join(Attempt)
            .filter(
                Attempt.pair == pair.id,
                Attempt.source != "sample",
                Disclosure.kind == "result",
            )
            .order_by(Attempt.seq.desc())
            .all()
        )
        history = [
            {
                "id": d.id,
                "source": at.source,
                "kind": "result",
                "decision": d.decision,
                **d.payload,
            }
            for d, at in private_results
        ] + [x for x in history if x["source"] == "sample"]
        data.update(
            consent=pair.consent,
            eligible=pair.eligible,
            entries=history,
            current=view(db, a, pair) if a else None,
        )
    return data


@app.get("/api/me")
def me(authorization: str = Auth, db=DB):
    return state(db, *identity(db, authorization))


@app.get("/api/coach")
def dashboard(authorization: str = Auth, db=DB):
    return state(db, *identity(db, authorization, "coach"))


@app.put("/api/coach/blueprint")
def configure(data: Settings, authorization: str = Auth, db=DB):
    pair, user = identity(db, authorization, "coach", lock=True)
    if data.expected_version != pair.version:
        check(
            data.policy.model_dump() == blueprint(db, pair),
            "The Blueprint changed. Refresh and try again.",
        )
        return state(db, pair, user)
    pair.version += 1
    db.add(
        Blueprint(pair=pair.id, version=pair.version, policy=data.policy.model_dump())
    )
    db.commit()
    return state(db, pair, user)


@app.post("/api/coach/pins")
def prioritize(data: Priority, authorization: str = Auth, db=DB):
    pair, user = identity(db, authorization, "coach", lock=True)
    insight = (
        db.query(Disclosure)
        .join(Attempt)
        .filter(
            Attempt.pair == pair.id,
            Disclosure.id == data.insight_id,
            Disclosure.kind == "insight",
            Disclosure.decision == "approved",
        )
        .first()
    )
    check(insight, "Shared insight not found.", 404)
    old = pending(db, pair)
    if old:
        if old.tag == data.tag and old.insight == insight.id:
            return state(db, pair, user)
        check(data.replace, "Confirm replacement of the current pin.")
        old.consumed = "replaced"
    db.add(Pin(pair=pair.id, insight=insight.id, tag=data.tag))
    db.commit()
    return state(db, pair, user)


@app.get("/api/attempts/{aid}")
def own_attempt(aid: str, authorization: str = Auth, db=DB):
    pair, _ = identity(db, authorization, "learner")
    return view(db, attempt(db, pair, aid), pair)


@app.post("/api/attempts")
def begin(data: Stage, authorization: str = Auth, db=DB):
    pair, user = identity(db, authorization, "learner", lock=True)
    a = latest(db, pair)
    if a and a.state not in ("done", "blocked", "outside"):
        check(a.kind == data.kind)
        return state(db, pair, user)
    if pair.mode == "independent":
        check(
            not a or a.state == "done",
            "Start a fresh assessment after an interrupted case.",
        )
        expected = {None: "pre", "pre": "practice", "practice": "post"}.get(
            a.kind if a else None
        )
        check(expected == data.kind)
    else:
        check(data.kind == "practice")
    seq = db.query(Attempt).filter_by(pair=pair.id).count() + 1
    check(seq <= 16, "Reset the demo to start another round.")
    if data.kind == "practice":
        case = (
            ["meetings", "library", "cafe"][
                (seq - (3 if pair.mode == "tour" else 1)) % 3
            ]
            if pair.mode != "independent"
            else "meetings"
        )
    else:
        case = ["garden", "retail"][pair.arm if data.kind == "pre" else 1 - pair.arm]
    db.add(
        Attempt(
            pair=pair.id,
            seq=seq,
            kind=data.kind,
            case=case,
            source="tour"
            if pair.mode == "tour"
            else (
                "repeat"
                if db.query(Attempt).filter_by(pair=pair.id, case=case).first()
                else "fresh"
            ),
        )
    )
    db.commit()
    return state(db, pair, user)


@app.post("/api/disclosures/{did}/decision")
def share(did: str, data: Choice, authorization: str = Auth, db=DB):
    pair, user = identity(db, authorization, "learner", lock=True)
    d = (
        db.query(Disclosure)
        .join(Attempt)
        .filter(Attempt.pair == pair.id, Disclosure.id == did)
        .first()
    )
    check(d, "Preview not found.", 404)
    check(d.version == data.version)
    if data.decision == "regenerate":
        check(d.kind == "insight" and d.version == 1 and d.decision == "pending")
        d.decision = "replaced"
        db.add(
            Disclosure(
                attempt=d.attempt,
                kind="insight",
                version=2,
                payload=preview(d.payload["pattern"], 2),
            )
        )
    else:
        decision = "approved" if data.decision == "approve" else "private"
        check(d.decision in ("pending", decision))
        d.decision = decision
    db.commit()
    return state(db, pair, user)


def evaluate(db, pair, user, a, draft, rating):
    # Commit the draft before contacting a provider. No row lock across network I/O.
    a.state = "pending"
    rating.updated = now()
    rating.status = "pending"
    rating.provider, rating.model = ai.provider(), ai.model()
    choices = (
        eligible(blueprint(db, pair))
        if a.kind == "practice" and draft.version == 1
        else []
    )
    generation = rating.retries
    db.commit()
    try:
        verdict = ai.assess(CASES[a.case][1], draft.body, choices)
    except (
        httpx.HTTPError,
        ValidationError,
        KeyError,
        ValueError,
        TypeError,
        IndexError,
    ):
        verdict = None
    db.expire_all()
    live = db.query(Pair).filter_by(id=pair.id).with_for_update().first()
    check(live and live.expires > now(), "Demo ended.", 401)
    db.refresh(rating)
    db.refresh(a)
    if rating.status != "pending" or generation != rating.retries:
        return state(db, pair, user)
    if verdict is None:
        a.state = rating.status = "unavailable"
    elif verdict.boundary != "supported":
        a.state = rating.status = (
            "outside" if verdict.boundary == "outside" else "blocked"
        )
        if a.state == "outside" and a.kind == "practice" and draft.version == 1:
            db.add(Disclosure(attempt=a.id, kind="insight", payload=preview("outside")))
    else:
        rating.status = "scored"
        rating.scores = verdict.scores
        if a.kind == "practice" and draft.version == 1:
            priority = pending(db, pair)
            card, source = decide(
                blueprint(db, pair),
                verdict.boundary,
                verdict.card,
                priority.tag if priority else None,
            )
            a.state = "revise" if card else "blocked"
            if card:
                if source == "pin":
                    priority.consumed = a.id
                db.add(
                    Assignment(
                        attempt=a.id,
                        card=card,
                        wording=CARDS[card][1],
                        version=pair.version,
                        source=source,
                    )
                )
                db.add(
                    Disclosure(
                        attempt=a.id, kind="insight", payload=preview(verdict.pattern)
                    )
                )
        else:
            a.state = "done"
            if a.kind != "pre":
                first = (
                    db.query(Attempt).filter_by(pair=pair.id, kind="pre").one()
                    if a.kind == "post"
                    else a
                )
                before = score(db, first)
                matched = all(
                    getattr(before, k) == getattr(rating, k)
                    for k in ("provider", "model", "rubric", "prompt")
                )
                if matched and before.scores:
                    payload = {
                        "before": before.scores,
                        "after": verdict.scores,
                        "metric": "practice" if a.kind == "practice" else "transfer",
                        "method": rating.provider,
                        "model": rating.model,
                        "rubric": rating.rubric,
                        "prompt": rating.prompt,
                        "eligible": pair.eligible,
                    }
                    db.add(Disclosure(attempt=a.id, kind="result", payload=payload))
    db.commit()
    return state(db, pair, user)


@app.post("/api/attempts/{aid}/drafts")
def submit(aid: str, data: Submission, authorization: str = Auth, db=DB):
    pair, user = identity(db, authorization, "learner", lock=True)
    a = attempt(db, pair, aid)
    check(
        pair.consent or ai.provider() == "rules",
        "Confirm processing before sending text.",
        403,
    )
    fields = {"claim", "reason", "risk"} if a.kind == "practice" else {"answer"}
    check(
        set(data.body) == fields
        and all(
            1 <= len(v.strip()) <= (500 if a.kind == "practice" else 1200)
            for v in data.body.values()
        ),
        "Fill every field.",
        422,
    )
    saved = db.query(Draft).filter_by(attempt=a.id, version=data.version).first()
    if saved:
        check(saved.body == data.body, "The saved draft is locked.")
        return state(db, pair, user)
    check(a.state == ("open" if data.version == 1 else "revise"))
    d = add(db, Draft(attempt=a.id, version=data.version, body=data.body))
    ev = add(db, Evaluation(draft=d.id, status="pending"))
    return evaluate(db, pair, user, a, d, ev)


@app.post("/api/attempts/{aid}/retry")
def retry(aid: str, authorization: str = Auth, db=DB):
    pair, user = identity(db, authorization, "learner", lock=True)
    a = attempt(db, pair, aid)
    d = db.query(Draft).filter_by(attempt=a.id).order_by(Draft.version.desc()).first()
    check(d)
    ev = score(db, a, d.version)
    check(
        ev.status == "unavailable"
        or (ev.status == "pending" and ev.updated < now() - 100)
    )
    check(ev.retries < 2, "Retry limit reached. Please start a new demo.")
    ev.retries += 1
    return evaluate(db, pair, user, a, d, ev)


class Processing(Strict):
    consent: Literal[True]


@app.post("/api/consent")
def consent(data: Processing, authorization: str = Auth, db=DB):
    pair, user = identity(db, authorization, "learner", lock=True)
    pair.consent = data.consent
    db.commit()
    return state(db, pair, user)
