from datetime import timedelta
from uuid import uuid4

import pyotp
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import PASSWORDS, digest, now
from app.main import create_app
from app.models.security import AdminSession, AdminUser, AuditLog

PREFIX = "/api/v1/admin"
ORIGIN = "http://127.0.0.1:3000"


def test_mfa_sessions_csrf_and_recovery(monkeypatch):
    monkeypatch.setenv("MFA_ENCRYPTION_KEY", Fernet.generate_key().decode())
    app = create_app()
    password = uuid4().hex
    email = f"owner-{uuid4().hex}@example.com"
    with (
        TestClient(app, client=(f"2001:db8:16::{uuid4().hex[:4]}", 12345)) as client,
        Session(app.state.engine) as db,
    ):
        owner = AdminUser(email=email, password_hash=PASSWORDS.hash(password))
        db.add(owner)
        db.commit()
        owner_id = owner.id
        try:
            login = {"email": email, "password": password}
            headers = {"Origin": ORIGIN}
            assert client.get(PREFIX + "/security/audit").status_code == 401
            assert client.post(PREFIX + "/auth/login", json=login).status_code == 403
            result = client.post(PREFIX + "/auth/login", headers=headers, json=login)
            assert result.status_code == 200
            assert result.json()["stage"] == "enroll"
            assert "HttpOnly" in result.headers["set-cookie"]
            assert "SameSite=strict" in result.headers["set-cookie"]
            assert result.headers["cache-control"] == "no-store, private"
            pending_cookie = client.cookies.get("re_session")
            assert client.get(PREFIX + "/security/audit").status_code == 403
            assert (
                client.post(PREFIX + "/auth/mfa/setup", headers=headers).status_code
                == 403
            )
            headers["X-CSRF-Token"] = result.json()["csrf_token"]
            assert (
                client.post(
                    PREFIX + "/auth/mfa/setup",
                    headers={**headers, "Origin": "https://example.com"},
                ).status_code
                == 403
            )
            setup = client.post(PREFIX + "/auth/mfa/setup", headers=headers)
            assert setup.status_code == 200, setup.text
            generated = pyotp.TOTP(setup.json()["secret"]).now()
            result = client.post(
                PREFIX + "/auth/mfa/confirm", headers=headers, json={"code": generated}
            )
            assert result.status_code == 200, result.text
            assert result.json()["stage"] == "authenticated"
            codes = result.json()["recovery_codes"]
            assert len(codes) == 10
            full_cookie = client.cookies.get("re_session")
            assert full_cookie != pending_cookie
            with TestClient(app, cookies={"re_session": pending_cookie}) as old:
                assert old.get(PREFIX + "/auth/me").status_code == 401
            result = client.get(PREFIX + "/security/audit")
            assert result.status_code == 200
            assert "mfa_enabled" in {item["action"] for item in result.json()["items"]}
            session = db.scalar(
                select(AdminSession).where(
                    AdminSession.token_hash == digest(full_cookie)
                )
            )
            session.last_seen = now() - timedelta(minutes=31)
            db.commit()
            assert client.get(PREFIX + "/auth/me").status_code == 401

            result = client.post(
                PREFIX + "/auth/login", headers={"Origin": ORIGIN}, json=login
            )
            headers["X-CSRF-Token"] = result.json()["csrf_token"]
            result = client.post(
                PREFIX + "/auth/mfa/verify", headers=headers, json={"code": codes[0]}
            )
            assert result.status_code == 200
            headers["X-CSRF-Token"] = result.json()["csrf_token"]
            assert (
                client.post(PREFIX + "/auth/logout", headers=headers).status_code == 204
            )
            assert client.get(PREFIX + "/auth/me").status_code == 401

            result = client.post(
                PREFIX + "/auth/login", headers={"Origin": ORIGIN}, json=login
            )
            headers["X-CSRF-Token"] = result.json()["csrf_token"]
            assert (
                client.post(
                    PREFIX + "/auth/mfa/verify",
                    headers=headers,
                    json={"code": codes[0]},
                ).status_code
                == 401
            )
            found = db.scalar(
                select(AuditLog).where(
                    AuditLog.actor_id == owner_id, AuditLog.action == "recovery_used"
                )
            )
            assert found
        finally:
            db.delete(owner)
            db.commit()


