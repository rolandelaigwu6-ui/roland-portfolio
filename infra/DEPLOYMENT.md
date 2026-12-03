# Deployment and operations

RE is a server-rendered Next.js frontend, FastAPI service, PostgreSQL database, and private media store. The deployment below requires owner-approved hosting, a domain, and service credentials.

## Configure

| Component | Configuration |
| --- | --- |
| Next.js | Set `API_INTERNAL_URL` to the reachable backend origin at build and runtime. Set `PUBLIC_ORIGIN` to the exact HTTPS portfolio origin. Both variables are server-side. |
| FastAPI | Set `APP_ENV=production`, the same `PUBLIC_ORIGIN`, `DATABASE_URL`, `MFA_ENCRYPTION_KEY`, `MEDIA_PROVIDER=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Store secrets in the deployment platform's secret manager. |
| PostgreSQL | Use a dedicated database and a database owner only for migrations. Use a limited runtime account with table access, with the network restricted to the API and authorized operations hosts. Configure encrypted connections and backups. |
| Media | Use an account configured for authenticated uploads and private downloads. Confirm image delivery, certificate PDF download policy, and client consent before launch. |

Build the backend using `infra/api.Dockerfile` with the repository root as the Docker context. Build Next.js from `frontend/` using `npm ci` and `npm run build`, or use `infra/frontend.Dockerfile` with production build arguments. A Next.js host needs server rendering, the App Router, the proxy, route handlers, and the required upload request size. A self-hosted Node process is suitable if the chosen managed frontend cannot forward the intended uploads.

Use `infra/Caddyfile.example` for a self-hosted public TLS edge. Have the edge route to Next.js. Keep the API address private where possible and trust forwarded addresses only from known proxy hops. The Next.js admin API route forwards the session cookie, Origin and CSRF header. The browser accesses the same public origin for both the UI and API. Keep admin responses, messages, authenticated media and account actions out of edge caches. Keep the ingress body limit aligned with the app and pass approved media redirects. Configure the expected HTTPS domain and monitor the certificate on the selected host.

## Release

1. Take and verify a database backup. Apply `alembic upgrade head` in a release job using the migration role. Seed an empty database with `python -m app.services.seed`.
2. Start FastAPI and check `/api/v1/health`. It performs a real PostgreSQL query. Start Next.js after the backend is ready.
3. Run `python -m app.services.bootstrap` on the API host if no owner exists. Use `/admin/login` to enroll TOTP and store the single-use recovery codes privately.
4. Review published biographies, public links and client consent. Import and approve the selected images through the asset workflow in the repository README.
5. Check production HTTPS, public pages, sitemap, anonymous redirects, the Secure session cookie, MFA, publication, uploads and contact intake. Run a small public enquiry and remove it from the Studio after confirmation.

## Backups and rollback

Set PostgreSQL connection parameters via the environment or a private password file. Use `scripts/backup-db.sh /secure/path/re-YYYY-MM-DD.dump` to create a new custom-format dump. Back up media separately using the provider's authenticated asset export and retention system. Keep both exports and the MFA key in private encrypted backups. Keep inbox originals and the private import report outside the deployed web root.

Rehearse `pg_restore --exit-on-error --no-owner --no-acl --dbname=<new-isolated-db> <dump>` into a clean isolated database. Verify the Alembic revision, record counts, references to stored files and private-media enforcement before turning traffic back on. Run Alembic checks with the current release and a copy of the data. If an application release fails, roll back the application image after confirming schema compatibility. For incompatible schema changes, rehearse restoration into a new database and switch the connection after verification.

Delete or archive enquiries in Studio based on the approved retention period. Restrict access to backups and configure their expiration according to that policy. Review session and audit tables when investigating unexpected access. Remove expired rate buckets and sessions through a controlled maintenance job after confirming operational retention requirements.

## Owner recovery and key rotation

Use a stored single-use recovery code at the MFA prompt if your authenticator is temporarily unavailable. From a fresh session, the Security module can rotate recovery codes and revoke sessions. If neither authenticator nor recovery codes are available, run `python -m app.services.recovery` from a trusted API deployment shell. It resets the password, revokes sessions and codes, and requires authenticator enrollment at the next login. Protect shell and database access as break-glass credentials.

To rotate the Fernet key, take a protected backup, stop public traffic to Studio, run the owner recovery command, replace `MFA_ENCRYPTION_KEY` in the secret store, restart the API, and enroll a new authenticator. Rotate database and Cloudinary credentials through their respective providers and verify connections after restarting affected services.

## Verification limits

The local production artifact, native PostgreSQL restore, and local media adapter were tested. Hosted TLS, container images, and live Cloudinary require the selected deployment environment. No provider or production credentials have been configured. Studio uses a mailto reply link and durable PostgreSQL intake. Configure an email notification service separately if the owner requests notifications.
