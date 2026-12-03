from uuid import UUID

from sqlalchemy import select

from app.models import content as m
from app.schemas import content as s

RESOURCES = {
    "profile": (m.Profile, s.ProfileInput),
    "clients": (m.Client, s.ClientInput),
    "projects": (m.Project, s.ProjectInput),
    "experience": (m.Experience, s.ExperienceInput),
    "skills": (m.Skill, s.SkillInput),
    "achievements": (m.Achievement, s.AchievementInput),
    "articles": (m.Article, s.ArticleInput),
    "research": (m.Research, s.ResearchInput),
    "services": (m.Service, s.ServiceInput),
    "settings": (m.SiteSettings, s.SettingsInput),
}


def published(model):
    return (
        select(model)
        .where(model.state == "published")
        .order_by(model.sort_order, model.id)
    )


def approved_media(db, media_id):
    media = db.get(m.Media, media_id) if media_id else None
    if media and media.approved:
        return {
            "url": f"/api/v1/media/{media.id}",
            "alt": media.alt,
            "caption": media.caption,
            "width": media.width,
            "height": media.height,
            "mime": media.mime,
            "responsive_widths": [
                width
                for width in (360, 640, 960, 1440, 1920)
                if media.width and width < media.width
            ]
            if media.provider == "local" and media.mime == "image/webp"
            else [],
        }
    return None


def approved_client(db, client_id):
    client = db.get(m.Client, client_id) if client_id else None
    if client and client.state == "published" and client.consent:
        return {
            "name": client.name,
            "organization": client.organization,
            "role": client.role,
            "photo": approved_media(db, client.photo_id),
        }
    return None


PRIVATE_FIELDS = {
    "media_ids",
    "skill_ids",
    "biography_photo_id",
    "journey_photo_id",
    "contact_photo_id",
    "cv_id",
    "brand_asset_id",
    "portrait_id",
    "photo_id",
    "client_id",
    "project_id",
    "media_id",
    "cover_id",
    "authorized",
    "sanitized",
    "consent",
}


def serialize_public(db, resource, record):
    _, schema = RESOURCES[resource]
    result = {
        field: getattr(record, field)
        for field in schema.model_fields
        if field not in PRIVATE_FIELDS
    }
    if resource == "settings":
        result["brand_asset"] = approved_media(db, record.brand_asset_id)
    if resource == "projects":
        images = db.scalars(
            select(m.ProjectMedia)
            .where(m.ProjectMedia.project_id == record.id)
            .order_by(m.ProjectMedia.sort_order, m.ProjectMedia.id)
        )
        stack = db.scalars(
            select(m.Skill.name)
            .join(m.ProjectSkill)
            .where(m.ProjectSkill.project_id == record.id, m.Skill.state == "published")
            .order_by(m.Skill.sort_order, m.Skill.name)
        )
        result.update(
            client=approved_client(db, record.client_id),
            screenshots=[
                asset
                for image in images
                if (asset := approved_media(db, image.media_id))
            ],
            stack=list(stack),
        )
    elif resource == "profile":
        result["biography_photo"] = approved_media(db, record.biography_photo_id)
        result["journey_photo"] = approved_media(db, record.journey_photo_id)
        result["contact_photo"] = approved_media(db, record.contact_photo_id)
        result["cv"] = approved_media(db, record.cv_id)
        result["portrait"] = approved_media(db, record.portrait_id)
    elif resource == "experience":
        project = db.get(m.Project, record.project_id) if record.project_id else None
        result.update(
            client=approved_client(db, record.client_id),
            project={"slug": project.slug, "title": project.title}
            if project and project.state == "published"
            else None,
        )
    elif resource == "achievements":
        result["certificate"] = approved_media(db, record.media_id)
    elif resource in {"articles", "research"}:
        result["cover"] = approved_media(db, record.cover_id)
        if resource == "articles":
            result["blocks"] = [
                {
                    "kind": block["kind"],
                    "text": block["text"],
                    "language": block["language"],
                    "caption": block["caption"],
                    "image": approved_media(db, UUID(block["media_id"]))
                    if block["media_id"]
                    else None,
                }
                for block in record.blocks
            ]
    return result


def public_media_reference(db, identifier):
    references = (
        select(m.SiteSettings.id).where(m.SiteSettings.brand_asset_id == identifier),
        select(m.Profile.id).where(
            m.Profile.state == "published", m.Profile.cv_id == identifier
        ),
        select(m.Article.id)
        .join(m.ArticleMedia)
        .where(m.Article.state == "published", m.ArticleMedia.media_id == identifier),
        select(m.Profile.id).where(
            m.Profile.state == "published",
            (m.Profile.portrait_id == identifier)
            | (m.Profile.biography_photo_id == identifier)
            | (m.Profile.journey_photo_id == identifier)
            | (m.Profile.contact_photo_id == identifier),
        ),
        select(m.Client.id).where(
            m.Client.state == "published",
            m.Client.consent.is_(True),
            m.Client.photo_id == identifier,
        ),
        select(m.Project.id)
        .join(m.ProjectMedia)
        .where(m.Project.state == "published", m.ProjectMedia.media_id == identifier),
        select(m.Achievement.id).where(
            m.Achievement.state == "published", m.Achievement.media_id == identifier
        ),
        select(m.Article.id).where(
            m.Article.state == "published", m.Article.cover_id == identifier
        ),
        select(m.Research.id).where(
            m.Research.state == "published", m.Research.cover_id == identifier
        ),
    )
    return any(db.scalar(statement.limit(1)) for statement in references)
