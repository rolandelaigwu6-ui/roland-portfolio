from datetime import date as CalendarDate
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Record


class Publishable(Record):
    state: Mapped[str] = mapped_column(
        Enum(
            "draft",
            "published",
            "archived",
            name="publication_state",
            native_enum=False,
            create_constraint=True,
        ),
        default="draft",
        index=True,
    )
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Media(Record, Base):
    __tablename__ = "media"
    __table_args__ = (
        UniqueConstraint("source_digest", name="media_source_digest_key"),
    )

    category: Mapped[str] = mapped_column(String(24), default="uncategorized")
    provider: Mapped[str] = mapped_column(String(20))
    provider_key: Mapped[str] = mapped_column(String(255), unique=True)
    source_digest: Mapped[str | None] = mapped_column(String(64))
    mime: Mapped[str] = mapped_column(String(40))
    size: Mapped[int]
    width: Mapped[int | None]
    height: Mapped[int | None]
    alt: Mapped[str] = mapped_column(String(240), default="")
    caption: Mapped[str] = mapped_column(String(500), default="")
    approved: Mapped[bool] = mapped_column(Boolean, default=False)


class Profile(Publishable, Base):
    __tablename__ = "profile"

    name: Mapped[str] = mapped_column(String(120))
    headline: Mapped[str] = mapped_column(String(180))
    tagline: Mapped[str] = mapped_column(String(180))
    public_email: Mapped[str | None] = mapped_column(String(254))
    public_phone: Mapped[str | None] = mapped_column(String(48))
    professional_summary: Mapped[str | None] = mapped_column(Text)
    education: Mapped[list[str]] = mapped_column(JSONB, default=list)
    cv_id: Mapped[UUID | None] = mapped_column(ForeignKey("media.id"), index=True)
    biography: Mapped[list[str]] = mapped_column(JSONB)
    contact_links: Mapped[dict] = mapped_column(JSONB, default=dict)
    availability: Mapped[str | None] = mapped_column(String(180))
    biography_photo_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("media.id"), index=True
    )
    journey_photo_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("media.id"), index=True
    )
    contact_photo_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("media.id"), index=True
    )
    portrait_id: Mapped[UUID | None] = mapped_column(ForeignKey("media.id"), index=True)


class Client(Publishable, Base):
    __tablename__ = "clients"

    name: Mapped[str] = mapped_column(String(160))
    organization: Mapped[str | None] = mapped_column(String(180))
    role: Mapped[str | None] = mapped_column(String(180))
    photo_id: Mapped[UUID | None] = mapped_column(ForeignKey("media.id"), index=True)
    consent: Mapped[bool] = mapped_column(Boolean, default=False)


class Project(Publishable, Base):
    __tablename__ = "projects"
    __table_args__ = (CheckConstraint("type IN ('client', 'personal', 'security')"),)

    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[str] = mapped_column(String(180))
    type: Mapped[str] = mapped_column(String(20), index=True)
    status: Mapped[str | None] = mapped_column(String(100))
    summary: Mapped[str] = mapped_column(Text)
    scope: Mapped[str] = mapped_column(Text)
    client_id: Mapped[UUID | None] = mapped_column(ForeignKey("clients.id"), index=True)
    role: Mapped[str | None] = mapped_column(String(180))
    start_date: Mapped[CalendarDate | None]
    end_date: Mapped[CalendarDate | None]
    challenge: Mapped[str | None] = mapped_column(Text)
    approach: Mapped[str | None] = mapped_column(Text)
    features: Mapped[list[str]] = mapped_column(JSONB, default=list)
    outcome: Mapped[str | None] = mapped_column(Text)
    links: Mapped[dict] = mapped_column(JSONB, default=dict)
    roadmap: Mapped[list[str]] = mapped_column(JSONB, default=list)
    live_url: Mapped[str | None] = mapped_column(String(2083))
    featured: Mapped[bool] = mapped_column(Boolean, default=False)


class Experience(Publishable, Base):
    __tablename__ = "experience"

    client_id: Mapped[UUID | None] = mapped_column(ForeignKey("clients.id"), index=True)
    project_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("projects.id"), index=True
    )
    role: Mapped[str] = mapped_column(String(180))
    description: Mapped[str] = mapped_column(Text)
    start_date: Mapped[CalendarDate | None]
    end_date: Mapped[CalendarDate | None]


class Skill(Publishable, Base):
    __tablename__ = "skills"
    __table_args__ = (UniqueConstraint("category", "name"),)

    category: Mapped[str] = mapped_column(String(100), index=True)
    name: Mapped[str] = mapped_column(String(100))
    proficiency: Mapped[str | None] = mapped_column(String(100))
    icon: Mapped[str | None] = mapped_column(String(100))


