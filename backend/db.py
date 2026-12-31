"""Storage for isolated, temporary coaching pairs."""

import os
import time
from uuid import uuid4

from dotenv import load_dotenv
from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    create_engine,
    event,
)
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()
Base = declarative_base()


def uid():
    return uuid4().hex


def key():
    return Column(String(32), primary_key=True, default=uid)


def link(table):
    return Column(
        ForeignKey(f"{table}.id", ondelete="CASCADE"), nullable=False, index=True
    )


def now():
    return int(time.time())


class Pair(Base):
    __tablename__ = "pairs"
    id = key()
    mode = Column(String, nullable=False)
    consent = Column(Boolean, default=False)
    eligible = Column(Boolean, default=True)
    expires = Column(Integer, default=lambda: now() + 86400, index=True)
    version = Column(Integer, default=1)
    arm = Column(Integer, default=0)
    __table_args__ = (CheckConstraint("mode in ('tour','independent','paired')"),)


class User(Base):
    __tablename__ = "users"
    id = key()
    pair = link("pairs")
    role = Column(String, nullable=False)
    __table_args__ = (
        UniqueConstraint("pair", "role"),
        CheckConstraint("role in ('learner','coach')"),
    )


class Token(Base):
    __tablename__ = "access_tokens"
    digest = Column(String(64), primary_key=True)
    user = link("users")
    scope = Column(String, nullable=False)


class Blueprint(Base):
    __tablename__ = "blueprints"
    id = key()
    pair = link("pairs")
    version = Column(Integer, nullable=False)
    policy = Column(JSON, nullable=False)
    __table_args__ = (UniqueConstraint("pair", "version"),)


class Attempt(Base):
    __tablename__ = "attempts"
    id = key()
    pair = link("pairs")
    seq = Column(Integer, nullable=False)
    kind = Column(String, nullable=False)
    case = Column(String, nullable=False)
    source = Column(String, nullable=False)
    state = Column(String, default="open")
    __table_args__ = (UniqueConstraint("pair", "seq"),)


class Draft(Base):
    __tablename__ = "drafts"
    id = key()
    attempt = link("attempts")
    version = Column(Integer, nullable=False)
    body = Column(JSON, nullable=False)
    created = Column(Integer, default=now)
    __table_args__ = (
        UniqueConstraint("attempt", "version"),
        CheckConstraint("version in (1,2)"),
    )


class Evaluation(Base):
    __tablename__ = "evaluations"
    id = key()
    draft = link("drafts")
    status = Column(String, nullable=False)
    scores = Column(JSON)
    provider = Column(String)
    model = Column(String)
    rubric = Column(String, default="reasoning-1")
    prompt = Column(String, default="classify-1")
    updated = Column(Integer, default=now)
    retries = Column(Integer, default=0)
    __table_args__ = (UniqueConstraint("draft"),)


class Disclosure(Base):
    __tablename__ = "disclosures"
    id = key()
    attempt = link("attempts")
    kind = Column(String, nullable=False)
    version = Column(Integer, default=1)
    payload = Column(JSON, nullable=False)
    decision = Column(String, default="pending")
    __table_args__ = (UniqueConstraint("attempt", "kind", "version"),)


class Pin(Base):
    __tablename__ = "pins"
    id = key()
    pair = link("pairs")
    insight = link("disclosures")
    tag = Column(String, nullable=False)
    consumed = Column(String)


class Assignment(Base):
    __tablename__ = "card_assignments"
    id = key()
    attempt = link("attempts")
    card = Column(String, nullable=False)
    wording = Column(Text, nullable=False)
    version = Column(Integer)
    source = Column(String)
    __table_args__ = (UniqueConstraint("attempt"),)


class Reflection(Base):
    __tablename__ = "reflection_sessions"
    id = key()
    pair = link("pairs")
    request_id = Column(String(64), nullable=False)
    original = Column(Text, nullable=False)
    initial_confidence = Column(
        SmallInteger, CheckConstraint("initial_confidence BETWEEN 0 AND 100")
    )
    final_confidence = Column(
        SmallInteger, CheckConstraint("final_confidence BETWEEN 0 AND 100")
    )
    used_example = Column(Boolean, default=False)
    created = Column(Integer, default=now)
    updated = Column(Integer, default=now)
    state = Column(String, default="pending")
    revision = Column(Integer, default=0)
    retries = Column(Integer, default=0)
    operation = Column(String)
    provider = Column(String)
    analysis = Column(JSON)
    summary = Column(Text)
    __table_args__ = (UniqueConstraint("pair", "request_id"),)


