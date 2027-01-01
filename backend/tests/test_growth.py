"""The unit of measurement is a confirmed reflection, never a question click."""

from uuid import uuid4

import pytest
from test_reflections import ORIGINAL, ROOT, edit, first, me, pair, update

import growth
import reflection_ai as m
from check_growth import CASES

P = "/api/v2/coach/progress"
L = "/api/v2/progress"
CLAIM = "I am assuming a larger team means more mentoring."
NO = "I want to work at a larger company."


def start(c, b, text=ORIGINAL, initial=None, example=False):
    r = first(
        c.post(
            ROOT,
            headers=b,
            json={
                "text": text,
                "request_id": uuid4().hex,
                "initial_confidence": initial,
                "used_example": example,
            },
        )
    )
    assert "growth" not in r
    return r


def complete(
    c, b, text=ORIGINAL, answer=CLAIM, initial=None, final=None, example=False
):
    r = start(c, b, text, initial, example)
    if answer:
        r = update(c, b, r, action="answer", text=answer)
    if r["state"] == "question":
        r = update(c, b, r, action="finish")
    return update(
        c, b, r, "summary/confirm", summary="My private wording", final_confidence=final
    )


def put(c, b, r, path="growth/sharing", status=200, **kwargs):
    res = c.put(
        f"{ROOT}/{r['id']}/{path}",
        headers=b,
        json={"revision": r["revision"], **kwargs},
    )
    assert res.status_code == status, res.text
    if status == 200:
        return next(x for x in res.json()["reflections"] if x["id"] == r["id"])


def preview(c, b, r, include=False):
    res = edit(c, b, r, "growth/preview", include_confidence=include)
    assert res.status_code == 200, res.text
    return res.json()


def grant(c, b, r, include=False):
    v = preview(c, b, r, include)
    assert "Tangerine" not in str(v) and ("confidence" in v["payload"]) == include
    return put(
        c, b, r, share=True, preview_id=v["preview_id"], include_confidence=include
    )


def flag(c, b, r, i=1, disputed=True):
    o = next(
        o
        for o in r["growth"]["observations"]
        if o["turn"] == i and o["habit"] == "assumption"
    )
    return put(c, b, r, "observations/" + o["id"], disputed=disputed)


def read(c, a, path=P):
    response = c.get(path, headers=a)
    assert response.status_code == 200, response.text
    for key in [
        "Tangerine",
        "My private",
        "disputed",
        "quote",
        "sentence_index",
        "created",
        "reflection_id",
        "pin",
        "revision",
        "turn_index",
        "preview_id",
    ]:
        assert key not in response.text
    return response.json()["groups"]


def test_four_reflections_and_withdrawal(client):
    c = client
    b, a = pair(c)
    grant(c, b, complete(c, b, CLAIM, None))
    second = grant(c, b, complete(c, b))
    grant(c, b, complete(c, b, answer=NO))
    last = grant(c, b, complete(c, b))

    def verify(opening, later, n):
        data = read(c, a)[0]
        skill = data["habits"]["assumption"]
        assert skill["opening"] == opening and skill["later"] == later
        q = next(q for q in data["questions"] if q["card"] == "assumption")
        assert q["answer"] == n and q["shift"] == later

    verify([1, 4], [2, 3], 3)
    last = flag(c, b, last)
    verify([1, 3], [1, 2], 2)
    assert last["turns"][0]["answer"] == CLAIM
    grant(c, b, last)
    verify([1, 4], [1, 2], 3)
    put(c, b, second, share=False)
    verify([1, 3], [0, 1], 2)
    assert read(c, b, L)[0]["habits"]["assumption"]["opening"] == [1, 4]


