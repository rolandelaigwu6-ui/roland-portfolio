import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { AuthState } from "./admin-api";

export async function requireOwner() {
  const incoming = await headers();
  const base = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";
  const response = await fetch(new URL("/api/v1/admin/auth/me", base), {
    headers: { cookie: incoming.get("cookie") ?? "" },
    cache: "no-store",
  }).catch(() => null);
  if (!response?.ok) redirect("/admin/login");
  const auth: AuthState = await response.json();
  if (auth.stage !== "authenticated") redirect("/admin/login");
  return auth;
}
