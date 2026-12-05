from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import String, cast, delete, func, select
from sqlalchemy.exc import IntegrityError

from app.core.database import Database
from app.core.security import Owner, audit, client_ip, now, rate_limit
from app.models import content as m
from app.models.security import AuditLog
from app.repositories.content import RESOURCES, serialize_public
from app.schemas.content import Input, MediaCategory
from app.services.media import (
    MAX_BYTES,
    delete_media,
    local_path,
    normalize_media,
    signed_media_url,
    store_media,
)

router = APIRouter(prefix="/api/v1/admin")
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0, le=100000)]
Search = Annotated[str | None, Query(max_length=100)]


def commit(db):
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            409, "Record conflicts with an existing or referenced record"
        ) from exc


def get_resource(resource):
    if resource not in RESOURCES:
        raise HTTPException(404, "Resource not found")
    return RESOURCES[resource]


def get_record(db, model, identifier, lock=False):
    if lock:
        item = db.scalar(select(model).where(model.id == identifier).with_for_update())
    else:
        item = db.get(model, identifier)
    if item is None:
        raise HTTPException(404, "Record not found")
    return item


def json_fields(value: BaseModel):
    result = value.model_dump(mode="python")
    encoded = value.model_dump(mode="json")
    for name in (
        "links",
        "contact_links",
        "social_links",
        "credential_url",
        "live_url",
        "blocks",
        "references",
    ):
        if name in result:
            result[name] = encoded[name]
    return result


def input_for(schema, payload):
    try:
        value = schema.model_validate(payload)
    except ValidationError as exc:
        raise RequestValidationError(exc.errors()) from exc
    fields = json_fields(value)
    if (
        fields.get("start_date")
        and fields.get("end_date")
        and fields["start_date"] > fields["end_date"]
    ):
        raise HTTPException(422, "End date must be on or after start date")
    return fields


def admin_item(db, resource, record):
    _, schema = get_resource(resource)
    data = {
        key: getattr(record, key) for key in schema.model_fields if hasattr(record, key)
    }
    if resource == "projects":
        data["media_ids"] = list(
            db.scalars(
                select(m.ProjectMedia.media_id)
                .where(m.ProjectMedia.project_id == record.id)
                .order_by(m.ProjectMedia.sort_order, m.ProjectMedia.id)
            )
        )
        data["skill_ids"] = list(
            db.scalars(
                select(m.ProjectSkill.skill_id)
                .where(m.ProjectSkill.project_id == record.id)
                .order_by(m.ProjectSkill.id)
            )
        )
    data.update(
        id=record.id, created_at=record.created_at, updated_at=record.updated_at
    )
    if hasattr(record, "state"):
        data["state"] = record.state
    return data


def validate_publication(db, resource, item):
    if resource == "clients" and not item.consent:
        raise HTTPException(422, "Record owner consent before publishing a client")
    if resource == "research" and not (item.authorized and item.sanitized):
        raise HTTPException(
            422, "Confirm authorization and sensitive-content review before publishing"
        )
    if resource == "articles":
        if item.featured and db.scalar(
            select(m.Article.id)
            .where(
                m.Article.featured.is_(True),
                m.Article.state == "published",
                m.Article.id != item.id,
            )
            .limit(1)
        ):
            raise HTTPException(409, "Unfeature the current homepage article first")
        if not item.destinations:
            raise HTTPException(422, "Choose a publication destination")
        if not item.content.strip() and not any(
            block["text"].strip() or (block["kind"] == "image" and block["media_id"])
            for block in item.blocks
        ):
            raise HTTPException(422, "Write or add content before publishing")
        if any(
            block["kind"] == "image" and not block["media_id"] for block in item.blocks
        ):
            raise HTTPException(422, "Select a photograph for each image block")
        media_ids = [
            UUID(block["media_id"]) for block in item.blocks if block["kind"] == "image"
        ]
        if item.cover_id:
            media_ids.append(item.cover_id)
        for identifier in media_ids:
            asset = db.get(m.Media, identifier)
            if not asset or not asset.approved or not asset.alt.strip():
                raise HTTPException(
                    422,
                    "Approve the cover and embedded images with alt text in Media before publishing",
                )
    if resource in {"research", "articles"} and item.date is None:
        item.date = now().date()


