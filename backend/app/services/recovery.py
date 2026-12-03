"""Reset the owner password and MFA from a trusted administrative shell."""

from getpass import getpass

from sqlalchemy import create_engine, delete, select
from sqlalchemy.orm import Session

from app.api.auth import revoke_all
from app.core.config import Settings
from app.core.security import PASSWORDS, audit
from app.models.security import AdminUser, RecoveryCode


def main():
    settings = Settings()
    email = input("Owner email: ").strip().casefold()
    print(
        "This resets authenticator enrollment and revokes existing sessions and recovery codes."
    )
    if input("Type RESET to proceed: ").strip() != "RESET":
        raise SystemExit("Recovery cancelled.")
    password = getpass("New password: ")
    if not 14 <= len(password) <= 256 or password != getpass("Repeat new password: "):
        raise SystemExit("Passwords must match and contain 14–256 characters.")
    with Session(create_engine(str(settings.database_url), hide_parameters=True)) as db:
        owner = db.scalar(
            select(AdminUser).where(AdminUser.email == email).with_for_update()
        )
        if not owner or not owner.enabled:
            raise SystemExit("Enabled owner not found.")
        owner.password_hash = PASSWORDS.hash(password)
        owner.mfa_secret = None
        owner.last_totp_step = None
        revoke_all(db, owner.id)
        db.execute(delete(RecoveryCode).where(RecoveryCode.user_id == owner.id))
        audit(db, "owner_recovery_reset", "auth", owner.id)
        db.commit()
    print("Credentials reset. Enroll a new authenticator at the Studio login.")


if __name__ == "__main__":
    main()
