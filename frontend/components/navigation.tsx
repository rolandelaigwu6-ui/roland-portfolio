"use client";

import { BrandMark } from "./brand-mark";
import type { Asset } from "../lib/public-contract";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

const links = [
  ["/projects", "Work"], ["/about", "About"], ["/engineering", "Engineering"],
  ["/cybersecurity", "Cybersecurity"], ["/experience", "Experience"],
  ["/achievements", "Achievements"], ["/services", "Services"],
  ["/journal", "Journal"], ["/contact", "Contact"],
];

export function Navigation({ order, brand }: { order: string[]; brand?: Asset | null }) {
  const pathname = usePathname();
  const ranked = [...links].sort(([first], [second]) => (order.indexOf(first.slice(1)) + 10) % 10 - (order.indexOf(second.slice(1)) + 10) % 10);
  const menu = useRef<HTMLDialogElement>(null);
  const current = (path: string) => pathname === path || pathname.startsWith(path + "/");

  return (
    <header className="site-header">
      <a className="skip" href="#main">Skip to content</a>
      <Link className="mark" href="/" aria-label="RE home"><BrandMark asset={brand} /></Link>
      <nav className="primary" aria-label="Primary">
        <Link href="/projects" aria-current={current("/projects") ? "page" : undefined}>Work</Link>
        <Link href="/about" aria-current={current("/about") ? "page" : undefined}>About</Link>
        <details>
          <summary>Expertise</summary>
          <div className="dropdown">
            <Link href="/engineering">Engineering</Link>
            <Link href="/cybersecurity">Cybersecurity</Link>
          </div>
        </details>
        <Link href="/contact" aria-current={current("/contact") ? "page" : undefined}>Contact</Link>
      </nav>
      <button className="menu-button" type="button" onClick={() => menu.current?.showModal()}>Menu <span aria-hidden="true">+</span></button>
      <dialog ref={menu} className="menu" aria-label="Site menu">
        <form method="dialog"><button className="menu-button">Close <span aria-hidden="true">×</span></button></form>
        <nav aria-label="All pages">
          {ranked.map(([href, label]) => <Link key={href} href={href} aria-current={current(href) ? "page" : undefined} onClick={() => menu.current?.close()}>{label}</Link>)}
        </nav>
      </dialog>
    </header>
  );
}
