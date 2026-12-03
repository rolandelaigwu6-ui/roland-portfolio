import secrets
from uuid import UUID

import pyotp
from cryptography.fernet import InvalidToken
from fastapi import APIRouter, HTTPException, Request, Response
from sqlalchemy import delete, select, update

from app.core.database import Database
from app.core.security import (
    DUMMY_HASH,
    PASSWORDS,
    ActiveIdentity,
    Owner,
    audit,
    clear_cookie,
    client_ip,
    create_session,
    crypt,
    csrf_token,
    digest,
    now,
    rate_limit,
    require_recent,
    verify_origin,
    verify_password,
)
from app.models.security import AdminSession, AdminUser, AuditLog, RecoveryCode
from app.schemas.auth import CodeInput, LoginInput, PasswordInput

router = APIRouter(prefix="/api/v1/admin")


def auth_state(identity):
    stage = (
        "authenticated"
        if identity.session.stage == "full"
        else ("verify" if identity.user.mfa_secret else "enroll")
    )
    return {
        "stage": stage,
        "email": identity.user.email,
        "csrf_token": csrf_token(identity.raw),
    }


def replace_recovery_codes(db, user_id):
    db.execute(delete(RecoveryCode).where(RecoveryCode.user_id == user_id))
    values = [secrets.token_hex(10) for _ in range(10)]
    db.add_all(RecoveryCode(user_id=user_id, code_hash=digest(code)) for code in values)
    return values


def totp_step(request, encrypted, code, last_step=None):
    if len(code) != 6 or not code.isascii() or not code.isdecimal():
        return None
    try:
        totp = pyotp.TOTP(crypt(request).decrypt(encrypted.encode()).decode())
    except InvalidToken as exc:
        raise HTTPException(503, "MFA could not be verified") from exc
    step = int(now().timestamp()) // totp.interval
    for candidate in (step, step - 1, step + 1):
        if (last_step is None or candidate > last_step) and secrets.compare_digest(
            totp.generate_otp(candidate), code
        ):
            return candidate
    return None


def revoke_all(db, user_id):
    db.execute(
        update(AdminSession)
        .where(AdminSession.user_id == user_id, AdminSession.revoked_at.is_(None))
        .values(revoked_at=now(), enrollment_secret=None)
    )


@router.post("/auth/login")
def login(data: LoginInput, request: Request, response: Response, db: Database):
    verify_origin(request)
    address = str(data.email).casefold()
    rate_limit(request, f"login-ip:{client_ip(request)}", 20, 900)
    rate_limit(request, f"login-account:{address}", 8, 900)
    crypt(request)
    user = db.scalar(select(AdminUser).where(AdminUser.email == address))
    valid = verify_password(user.password_hash if user else DUMMY_HASH, data.password)
    if not user or not user.enabled or not valid:
        audit(db, "login_failed", "auth", user.id if user else None)
        db.commit()
        raise HTTPException(401, "Invalid credentials")
    current = request.cookies.get("__Host-re_session") or request.cookies.get(
        "re_session"
    )
    previous = (
        db.scalar(
            select(AdminSession).where(
                AdminSession.token_hash == digest(current),
                AdminSession.user_id == user.id,
            )
        )
        if current
        else None
    )
    if PASSWORDS.check_needs_rehash(user.password_hash):
        user.password_hash = PASSWORDS.hash(data.password)
    identity = create_session(request, response, db, user, "password", previous)
    audit(db, "password_verified", "auth", user.id)
    db.commit()
    return auth_state(identity)


@router.get("/auth/me")
def me(identity: ActiveIdentity):
    return auth_state(identity)


@router.post("/auth/mfa/setup")
def setup(request: Request, identity: ActiveIdentity, db: Database):
    require_recent(identity)
    if identity.user.mfa_secret:
        raise HTTPException(409, "MFA is already enabled")
    secret = pyotp.random_base32()
    identity.session.enrollment_secret = (
        crypt(request).encrypt(secret.encode()).decode()
    )
    db.commit()
    return {
        "secret": secret,
        "uri": pyotp.TOTP(secret).provisioning_uri(
            identity.user.email, issuer_name="RE Portfolio Studio"
        ),
    }