def update_links(db, project, media_ids, skill_ids):
    db.execute(delete(m.ProjectMedia).where(m.ProjectMedia.project_id == project.id))
    db.execute(delete(m.ProjectSkill).where(m.ProjectSkill.project_id == project.id))
    db.add_all(
        m.ProjectMedia(project_id=project.id, media_id=identifier, sort_order=index)
        for index, identifier in enumerate(dict.fromkeys(media_ids))
    )
    db.add_all(
        m.ProjectSkill(project_id=project.id, skill_id=identifier)
        for identifier in dict.fromkeys(skill_ids)
    )


def apply_content(db, resource, record, fields):
    media_ids = fields.pop("media_ids", [])
    skill_ids = fields.pop("skill_ids", [])
    for field, value in fields.items():
        setattr(record, field, value)
    if resource == "articles":
        image_ids = {
            UUID(block["media_id"])
            for block in fields["blocks"]
            if block["kind"] == "image" and block["media_id"]
        }
        if any(
            not (asset := db.get(m.Media, identifier))
            or not asset.mime.startswith("image/")
            for identifier in image_ids
        ):
            raise HTTPException(422, "Article photographs must be existing images")
        db.execute(delete(m.ArticleMedia).where(m.ArticleMedia.article_id == record.id))
        db.add_all(
            m.ArticleMedia(article_id=record.id, media_id=identifier)
            for identifier in image_ids
        )
    if identifier := fields.get("cv_id"):
        asset = db.get(m.Media, identifier)
        if not asset or asset.mime != "application/pdf":
            raise HTTPException(422, "Select a PDF for the downloadable CV")
    if resource == "projects":
        if any(
            (asset := db.get(m.Media, identifier)) is None
            or not asset.mime.startswith("image/")
            for identifier in media_ids
        ):
            raise HTTPException(422, "Project galleries require existing images")
        update_links(db, record, media_ids, skill_ids)
    for field in (
        "portrait_id",
        "contact_photo_id",
        "biography_photo_id",
        "journey_photo_id",
        "photo_id",
        "cover_id",
        "brand_asset_id",
    ):
        if identifier := fields.get(field):
            asset = db.get(m.Media, identifier)
            if not asset or not asset.mime.startswith("image/"):
                raise HTTPException(422, f"{field} requires an existing image")
    if (
        resource == "achievements"
        and fields.get("media_id")
        and not db.get(m.Media, fields["media_id"])
    ):
        raise HTTPException(422, "Certificate media not found")


@router.get("/dashboard")
def dashboard(identity: Owner, db: Database):
    counts = {}
    for key, model, condition in (
        ("projects", m.Project, m.Project.state == "published"),
        (
            "personal_projects",
            m.Project,
            (m.Project.state == "published")
            & m.Project.type.in_(("personal", "security")),
        ),
        (
            "client_projects",
            m.Project,
            (m.Project.state == "published") & (m.Project.type == "client"),
        ),
        ("clients", m.Client, True),
        ("credentials", m.Achievement, m.Achievement.type == "credential"),
        ("articles", m.Article, True),
        (
            "unread",
            m.Message,
            m.Message.read.is_(False) & m.Message.archived.is_(False),
        ),
    ):
        counts[key] = db.scalar(
            select(func.count()).select_from(model).where(condition)
        )
    logs = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(8))
    return {
        "counts": counts,
        "recent": [
            {"action": row.action, "resource": row.resource, "at": row.created_at}
            for row in logs
        ],
    }


@router.get("/media")
def media_list(
    identity: Owner,
    db: Database,
    q: Search = None,
    category: MediaCategory | None = None,
    limit: Limit = 30,
    offset: Offset = 0,
):
    query = select(m.Media).order_by(m.Media.created_at.desc(), m.Media.id)
    if category:
        query = query.where(m.Media.category == category)
    if q:
        query = query.where(
            m.Media.alt.icontains(q, autoescape=True)
            | m.Media.caption.icontains(q, autoescape=True)
            | cast(m.Media.id, String).icontains(q, autoescape=True)
        )
    records = list(db.scalars(query.offset(offset).limit(limit + 1)))
    return {
        "items": [media_item(db, item) for item in records[:limit]],
        "next_offset": offset + limit if len(records) > limit else None,
    }


