import { BrandMark } from "../../components/brand-mark";
import Link from "next/link";
import type { ReactNode } from "react";
import { Navigation } from "../../components/navigation";
import { MotionToggle, PublicMotion } from "../../components/public-motion";
import { getSettings } from "../../lib/public-api";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const settings = await getSettings();
  const links = Object.entries(settings?.social_links ?? {});
  return <div className="public-shell" data-theme={settings?.theme ?? "dark"}>
    <Navigation order={settings?.navigation ?? []} brand={settings?.brand_asset} /><PublicMotion />
    <main id="main" tabIndex={-1}>{children}</main>
    <footer className="site-footer">
      <Link className="mark" href="/" aria-label="RE home"><BrandMark asset={settings?.brand_asset} /></Link>
      <p>© {new Date().getUTCFullYear()} Roland Elaigwu</p>
      <MotionToggle />
      {links.map(([label, url]) => <a key={label} href={url}>{label}</a>)}
      <Link href="/contact">Contact</Link>
    </footer>
  </div>;
}