def test_permissions_and_stale_previews(client):
    c = client
    b, a = pair(c)
    other, other_a = pair(c)
    r = complete(c, b, initial=0, final=100)
    old = preview(c, b, r)
    assert not read(c, a) and not me(c, a)["shared"]
    assert (
        c.get(P, headers=b).status_code == 403
        and c.get(L, headers=a).status_code == 403
    )
    put(c, a, r, share=True, status=403)
    put(c, other, r, share=True, status=404)
    put(c, b, r, share=True, status=409)
    put(
        c,
        b,
        r,
        share=True,
        status=409,
        include_confidence=True,
        preview_id=old["preview_id"],
    )
    preview(c, b, r, True)
    put(c, b, r, share=True, status=409, preview_id=old["preview_id"])
    new = flag(c, b, r)
    put(c, b, r, status=409, share=True, preview_id=old["preview_id"])
    r = grant(c, b, new)
    assert (
        not me(c, a)["shared"]
        and "confidence" not in read(c, a)[0]
        and not read(c, other_a)
    )
    assert read(c, a)[0]["habits"]["assumption"]["later"] == [0, 0]
    for kind in ("report", "transcript"):
        r = update(c, b, r, "sharing", kind=kind, share=True)
    saved = me(c, a)["shared"]
    r = flag(c, b, r, disputed=False)
    assert not read(c, a) and me(c, a)["shared"] == saved
    r = grant(c, b, r, True)
    assert read(c, a)[0]["confidence"] == {"count": 1, "change": 100}
    r = put(c, b, r, share=False)
    assert me(c, a)["shared"] == saved and not read(c, a)
    grant(c, b, r)
    assert c.delete(ROOT + "/" + r["id"], headers=b).status_code == 200
    assert not read(c, a) and not read(c, b, L)


def test_confidence_and_method_groups(client):
    c = client
    b, a = pair(c)
    for value in (101, -1, True, 7.5):
        assert (
            c.post(
                ROOT,
                headers=b,
                json={
                    "text": NO,
                    "request_id": uuid4().hex,
                    "initial_confidence": value,
                },
            ).status_code
            == 422
        )
    for x, y in [(0, 20), (100, 90)]:
        grant(c, b, complete(c, b, initial=x, final=y), True)
    r = complete(c, b, initial=0)
    assert edit(c, b, r, "growth/preview", include_confidence=True).status_code == 422
    r = grant(c, b, r)
    grant(c, b, complete(c, b, example=True))
    data = read(c, a)
    assert len(data) == 2 and data[0]["confidence"] == {"change": 5, "count": 2}
    assert data[1]["mode"] == "example"
    d = preview(c, b, r)["payload"]
    assert len(growth.aggregate([d, {**d, "method": ["other"]}])["groups"]) == 2


def test_numbering_regeneration_and_retry(client, monkeypatch):
    c = client
    b, a = pair(c)
    r = update(c, b, start(c, b), action="skip")
    original = m.classify

    def fail(*args):
        raise m.ai.httpx.ReadTimeout("mock failure")

    monkeypatch.setattr(m, "classify", fail)
    r = update(c, b, r, action="answer", text=CLAIM)
    assert r["state"] == "unavailable" and "growth" not in r
    monkeypatch.setattr(m, "classify", original)
    r = update(c, b, r, "retry")
    r = update(c, b, r, action="finish")
    obs = r["growth"]["observations"]
    assert len(obs) == 8 and {o["turn"] for o in obs} == {0, 2}
    assert next(o for o in obs if o["quote"])["quote"] == CLAIM
    r = flag(c, b, r, i=2)
    r2 = update(c, b, r, "summary/regenerate")
    assert r["growth"] == r2["growth"]
    r = update(c, b, r2, "summary/confirm", summary="An edit")
    grant(c, b, r)
    assert [q["shift"] for q in read(c, a)[0]["questions"]] == [[0, 0], [0, 1], [0, 0]]


def test_disabled(client, monkeypatch):
    c = client
    b, a = pair(c)
    shared = grant(c, b, complete(c, b))
    monkeypatch.setenv("GROWTH_ENABLED", "0")
    assert c.get(P, headers=a).status_code == 404
    assert not me(c, a)["growth_enabled"]
    put(c, b, shared, share=False)
    r = complete(c, b)
    assert "growth" not in r
    update(c, b, r, "sharing", kind="report", share=True)
    assert me(c, a)["shared"]
    monkeypatch.setenv("GROWTH_ENABLED", "1")
    assert (
        not read(c, a)
        and len(read(c, b, L)[0]["habits"]["assumption"]["sequence"]) == 1
    )


