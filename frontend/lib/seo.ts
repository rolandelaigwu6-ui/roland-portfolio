import type { Metadata } from "next";

export const siteOrigin = new URL(process.env.PUBLIC_ORIGIN ?? "http://localhost:3000");
export const publicRoutes = ["/", "/about", "/engineering", "/cybersecurity", "/projects", "/experience",
  "/achievements", "/services", "/journal", "/contact"] as const;

export function pageMetadata(title: string, path: string, description = "Roland Elaigwu | Software Engineer & Cybersecurity Professional"): Metadata {
  const url = new URL(path, siteOrigin);
  const pageTitle = `${title} | RE`;
  return { title: pageTitle, description, alternates: { canonical: url }, openGraph: { title: pageTitle, description, url, type: "website", siteName: "RE" } };
}
