# Private Portfolio Studio

Single owner initially; no public registration. Bootstrap via interactive CLI or secure deployment secret, force MFA enrollment before management access. Admin layout separate from public. All screens support actual persistence, loading, empty/error states, validation, confirmation, unsaved changes warning, keyboard interaction and mobile layout. Use real API aggregates, not decorative fabricated metrics.


| Route | Functional requirements |
|---|---|
| /admin/login | Email/password, MFA challenge, generic errors, rate limiting, secure session; recovery codes. |
| /admin/dashboard | Actual project/client/credential/article counts, unread enquiries, recent changes, quick actions. |
| /admin/profile | Edit headline, biography chapters, portrait, tagline, links, contact and availability; preview. |
| /admin/projects | Search/filter, create/edit/delete/archive, client association, stack, evidence gallery, feature/order, draft/preview/publish. |
| /admin/experience | Manage engagements, roles, dates, responsibilities, linked projects and ordering. |
| /admin/clients | Name/role/company, approved photo, consent/visibility, linked projects; prevent orphaning. |
| /admin/skills | Categories, skills, ordering, optional verified proficiency, project associations. |
| /admin/achievements | Formal credentials vs milestones, issuer, dates, status, optional certificate upload and verification link. |
| /admin/articles | Markdown editor with sanitized preview, slug, cover, tags, draft/publish/archive. |
| /admin/research | Same editorial workflow plus scope, authorization/disclosure metadata, remediation and sensitive-content review. |
| /admin/services | Edit scope, deliverables, ordering, visibility and CTA. |
| /admin/media | Upload, preview, search, alt/caption, visibility, usage references, safe deletion; import owner img assets. |
| /admin/messages | Read enquiries, mark read/unread, archive/delete with confirmation; mailto reply only if no email service configured. |
| /admin/settings | SEO defaults, social links, navigation, theme configuration, contact settings; never expose secrets. |
| /admin/security | Change password, MFA setup/recovery, active sessions/revoke, audit log, logout all sessions. |

Publishing: draft by default for new content; preview only through authenticated request; public queries exclude drafts and archived records. Validate required fields and consent before publish. Revalidate affected pages after writes. Seed known content from CONTENT.md; owner reviews client information before publication. Do not auto-publish client photos. Admin tests must prove each mutation survives reload and is reflected publicly only when published.
