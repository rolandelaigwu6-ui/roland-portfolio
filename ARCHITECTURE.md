# Architecture and route contract

Use a monorepo: frontend Next.js App Router + strict TypeScript + Tailwind; backend Python FastAPI + Pydantic + SQLAlchemy 2 + Alembic; PostgreSQL; Cloudinary for production media (local storage adapter for development); Docker Compose for local services. GSAP, Motion, Three.js/R3F, optional Lenis. Choose compatible stable versions and lock dependencies. Vercel is proposed frontend hosting; deploy FastAPI on a compatible container host and PostgreSQL on a managed provider only after owner approves cost. Prefer same-origin /api/v1 proxy to backend; document cookie forwarding, cache and trusted proxy configuration. No secrets in browser bundles. Server-render public content with metadata and explicit revalidation on publish; never cache admin or private responses.

## Repository
```
frontend/ (app/(public), app/admin, components, lib, tests, public)
backend/ (app/api, core, models, schemas, services, repositories, tests, alembic)
img/ (owner asset inbox, private by default)
infra/ (deployment and proxy configuration)
scripts/ (bootstrap, seed, asset import, backup)
compose.yaml
.env.example
AGENTS.md and companion specifications
```

## Route inventory (28 patterns)
Public: `/`, `/about`, `/engineering`, `/cybersecurity`, `/projects`, `/projects/[slug]`, `/experience`, `/achievements`, `/services`, `/journal`, `/journal/[slug]`, `/cybersecurity/[slug]`, `/contact`.
Admin: `/admin/login`, `/admin/dashboard`, `/admin/profile`, `/admin/projects`, `/admin/experience`, `/admin/clients`, `/admin/skills`, `/admin/achievements`, `/admin/articles`, `/admin/research`, `/admin/services`, `/admin/media`, `/admin/messages`, `/admin/settings`, `/admin/security`.
Use modals or nested UI states for create/edit rather than requiring extra route patterns. /admin may redirect. Missing or unpublished public slugs return 404. Unauthenticated admin navigation redirects to login; API returns 401/403. Add accessible 404/error/loading boundaries, sitemap, robots, canonical URLs and Open Graph metadata. Exclude admin and drafts from indexing; robots is not access control.

## Data model
UUID primary keys, UTC timestamps, database constraints and indexed foreign keys. Use migrations, not create_all in production. Content entities have publication state (draft/published/archived), sort order and timestamps where applicable. Unique slugs per resource. Validate links and rich text. Use transactional writes and safe delete semantics.
- admin_users: email unique, password hash, MFA encrypted secret, enabled; sessions: hashed opaque token, user FK, expiry/revocation; recovery codes hashed; audit_logs: actor/action/resource/time/redacted metadata.
- profile: display name, headline, biography chapters, tagline, portrait, biography photo and contact photo media FKs, contact links, availability optional.
- clients: name, organization, role, photo FK, consent/public visibility; projects: client nullable FK, title, slug, type, status, summary, role, dates nullable, challenge, approach, features, outcome nullable, links, validated live URL, featured, publish state; project_media and project_skills join tables.
- experience: project/client optional FK, role, description, dates nullable, order; skills: category, name, optional verified proficiency, icon; achievements: type, issuer, title, date nullable, credential URL/ID nullable, media FK, status.
- articles and research: slug, title, excerpt, sanitized content, category, tags, cover media, publication date; articles add editable homepage feature selection and destinations; research additionally scope, methodology, findings, remediation, source references, disclosure status.
- services: title, description, scope, deliverables, order; media: provider key, MIME, size, dimensions, alt, caption, visibility; messages: name, email, subject, body, read/archive status; settings: approved typed configuration, not secrets.

## API contract
Prefix /api/v1. Public GET profile, projects, projects/{slug}, experience, skills, achievements, articles, articles/{slug}, research, research/{slug}, services, settings (public allowlist only); POST contact. Published records only, pagination/filter/search on collections. Admin auth endpoints login, MFA verify, logout, me, MFA setup/confirm, recovery and password change. Admin CRUD under /admin/{profile,projects,experience,clients,skills,achievements,articles,research,services,media,settings}; list/read/archive messages; dashboard aggregate endpoint; security session list/revoke and audit list. Explicit publish/unpublish actions with validation. Upload endpoint multipart, return media ID; deletion refuses referenced assets unless safely detached. Public media only after approval. Generate OpenAPI and typed frontend client; consistent errors with field validation and request IDs, correct 201/204/400/401/403/404/409/422/429 statuses. No sensitive data in responses. Use pagination limits and stable ordering. Contact writes durable record before success; optional email notification configured separately.

Project ownership totals group independent security records with personal projects. The security classification remains available as a discipline filter. Dashboard ownership totals use published project records, consistent with the homepage.

Owner-managed article blocks are stored as validated JSONB. Embedded image references also have a foreign-key-backed join table to protect used files from deletion. Public pages receive sanitized renderable block data and approved image representations; draft attachments stay behind owner authentication. Destination selection controls article indexes, with canonical details on the existing journal slug route. The profile stores optional education, public contact details, professional summary and a CV media reference. Settings stores the optional approved brand mark. No new frontend routes are required.
