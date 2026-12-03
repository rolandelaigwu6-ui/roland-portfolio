"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { studio, StudioError, type AuthState } from "../lib/admin-api";
import { modules } from "../lib/studio-routes";

const Context = createContext<AuthState | null>(null);

export function useStudio() {
  const auth = useContext(Context);
  if (!auth) throw new Error("Studio authorization is unavailable");
  const router = useRouter();
  const token = auth.csrf_token;
  const request = useCallback(<T,>(path: string, options?: RequestInit) =>
    studio<T>(path, options, token).catch(error => {
      if (error instanceof StudioError && error.status === 401) {
        router.replace("/admin/login");
        router.refresh();
      }
      throw error;
    }), [router, token]);
  return { auth, request };
}

export function StudioShell({ auth, children }: { auth: AuthState; children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const router = useRouter();
  const [error, setError] = useState("");
  const links = [["dashboard", "Dashboard"], ...Object.entries(modules)];
  const navLinks = links.map(([slug, label]) => <Link key={slug} href={`/admin/${slug}`} aria-current={path === `/admin/${slug}` ? "page" : undefined} onClick={() => drawer.current?.close()}>{label}</Link>);

  async function signOut() {
    try {
      await studio("/auth/logout", { method: "POST" }, auth.csrf_token);
      router.replace("/admin/login");
      router.refresh();
    } catch (failure) {
      setError(String(failure));
    }
  }

  return <Context.Provider value={auth}>
    <div className="studio">
      <a className="skip" href="#studio-main">Skip to content</a>
      <aside><Link className="studio-brand" href="/admin/dashboard">RE Studio</Link><nav aria-label="Studio">{navLinks}</nav></aside>
      <div className="studio-workspace">
        <header><button className="studio-menu" type="button" onClick={() => drawer.current?.showModal()}>Menu</button><Link href="/" className="studio-site-link">View portfolio</Link><span>{auth.email}</span><button type="button" onClick={signOut}>Sign out</button></header>
        <dialog className="studio-drawer" ref={drawer} aria-label="Studio navigation"><form method="dialog"><button>Close menu</button></form><nav aria-label="Studio mobile">{navLinks}</nav></dialog>
        <main id="studio-main" tabIndex={-1}>
          {error && <p className="studio-error" role="alert">{error}</p>}
          {children}
        </main>
      </div>
    </div>
  </Context.Provider>;
}
