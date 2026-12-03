# Motion and 3D specification

Use GSAP/ScrollTrigger for complex timelines, Motion for UI transitions, React Three Fiber/Three.js for selected scenes, Lenis only if compatible with native scrolling and accessibility. One owner per animated property; clean up timelines, listeners and GPU resources on unmount. No scroll hijacking, forced waiting, blocking intro, autoplay audio or flashing. Use transforms/opacity, lazy-load WebGL, cap DPR (e.g. 1.5), pause offscreen/hidden tabs, fallback to static artwork if WebGL fails. Respect prefers-reduced-motion and provide persistent motion toggle. Content must remain visible without JS animations. Keyboard navigation and focus must work during transitions. Typical microinteractions 150–250ms, entrances 400–800ms; longer ambient motion must be pausable.

| Route | Signature motion |
|---|---|
| / | RE reveal (first visit only, skippable), split-line hero text, slow orbital chrome sculpture with subtle pointer response, scroll-linked depth, featured project reveal. |
| /about | Chapter transitions, portrait mask reveal, timeline line drawing, subdued setback chapter and brighter rediscovery; no fake personal imagery. |
| /engineering | Interactive architecture nodes illuminate along data flow; keyboard-selectable node explanations; skill groups stagger. |
| /cybersecurity | Slowly moving network globe/graph with abstract pulse paths, scanner panel reveal; no simulated live attack claims. |
| /projects | Exhibition image masks and gentle parallax; optional desktop horizontal visual sequence with normal vertical alternative; filters animate layout without losing focus. |
| /projects/[slug] | Shared visual transition where supported, masthead reveal, screenshot gallery and section transitions. |
| /experience | Vertical timeline draws as milestones enter view; client images reveal independently. |
| /achievements | Subtle credential tilt and light sweep; accessible certificate modal; no fabricated documents. |
| /services | Editorial panel transitions, restrained abstract motion, accordion details. |
| /journal | Magazine-like staggered entry, filter transition, no heavy 3D. |
| /journal/[slug] | Reading progress indicator, gentle heading reveal; prioritize uninterrupted reading. |
| /cybersecurity/[slug] | Methodology step reveal and optional explanatory diagram; no distracting effects on findings. |
| /contact | Atmospheric gradient and subtle magnetic visual CTA (never move hit target), accessible form feedback. |

Admin motion: login subtle fade; dashboard metric reveal; profile form feedback; projects/experience/clients/skills/achievements/articles/research/services/media/messages tables use restrained row and drawer transitions; settings/security use simple disclosure and confirmation transitions. No WebGL in admin. All 15 admin routes must remain responsive and usable without motion.

Acceptance: route transitions preserve navigation history and focus; reduced-motion mode removes parallax, smooth scroll, looping 3D and large movement; test mobile and desktop, no console errors or accumulating animation instances. Aim for LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75 in production; report lab measurements separately, never claim field metrics before traffic exists.
