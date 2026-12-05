import json
import re
import tomllib
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models import content as m
from app.schemas.content import (
    AchievementInput,
    ArticleInput,
    ProfileInput,
    ProjectInput,
    ServiceInput,
    SkillInput,
)


def approved_articles():
    content_path = Path(__file__).resolve().parents[3] / "CONTENT.md"
    content_source = content_path.read_text(encoding="utf-8")
    article_block = re.search(
        r"## Owner-approved article: The Work Behind the Becoming\s+.*?```toml\s+(.*?)\s+```",
        content_source,
        re.DOTALL,
    )
    if not article_block:
        raise ValueError("The owner-approved article is missing from CONTENT.md")
    return [ArticleInput.model_validate(tomllib.loads(article_block[1]))]


def seed(db: Session):
    path = Path(__file__).resolve().parents[3] / "frontend/lib/seed.json"
    source = json.loads(path.read_text(encoding="utf-8"))
    if db.scalar(select(m.Profile).limit(1)):
        return
    db.add(
        m.Profile(
            **ProfileInput.model_validate(source["profile"]).model_dump(),
            state="published",
        )
    )
    db.add(m.SiteSettings())
    for index, (category, items) in enumerate(source["skills"].items()):
        for position, skill in enumerate(items):
            data = SkillInput(
                category=category, name=skill, sort_order=index * 100 + position
            )
            db.add(m.Skill(**data.model_dump(), state="published"))
    clients = {
        "nelson-alapa-website": m.Client(name="Hon. Dr. Nelson Alapa"),
        "andy-okoh-abounu-portfolio": m.Client(
            name="Andy Okoh Abounu", role="Personal assistant to Hon. Dr. Nelson Alapa"
        ),
    }
    for index, values in enumerate(source["projects"]):
        owner = clients.get(values["slug"])
        if owner:
            db.add(owner)
            db.flush()
        data = ProjectInput.model_validate(values)
        project = m.Project(
            **data.model_dump(
                exclude={"media_ids", "skill_ids", "client_id", "sort_order"}
            ),
            state="published",
            sort_order=index,
            client_id=owner.id if owner else None,
        )
        db.add(project)
        db.flush()
        db.add(
            m.Experience(
                project_id=project.id,
                client_id=project.client_id,
                description=project.summary,
                role="Independent project"
                if project.type != "client"
                else "Web development",
                state="published",
                sort_order=index,
            )
        )
    for key, model, schema in (
        ("achievements", m.Achievement, AchievementInput),
        ("services", m.Service, ServiceInput),
    ):
        for index, values in enumerate(source[key]):
            data = schema.model_validate({**values, "sort_order": index})
            db.add(model(**data.model_dump(), state="published"))
    for article_data in approved_articles():
        values = article_data.model_dump()
        values["date"] = article_data.date or datetime.now(UTC).date()
        db.add(m.Article(**values, state="published"))
    db.commit()


if __name__ == "__main__":
    with Session(create_engine(str(Settings().database_url))) as session:
        seed(session)
