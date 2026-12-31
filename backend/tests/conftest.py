import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from access import session
from db import Base, make_engine
from main import app, limits


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "rules")
    engine = make_engine("sqlite:///" + str(tmp_path / "data.db"))
    Base.metadata.create_all(engine)
    sessions = sessionmaker(engine, expire_on_commit=False)

    def test_session():
        with sessions() as db:
            yield db

    app.dependency_overrides[session] = test_session
    limits.clear()
    with TestClient(app) as test:
        yield test
    app.dependency_overrides.clear()
    engine.dispose()