@pytest.mark.parametrize(("habit", "expected", "text"), CASES)
def test_rules(habit, expected, text):
    obs = m.judge_sentences(text, m.numbered([text]))
    assert obs[habit][0] == expected
    assert all(v[0] != "observed" for h, v in obs.items() if h != habit)


@pytest.mark.parametrize("bad", [1, 999, "2", True, 2.0, None])
def test_wrong_id_or_shape(bad, monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "cloudflare")
    monkeypatch.setenv("CF_API_TOKEN", "mock")
    monkeypatch.setenv("CF_ACCOUNT_ID", "mock")

    def mock(url, headers, json, timeout):
        assert "evidence_ids" in json["response_format"]["json_schema"]["properties"]
        obj = {
            "boundary": "supported",
            "category": "Work",
            "focus": "assumption",
            "gaps": [],
            "anchor": 2,
            "more": False,
            "highlights": [2],
            "evidence_ids": {**dict.fromkeys(m.HABITS, 0), "assumption": bad},
        }
        return m.ai.httpx.Response(
            200,
            request=m.ai.httpx.Request("POST", url),
            json={"result": {"response": obj}},
        )

    monkeypatch.setattr(m.ai.httpx, "post", mock)
    result = m.classify([NO, CLAIM], ["assumption"], ["steelman"], "next")
    assert result["quote"] == CLAIM and result["observations"]["assumption"] == (
        "unclear",
        None,
    )


def test_one_eligible_answer_survives_a_different_dispute(client):
    c = client
    b, a = pair(c)
    r = start(c, b)
    r = update(c, b, r, action="answer", text=CLAIM)
    r = update(c, b, r, action="answer", text=CLAIM)
    if r["state"] == "question":
        r = update(c, b, r, action="mismatch")
    r = flag(c, b, r)
    r = update(c, b, r, "summary/confirm", summary="A private edit")
    r = grant(c, b, r)
    g = read(c, a)[0]
    assert g["habits"]["assumption"]["later"] == [1, 1]
    assert g["questions"][0]["shift"] == [0, 0]
    assert g["questions"][-1]["mismatch"] == 1
    r = flag(c, b, r, i=0)
    grant(c, b, r)
    g = read(c, a)[0]
    assert g["habits"]["assumption"] == {
        "opening": [0, 0],
        "later": [0, 0],
        "sequence": [],
    }
    assert g["habits"]["evidence"]["opening"] == [0, 1]


@pytest.mark.parametrize("arm", [0, 1])
@pytest.mark.parametrize("switch", [False, True])
def test_assessment_is_independent_of_reflection_corrections(
    client, monkeypatch, arm, switch
):
    c = client
    monkeypatch.setattr("main.secrets.randbelow", lambda _: arm)

    def auth(token):
        return {"Authorization": "Bearer " + token}

    tokens = c.post("/api/demo", json={"mode": "independent"}).json()
    b = auth(tokens["token"])

    def answer(kind):
        item = c.post("/api/attempts", headers=b, json={"kind": kind}).json()["current"]
        assert not item["card"] and not item["scores"]
        return c.post(
            "/api/attempts/" + item["id"] + "/drafts",
            headers=b,
            json={
                "version": 1,
                "body": {"answer": "Switch the shop or garden after a pilot."},
            },
        ).json()["current"]

    pre = answer("pre")
    assert not pre["disclosures"]
    r = complete(c, b)
    if switch:
        for role in ("coach", "learner"):
            b = auth(
                c.post(
                    "/api/demo/switch",
                    headers=auth(tokens["owner"]),
                    json={"role": role},
                ).json()["token"]
            )
    post = answer("post")
    assert post["case"] != pre["case"] and not post["card"]
    assert me(c, b)["eligible"] == (not switch)
    flag(c, b, r)
    assert me(c, b)["current"]["disclosures"] == post["disclosures"]


def test_expiry_and_reset(client, monkeypatch):
    c = client
    for expire in (False, True):
        tokens = c.post("/api/demo", json={"mode": "tour"}).json()
        b = {"Authorization": "Bearer " + tokens["token"]}
        grant(c, b, complete(c, b))
        if expire:
            monkeypatch.setattr("access.now", lambda: 2147483647)
        else:
            assert c.delete(
                "/api/demo", headers={"Authorization": "Bearer " + tokens["owner"]}
            ).is_success
        assert c.get(L, headers=b).status_code == 401


