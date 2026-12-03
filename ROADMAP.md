# Implementation roadmap and definition of done

1. Inspect repository; create img inbox and structure, lock dependencies, environment example, Compose, lint/type/test commands. Document assumptions. Gate: frontend and backend start locally, database healthy.
2. Implement design tokens, accessible navigation, all 13 public route layouts, real content seed contract and honest empty states. Gate: route inventory and responsive checks; no generic template or broken navigation.
3. Implement route-specific motion and 3D per ANIMATIONS.md. Gate: reduced-motion, mobile fallback, keyboard, no console errors; capture actual screenshots.
4. Build PostgreSQL models/migrations, FastAPI public/admin API contracts, seed and storage adapters. Gate: migrations from empty DB, public read and contact integration tests.
5. Implement authentication, MFA, CSRF, authorization, rate limits, headers and audit. Gate: negative security tests before exposing admin CRUD.
6. Build all 15 admin routes with functional CRUD, uploads, publication, messages and security settings. Gate: real persistence and validation for every module.
7. Integrate frontend/backend, typed client, revalidation, preview and error states. Gate: end-to-end owner login/MFA, create draft project, upload approved image, publish, view public case study, edit, unpublish, verify 404; submit contact and read in admin.
8. Import owner images when supplied, preserve originals, map assets, approve visibility, populate real screenshots and certificate. Gate: no invented content; missing assets documented, not blockers for local build.
9. Run lint, typecheck, production build, pytest, browser E2E, accessibility audit, responsive visual review, dependency/secret scans, backup/restore and performance measurements. Test all 28 patterns including dynamic sample records in test DB; no fake production articles. Fix failures or report blockers with reproduction.
10. Document deployment, HTTPS, secrets, DB migration, media configuration, owner bootstrap, backups, rollback and health checks. Deploy only with approval and credentials. Gate: production smoke test if deployed; otherwise explicitly mark deployment pending.

## Final acceptance
All 28 route patterns implemented; public/admin layouts distinct; every visible control works; real DB persistence; no mock APIs in production; no placeholder links or false metrics; accessible and responsive; missing content handled; all test outcomes recorded. Provide screenshots for representative desktop/mobile pages, route checklist, commands, architecture decisions, outstanding issues and owner handoff. Do not declare production readiness if critical security or functionality checks fail.
