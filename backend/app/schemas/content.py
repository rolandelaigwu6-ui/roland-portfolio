from datetime import date as CalendarDate
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    HttpUrl,
    StringConstraints,
    field_validator,
    model_validator,
)

Short = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)
]
Body = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)
]
Slug = Annotated[
    str,
    StringConstraints(
        min_length=1, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    ),
]
Links = Annotated[dict[str, HttpUrl], Field(max_length=10)]
Items = Annotated[list[Short], Field(max_length=100)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Ordered(Input):
    sort_order: int = Field(default=0, ge=0, le=10000)


class ProfileInput(Ordered):
    name: Short = Field(max_length=120)
    headline: Short
    tagline: Short
    public_email: EmailStr | None = Field(default=None, max_length=254)
    public_phone: str | None = Field(
        default=None, pattern=r"^\+?[0-9][0-9 .()-]{3,46}$"
    )
    professional_summary: Body | None = None
    education: list[Body] = Field(default_factory=list, max_length=24)
    cv_id: UUID | None = None
    biography: list[Body] = Field(min_length=1, max_length=12)
    contact_links: Links = Field(default_factory=dict)
    availability: Short | None = None
    biography_photo_id: UUID | None = None
    journey_photo_id: UUID | None = None
    contact_photo_id: UUID | None = None
    portrait_id: UUID | None = None


class ClientInput(Ordered):
    name: Short = Field(max_length=160)
    organization: Short | None = None
    role: Short | None = None
    photo_id: UUID | None = None
    consent: bool = False


class ProjectInput(Ordered):
    title: Short
    slug: Slug
    type: Literal["client", "personal", "security"]
    status: Short | None = Field(default=None, max_length=100)
    summary: Body
    scope: Body
    client_id: UUID | None = None
    role: Short | None = None
    start_date: CalendarDate | None = None
    end_date: CalendarDate | None = None
    challenge: Body | None = None
    approach: Body | None = None
    features: Items = Field(default_factory=list)
    outcome: Body | None = None
    links: Links = Field(default_factory=dict)
    roadmap: list[Body] = Field(default_factory=list, max_length=30)
    live_url: HttpUrl | None = None
    featured: bool = False
    media_ids: list[UUID] = Field(default_factory=list, max_length=40)
    skill_ids: list[UUID] = Field(default_factory=list, max_length=40)


class ExperienceInput(Ordered):
    client_id: UUID | None = None
    project_id: UUID | None = None
    role: Short
    description: Body
    start_date: CalendarDate | None = None
    end_date: CalendarDate | None = None


class SkillInput(Ordered):
    category: Short = Field(max_length=100)
    name: Short = Field(max_length=100)
    proficiency: Short | None = Field(default=None, max_length=100)
    icon: Short | None = Field(default=None, max_length=100)


class AchievementInput(Ordered):
    title: Short
    type: Literal["credential", "milestone"]
    description: Body
    issuer: Short | None = None
    date: CalendarDate | None = None
    credential_url: HttpUrl | None = None
    credential_id: Short | None = None
    media_id: UUID | None = None
    status: Short | None = Field(default=None, max_length=100)


MediaCategory = Literal[
    "uncategorized",
    "personal",
    "client",
    "project",
    "article",
    "certificate",
    "brand",
    "cv",
]
Destination = Literal["journal", "engineering", "cybersecurity"]
BlockKind = Literal[
    "paragraph",
    "heading",
    "subheading",
    "bullets",
    "numbered",
    "code",
    "image",
    "markdown",
]
CodeLanguage = Literal[
    "text",
    "python",
    "javascript",
    "typescript",
    "go",
    "sql",
    "bash",
    "json",
    "html",
    "css",
]


class ArticleBlock(Input):
    kind: BlockKind
    text: str = Field(default="", max_length=20000)
    language: CodeLanguage = "text"
    media_id: UUID | None = None
    caption: str = Field(default="", max_length=500)

    @model_validator(mode="after")
    def media_only_in_images(self):
        if self.kind != "image" and self.media_id is not None:
            raise ValueError("Only image blocks can reference library media")
        return self


class EditorialInput(Ordered):
    slug: Slug
    title: Short
    excerpt: Body
    content: Body
    category: Short = Field(max_length=100)
    tags: Items = Field(default_factory=list)
    cover_id: UUID | None = None
    author: Short = Field(max_length=120)
    date: CalendarDate | None = None


class ArticleInput(EditorialInput):
    content: str = Field(default="", max_length=20000)
    blocks: list[ArticleBlock] = Field(default_factory=list, max_length=60)
    destinations: list[Destination] = Field(
        default_factory=lambda: ["journal"], max_length=3
    )
    featured: bool = False
    seo_title: Short | None = None
    seo_description: str | None = Field(default=None, max_length=320)


class ResearchInput(EditorialInput):
    scope: Body
    methodology: Body
    findings: Body
    remediation: Body
    references: list[HttpUrl] = Field(default_factory=list, max_length=50)
    disclosure: Short
    authorized: bool = False
    sanitized: bool = False


class ServiceInput(Ordered):
    title: Short
    description: Body | None = None
    scope: Body
    deliverables: Body
    cta: Short | None = Field(default=None, max_length=100)


class SettingsInput(Input):
    brand_asset_id: UUID | None = None
    seo_title: Short | None = None
    seo_description: str | None = Field(default=None, max_length=320)
    social_links: Links = Field(default_factory=dict)
    navigation: list[
        Literal[
            "projects",
            "about",
            "engineering",
            "cybersecurity",
            "experience",
            "achievements",
            "services",
            "journal",
            "contact",
        ]
    ] = Field(default_factory=list, max_length=9)
    theme: Literal["dark", "light"] = "dark"
    contact_enabled: bool = True


class ContactInput(Input):
    name: Short = Field(max_length=120)
    email: EmailStr = Field(max_length=254)
    subject: Short = Field(max_length=160)
    message: Body = Field(min_length=10, max_length=5000)
    website: str = Field(default="", max_length=255)

    @field_validator("website")
    @classmethod
    def reject_honeypot(cls, value: str) -> str:
        if value:
            raise ValueError("Invalid submission")
        return value