def test_login_limits_and_safe_validation(monkeypatch):
    monkeypatch.setenv("MFA_ENCRYPTION_KEY", Fernet.generate_key().decode())
    app = create_app()
    address = f"absent-{uuid4().hex}@example.com"
    with TestClient(app, client=(f"2001:db8:43::{uuid4().hex[:4]}", 12345)) as client:
        headers = {"Origin": ORIGIN}
        invalid = client.post(
            PREFIX + "/auth/login",
            headers=headers,
            json={"email": address, "password": "x" * 300},
        )
        assert invalid.status_code == 422
        assert "x" * 300 not in invalid.text
        assert invalid.headers["x-request-id"]
        for _ in range(8):
            assert (
                client.post(
                    PREFIX + "/auth/login",
                    headers=headers,
                    json={"email": address, "password": "incorrect"},
                ).status_code
                == 401
            )
        assert (
            client.post(
                PREFIX + "/auth/login",
                headers=headers,
                json={"email": address, "password": "incorrect"},
            ).status_code
            == 429
        )


def test_contact_limit_is_durable():
    app = create_app()
    address = f"contact-{uuid4().hex}@example.com"
    client_octet = int(uuid4().hex[:2], 16)
    with TestClient(app, client=(f"2001:db8:1::{client_octet:x}", 12345)) as client:
        for _ in range(5):
            result = client.post(
                "/api/v1/contact",
                json={
                    "name": "Local test",
                    "email": address,
                    "subject": "Rate limit",
                    "message": "Repeated local rate limit test.",
                },
            )
            assert result.status_code == 201
        assert (
            client.post(
                "/api/v1/contact",
                json={
                    "name": "Local test",
                    "email": address,
                    "subject": "Rate limit",
                    "message": "Repeated local rate limit test.",
                },
            ).status_code
            == 429
        )


def test_production_secure_cookie_and_headers(monkeypatch):
    from sqlalchemy.engine import make_url

    from app.core.config import Settings

    local = make_url(str(Settings().database_url))
    encoded = local.set(password="local-test-only").render_as_string(
        hide_password=False
    )
    monkeypatch.setenv("DATABASE_URL", encoded)
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("PUBLIC_ORIGIN", "https://portfolio.example.com")
    monkeypatch.setenv("MFA_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("MEDIA_PROVIDER", "cloudinary")
    monkeypatch.setenv("CLOUDINARY_CLOUD_NAME", "local-test")
    monkeypatch.setenv("CLOUDINARY_API_KEY", "placeholder")
    monkeypatch.setenv("CLOUDINARY_API_SECRET", "placeholder")
    app = create_app()
    address = f"production-cookie-{uuid4().hex}@example.com"
    password = uuid4().hex
    with (
        TestClient(app, base_url="https://portfolio.example.com") as client,
        Session(app.state.engine) as db,
    ):
        owner = AdminUser(email=address, password_hash=PASSWORDS.hash(password))
        db.add(owner)
        db.commit()
        try:
            response = client.post(
                PREFIX + "/auth/login",
                headers={"Origin": "https://portfolio.example.com"},
                json={"email": address, "password": password},
            )
            assert response.status_code == 200
            for attribute in (
                "__Host-re_session=",
                "Secure",
                "HttpOnly",
                "SameSite=strict",
                "Path=/",
            ):
                assert attribute in response.headers["set-cookie"]
            assert response.headers["strict-transport-security"] == "max-age=31536000"
            assert (
                "frame-ancestors 'none'" in response.headers["content-security-policy"]
            )
            assert client.get("/openapi.json").status_code == 404
        finally:
            db.delete(owner)
            db.commit()
