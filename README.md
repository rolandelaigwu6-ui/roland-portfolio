# RE — Roland Elaigwu

RE is my full-stack personal portfolio platform: a public website and a private Portfolio Studio for managing profile content, projects, experience, articles, media, and contact messages.

## Project overview

I built this as a full-stack application with a separate frontend, API, and relational database.

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy, Alembic
- **Database:** PostgreSQL
- **Interface and motion:** Responsive layouts, GSAP, Motion, and React Three Fiber
- **Operations:** Docker Compose configuration, environment-based settings, database migrations, and documented backup/recovery workflows

## Engineering features

- Public portfolio pages for profile, engineering, cybersecurity, projects, experience, achievements, services, journal, and contact.
- Private administration area for managing portfolio content and media.
- Authentication with multi-factor authentication, session controls, CSRF protections, rate limits, and audit logging.
- Draft and publish workflows that keep unpublished content private.
- Database-backed content and contact-message persistence.
- Responsive behavior, keyboard interaction, reduced-motion support, and accessibility checks.

## Verification and deployment status

The repository's [implementation record](IMPLEMENTATION_STATUS.md) documents the development phases and local verification, including backend tests, frontend linting and type checking, production build checks, browser workflows, and accessibility checks.

**Deployment is not claimed:** production activation remains pending owner approval and verified service credentials. Third-party media hosting also requires its production credentials.

## Documentation

- [Architecture and API contract](ARCHITECTURE.md)
- [Implementation status and verification record](IMPLEMENTATION_STATUS.md)
- [Roadmap and definition of done](ROADMAP.md)
- [Deployment and operations guide](infra/DEPLOYMENT.md)
- [Admin and publishing guide](ADMIN.md)

## Run locally

Requirements are Node.js 24, Python 3.13, uv, and PostgreSQL 18. Compose supplies PostgreSQL if Docker is available. Run from the repository root.

```sh
cp .env.example .env
docker compose up -d --wait db
```

For a native PostgreSQL installation, create a disposable development database and set `DATABASE_URL` to its SQLAlchemy PostgreSQL DSN. To connect through a Unix socket, keep a hostname in the URL and supply the actual directory and port in query parameters. The development URL can have the form `postgresql+psycopg://<role>@localhost/<db>?host=/path/to/socket&port=55432`.

Install and initialize the API in one terminal.

```sh
cd backend
uv sync --locked --python 3.13
uv run alembic upgrade head
uv run python -m app.services.seed
uv run uvicorn app.main:create_app --factory --reload
```

Start Next.js in a second terminal.

```sh
cd frontend
npm ci
npm run dev
```

Open `http://127.0.0.1:3000`. The API readiness endpoint is `http://127.0.0.1:8000/api/v1/health`. If changing hosts or ports, set exact `PUBLIC_ORIGIN` on both services and set `API_INTERNAL_URL` on Next.js. Local environment variables for Next.js can be exported or placed in `frontend/.env.local`.

The optional full-stack Compose profile starts all three services with `docker compose --profile app up --build --wait`. If the database user, password, or database name changes, update both DSNs in `.env`.

### Restart the native setup on this workstation

The workstation setup uses an ignored PostgreSQL cluster and a private `.env` in the repository. From the repository root, start PostgreSQL if it is stopped.

```sh
/usr/lib/postgresql/18/bin/pg_ctl -D .local-dev/postgres status ||
  /usr/lib/postgresql/18/bin/pg_ctl -D .local-dev/postgres -l "$PWD/.local-dev/postgres.log" \
    -o "-k $PWD/.local-dev/socket -p 55432 -c listen_addresses=" start
```

Start the API and frontend in separate terminals from the repository root.

```sh
(cd backend && .venv/bin/uvicorn app.main:create_app --factory --reload)
```

```sh
npm --prefix frontend run dev -- --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000`. Plain `npm run dev` runs from `frontend/`, where the project's `package.json` lives.

## Bootstrap the owner

Generate a unique Fernet key in a trusted terminal and store it in the private `.env` as `MFA_ENCRYPTION_KEY`. The command prints the value so you can store it. Keep it with your private recovery material.

```sh
cd backend
uv run python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())'
uv run python -m app.services.bootstrap
```

Set the key before running the bootstrap command, then restart the API if it was running. With full-stack Compose, use `docker compose --profile app exec api /app/backend/.venv/bin/python -m app.services.bootstrap`. Visit `/admin/login`, add the setup key as a time-based account in your authenticator, and confirm the current code. Save the recovery codes before closing the enrollment view. The [operations guide](infra/DEPLOYMENT.md) covers lost MFA and key rotation.

## Import and approve assets

Originals belong in the private [asset inbox](img/README.md). Open Studio Media and select **Import private inbox files**. Import preserves originals, optimizes supported photographs, keeps new records private, and leaves them unassigned. Choose images in the relevant Studio content editor and explicitly approve their visibility. The built-in container excludes the inbox. To import on a hosted installation, mount the owner-provided folder privately and set `MEDIA_INBOX` to its absolute path.

Use the [Studio publishing workflow](ADMIN.md#owner-publishing-workflow) for article drafts, destination controls, image assignment, and the CV PDF.

## Verify

Run the backend suite against an isolated, migrated, seeded PostgreSQL database.

```sh
cd backend
uv run ruff check .
uv run pytest
```

Run frontend checks from `frontend/`.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

For Chromium end-to-end verification, run the API in `APP_ENV=test` against a disposable migrated and seeded database, with the test site's exact origin and a private test MFA key. From `backend/`, use `uv run python -m app.services.test_owner /tmp/re-test-owner.json` to create a disposable owner. From the repository root, run the browser checks against the test frontend.

```sh
RE_BROWSER_ORIGIN=http://127.0.0.1:53000 \
RE_BROWSER_TEST_CREDENTIAL=/tmp/re-test-owner.json node scripts/browser-e2e.mjs
RE_BROWSER_ORIGIN=http://127.0.0.1:53000 node scripts/browser-qa.mjs
```

The E2E run enrolls the disposable owner and creates short-lived fixtures. Use a fresh disposable owner for each run. The QA run writes screenshots under `artifacts/qa/`. For public contract changes, regenerate the OpenAPI document with `cd backend && uv run python -m app.services.openapi > /tmp/re-openapi.json`, then run `python3 scripts/generate-public-contract.py < /tmp/re-openapi.json` from the repository root.

## Deploy

Follow the [operations guide](infra/DEPLOYMENT.md) for environment variables, HTTPS, production migration, health checks, backups, recovery and rollback. Production activation depends on owner approval and verified service credentials.
