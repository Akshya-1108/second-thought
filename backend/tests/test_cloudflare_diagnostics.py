import logging

import httpx
import pytest

import intelligence as ai


@pytest.fixture(autouse=True)
def config(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "cloudflare")
    monkeypatch.setenv("CF_ACCOUNT_ID", "secret-account")
    monkeypatch.setenv("CF_API_TOKEN", "secret-token")


@pytest.mark.parametrize("status", [429, 403, 200])
def test_upstream_error_logged_without_data(monkeypatch, caplog, status):
    def mock(url, **kwargs):
        return httpx.Response(
            status,
            request=httpx.Request("POST", url),
            json={
                "success": False,
                "errors": [{"code": 3036, "message": "private-response"}],
            },
        )

    monkeypatch.setattr(ai.httpx, "post", mock)
    with (
        caplog.at_level(logging.WARNING, logger="uvicorn.error"),
        pytest.raises((httpx.HTTPStatusError, ValueError)),
    ):
        ai.structured(ai.Rating, "private-instruction", {"text": "private-input"})
    assert f"status={status}" in caplog.text and "3036" in caplog.text
    for secret in (
        "secret-account",
        "secret-token",
        "private-response",
        "private-input",
        "private-instruction",
    ):
        assert secret not in caplog.text


def test_validation_error_safe(monkeypatch, caplog):
    def mock(url, **kwargs):
        return httpx.Response(
            200,
            request=httpx.Request("POST", url),
            json={"result": {"response": {"boundary": "private-output"}}},
        )

    monkeypatch.setattr(ai.httpx, "post", mock)
    with (
        caplog.at_level(logging.WARNING, logger="uvicorn.error"),
        pytest.raises(ValueError),
    ):
        ai.structured(ai.Rating, "private-instruction", {})
    assert "invalid result" in caplog.text and "ValidationError" in caplog.text
    assert "private-output" not in caplog.text


def test_transport_failure_safe(monkeypatch, caplog):
    def mock(url, **kwargs):
        raise httpx.ConnectError("private-error")

    monkeypatch.setattr(ai.httpx, "post", mock)
    with (
        caplog.at_level(logging.WARNING, logger="uvicorn.error"),
        pytest.raises(httpx.ConnectError),
    ):
        ai.structured(ai.Rating, "instruction", {})
    assert "ConnectError" in caplog.text and "private-error" not in caplog.text


def test_normalize_copy_pasted_credentials(monkeypatch, caplog):
    monkeypatch.setenv("CF_API_TOKEN", '  "Bearer secret-token"\n')
    monkeypatch.setenv("CF_ACCOUNT_ID", " secret-account\n")
    monkeypatch.setenv("AI_MODEL", " @cf/meta/llama-3.3-70b-instruct-fp8-fast \n")

    def mock(url, headers, **kwargs):
        assert url.endswith(
            "/accounts/secret-account/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast"
        )
        assert headers == {"Authorization": "Bearer secret-token"}
        return httpx.Response(
            200,
            request=httpx.Request("POST", url),
            json={
                "result": {
                    "response": {
                        "boundary": "supported",
                        "pattern": "assumption",
                        "card": "evidence",
                        "facts": 1,
                        "alternatives": 0,
                        "uncertainty": 1,
                    }
                }
            },
        )

    monkeypatch.setattr(ai.httpx, "post", mock)
    with caplog.at_level(logging.INFO, logger="uvicorn.error"):
        result = ai.structured(ai.Rating, "instruction", {})
    assert (
        result.boundary == "supported"
        and "normalized configuration field=CF_API_TOKEN" in caplog.text
    )
    assert "secret-token" not in caplog.text and "secret-account" not in caplog.text


def test_invalid_internal_whitespace_fails_safely(monkeypatch, caplog):
    monkeypatch.setenv("CF_API_TOKEN", "secret\ntoken")

    def unexpected(*args, **kwargs):
        pytest.fail("Invalid credential must fail before any upstream request")

    monkeypatch.setattr(ai.httpx, "post", unexpected)
    with (
        caplog.at_level(logging.WARNING, logger="uvicorn.error"),
        pytest.raises(ValueError),
    ):
        ai.structured(ai.Rating, "instruction", {})
    assert "configuration invalid field=CF_API_TOKEN" in caplog.text
    assert "secret" not in caplog.text


def test_protocol_diagnostic_never_logs_exception_content(monkeypatch, caplog):
    def mock(url, **kwargs):
        raise httpx.LocalProtocolError("Illegal header value b'Bearer secret-token\\n'")

    monkeypatch.setattr(ai.httpx, "post", mock)
    with (
        caplog.at_level(logging.WARNING, logger="uvicorn.error"),
        pytest.raises(httpx.LocalProtocolError),
    ):
        ai.structured(ai.Rating, "instruction", {})
    assert "reason=invalid_header" in caplog.text and "secret-token" not in caplog.text
