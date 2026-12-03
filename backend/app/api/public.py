from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Path, Query, Request
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import create_model
from sqlalchemy import select

from app.core.database import Database
from app.core.security import client_ip, rate_limit
from app.models import content as m
from app.repositories.content import (
    RESOURCES,
    public_media_reference,
    published,
    serialize_public,
)
from app.schemas import public as output
from app.schemas.content import ContactInput
from app.services.media import image_derivative, local_path, signed_media_url

router = APIRouter(prefix="/api/v1")
PUBLIC_COLLECTIONS = {
    "projects": output.Project,
    "experience": output.Experience,
    "skills": output.Skill,
    "achievements": output.Achievement,
    "articles": output.Article,
    "research": output.Research,
    "services": output.Service,
}


@router.get("/profile", response_model=output.Profile)
def profile(db: Database):
    record = db.scalar(published(m.Profile).limit(1))
    if not record:
        raise HTTPException(404, "Profile unavailable")
    return serialize_public(db, "profile", record)


@router.get("/settings", response_model=output.Settings)
def settings(db: Database):
    record = db.scalar(select(m.SiteSettings).order_by(m.SiteSettings.id).limit(1))
    if not record:
        return {"contact_enabled": True}
    return serialize_public(db, "settings", record)


@router.post("/contact", status_code=201, response_model=output.ContactReceipt)
def contact(data: ContactInput, request: Request, db: Database):
    rate_limit(request, f"contact:{client_ip(request)}", 5, 600)
    configuration = db.scalar(select(m.SiteSettings).limit(1))
    if configuration and not configuration.contact_enabled:
        raise HTTPException(403, "Enquiries are currently closed")
    db.add(
        m.Message(
            name=data.name,
            email=str(data.email),
            subject=data.subject,
            body=data.message,
        )
    )
    db.commit()
    return {"status": "received"}


@router.get("/media/{media_id}")
def media(
    media_id: Annotated[str, Path(pattern=r"^[a-f0-9-]{36}$")],
    request: Request,
    db: Database,
    width: Literal["360", "640", "960", "1440", "1920"] | None = None,
):
    from uuid import UUID

    try:
        identifier = UUID(media_id)
    except ValueError as exc:
        raise HTTPException(404, "Media not found") from exc
    record = db.get(m.Media, identifier)
    if not record or not record.approved or not public_media_reference(db, identifier):
        raise HTTPException(404, "Media not found")
    if record.provider == "cloudinary":
        return RedirectResponse(
            signed_media_url(
                request.app.state.settings, record.provider_key, record.mime
            )
        )
    path = local_path(request.app.state.settings, record.provider_key)
    if not path.is_file():
        raise HTTPException(404, "Media not found")
    if width and record.mime == "image/webp":
        path = image_derivative(path, int(width))
    return FileResponse(
        path,
        media_type=record.mime,
        filename=record.provider_key if record.mime == "application/pdf" else None,
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "no-store"},
    )


def collection(
    resource: str,
    db: Database,
    limit: Annotated[int, Query(ge=1, le=100)] = 24,
    offset: Annotated[int, Query(ge=0, le=100000)] = 0,
    q: Annotated[str | None, Query(max_length=100)] = None,
    category: Annotated[str | None, Query(max_length=100)] = None,
    type: Annotated[str | None, Query(max_length=30)] = None,
):
    model, _ = RESOURCES[resource]
    query = published(model)
    if q:
        field = getattr(
            model, "title", getattr(model, "name", getattr(model, "role", None))
        )
        query = query.where(field.icontains(q, autoescape=True))
    if category and hasattr(model, "category"):
        query = query.where(model.category == category)
    if type and hasattr(model, "type"):
        query = query.where(model.type == type)
    records = list(db.scalars(query.offset(offset).limit(limit + 1)))
    return {
        "items": [serialize_public(db, resource, record) for record in records[:limit]],
        "next_offset": offset + limit if len(records) > limit else None,
    }


def detail(resource: str, slug: str, db: Database):
    model, _ = RESOURCES[resource]
    record = db.scalar(published(model).where(model.slug == slug))
    if not record:
        raise HTTPException(404, "Content not found")
    return serialize_public(db, resource, record)


def collection_endpoint(resource):
    def list_published(
        db: Database,
        limit: Annotated[int, Query(ge=1, le=100)] = 24,
        offset: Annotated[int, Query(ge=0, le=100000)] = 0,
        q: Annotated[str | None, Query(max_length=100)] = None,
        category: Annotated[str | None, Query(max_length=100)] = None,
        type: Annotated[str | None, Query(max_length=30)] = None,
    ):
        return collection(resource, db, limit, offset, q, category, type)

    return list_published


def detail_endpoint(resource):
    def get_published(
        slug: Annotated[
            str,
            Path(min_length=1, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"),
        ],
        db: Database,
    ):
        return detail(resource, slug, db)

    return get_published


for name, model in PUBLIC_COLLECTIONS.items():
    envelope = create_model(
        f"{model.__name__}Page", items=(list[model], ...), next_offset=(int | None, ...)
    )
    router.add_api_route(
        f"/{name}",
        collection_endpoint(name),
        response_model=envelope,
        methods=["GET"],
        name=f"list_{name}",
    )
    if name in {"projects", "articles", "research"}:
        router.add_api_route(
            f"/{name}/{{slug}}",
            detail_endpoint(name),
            response_model=model,
            methods=["GET"],
            name=f"get_{name}",
        )