def media_item(db, record):
    usage = []
    for model, field, name in (
        (m.Profile, m.Profile.cv_id, "profile"),
        (m.SiteSettings, m.SiteSettings.brand_asset_id, "settings"),
        (m.ArticleMedia, m.ArticleMedia.media_id, "article body"),
        (m.Profile, m.Profile.biography_photo_id, "profile"),
        (m.Profile, m.Profile.journey_photo_id, "profile"),
        (m.Profile, m.Profile.contact_photo_id, "profile"),
        (m.Profile, m.Profile.portrait_id, "profile"),
        (m.Client, m.Client.photo_id, "clients"),
        (m.ProjectMedia, m.ProjectMedia.media_id, "projects"),
        (m.Achievement, m.Achievement.media_id, "achievements"),
        (m.Article, m.Article.cover_id, "articles"),
        (m.Research, m.Research.cover_id, "research"),
    ):
        count = db.scalar(
            select(func.count()).select_from(model).where(field == record.id)
        )
        if count:
            usage.append({"resource": name, "count": count})
    return {
        "id": record.id,
        "mime": record.mime,
        "size": record.size,
        "width": record.width,
        "height": record.height,
        "alt": record.alt,
        "caption": record.caption,
        "approved": record.approved,
        "category": record.category,
        "usage": usage,
        "url": f"/api/v1/admin/media/{record.id}/file",
    }