@router.post("/auth/mfa/confirm")
def confirm(
    data: CodeInput,
    request: Request,
    response: Response,
    identity: ActiveIdentity,
    db: Database,
):
    require_recent(identity)
    rate_limit(request, f"mfa:{identity.user.id}", 10, 600)
    user = db.scalar(
        select(AdminUser).where(AdminUser.id == identity.user.id).with_for_update()
    )
    session = db.scalar(
        select(AdminSession)
        .where(AdminSession.id == identity.session.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if user.mfa_secret or session.revoked_at or not session.enrollment_secret:
        raise HTTPException(409, "Start a new MFA setup")
    step = totp_step(request, session.enrollment_secret, data.code)
    if step is None:
        audit(db, "mfa_failed", "auth", user.id)
        db.commit()
        raise HTTPException(401, "Invalid verification code")
    user.mfa_secret = session.enrollment_secret
    user.last_totp_step = step
    codes = replace_recovery_codes(db, user.id)
    revoke_all(db, user.id)
    verified = create_session(request, response, db, user, "full")
    audit(db, "mfa_enabled", "auth", user.id)
    db.commit()
    return {**auth_state(verified), "recovery_codes": codes}


@router.post("/auth/mfa/verify")
def verify(
    data: CodeInput,
    request: Request,
    response: Response,
    identity: ActiveIdentity,
    db: Database,
):
    rate_limit(request, f"mfa:{identity.user.id}", 10, 600)
    user = db.scalar(
        select(AdminUser)
        .where(AdminUser.id == identity.user.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    session = db.scalar(
        select(AdminSession)
        .where(AdminSession.id == identity.session.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if session.stage != "password" or session.revoked_at or not user.mfa_secret:
        raise HTTPException(403, "A pending MFA challenge is required")
    code = data.code.strip().lower()
    step = totp_step(request, user.mfa_secret, code, user.last_totp_step)
    used_recovery = False
    if step is not None:
        user.last_totp_step = step
    elif len(code) == 20:
        recovery = db.scalar(
            select(RecoveryCode).where(
                RecoveryCode.user_id == user.id, RecoveryCode.code_hash == digest(code)
            )
        )
        if recovery:
            db.delete(recovery)
            used_recovery = True
    if step is None and not used_recovery:
        audit(db, "mfa_failed", "auth", user.id)
        db.commit()
        raise HTTPException(401, "Invalid verification code")
    verified = create_session(request, response, db, user, "full", session)
    audit(db, "recovery_used" if used_recovery else "login", "auth", user.id)
    db.commit()
    return auth_state(verified)


@router.post("/auth/logout", status_code=204)
def logout(
    request: Request, response: Response, identity: ActiveIdentity, db: Database
):
    identity.session.revoked_at = now()
    identity.session.enrollment_secret = None
    audit(db, "logout", "auth", identity.user.id)
    db.commit()
    clear_cookie(request, response)


@router.post("/auth/recovery")
def rotate_recovery(identity: Owner, db: Database):
    require_recent(identity)
    db.scalar(
        select(AdminUser).where(AdminUser.id == identity.user.id).with_for_update()
    )
    codes = replace_recovery_codes(db, identity.user.id)
    audit(db, "recovery_rotated", "auth", identity.user.id)
    db.commit()
    return {"recovery_codes": codes}


@router.post("/auth/password", status_code=204)
def change_password(
    data: PasswordInput,
    request: Request,
    response: Response,
    identity: Owner,
    db: Database,
):
    require_recent(identity)
    rate_limit(request, f"password:{identity.user.id}", 5, 600)
    user = db.scalar(
        select(AdminUser)
        .where(AdminUser.id == identity.user.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if not verify_password(user.password_hash, data.current_password):
        audit(db, "password_change_failed", "auth", user.id)
        db.commit()
        raise HTTPException(401, "Invalid credentials")
    user.password_hash = PASSWORDS.hash(data.new_password)
    revoke_all(db, user.id)
    audit(db, "password_changed", "auth", user.id)
    db.commit()
    clear_cookie(request, response)


@router.get("/security/sessions")
def sessions(identity: Owner, db: Database):
    items = db.scalars(
        select(AdminSession)
        .where(
            AdminSession.user_id == identity.user.id,
            AdminSession.expires_at > now(),
            AdminSession.revoked_at.is_(None),
        )
        .order_by(AdminSession.last_seen.desc())
        .limit(100)
    )
    return {
        "items": [
            {
                "id": item.id,
                "stage": item.stage,
                "created_at": item.created_at,
                "last_seen": item.last_seen,
                "expires_at": item.expires_at,
                "current": item.id == identity.session.id,
            }
            for item in items
        ]
    }


@router.delete("/security/sessions/{session_id}", status_code=204)
def revoke(
    session_id: UUID,
    request: Request,
    response: Response,
    identity: Owner,
    db: Database,
):
    record = db.get(AdminSession, session_id)
    if not record or record.user_id != identity.user.id:
        raise HTTPException(404, "Session not found")
    record.revoked_at = now()
    record.enrollment_secret = None
    audit(db, "session_revoked", "auth", identity.user.id, record.id)
    db.commit()
    if record.id == identity.session.id:
        clear_cookie(request, response)


@router.post("/security/logout-all", status_code=204)
def logout_all(request: Request, response: Response, identity: Owner, db: Database):
    revoke_all(db, identity.user.id)
    audit(db, "logout_all", "auth", identity.user.id)
    db.commit()
    clear_cookie(request, response)


@router.get("/security/audit")
def audit_list(identity: Owner, db: Database):
    items = db.scalars(
        select(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id).limit(100)
    )
    return {
        "items": [
            {
                "id": row.id,
                "action": row.action,
                "resource": row.resource,
                "resource_id": row.resource_id,
                "created_at": row.created_at,
            }
            for row in items
        ]
    }
