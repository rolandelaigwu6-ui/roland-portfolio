import Link from "next/link";
import { AssetImage } from "../../../components/asset";
import { PageTitle } from "../../../components/public-ui";
import { getCollection, getProfile } from "../../../lib/public-api";
import { pageMetadata } from "../../../lib/seo";

export const metadata = pageMetadata("Experience", "/experience");
export default async function Experience() {
  const [experiences, projects, profile, achievements] = await Promise.all([
    getCollection("experience"), getCollection("projects"), getProfile(), getCollection("achievements"),
  ]);
  const bySlug = new Map(projects.map(project => [project.slug, project]));
  const clientWork = experiences.filter(item => item.project && bySlug.get(item.project.slug)?.type === "client");
  const independent = experiences.filter(item => item.project && bySlug.get(item.project.slug)?.type !== "client");
  const learning = achievements.filter(item => item.type === "milestone");
  function timeline(items: typeof experiences) {
    return <ul className="timeline">{items.map((item, index) => {
      const project = item.project ? bySlug.get(item.project.slug) : undefined;
      const image = item.client?.photo ?? (project?.type === "client" ? project.screenshots[0] : undefined);
      return <li key={`${item.project?.slug ?? item.role}-${index}`}>
      <div><p className="eyebrow">{item.role}</p><h2>{item.project ? <Link href={`/projects/${item.project.slug}`}>{item.project.title}</Link> : item.client?.name ?? item.role}</h2>
      {item.client && item.project && <p>{item.client.name}</p>}{(item.start_date || item.end_date) && <p>{[item.start_date, item.end_date].filter(Boolean).join(" – ")}</p>}<p>{item.description}</p></div>
      {image && <AssetImage asset={image} />}
    </li>;
    })}</ul>;
  }
  return <div className="wrap experience"><div className="experience-intro"><PageTitle label="Experience" title="Practice, learning, and client work.">A record of the projects and structured learning that have shaped my work.</PageTitle>{profile?.portrait && <AssetImage asset={profile.portrait} className="experience-portrait" />}</div>
    {clientWork.length > 0 && <section className="experience-group"><p className="eyebrow">Client engagements</p><h2 className="section-title">Work for clients</h2>{timeline(clientWork)}</section>}
    {independent.length > 0 && <section className="experience-group"><p className="eyebrow">Independent development</p><h2 className="section-title">Personal projects</h2>{timeline(independent)}</section>}
    {(learning.length > 0 || (profile?.education.length ?? 0) > 0) && <section className="experience-group experience-learning"><p className="eyebrow">Structured learning</p><h2 className="section-title">Learning that shaped my practice</h2>
      {profile?.education.length ? <ol className="timeline">{profile.education.map((item, index) => <li key={`education-${index}`}><div><h3>Education</h3><p>{item}</p></div></li>)}</ol> : null}
      {learning.length ? <ol className="timeline">{learning.map((item, index) => <li key={`${item.title}-${index}`}><div><p className="eyebrow">{item.date ?? "Learning milestone"}</p><h3>{item.title}</h3><p>{item.description}</p></div></li>)}</ol> : null}
    </section>}
    {!experiences.length && !learning.length && !(profile?.education.length) && <p className="empty">Professional and learning records will appear here as they are added to the Studio.</p>}
  </div>;
}
