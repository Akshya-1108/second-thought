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
        return httpx.Response(status, request=httpx.Request("POST", url), json={
            "success": False, "errors": [{"code": 3036, "message": "private-response"}]
        })
    monkeypatch.setattr(ai.httpx, "post", mock)
    with caplog.at_level(logging.WARNING, logger="uvicorn.error"):
        with pytest.raises((httpx.HTTPStatusError, ValueError)):
            ai.structured(ai.Rating, "private-instruction", {"text": "private-input"})
    assert f"status={status}" in caplog.text and "3036" in caplog.text
    for secret in ("secret-account", "secret-token", "private-response", "private-input", "private-instruction"):
        assert secret not in caplog.text


def test_validation_error_safe(monkeypatch, caplog):
    def mock(url, **kwargs):
        return httpx.Response(200, request=httpx.Request("POST", url), json={"result": {"response": {"boundary": "private-output"}}})
    monkeypatch.setattr(ai.httpx, "post", mock)
    with caplog.at_level(logging.WARNING, logger="uvicorn.error"):
        with pytest.raises(ValueError):
            ai.structured(ai.Rating, "private-instruction", {})
    assert "invalid result" in caplog.text and "ValidationError" in caplog.text
    assert "private-output" not in caplog.text


def test_transport_failure_safe(monkeypatch, caplog):
    def mock(url, **kwargs):
        raise httpx.ConnectError("private-error")
    monkeypatch.setattr(ai.httpx, "post", mock)
    with caplog.at_level(logging.WARNING, logger="uvicorn.error"):
        with pytest.raises(httpx.ConnectError):
            ai.structured(ai.Rating, "instruction", {})
    assert "ConnectError" in caplog.text and "private-error" not in caplog.text
