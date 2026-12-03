from datetime import timedelta
from uuid import uuid4

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import PASSWORDS, digest, now, verify_password
from app.models.security import AdminSession, AdminUser, AuditLog, RecoveryCode
from app.services import recovery


def test_trusted_owner_recovery_resets_credentials_and_sessions(monkeypatch):
    engine = create_engine(str(Settings().database_url), hide_parameters=True)
    password = uuid4().hex
    email = f"break-glass-{uuid4().hex}@example.com"
    with Session(engine) as db:
        owner = AdminUser(
            email=email,
            password_hash=PASSWORDS.hash(uuid4().hex),
            mfa_secret=digest(uuid4().hex),
        )
        db.add(owner)
        db.flush()
        owner_id = owner.id
        stamp = now()
        db.add(
            AdminSession(
                user_id=owner_id,
                token_hash=digest(uuid4().hex),
                stage="full",
                last_seen=stamp,
                verified_at=stamp,
                expires_at=stamp + timedelta(hours=1),
            )
        )
        db.add(RecoveryCode(user_id=owner_id, code_hash=digest(uuid4().hex)))
        db.commit()
        try:
            answers = iter([email, "RESET"])
            monkeypatch.setattr("builtins.input", lambda _prompt: next(answers))
            monkeypatch.setattr(recovery, "getpass", lambda _prompt: password)
            recovery.main()
            db.expire_all()
            assert owner.mfa_secret is None
            assert verify_password(owner.password_hash, password)
            assert db.scalar(
                select(AdminSession).where(AdminSession.user_id == owner_id)
            ).revoked_at
            assert (
                db.scalar(select(RecoveryCode).where(RecoveryCode.user_id == owner_id))
                is None
            )
            assert db.scalar(
                select(AuditLog).where(
                    AuditLog.actor_id == owner_id,
                    AuditLog.action == "owner_recovery_reset",
                )
            )
        finally:
            db.delete(owner)
            db.commit()
            engine.dispose()
