from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.main import create_app
from app.models.content import Media, Message, Project


def test_public_seed_and_contact():
    app = create_app()
    subject = f"Integration test {uuid4()}"
    with (
        TestClient(app, client=(f"2001:db8:a::{uuid4().hex[:4]}", 12345)) as client,
        Session(app.state.engine) as db,
    ):
        assert client.get("/api/v1/profile").json()["name"] == "Roland Elaigwu"
        assert len(client.get("/api/v1/skills").json()["items"]) == 20
        assert len(client.get("/api/v1/projects?limit=2").json()["items"]) == 2
        assert (
            client.get("/api/v1/projects/web-vulnerability-scanner").status_code == 200
        )
        assert client.get("/api/v1/articles").json()["items"] == []
        data = {
            "name": "Test Enquirer",
            "email": "enquirer@example.com",
            "subject": subject,
            "message": "Local PostgreSQL integration test.",
        }
        assert (
            client.post("/api/v1/contact", json={**data, "website": "spam"}).status_code
            == 422
        )
        assert client.post("/api/v1/contact", json=data).status_code == 201
        result = db.scalar(select(Message).where(Message.subject == subject))
        assert result and result.body == data["message"]
        db.delete(result)
        db.commit()


def test_public_does_not_reveal_drafts_and_private_media():
    app = create_app()
    with (
        TestClient(app, client=(f"2001:db8:a::{uuid4().hex[:4]}", 12345)) as client,
        Session(app.state.engine) as db,
    ):
        project = Project(
            slug=f"private-{uuid4()}",
            title="Verification draft",
            type="personal",
            summary="Test database fixture",
            scope="Verification",
        )
        media = Media(
            provider="local",
            provider_key=f"{uuid4()}.webp",
            mime="image/webp",
            size=10,
            width=5,
            height=5,
        )
        db.add_all([project, media])
        db.commit()
        try:
            assert client.get(f"/api/v1/projects/{project.slug}").status_code == 404
            assert (
                client.get("/api/v1/projects", params={"q": project.title}).json()[
                    "items"
                ]
                == []
            )
            assert client.get(f"/api/v1/media/{media.id}").status_code == 404
        finally:
            db.delete(project)
            db.delete(media)
            db.commit()
