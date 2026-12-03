"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";

const UniverseScene = dynamic(() => import("./universe-scene"), { ssr: false });
const motionEvent = "re-motion-change";

function isReduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    localStorage.getItem("re.motion") === "reduced";
}

export function useReduced() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(isReduced());
    update();
    preference.addEventListener("change", update);
    window.addEventListener(motionEvent, update);
    return () => {
      preference.removeEventListener("change", update);
      window.removeEventListener(motionEvent, update);
    };
  }, []);
  return reduced;
}

export function MotionToggle() {
  const reduced = useReduced();
  return <button className="text-link motion-toggle" type="button" aria-pressed={reduced} onClick={() => {
    localStorage.setItem("re.motion", reduced ? "standard" : "reduced");
    window.dispatchEvent(new Event(motionEvent));
  }}>Reduce motion</button>;
}

const selectors: Record<string, string> = {
  "/": ".section .project-panel",
  "/about": ".chapters li",
  "/engineering": ".skill-grid section, .security-chapter",
  "/cybersecurity": ".method li, .security .project-panel, .scanner-details, .security-chapter, .scanner-roadmap li",
  "/projects": ".project-copy",
  "/experience": ".timeline li",
  "/achievements": ".credential, .milestones li",
  "/services": ".service-list details",
  "/journal": ".journal-list li, .journal .empty",
  "/contact": ".contact-form",
};

export function PublicMotion() {
  const reduced = useReduced();
  const path = usePathname();
  useEffect(() => {
    document.documentElement.dataset.motion = reduced ? "reduced" : "full";
    if (reduced) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;
    const selector = selectors[path] ?? (path.startsWith("/projects/") ? ".case-study .section, .next-project" :
      path.startsWith("/cybersecurity/") ? ".research section" : ".reading .page-heading");
    const targets = Array.from(document.querySelectorAll(selector));
    if (!targets.length) return;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        for (const target of targets) {
          const entrance = path === "/about" ? { x: -14 } :
            path === "/experience" ? { x: 12 } :
            path === "/achievements" ? { scale: 0.985 } :
            path === "/services" ? { y: 8 } :
            path === "/journal" ? { y: 10 } :
            path === "/contact" ? { x: 14 } : { y: 24 };
          gsap.fromTo(target, entrance, {
            x: 0, y: 0, scale: 1, duration: 0.5, delay: path === "/cybersecurity" ? Math.min(targets.indexOf(target) % 3, 2) * 0.06 : 0, ease: "power2.out",
            scrollTrigger: { trigger: target, start: "top 92%", once: true },
          });
        }
      });
      dispose = () => context.revert();
    });
    return () => { cancelled = true; dispose?.(); };
  }, [path, reduced]);
  return null;
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export function Universe({ network = false }: { network?: boolean }) {
  const reduced = useReduced();
  const scene = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (reduced || !scene.current) return;
    const element = scene.current;
    const viewport = window.matchMedia("(min-width: 768px)");
    let intersecting = false;
    function update() {
      setVisible(intersecting && !document.hidden && viewport.matches);
      if (intersecting && viewport.matches) setLoaded(true);
    }
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      update();
    });
    observer.observe(element);
    viewport.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      viewport.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [reduced]);

  return <div className={network ? "network" : "orbit"} aria-hidden="true" ref={scene}>
    {!network && <><div /><div /><div /></>}
    {!reduced && loaded && <div className="universe-render" data-visible={visible}><SceneBoundary><UniverseScene network={network} active={visible} /></SceneBoundary></div>}
  </div>;
}

export function FirstVisitReveal() {
  const reduced = useReduced();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (reduced || sessionStorage.getItem("re.intro")) return;
    const timer = window.setTimeout(() => setShow(false), 850);
    const frame = requestAnimationFrame(() => {
      sessionStorage.setItem("re.intro", "seen");
      setShow(true);
    });
    return () => { window.clearTimeout(timer); cancelAnimationFrame(frame); };
  }, [reduced]);

  if (!show || reduced) return null;
  return <div className="first-visit"><span className="mark" aria-hidden="true">RE<span>.</span></span><button type="button" onClick={() => setShow(false)}>Skip reveal</button></div>;
}

export function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const range = document.documentElement.scrollHeight - innerHeight;
        if (bar.current) bar.current.style.transform = `scaleX(${range > 0 ? Math.max(0, Math.min(1, scrollY / range)) : 0})`;
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <div className="reading-progress" aria-hidden="true" ref={bar} />;
}
