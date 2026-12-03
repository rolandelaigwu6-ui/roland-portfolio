from getpass import getpass

from pydantic import EmailStr, TypeAdapter
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import PASSWORDS, audit
from app.models.security import AdminUser


def main():
    settings = Settings()
    if not settings.mfa_encryption_key:
        raise SystemExit("Set MFA_ENCRYPTION_KEY before bootstrapping the owner.")
    email = str(
        TypeAdapter(EmailStr).validate_python(input("Owner email: ").strip())
    ).casefold()
    password = getpass("Password: ")
    if not 14 <= len(password) <= 256 or password != getpass("Repeat password: "):
        raise SystemExit("Passwords must match and contain 14–256 characters.")
    with Session(create_engine(str(settings.database_url), hide_parameters=True)) as db:
        if db.scalar(select(AdminUser).limit(1)):
            raise SystemExit("An owner account already exists.")
        owner = AdminUser(email=email, password_hash=PASSWORDS.hash(password))
        db.add(owner)
        db.flush()
        audit(db, "owner_bootstrapped", "auth", owner.id)
        db.commit()
    print("Owner created. Enroll MFA at the Studio login.")


if __name__ == "__main__":
    main()
