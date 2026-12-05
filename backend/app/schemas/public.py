from datetime import date as CalendarDate
from typing import Literal

from pydantic import BaseModel


class Asset(BaseModel):
    url: str
    alt: str
    caption: str
    width: int | None
    height: int | None
    mime: str
    responsive_widths: list[int]


class Client(BaseModel):
    name: str
    organization: str | None
    role: str | None
    photo: Asset | None


class Profile(BaseModel):
    name: str
    headline: str
    tagline: str
    public_email: str | None
    public_phone: str | None
    professional_summary: str | None
    education: list[str]
    cv: Asset | None
    biography: list[str]
    contact_links: dict[str, str]
    availability: str | None
    biography_photo: Asset | None
    journey_photo: Asset | None
    contact_photo: Asset | None
    portrait: Asset | None
    sort_order: int


class Settings(BaseModel):
    brand_asset: Asset | None = None
    seo_title: str | None = None
    seo_description: str | None = None
    social_links: dict[str, str] = {}
    navigation: list[str] = []
    theme: Literal["dark", "light"] = "dark"
    contact_enabled: bool


class Project(BaseModel):
    slug: str
    title: str
    type: Literal["client", "personal", "security"]
    status: str | None
    summary: str
    scope: str
    role: str | None
    start_date: CalendarDate | None
    end_date: CalendarDate | None
    challenge: str | None
    approach: str | None
    features: list[str]
    outcome: str | None
    links: dict[str, str]
    roadmap: list[str]
    live_url: str | None
    featured: bool
    client: Client | None
    screenshots: list[Asset]
    stack: list[str]
    sort_order: int


class ProjectReference(BaseModel):
    slug: str
    title: str


class Experience(BaseModel):
    role: str
    description: str
    start_date: CalendarDate | None
    end_date: CalendarDate | None
    client: Client | None
    project: ProjectReference | None
    sort_order: int


class Skill(BaseModel):
    category: str
    name: str
    proficiency: str | None
    icon: str | None
    sort_order: int


class Achievement(BaseModel):
    title: str
    type: Literal["credential", "milestone"]
    description: str
    issuer: str | None
    date: CalendarDate | None
    credential_url: str | None
    credential_id: str | None
    certificate: Asset | None
    status: str | None
    sort_order: int


class ArticleBlock(BaseModel):
    kind: Literal[
        "paragraph",
        "heading",
        "subheading",
        "bullets",
        "numbered",
        "code",
        "image",
        "markdown",
    ]
    text: str
    language: str
    image: Asset | None
    caption: str


class Editorial(BaseModel):
    slug: str
    title: str
    excerpt: str
    content: str
    category: str
    tags: list[str]
    author: str
    date: CalendarDate | None
    cover: Asset | None
    sort_order: int


class Article(Editorial):
    blocks: list[ArticleBlock]
    destinations: list[Literal["journal", "engineering", "cybersecurity"]]
    featured: bool
    seo_title: str | None
    seo_description: str | None


class Research(Editorial):
    scope: str
    methodology: str
    findings: str
    remediation: str
    references: list[str]
    disclosure: str


class Service(BaseModel):
    title: str
    description: str | None
    scope: str
    deliverables: str
    cta: str | None
    sort_order: int


class ContactReceipt(BaseModel):
    status: Literal["received"]
