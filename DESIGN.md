# Design system — Digital Architect Universe

Hybrid B+C only: luxury editorial architecture and immersive digital universe. Avoid generic hacker green, matrix rain, stock shields, template bento overload, excessive glassmorphism, repetitive cards and identical hero sections. Design a coherent brand with distinct page compositions. Palette: obsidian #08090D, graphite #181B24, platinum #F5F5F7, violet #7975FF, cosmic blue #437DFF, silver #B9C2D0. Use high contrast for text, violet/blue sparingly. Proposed typography: Space Grotesk for display, Inter for body, monospace for technical metadata; use licensed/self-hosted fonts or system fallback. Large fluid headings, generous whitespace, editorial grid, restrained borders. RE monogram reference in img; final mark pending owner approval. No raster branding board as actual navbar logo. Support light/dark monochrome SVG and favicon once supplied.

Global public shell: accessible RE home link, desktop primary navigation (Work, About, Expertise, Contact), expanded menu exposing all main pages, keyboard focus, active route, footer with social/contact links and copyright. No hidden essential navigation. Mobile menu traps focus and closes on Escape. Use meaningful page titles and clear CTAs. Maintain consistent typography and spacing, not identical layouts. Design at 360, 768, 1024 and 1440px. No horizontal overflow.

## Public route layouts
| Route | Required composition and content |
|---|---|
| / | Cinematic hero with RE mark, interactive abstract chrome orbital sculpture, name and professional identity, tagline, work/contact CTAs; featured real projects, two disciplines, brief journey, skills preview and closing CTA. |
| /about | Editorial portrait, chapter-based biography, emotional transition from NVIT setback to Learn2Earn rediscovery, timeline and current focus; use actual owner photos. |
| /engineering | Interactive system architecture diagram linking frontend, API and database; categorized skills and relevant projects; no false proficiency scores. |
| /cybersecurity | Cosmic network visualization, authorized testing methodology, scanner feature, tools, research index and ethics statement. |
| /projects | Large exhibition panels with real screenshots, filter all/client/personal/security, project status where confirmed, accessible links to details. |
| /projects/[slug] | Case-study masthead, client portrait with consent, scope, challenge, approach, stack, evidence, outcomes only if verified, next project navigation. |
| /experience | Professional timeline and client engagements with photographs, roles, responsibilities, project links; omit unconfirmed dates. |
| /achievements | Credential gallery with NVIT text entry and optional certificate preview; separate educational milestones and ongoing learning. |
| /services | Oversized service typography, distinct panels, scope/deliverables and enquiry CTAs; no invented prices. |
| /journal | Editorial index, category filter/search, published articles only, meaningful empty state. |
| /journal/[slug] | Readable article typography, author/date, table of contents when useful, code blocks, related articles. |
| /cybersecurity/[slug] | Research case study with scope, methodology, findings, remediation and disclosure status; no sensitive details. |
| /contact | Large invitation, real form with name/email/subject/message, privacy notice, approved contact links, clear validation and success/failure states. |

Admin design: compact sidebar, top bar, breadcrumbs, clear forms/tables, keyboard navigation, responsive drawer. Functional density over cinematic effects. Consistent status labels, destructive confirmations, loading/error/empty states. All modules specified in ADMIN.md.

## Asset handling
Create root img/ with profile/, clients/, projects/{nelson-alapa,andy-okoh-abounu,fashion-platform,vulnerability-scanner}/, achievements/, brand/. Accept owner files even if placed directly in img/. Inventory and map them in an asset manifest; never infer identity from appearance or filenames alone when ambiguous. Preserve originals. Import approved assets into managed storage via a documented script or admin upload; do not expose the entire root folder publicly. Optimize derivatives, strip EXIF, use responsive images, alt text, dimensions and lazy loading. Missing images: neutral placeholder or text-only layout, never stock impersonation. See img/README.md.
