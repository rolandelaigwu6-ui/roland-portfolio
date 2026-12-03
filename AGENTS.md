# RE — mandatory coding agent instructions

Build the complete RE portfolio, a production-grade full-stack application for Roland Elaigwu. Read every specification in this directory before coding. These files are binding; do not substitute a generic template. Inspect the existing repository first, preserve existing user assets and work, and create the root `img/` directory immediately. Never overwrite or delete user photographs. Follow ROADMAP.md in order, implement and test each phase, and continue until all acceptance criteria are met or a genuine blocker is documented. Do not stop after scaffolding or a homepage. Do not claim completion without running checks. Never invent client details, credentials, testimonials, metrics, links, project status or photos. Do not publish private client information without approval.

## Non-negotiable scope
- 13 public and 15 admin route patterns, listed in ARCHITECTURE.md. Dynamic routes generate individual pages from published records. API endpoints and error pages are additional infrastructure, not part of the 28 count.
- Public experience: premium editorial design combined with immersive cosmic 3D; distinct compositions and motion on every route. Admin: separate functional workspace, not a copy of the public site.
- All admin modules must persist real data through FastAPI/PostgreSQL; no mock buttons, fake dashboards, localStorage-only CRUD, hardcoded credentials or fake success messages.
- Implement secure authentication, MFA, authorization, validation, media management, publishing and contact messages as specified. No public registration.
- Use the approved RE identity; the supplied concept is a reference, not a finalized vector. Do not substitute a different logo. Use a temporary text RE mark until the owner supplies the final logo asset.
- Responsive, keyboard-accessible, reduced-motion compatible, performant and SEO-ready. Do not sacrifice usability for animation.
- Keep content editable through admin, with seed data derived only from CONTENT.md. Missing assets must not break layout; show neutral placeholders or omit optional media.
- Use strict TypeScript, typed API contracts, migrations, environment validation, automated tests and documented deployment. Never commit secrets. Do not deploy publicly or incur paid costs without owner approval.

## Working protocol
Create a task checklist mapped to the roadmap and route inventory. Record decisions, dependencies, test commands and actual results in IMPLEMENTATION_STATUS.md. When a dependency or credential is missing, implement the integration with documented configuration and a safe local alternative; explicitly mark what remains unverified. Avoid unnecessary questions; ask only for consequential unresolved choices. Final handoff must include setup, admin bootstrap, asset import, testing, deployment and known limitations.
