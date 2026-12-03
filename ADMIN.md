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
| /admin/articles | Structured article editor with headings, inline formatting, lists, code, image blocks, captions, cover, tags, SEO overrides and publication destinations. Supports private preview, draft, publish, unpublish, and archive. |
| /admin/research | Same editorial workflow plus scope, authorization/disclosure metadata, remediation and sensitive-content review. |
| /admin/services | Edit scope, deliverables, ordering, visibility and CTA. |
| /admin/media | Upload, preview, search, alt/caption, visibility, usage references, safe deletion; import owner img assets. |
| /admin/messages | Read enquiries, mark read/unread, archive/delete with confirmation; mailto reply only if no email service configured. |
| /admin/settings | SEO defaults, social links, navigation, theme configuration, contact settings; never expose secrets. |
| /admin/security | Change password, MFA setup/recovery, active sessions/revoke, audit log, logout all sessions. |

Publishing: draft by default for new content; preview only through authenticated request; public queries exclude drafts and archived records. Validate required fields and consent before publish. Revalidate affected pages after writes. Seed known content from CONTENT.md; owner reviews client information before publication. Do not auto-publish client photos. Admin tests must prove each mutation survives reload and is reflected publicly only when published.

## Owner publishing workflow

Upload or import in Media and review the file in its private library record. Set its category, alt text and caption, then explicitly approve an image only if it belongs in public content. Select images from the content editor, reorder article blocks and project gallery entries with Move up and Move down, and remove their assignments before deleting a referenced record. File replacement keeps the media record ID and makes the replacement private for fresh review.

Create articles in Articles. Format highlighted text using the toolbar, choose block types for lists and code, and add image blocks with captions. Use Preview and Save draft before publishing. Choose any combination of Technical journal, Engineering and Cybersecurity. Articles appear on those index pages only after publishing, and use the existing journal detail route. Legacy Markdown records retain their text and can be opened as an editable block.

Use Profile for the professional title, summary, public contact information, education, professional links, portraits and CV selection. Use Skills, Experience, Projects and Achievements for the corresponding professional records. Upload the owner-supplied PDF in Media under CV PDFs, select it in Profile and explicitly approve it in Media to make the download public. Select an approved standalone brand mark in Settings when one is supplied.
