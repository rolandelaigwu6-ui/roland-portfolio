from io import BytesIO
from uuid import uuid4

import pyotp
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session

from app.core.security import PASSWORDS
from app.main import create_app
from app.models.content import Message
from app.models.security import AdminUser

BASE = "/api/v1/admin"
ORIGIN = {"Origin": "http://127.0.0.1:3000"}


def owner_client(app, client, db):
    email = f"studio-{uuid4().hex}@example.com"
    password = uuid4().hex
    owner = AdminUser(email=email, password_hash=PASSWORDS.hash(password))
    db.add(owner)
    db.commit()
    login = client.post(
        BASE + "/auth/login",
        json={"email": email, "password": password},
        headers=ORIGIN,
    )
    assert login.status_code == 200, login.text
    challenge = {**ORIGIN, "X-CSRF-Token": login.json()["csrf_token"]}
    setup = client.post(BASE + "/auth/mfa/setup", headers=challenge).json()
    confirm = client.post(
        BASE + "/auth/mfa/confirm",
        headers=challenge,
        json={"code": pyotp.TOTP(setup["secret"]).now()},
    )
    assert confirm.status_code == 200, confirm.text
    return {**ORIGIN, "X-CSRF-Token": confirm.json()["csrf_token"]}, owner


def test_authenticated_admin_modules(monkeypatch, tmp_path):
    monkeypatch.setenv("MFA_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("MEDIA_ROOT", str(tmp_path))
    app = create_app()
    marker = uuid4().hex
    with (
        TestClient(app, client=("2001:db8:1234::" + marker[:4], 12345)) as client,
        Session(app.state.engine) as db,
    ):
        for resource in (
            "dashboard",
            "profile",
            "projects",
            "experience",
            "clients",
            "skills",
            "achievements",
            "articles",
            "research",
            "services",
            "media",
            "messages",
            "settings",
            "security/audit",
        ):
            assert client.get(f"{BASE}/{resource}").status_code == 401
        headers, owner = owner_client(app, client, db)

        def write(path, method="POST", data=None):
            return client.request(method, BASE + path, json=data, headers=headers)

        def fetch(path):
            return client.get(BASE + path)

        assert fetch("/dashboard").status_code == 200
        assert write("/projects", data={"title": "Unvalidated"}).status_code == 422
        assert (
            write(
                "/projects",
                data={
                    "title": "Invalid",
                    "slug": "contains spaces",
                    "type": "personal",
                    "summary": "Test",
                    "scope": "Example",
                },
            ).status_code
            == 422
        )
        invalid_file = client.post(
            BASE + "/media/upload",
            files={"file": ("test.png", b"incorrect format", "image/png")},
            headers=headers,
        )
        assert invalid_file.status_code == 422
        invalid_type = client.post(
            BASE + "/media/upload",
            files={"file": ("test.svg", b"<svg/>", "image/svg+xml")},
            headers=headers,
        )
        assert invalid_type.status_code == 422
        oversized = client.post(
            BASE + "/media/upload",
            files={"file": ("oversized.png", b"x" * (11 * 1024 * 1024), "image/png")},
            headers=headers,
        )
        assert oversized.status_code == 413
        result = write(
            "/projects",
            data={
                "title": "Invalid URL",
                "slug": "invalid-url",
                "type": "personal",
                "summary": "Fixture",
                "scope": "Test",
                "links": {"Repository": "ftp://example.com/file"},
            },
        )
        assert result.status_code == 422
        assert client.get("/api/v1/projects", params={"q": "O'Neil"}).status_code == 200
        buffer = BytesIO()
        Image.new("RGB", (16, 10), (22, 30, 50)).save(buffer, "PNG")
        upload = client.post(
            BASE + "/media/upload",
            files={"file": ("test.png", buffer.getvalue(), "image/png")},
            headers=headers,
        )
        assert upload.status_code == 201, upload.text
        media_id = upload.json()["id"]
        assert upload.json()["mime"] == "image/webp"
        assert fetch(f"/media/{media_id}/file").status_code == 200
        assert client.get(f"/api/v1/media/{media_id}").status_code == 404
        assert (
            write(
                f"/media/{media_id}",
                "PUT",
                {"alt": "", "caption": "", "approved": True},
            ).status_code
            == 422
        )
        assert (
            write(
                f"/media/{media_id}",
                "PUT",
                {
                    "alt": "Generated test swatch",
                    "caption": "Local fixture",
                    "approved": True,
                },
            ).status_code
            == 200
        )
        assert client.get(f"/api/v1/media/{media_id}").status_code == 404

        created = []
        singleton = []
        try:
            for resource in ("profile", "settings"):
                original = fetch(f"/{resource}").json()["items"][0]
                fields = fetch(f"/{resource}/schema").json()["properties"]
                data = {key: original.get(key) for key in fields}
                path = f"/{resource}/{original['id']}"
                singleton.append((path, data))
                changed = (
                    {**data, "tagline": f"Test {marker}"}
                    if resource == "profile"
                    else {**data, "seo_title": f"Test {marker}"}
                )
                assert write(path, "PUT", data=changed).status_code == 200
                assert fetch(path).json() == {**fetch(path).json(), **changed}

            def create(resource, data):
                result = write(f"/{resource}", data=data)
                assert result.status_code == 201, result.text
                item = result.json()
                path = f"/{resource}/{item['id']}"
                created.append(path)
                assert fetch(path).json()["state"] == "draft"
                assert fetch(path + "/preview").status_code == 200
                return path, item["id"]

            customer, client_id = create(
                "clients", {"name": "Local approval check", "consent": False}
            )
            assert write(customer + "/publish").status_code == 422
            assert (
                write(
                    customer, "PUT", {"name": "Local approval check", "consent": True}
                ).status_code
                == 200
            )
            assert write(customer + "/publish").status_code == 200
            skill, skill_id = create("skills", {"category": "Fixture", "name": marker})
            assert write(skill + "/publish").status_code == 200
            project_data = {
                "slug": f"test-{marker}",
                "title": "Local project fixture",
                "type": "client",
                "summary": "Verification project",
                "scope": "Local testing",
                "client_id": client_id,
                "skill_ids": [skill_id],
                "media_ids": [media_id],
            }
            project, project_id = create("projects", project_data)
            public = f"/api/v1/projects/{project_data['slug']}"
            assert client.get(public).status_code == 404
            assert write(project + "/publish").status_code == 200
            assert (
                client.get(public).json()["screenshots"][0]["alt"]
                == "Generated test swatch"
            )
            assert client.get(f"/api/v1/media/{media_id}").status_code == 200
            assert write(f"/media/{media_id}", "DELETE").status_code == 409
            assert write(customer, "DELETE").status_code == 409
            assert (
                write(
                    project,
                    "PUT",
                    {
                        **project_data,
                        "title": "Edited local project",
                        "live_url": "https://example.com/fashion",
                    },
                ).status_code
                == 200
            )
            assert fetch(project).json()["title"] == "Edited local project"
            assert fetch(project).json()["live_url"] == "https://example.com/fashion"
            assert (
                client.get(public).json()["live_url"] == "https://example.com/fashion"
            )
            assert (
                write(
                    project, "PUT", {**project_data, "live_url": "ftp://example.com"}
                ).status_code
                == 422
            )
            assert write(project + "/unpublish").status_code == 200
            assert client.get(public).status_code == 404
            assert client.get(f"/api/v1/media/{media_id}").status_code == 404

            editorial = {
                "slug": f"test-{marker}",
                "title": "Local editorial fixture",
                "excerpt": "Verification",
                "content": "Content for local **verification**.",
                "category": "Fixture",
                "author": "Test",
            }
            records = {
                "experience": {
                    "role": "Fixture role",
                    "description": "Local verification",
                    "project_id": project_id,
                },
                "achievements": {
                    "title": "Fixture milestone",
                    "type": "milestone",
                    "description": "Local verification",
                },
                "articles": editorial,
                "research": {
                    **editorial,
                    "scope": "Local",
                    "methodology": "Review",
                    "findings": "None",
                    "remediation": "None applicable",
                    "disclosure": "Local fixture",
                    "authorized": True,
                    "sanitized": True,
                },
                "services": {
                    "title": "Fixture service",
                    "scope": "Local",
                    "deliverables": "Verification only",
                },
            }
            for resource, data in records.items():
                path, _ = create(resource, data)
                assert write(path + "/publish").status_code == 200
                assert fetch(path).json()["state"] == "published"
                assert write(path + "/archive").status_code == 200
                assert fetch(path).json()["state"] == "archived"

            message = Message(
                name="Test sender",
                email="sender@example.com",
                subject=marker,
                body="Local test message",
            )
            db.add(message)
            db.commit()
            path = f"/messages/{message.id}"
            assert fetch(path).json()["read"] is False
            assert (
                write(path, "PUT", {"read": True, "archived": True}).status_code == 200
            )
            assert fetch(path).json()["archived"] is True
            assert write(path, "DELETE").status_code == 204
            assert fetch(path).status_code == 404
        finally:
            for path in reversed(created):
                assert write(path, "DELETE").status_code == 204
            for path, data in singleton:
                assert write(path, "PUT", data).status_code == 200
            assert write(f"/media/{media_id}", "DELETE").status_code == 204
            db.delete(owner)
            db.commit()


def test_owner_article_media_and_cv_workflow(monkeypatch, tmp_path):
    monkeypatch.setenv("MFA_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("MEDIA_ROOT", str(tmp_path / "storage"))
    inbox = tmp_path / "inbox"
    folder = inbox / "articles"
    folder.mkdir(parents=True)
    Image.new("RGB", (48, 32), "blue").save(folder / "fixture.png")
    monkeypatch.setenv("MEDIA_INBOX", str(inbox))
    app = create_app()
    with (
        TestClient(app, client=("192.0.2.65", 12345)) as client,
        Session(app.state.engine) as db,
    ):
        assert client.post(BASE + "/media/import").status_code == 401
        headers, owner = owner_client(app, client, db)
        imported = client.post(BASE + "/media/import", headers=headers)
        assert imported.json()["imported"] == 1, imported.text
        assert (
            client.post(BASE + "/media/import", headers=headers).json()["skipped"] == 1
        )
        media = client.get(BASE + "/media?category=article").json()["items"][0]
        media_id = media["id"]
        media_path = f"/media/{media_id}"
        assert not media["approved"] and not media["usage"]
        assert client.get(BASE + media_path + "/file").status_code == 200
        assert client.get("/api/v1" + media_path).status_code == 404

        slug = f"editor-{uuid4().hex}"
        body = {
            "slug": slug,
            "title": "Editorial verification fixture",
            "excerpt": "Local test",
            "category": "Verification",
            "author": "Local test",
            "featured": False,
            "seo_title": "Search title",
            "seo_description": "Search description",
            "destinations": ["engineering", "cybersecurity"],
            "blocks": [
                {"kind": "heading", "text": "Fixture"},
                {"kind": "paragraph", "text": "Safe **bold** and ++underline++."},
                {
                    "kind": "code",
                    "text": "const fixture = 1;",
                    "language": "javascript",
                },
                {
                    "kind": "image",
                    "media_id": media_id,
                    "caption": "Uploaded test image",
                },
            ],
        }
        created = client.post(BASE + "/articles", headers=headers, json=body)
        assert created.status_code == 201, created.text
        path = BASE + "/articles/" + created.json()["id"]
        public = f"/api/v1/articles/{slug}"
        assert created.json()["state"] == "draft"
        assert client.get(public).status_code == 404
        assert client.get(path + "/preview").status_code == 200
        assert client.post(path + "/publish", headers=headers).status_code == 422
        approve = {
            "approved": True,
            "alt": "Blue fixture",
            "caption": "",
            "category": "article",
        }
        assert (
            client.put(BASE + media_path, headers=headers, json=approve).status_code
            == 200
        )
        assert client.get("/api/v1" + media_path).status_code == 404
        publish = client.post(path + "/publish", headers=headers)
        assert publish.status_code == 200, publish.text
        published = client.get(public).json()
        assert published["destinations"] == ["engineering", "cybersecurity"]
        assert published["featured"] is False
        assert published["seo_title"] == "Search title"
        assert published["blocks"][-1]["caption"] == "Uploaded test image"
        assert published["blocks"][-1]["image"]["alt"] == "Blue fixture"
        assert "media_id" not in published["blocks"][-1]
        assert client.get("/api/v1" + media_path).status_code == 200
        assert client.delete(BASE + media_path, headers=headers).status_code == 409

        featured = client.post(
            BASE + "/articles",
            headers=headers,
            json={
                "slug": f"feature-conflict-{uuid4().hex}",
                "title": "Second homepage feature",
                "excerpt": "An isolated feature validation fixture.",
                "content": "Content for a temporary validation fixture.",
                "category": "Verification",
                "author": "Local test",
                "destinations": ["journal"],
                "featured": True,
            },
        )
        assert featured.status_code == 201, featured.text
        featured_path = BASE + "/articles/" + featured.json()["id"]
        assert (
            client.post(featured_path + "/publish", headers=headers).status_code == 409
        )
        assert client.delete(featured_path, headers=headers).status_code == 204

        swapped = BytesIO()
        Image.new("RGB", (64, 48), "violet").save(swapped, "PNG")
        replacement = client.post(
            BASE + media_path + "/replace",
            headers=headers,
            files={"file": ("new.png", swapped.getvalue(), "image/png")},
        )
        assert replacement.status_code == 200, replacement.text
        assert replacement.json()["width"] == 64
        assert not replacement.json()["approved"]
        assert client.get("/api/v1" + media_path).status_code == 404
        assert client.post(path + "/unpublish", headers=headers).status_code == 200
        assert client.get(public).status_code == 404
        assert client.delete(path, headers=headers).status_code == 204

        cv = client.post(
            BASE + "/media/upload",
            headers=headers,
            data={"category": "cv"},
            files={"file": ("test.pdf", b"%PDF-1.4\n%%EOF\n", "application/pdf")},
        )
        assert cv.status_code == 201, cv.text
        cv_id = cv.json()["id"]
        profile = client.get(BASE + "/profile").json()["items"][0]
        profile_path = BASE + "/profile/" + profile["id"]
        fields = client.get(BASE + "/profile/schema").json()["properties"]
        original = {key: value for key, value in profile.items() if key in fields}
        payload = {
            **original,
            "cv_id": cv_id,
            "professional_summary": "Professional summary fixture",
            "education": ["Education fixture"],
            "public_email": "editor-fixture@example.com",
            "public_phone": "+1 555 123 4567",
        }
        assert (
            client.put(profile_path, headers=headers, json=payload).status_code == 200
        )
        assert client.get("/api/v1/profile").json()["cv"] is None
        cv_path = f"/media/{cv_id}"
        assert (
            client.put(
                BASE + cv_path,
                headers=headers,
                json={"approved": True, "caption": "", "alt": "", "category": "cv"},
            ).status_code
            == 200
        )
        assert (
            client.get("/api/v1/profile").json()["professional_summary"]
            == payload["professional_summary"]
        )
        assert client.get("/api/v1/profile").json()["education"] == payload["education"]
        assert (
            client.get("/api/v1/profile").json()["public_email"]
            == payload["public_email"]
        )
        assert (
            client.get("/api/v1/profile").json()["public_phone"]
            == payload["public_phone"]
        )
        download = client.get("/api/v1" + cv_path)
        assert download.status_code == 200
        assert download.headers["content-disposition"].startswith("attachment")
        assert (
            client.put(profile_path, headers=headers, json=original).status_code == 200
        )
        assert client.delete(BASE + cv_path, headers=headers).status_code == 204
        assert (
            client.put(
                BASE + media_path,
                headers=headers,
                json={**approve, "category": "brand"},
            ).status_code
            == 200
        )
        settings = client.get(BASE + "/settings").json()["items"][0]
        settings_path = BASE + "/settings/" + settings["id"]
        field_names = client.get(BASE + "/settings/schema").json()["properties"]
        initial_settings = {
            key: value for key, value in settings.items() if key in field_names
        }
        assert (
            client.put(
                settings_path,
                headers=headers,
                json={**initial_settings, "brand_asset_id": media_id},
            ).status_code
            == 200
        )
        assert (
            client.get("/api/v1/settings").json()["brand_asset"]["alt"]
            == "Blue fixture"
        )
        assert client.get("/api/v1" + media_path).status_code == 200
        assert (
            client.put(
                settings_path, headers=headers, json=initial_settings
            ).status_code
            == 200
        )
        assert client.get("/api/v1" + media_path).status_code == 404
        assert client.delete(BASE + media_path, headers=headers).status_code == 204
        db.delete(owner)
        db.commit()
