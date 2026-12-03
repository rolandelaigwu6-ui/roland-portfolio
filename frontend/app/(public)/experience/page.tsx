import Link from "next/link";
import { AssetImage } from "../../../components/asset";
import { PageTitle } from "../../../components/public-ui";
import { getCollection, getProfile } from "../../../lib/public-api";
import { pageMetadata } from "../../../lib/seo";

export const metadata = pageMetadata("Experience", "/experience");
export default async function Experience() {
  const [experiences, projects, profile] = await Promise.all([getCollection("experience"), getCollection("projects"), getProfile()]);
  const bySlug = new Map(projects.map(project => [project.slug, project]));
  return <div className="wrap experience"><div className="experience-intro"><PageTitle label="Professional experience" title="Engagements">Client work and independent projects.</PageTitle>{profile?.portrait && <AssetImage asset={profile.portrait} className="experience-portrait" />}</div>
    <ul className="timeline">{experiences.map((item, index) => {
      const project = item.project ? bySlug.get(item.project.slug) : undefined;
      const image = item.client?.photo ?? (project?.type === "client" ? project.screenshots[0] : undefined);
      return <li key={`${item.project?.slug ?? item.role}-${index}`}>
      <div><p className="eyebrow">{item.role}</p><h2>{item.project ? <Link href={`/projects/${item.project.slug}`}>{item.project.title}</Link> : item.client?.name ?? item.role}</h2>
      {item.client && item.project && <p>{item.client.name}</p>}{(item.start_date || item.end_date) && <p>{[item.start_date, item.end_date].filter(Boolean).join(" – ")}</p>}<p>{item.description}</p></div>
      {image && <AssetImage asset={image} />}
    </li>;
    })}</ul>
  </div>;
}