class Turn(Base):
    __tablename__ = "reflection_turns"
    id = key()
    reflection = link("reflection_sessions")
    seq = Column(Integer, nullable=False)
    card = Column(String, nullable=False)
    question = Column(Text, nullable=False)
    anchor = Column(Text)
    tone = Column(String)
    template_version = Column(String)
    version = Column(Integer)
    origin = Column(String)
    action = Column(String)
    answer = Column(Text)
    __table_args__ = (
        UniqueConstraint("reflection", "seq"),
        UniqueConstraint("reflection", "card"),
        CheckConstraint("seq between 1 and 3"),
    )


class Observation(Base):
    __tablename__ = "habit_observations"
    id = key()
    reflection = link("reflection_sessions")
    turn_index = Column(Integer, nullable=False)
    habit = Column(String, nullable=False)
    verdict = Column(String, nullable=False)
    sentence_index = Column(Integer)
    disputed = Column(Boolean, default=False, nullable=False)
    provider = Column(String, nullable=False)
    model = Column(String, nullable=False)
    rubric_version = Column(String, nullable=False)
    prompt_version = Column(String, nullable=False)
    __table_args__ = (
        UniqueConstraint("reflection", "turn_index", "habit"),
        CheckConstraint("turn_index BETWEEN 0 AND 3"),
        CheckConstraint("habit IN ('assumption','steelman','evidence','premortem')"),
        CheckConstraint("verdict IN ('observed','absent','unclear')"),
        CheckConstraint(
            "(verdict='observed' AND sentence_index IS NOT NULL AND sentence_index>=0) OR (verdict!='observed' AND sentence_index IS NULL)"
        ),
    )


class GrowthSnapshot(Base):
    __tablename__ = "growth_snapshots"
    reflection = Column(
        ForeignKey("reflection_sessions.id", ondelete="CASCADE"), primary_key=True
    )
    created = Column(BigInteger, default=time.time_ns, nullable=False)
    revision = Column(Integer, nullable=False)
    payload = Column(JSON, nullable=False)
    shared = Column(Boolean, default=False, nullable=False)
    include_confidence = Column(Boolean, default=False, nullable=False)
    preview_id = Column(String(32))
    preview_confidence = Column(Boolean)


class Snapshot(Base):
    __tablename__ = "reflection_snapshots"
    id = key()
    reflection = link("reflection_sessions")
    kind = Column(String, nullable=False)
    payload = Column(JSON, nullable=False)
    shared = Column(Boolean, default=False, nullable=False)
    __table_args__ = (
        UniqueConstraint("reflection", "kind"),
        CheckConstraint("kind in ('report','transcript')"),
    )


class Guide(Base):
    """A diagnostic pin or a private note with a separately approved interpretation."""

    __tablename__ = "coaching_guides"
    id = key()
    pair = link("pairs")
    created = Column(Integer, default=now)
    snapshot = Column(
        ForeignKey("reflection_snapshots.id", ondelete="CASCADE"), index=True
    )
    passage = Column(Integer)
    note = Column(Text)
    settings = Column(JSON, nullable=False)
    status = Column(String, nullable=False)
    uses = Column(Integer, default=0)
    __table_args__ = (CheckConstraint("(snapshot is null) <> (note is null)"),)


class Applied(Base):
    __tablename__ = "guide_applications"
    id = key()
    guide = link("coaching_guides")
    reflection = link("reflection_sessions")
    __table_args__ = (UniqueConstraint("guide", "reflection"),)


def database_url():
    url = os.getenv("DATABASE_URL", "sqlite:///./practice.db")
    if os.getenv("RENDER") and not url.startswith("postgres"):
        raise RuntimeError("Configure PostgreSQL before deploying")
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix) :]
    return url


def make_engine(url):
    sqlite = url.startswith("sqlite")
    options = {"check_same_thread": False} if sqlite else {"prepare_threshold": None}
    engine = create_engine(url, pool_pre_ping=True, connect_args=options)
    if sqlite:

        @event.listens_for(engine, "connect")
        def fk(conn, record):
            conn.execute("PRAGMA foreign_keys=ON")

    return engine


engine = make_engine(database_url())
Session = sessionmaker(engine, expire_on_commit=False)
