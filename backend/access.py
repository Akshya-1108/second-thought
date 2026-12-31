"""Shared role checks and transaction boundaries."""

import hashlib
import secrets

from fastapi import Depends, Header, HTTPException

from db import Blueprint, Pair, Session, Token, User, now


def check(ok, reason="This step is no longer available.", code=409):
    if not ok:
        raise HTTPException(code, reason)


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


def add(db, obj):
    db.add(obj)
    db.flush()
    return obj
