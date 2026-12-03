import "server-only";

import { cache } from "react";
import type {
  Achievement, Article, Experience, Profile, Project, Research, Service, Settings, Skill,
} from "./public-contract";

const origin = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000";

type Collections = {
  achievements: Achievement;
  articles: Article;
  experience: Experience;
  projects: Project;
  research: Research;
  services: Service;
  skills: Skill;
};

type One = Pick<Collections, "articles" | "projects" | "research">;

const get = cache(async <T,>(path: string): Promise<T | null> => {
  const response = await fetch(new URL(`/api/v1/${path}`, origin), {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`RE API response ${response.status} for ${path}`);
  return response.json();
});

export async function getCollection<K extends keyof Collections>(resource: K): Promise<Collections[K][]> {
  let offset: number | null = 0;
  const result: Collections[K][] = [];
  while (offset !== null) {
    const page: { items: Collections[K][]; next_offset: number | null } | null =
      await get(`${resource}?limit=100&offset=${offset}`);
    if (!page) break;
    result.push(...page.items);
    offset = page.next_offset;
  }
  return result;
}

export const getProfile = () => get<Profile>("profile");
export const getSettings = () => get<Settings>("settings");
export const getEntry = <K extends keyof One>(resource: K, slug: string) =>
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 120
    ? get<One[K]>(`${resource}/${encodeURIComponent(slug)}`) : Promise.resolve(null);
