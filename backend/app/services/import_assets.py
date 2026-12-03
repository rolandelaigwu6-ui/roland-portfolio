"""Import owner-supplied inbox files without publishing them."""

import argparse
import json
import os
from hashlib import sha256
from mimetypes import guess_type
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import audit
from app.models.content import Media
from app.schemas.content import MediaCategory
from app.services.media import MAX_BYTES, delete_media, normalize_media, store_media


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid")
    path: str = Field(min_length=1, max_length=500)
    purpose: str
    placement: dict | None
    alt: str = Field(max_length=240)
    caption: str = Field(max_length=500)
    approved: bool
    reference_only: bool = False
    category: MediaCategory | None = None


class Manifest(BaseModel):
    version: int
    assets: list[Entry]


def file_in_inbox(root, label):
    candidate = (root / label).resolve()
    if not candidate.is_relative_to(root.resolve()):
        raise ValueError(f"Asset path is outside the inbox: {label}")
    return candidate


def import_assets(db, settings, root, manifest):
    imported = 0
    skipped = 0
    references = {}
    categories = {
        "profile": "personal",
        "clients": "client",
        "projects": "project",
        "articles": "article",
        "achievements": "certificate",
        "brand": "brand",
        "cv": "cv",
    }
    for entry in manifest.assets:
        if entry.reference_only:
            skipped += 1
            continue
        path = file_in_inbox(root, entry.path)
        if not path.is_file():
            print(f"Missing inbox file: {entry.path}")
            skipped += 1
            continue
        with path.open("rb") as source:
            original = source.read(MAX_BYTES + 1)
        fingerprint = sha256(original).hexdigest()
        category = entry.category or categories.get(
            Path(entry.path).parts[0], "uncategorized"
        )
        data, mime, width, height = normalize_media(
            original,
            guess_type(path.name)[0] or "",
            certificate=category in {"certificate", "cv"}
            or (
                entry.placement is not None
                and entry.placement.get("resource") == "achievements"
            ),
        )
        db.execute(
            text("SELECT pg_advisory_xact_lock(:key)"),
            {
                "key": int.from_bytes(
                    bytes.fromhex(fingerprint[:16]), "big", signed=True
                )
            },
        )
        existing = db.scalar(select(Media.id).where(Media.source_digest == fingerprint))
        if existing:
            references[entry.path] = str(existing)
            skipped += 1
            db.rollback()
            continue
        key = store_media(settings, data, mime)
        try:
            record = Media(
                category=category,
                provider=settings.media_provider,
                provider_key=key,
                source_digest=fingerprint,
                mime=mime,
                size=len(data),
                width=width,
                height=height,
                alt=entry.alt,
                caption=entry.caption or entry.purpose,
                approved=False,
            )
            db.add(record)
            db.flush()
            audit(db, "inbox_import", "media", resource_id=record.id)
            references[entry.path] = str(record.id)
            db.commit()
        except Exception:
            db.rollback()
            delete_media(settings, settings.media_provider, key, mime)
            raise
        imported += 1
    return imported, skipped, references


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--inbox", type=Path, default=Path(__file__).resolve().parents[3] / "img"
    )
    parser.add_argument(
        "--report",
        type=Path,
        help="Write a new private file mapping inbox paths to media IDs",
    )
    args = parser.parse_args()
    settings = Settings()
    manifest = Manifest.model_validate_json((args.inbox / "manifest.json").read_bytes())
    if manifest.version != 1:
        raise SystemExit("Unrecognized asset manifest version.")
    with Session(create_engine(str(settings.database_url), hide_parameters=True)) as db:
        imported, skipped, references = import_assets(
            db, settings, args.inbox, manifest
        )
    if args.report:
        with os.fdopen(
            os.open(args.report, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w"
        ) as report:
            json.dump(references, report, indent=2)
            report.write("\n")
    print(
        f"Imported {imported} private assets. Skipped {skipped} existing assets or reference files."
    )


if __name__ == "__main__":
    main()
