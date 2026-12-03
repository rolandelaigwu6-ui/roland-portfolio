import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from cryptography.fernet import Fernet
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import case, select
from sqlalchemy.dialects.postgresql import insert

from app.core.database import Database
from app.models.security import AdminSession, AdminUser, AuditLog, RateBucket

PASSWORDS = PasswordHasher()
DUMMY_HASH = PASSWORDS.hash(secrets.token_urlsafe(32))
IDLE_TIMEOUT = timedelta(minutes=30)
ABSOLUTE_TIMEOUT = timedelta(hours=12)
CHALLENGE_TIMEOUT = timedelta(minutes=7)
RECENT_TIMEOUT = timedelta(minutes=10)


def now():
    return datetime.now(UTC)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def verify_password(password_hash, password):
    try:
        return PASSWORDS.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def cookie_name(request):
    return (
        "__Host-re_session"
        if request.app.state.settings.app_env == "production"
        else "re_session"
    )


def set_cookie(request, response, token, elapsed):
    response.set_cookie(
        cookie_name(request),
        token,
        httponly=True,
        secure=cookie_name(request).startswith("__Host-"),
        samesite="strict",
        path="/",
        max_age=int(elapsed.total_seconds()),
    )


def clear_cookie(request, response):
    response.delete_cookie(
        cookie_name(request),
        httponly=True,
        secure=cookie_name(request).startswith("__Host-"),
        samesite="strict",
        path="/",
    )


def csrf_token(raw):
    return hmac.new(raw.encode(), b"RE csrf v1", hashlib.sha256).hexdigest()


def verify_origin(request):
    if request.headers.get("origin") != request.app.state.settings.public_origin:
        raise HTTPException(403, "Origin not permitted")


def audit(db, action, resource, actor=None, resource_id=None, details=None):
    db.add(
        AuditLog(
            actor_id=actor,
            action=action,
            resource=resource,
            resource_id=resource_id,
            details=details or {},
        )
    )


def rate_limit(request, key, limit, interval):
    clock = now()
    bucket = RateBucket.__table__
    expires = clock + timedelta(seconds=interval)
    expired = bucket.c.expires_at <= clock
    stmt = insert(bucket).values(key=digest(key), count=1, expires_at=expires)
    stmt = stmt.on_conflict_do_update(
        index_elements=[bucket.c.key],
        set_={
            "count": case((expired, 1), else_=bucket.c.count + 1),
            "expires_at": case((expired, expires), else_=bucket.c.expires_at),
        },
    ).returning(bucket.c.count)
    with request.app.state.engine.begin() as conn:
        count = conn.scalar(stmt)
    if count > limit:
        raise HTTPException(
            429, "Too many requests", headers={"Retry-After": str(interval)}
        )


def client_ip(request):
    return request.client.host if request.client else "unknown"


def crypt(request):
    key = request.app.state.settings.mfa_encryption_key
    if not key:
        raise HTTPException(
            503, "Owner authentication is unavailable until MFA is configured"
        )
    return Fernet(key.get_secret_value().encode())


@dataclass
class Identity:
    user: AdminUser
    session: AdminSession
    raw: str


def read_identity(request: Request, db: Database):
    token = request.cookies.get(cookie_name(request), "")
    if len(token) < 32 or len(token) > 100:
        raise HTTPException(401, "Authentication required")
    session = db.scalar(
        select(AdminSession).where(AdminSession.token_hash == digest(token))
    )
    if (
        not session
        or session.revoked_at
        or session.expires_at <= now()
        or (session.stage == "full" and session.last_seen + IDLE_TIMEOUT <= now())
    ):
        raise HTTPException(401, "Authentication required")
    user = db.get(AdminUser, session.user_id)
    if not user or not user.enabled:
        raise HTTPException(401, "Authentication required")
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        verify_origin(request)
        submitted = request.headers.get("x-csrf-token", "")
        if not hmac.compare_digest(csrf_token(token).encode(), submitted.encode()):
            raise HTTPException(403, "Invalid request token")
    if session.stage == "full" and session.last_seen + timedelta(minutes=1) <= now():
        session.last_seen = now()
        db.commit()
    return Identity(user, session, token)


ActiveIdentity = Annotated[Identity, Depends(read_identity)]


def full_identity(identity: ActiveIdentity):
    if identity.session.stage != "full" or not identity.user.mfa_secret:
        raise HTTPException(403, "MFA verification required")
    return identity


Owner = Annotated[Identity, Depends(full_identity)]


def require_recent(identity):
    if now() - identity.session.verified_at > RECENT_TIMEOUT:
        raise HTTPException(403, "Sign in again before making security changes")


def create_session(
    request: Request, response: Response, db, user, stage, previous=None
):
    timestamp = now()
    duration = ABSOLUTE_TIMEOUT if stage == "full" else CHALLENGE_TIMEOUT
    if previous:
        previous.revoked_at = timestamp
        previous.enrollment_secret = None
    token = secrets.token_urlsafe(32)
    session = AdminSession(
        user_id=user.id,
        token_hash=digest(token),
        stage=stage,
        last_seen=timestamp,
        verified_at=timestamp,
        expires_at=timestamp + duration,
    )
    db.add(session)
    set_cookie(request, response, token, duration)
    return Identity(user, session, token)