def test_strict_opening_and_correction(client):
    c = client
    b, _ = pair(c)
    data = {"request_id": uuid4().hex, "text": ORIGINAL, "initial_confidence": 35}
    r = first(c.post(ROOT, headers=b, json=data))
    assert (
        c.post(ROOT, headers=b, json={**data, "initial_confidence": 75}).status_code
        == 409
    )
    r = update(c, b, r, action="finish")
    assert (
        edit(c, b, r, "summary/confirm", summary="ok", final_confidence=101).status_code
        == 422
    )
    oid = r["growth"]["observations"][0]["id"]
    put(c, b, r, "observations/" + oid, disputed=True, verdict="observed", status=422)
    put(c, b, r, "observations/" + uuid4().hex, disputed=True, status=404)


def test_model_cannot_credit_a_prediction_as_explicit_self_reflection():
    prediction = "A bigger company will give me more chances to learn."
    selection = {**dict.fromkeys(m.HABITS, 0), "assumption": 2}
    rows = m.numbered(["I am considering changing jobs. " + prediction])
    assert m.judge_sentences(prediction, rows, selection)["assumption"] == (
        "absent",
        None,
    )
    rows = m.numbered([NO, CLAIM])
    assert m.judge_sentences(CLAIM, rows, selection)["assumption"] == ("observed", 0)
    rows = m.numbered([NO, "A bigger company offers better opportunities."])
    assert m.judge_sentences(NO, rows, selection)["assumption"] == ("unclear", None)


@pytest.mark.parametrize(
    ("habit", "sentence"),
    [
        (
            "steelman",
            "The smaller company might offer more time with a senior designer.",
        ),
        ("premortem", "The new timetable could delay deliveries to our customers."),
    ],
)
def test_cue_conflict_never_awards_or_penalises(habit, sentence):
    rows = m.numbered([NO, sentence])
    no_evidence = dict.fromkeys(m.HABITS, 0)
    assert m.judge_sentences(sentence, rows, no_evidence)[habit] == ("unclear", None)
    assert m.judge_sentences(sentence, rows, {**no_evidence, habit: 2})[habit] == (
        "observed",
        0,
    )


def test_save_answer_and_review_once(client):
    b, a = pair(client)
    r = start(client, b)
    for action, text in [
        ("finish", CLAIM),
        ("skip", CLAIM),
        ("mismatch", CLAIM),
        ("answer_and_finish", "  "),
    ]:
        assert edit(client, b, r, action=action, text=text).status_code == 422
    s = update(client, b, r, action="answer_and_finish", text=CLAIM)
    assert s["state"] == "summary" and CLAIM in s["summary"]
    assert len(s["turns"]) == 1 and s["turns"][0]["answer"] == CLAIM
    assert s["turns"][0]["action"] == "answer"
    assert edit(client, b, r, action="answer_and_finish", text=CLAIM).status_code == 409
    s = update(client, b, s, "summary/confirm", summary=s["summary"])
    assert s["snapshots"]["transcript"]["content"]["turns"][0]["answer"] == CLAIM
    assert not me(client, a)["shared"]
    payload = preview(client, b, s)["payload"]
    assert payload["later"]["assumption"] is True


def test_save_and_review_preserves_stop_on_retry(client, monkeypatch):
    b, _ = pair(client)
    r = start(client, b)
    with monkeypatch.context() as patch:

        def timeout(*args):
            raise ValueError("model unavailable")

        patch.setattr(m, "classify", timeout)
        failed = update(client, b, r, action="answer_and_finish", text=CLAIM)
    assert failed["state"] == "unavailable"
    s = update(client, b, failed, "retry")
    assert s["state"] == "summary" and len(s["turns"]) == 1
    assert s["turns"][0]["answer"] == CLAIM
    assert len([o for o in s["growth"]["observations"] if o["turn"] == 1]) == 4


def test_save_and_review_screens_last_answer(client):
    b, a = pair(client)
    r = start(client, b)
    s = update(
        client, b, r, action="answer_and_finish", text="Should I change my medication?"
    )
    assert s["state"] == "blocked" and not s["summary"]
    assert not me(client, a)["shared"]