class ProjectMedia(Record, Base):
    __tablename__ = "project_media"
    __table_args__ = (UniqueConstraint("project_id", "media_id"),)

    project_id: Mapped[UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    media_id: Mapped[UUID] = mapped_column(ForeignKey("media.id"), index=True)
    sort_order: Mapped[int] = mapped_column(default=0)


class ProjectSkill(Record, Base):
    __tablename__ = "project_skills"
    __table_args__ = (UniqueConstraint("project_id", "skill_id"),)

    project_id: Mapped[UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    skill_id: Mapped[UUID] = mapped_column(ForeignKey("skills.id"), index=True)


class Achievement(Publishable, Base):
    __tablename__ = "achievements"
    __table_args__ = (CheckConstraint("type IN ('credential', 'milestone')"),)

    title: Mapped[str] = mapped_column(String(180))
    type: Mapped[str] = mapped_column(String(20))
    description: Mapped[str] = mapped_column(Text)
    issuer: Mapped[str | None] = mapped_column(String(180))
    date: Mapped[CalendarDate | None]
    credential_url: Mapped[str | None] = mapped_column(String(2048))
    credential_id: Mapped[str | None] = mapped_column(String(180))
    media_id: Mapped[UUID | None] = mapped_column(ForeignKey("media.id"), index=True)
    status: Mapped[str | None] = mapped_column(String(100))


class Editorial(Publishable):
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[str] = mapped_column(String(180))
    excerpt: Mapped[str] = mapped_column(Text)
    content: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(100), index=True)
    tags: Mapped[list[str]] = mapped_column(JSONB, default=list)
    cover_id: Mapped[UUID | None] = mapped_column(ForeignKey("media.id"), index=True)
    author: Mapped[str] = mapped_column(String(120))
    date: Mapped[CalendarDate | None]


class Article(Editorial, Base):
    __tablename__ = "articles"
    __table_args__ = (
        Index(
            "uq_articles_one_featured_published",
            "featured",
            unique=True,
            postgresql_where=text("featured AND state = 'published'"),
        ),
    )

    blocks: Mapped[list[dict]] = mapped_column(JSONB, default=list)
    destinations: Mapped[list[str]] = mapped_column(JSONB, default=lambda: ["journal"])
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    seo_title: Mapped[str | None] = mapped_column(String(180))
    seo_description: Mapped[str | None] = mapped_column(String(320))


class ArticleMedia(Record, Base):
    __tablename__ = "article_media"
    __table_args__ = (UniqueConstraint("article_id", "media_id"),)

    article_id: Mapped[UUID] = mapped_column(
        ForeignKey("articles.id", ondelete="CASCADE"), index=True
    )
    media_id: Mapped[UUID] = mapped_column(ForeignKey("media.id"), index=True)


class Research(Editorial, Base):
    __tablename__ = "research"

    scope: Mapped[str] = mapped_column(Text)
    methodology: Mapped[str] = mapped_column(Text)
    findings: Mapped[str] = mapped_column(Text)
    remediation: Mapped[str] = mapped_column(Text)
    references: Mapped[list[str]] = mapped_column(JSONB, default=list)
    disclosure: Mapped[str] = mapped_column(String(180))
    authorized: Mapped[bool] = mapped_column(Boolean, default=False)
    sanitized: Mapped[bool] = mapped_column(Boolean, default=False)


class Service(Publishable, Base):
    __tablename__ = "services"

    title: Mapped[str] = mapped_column(String(180))
    description: Mapped[str | None] = mapped_column(Text)
    scope: Mapped[str] = mapped_column(Text)
    deliverables: Mapped[str] = mapped_column(Text)
    cta: Mapped[str | None] = mapped_column(String(100))


class Message(Record, Base):
    __tablename__ = "messages"

    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    subject: Mapped[str] = mapped_column(String(160))
    body: Mapped[str] = mapped_column(Text)
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    archived: Mapped[bool] = mapped_column(Boolean, default=False)


class SiteSettings(Record, Base):
    __tablename__ = "settings"

    brand_asset_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("media.id"), index=True
    )
    seo_title: Mapped[str | None] = mapped_column(String(180))
    seo_description: Mapped[str | None] = mapped_column(String(320))
    social_links: Mapped[dict] = mapped_column(JSONB, default=dict)
    navigation: Mapped[list[str]] = mapped_column(JSONB, default=list)
    theme: Mapped[str] = mapped_column(String(30), default="dark")
    contact_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