@router.post("/media/upload", status_code=201)
def upload(
    request: Request,
    identity: Owner,
    db: Database,
    file: Annotated[UploadFile, File()],
    certificate: Annotated[bool, Form()] = False,
    category: Annotated[MediaCategory, Form()] = "uncategorized",
    alt: Annotated[str, Form(max_length=240)] = "",
    caption: Annotated[str, Form(max_length=500)] = "",
):
    rate_limit(request, f"upload:{identity.user.id}:{client_ip(request)}", 20, 600)
    try:
        data, mime, width, height = normalize_media(
            file.file.read(MAX_BYTES + 1),
            file.content_type or "",
            certificate or category in {"cv", "certificate"},
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    settings = request.app.state.settings
    key = store_media(settings, data, mime)
    if category == "cv" and mime != "application/pdf":
        delete_media(settings, settings.media_provider, key, mime)
        raise HTTPException(422, "Upload a PDF for a downloadable CV")
    item = m.Media(
        category=category,
        provider=settings.media_provider,
        provider_key=key,
        mime=mime,
        size=len(data),
        width=width,
        height=height,
        alt=alt.strip(),
        caption=caption.strip(),
    )
    try:
        db.add(item)
        db.flush()
        audit(db, "upload", "media", identity.user.id, item.id)
        commit(db)
    except Exception:
        delete_media(settings, settings.media_provider, key, mime)
        raise
    return media_item(db, item)


@router.post("/media/import")
def import_inbox(request: Request, identity: Owner, db: Database):
    from app.services.import_assets import Entry, Manifest, import_assets

    rate_limit(request, f"inbox:{identity.user.id}", 5, 600)
    settings = request.app.state.settings
    root = settings.media_inbox.resolve()
    supplied = (
        Manifest.model_validate_json((root / "manifest.json").read_bytes())
        if (root / "manifest.json").is_file()
        else Manifest(version=1, assets=[])
    )
    # Keep editorial placement proposals and reference boards out of the import decisions.
    known = {entry.path: entry for entry in supplied.assets}
    imported = skipped = 0
    rejected = []
    for path in sorted(root.rglob("*")):
        if (
            not path.is_file()
            or path.is_symlink()
            or not path.resolve().is_relative_to(root)
        ):
            continue
        if path.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp", ".pdf"}:
            continue
        label = path.relative_to(root).as_posix()
        entry = known.get(label) or Entry(
            path=label,
            purpose=path.stem,
            placement=None,
            alt="",
            caption="",
            approved=False,
        )
        try:
            added, ignored, _ = import_assets(
                db, settings, root, Manifest(version=1, assets=[entry])
            )
            imported += added
            skipped += ignored
        except ValueError as exc:
            db.rollback()
            rejected.append({"path": label, "message": str(exc)})
    return {"imported": imported, "skipped": skipped, "rejected": rejected}


@router.post("/media/{identifier}/replace")
def replace_file(
    identifier: UUID,
    request: Request,
    identity: Owner,
    db: Database,
    file: Annotated[UploadFile, File()],
):
    rate_limit(request, f"upload:{identity.user.id}:{client_ip(request)}", 20, 600)
    item = get_record(db, m.Media, identifier, lock=True)
    try:
        data, mime, width, height = normalize_media(
            file.file.read(MAX_BYTES + 1),
            file.content_type or "",
            item.mime == "application/pdf",
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if mime.startswith("image/") != item.mime.startswith("image/"):
        raise HTTPException(
            422, "Replace photographs with photographs and PDFs with PDFs"
        )
    settings = request.app.state.settings
    previous = (item.provider, item.provider_key, item.mime)
    key = store_media(settings, data, mime)
    item.provider = settings.media_provider
    item.provider_key = key
    item.mime, item.width, item.height, item.size = mime, width, height, len(data)
    item.source_digest = None
    item.approved = False
    item.alt = ""
    item.caption = ""
    audit(db, "replace_file", "media", identity.user.id, identifier)
    try:
        commit(db)
    except Exception:
        delete_media(settings, settings.media_provider, key, mime)
        raise
    try:
        delete_media(settings, *previous)
    except Exception:
        import logging

        logging.getLogger(__name__).exception(
            "Could not remove superseded media for record %s", identifier
        )
    return media_item(db, item)


@router.get("/media/{identifier}")
def media_detail(identifier: UUID, identity: Owner, db: Database):
    return media_item(db, get_record(db, m.Media, identifier))


@router.get("/media/{identifier}/file")
def media_file(identifier: UUID, request: Request, identity: Owner, db: Database):
    item = get_record(db, m.Media, identifier)
    settings = request.app.state.settings
    if item.provider == "cloudinary":
        return RedirectResponse(
            signed_media_url(settings, item.provider_key, item.mime)
        )
    path = local_path(settings, item.provider_key)
    if not path.is_file():
        raise HTTPException(404, "Media file not found")
    return FileResponse(
        path,
        media_type=item.mime,
        filename=item.provider_key if item.mime == "application/pdf" else None,
    )


class MediaUpdate(Input):
    alt: str = Field(max_length=240)
    caption: str = Field(max_length=500)
    approved: bool
    category: MediaCategory | None = None


@router.put("/media/{identifier}")
def media_update(identifier: UUID, data: MediaUpdate, identity: Owner, db: Database):
    item = get_record(db, m.Media, identifier, lock=True)
    if data.approved and item.mime.startswith("image/") and not data.alt.strip():
        raise HTTPException(422, "Public images require alt text")
    item.alt = data.alt.strip()
    item.caption = data.caption.strip()
    item.approved = data.approved
    if data.category is not None:
        item.category = data.category
    audit(db, "update", "media", identity.user.id, item.id)
    commit(db)
    return media_item(db, item)


@router.delete("/media/{identifier}", status_code=204)
def media_delete(identifier: UUID, request: Request, identity: Owner, db: Database):
    item = get_record(db, m.Media, identifier, lock=True)
    if media_item(db, item)["usage"]:
        raise HTTPException(409, "Detach media from content before deleting")
    provider, key, mime = item.provider, item.provider_key, item.mime
    db.delete(item)
    audit(db, "delete", "media", identity.user.id, identifier)
    commit(db)
    delete_media(request.app.state.settings, provider, key, mime)


def message_item(item):
    return {
        "id": item.id,
        "name": item.name,
        "email": item.email,
        "subject": item.subject,
        "message": item.body,
        "read": item.read,
        "archived": item.archived,
        "created_at": item.created_at,
    }


@router.get("/messages")
def messages(
    identity: Owner,
    db: Database,
    archived: bool = False,
    q: Search = None,
    limit: Limit = 30,
    offset: Offset = 0,
):
    query = (
        select(m.Message)
        .where(m.Message.archived == archived)
        .order_by(m.Message.created_at.desc(), m.Message.id)
    )
    if q:
        query = query.where(
            m.Message.subject.icontains(q, autoescape=True)
            | m.Message.name.icontains(q, autoescape=True)
        )
    rows = list(db.scalars(query.offset(offset).limit(limit + 1)))
    return {
        "items": [message_item(row) for row in rows[:limit]],
        "next_offset": offset + limit if len(rows) > limit else None,
    }


@router.get("/messages/{identifier}")
def read_message(identifier: UUID, identity: Owner, db: Database):
    return message_item(get_record(db, m.Message, identifier))


class MessageUpdate(Input):
    read: bool
    archived: bool


@router.put("/messages/{identifier}")
def message_update(
    identifier: UUID, data: MessageUpdate, identity: Owner, db: Database
):
    item = get_record(db, m.Message, identifier, lock=True)
    item.read = data.read
    item.archived = data.archived
    audit(db, "update", "messages", identity.user.id, identifier)
    commit(db)
    return message_item(item)


@router.delete("/messages/{identifier}", status_code=204)
def message_delete(identifier: UUID, identity: Owner, db: Database):
    item = get_record(db, m.Message, identifier, lock=True)
    db.delete(item)
    audit(db, "delete", "messages", identity.user.id, identifier)
    commit(db)


@router.get("/{resource}/schema")
def schema_fields(resource: str, identity: Owner):
    _, schema = get_resource(resource)
    return schema.model_json_schema()


@router.get("/{resource}")
def list_records(
    resource: str,
    identity: Owner,
    db: Database,
    q: Search = None,
    state: Annotated[str | None, Query(pattern="^(draft|published|archived)$")] = None,
    limit: Limit = 30,
    offset: Offset = 0,
):
    model, _ = get_resource(resource)
    query = select(model).order_by(
        getattr(model, "sort_order", model.created_at), model.id
    )
    if state and hasattr(model, "state"):
        query = query.where(model.state == state)
    if q:
        search_fields = [
            field
            for name in ("title", "name", "role", "category", "slug")
            if (field := getattr(model, name, None)) is not None
        ]
        if search_fields:
            from sqlalchemy import or_

            query = query.where(
                or_(*(field.icontains(q, autoescape=True) for field in search_fields))
            )
    records = list(db.scalars(query.offset(offset).limit(limit + 1)))
    return {
        "items": [admin_item(db, resource, row) for row in records[:limit]],
        "next_offset": offset + limit if len(records) > limit else None,
    }


@router.post("/{resource}", status_code=201)
def create_record(resource: str, payload: dict, identity: Owner, db: Database):
    model, schema = get_resource(resource)
    fields = input_for(schema, payload)
    if resource in {"profile", "settings"} and db.scalar(select(model.id).limit(1)):
        raise HTTPException(409, "Edit the existing record")
    identifier = UUID(int=1) if resource in {"profile", "settings"} else uuid4()
    record = model(id=identifier)
    db.add(record)
    with db.no_autoflush:
        apply_content(db, resource, record, fields)
    audit(db, "create", resource, identity.user.id, record.id)
    commit(db)
    return admin_item(db, resource, record)


@router.get("/{resource}/{identifier}")
def read_record(resource: str, identifier: UUID, identity: Owner, db: Database):
    model, _ = get_resource(resource)
    return admin_item(db, resource, get_record(db, model, identifier))


@router.put("/{resource}/{identifier}")
def edit_record(
    resource: str, identifier: UUID, payload: dict, identity: Owner, db: Database
):
    model, schema = get_resource(resource)
    record = get_record(db, model, identifier, lock=True)
    with db.no_autoflush:
        apply_content(db, resource, record, input_for(schema, payload))
    if getattr(record, "state", None) == "published":
        validate_publication(db, resource, record)
    audit(db, "update", resource, identity.user.id, identifier)
    commit(db)
    return admin_item(db, resource, record)


@router.delete("/{resource}/{identifier}", status_code=204)
def delete_record(resource: str, identifier: UUID, identity: Owner, db: Database):
    model, _ = get_resource(resource)
    if resource in {"profile", "settings"}:
        raise HTTPException(409, "The site requires this record")
    record = get_record(db, model, identifier, lock=True)
    db.delete(record)
    audit(db, "delete", resource, identity.user.id, identifier)
    commit(db)


@router.get("/{resource}/{identifier}/preview")
def preview(resource: str, identifier: UUID, identity: Owner, db: Database):
    model, _ = get_resource(resource)
    return serialize_public(db, resource, get_record(db, model, identifier))


@router.post("/{resource}/{identifier}/{action}")
def publication(
    resource: str, identifier: UUID, action: str, identity: Owner, db: Database
):
    model, _ = get_resource(resource)
    states = {"publish": "published", "unpublish": "draft", "archive": "archived"}
    if action not in states or not hasattr(model, "state"):
        raise HTTPException(404, "Publication action not found")
    record = get_record(db, model, identifier, lock=True)
    if action == "publish":
        validate_publication(db, resource, record)
    record.state = states[action]
    audit(db, action, resource, identity.user.id, identifier)
    commit(db)
    return admin_item(db, resource, record)
