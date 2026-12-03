import type { MetadataRoute } from "next";
import { getCollection } from "../lib/public-api";
import { publicRoutes, siteOrigin } from "../lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, articles, research] = await Promise.all([getCollection("projects"), getCollection("articles"), getCollection("research")]);
  const paths = [
    ...publicRoutes,
    ...projects.map(item => `/projects/${item.slug}`),
    ...articles.map(item => `/journal/${item.slug}`),
    ...research.map(item => `/cybersecurity/${item.slug}`),
  ];
  return paths.map(path => ({ url: new URL(path, siteOrigin).href }));
}
