"""Create an ephemeral owner account in an isolated test database."""

import argparse
import json
import os
from pathlib import Path
from secrets import token_urlsafe
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import PASSWORDS
from app.models.security import AdminUser


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("credential_file", type=Path)
    args = parser.parse_args()
    settings = Settings()
    if settings.app_env != "test":
        raise SystemExit("Use APP_ENV=test with an isolated database.")
    if args.credential_file.exists():
        raise SystemExit("Provide a new credential filename.")
    email = f"browser-{uuid4().hex}@example.com"
    password = token_urlsafe(32)
    with Session(create_engine(str(settings.database_url), hide_parameters=True)) as db:
        account = AdminUser(email=email, password_hash=PASSWORDS.hash(password))
        db.add(account)
        db.commit()
        values = {"email": email, "password": password, "id": str(account.id)}
    with os.fdopen(
        os.open(args.credential_file, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w"
    ) as output:
        json.dump(values, output)
    print("Disposable account created.")


if __name__ == "__main__":
    main()
