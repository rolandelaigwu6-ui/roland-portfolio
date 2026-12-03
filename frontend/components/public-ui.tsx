import Link from "next/link";
import type { ReactNode } from "react";
import type { Project } from "../lib/public-contract";
import { AssetImage } from "./asset";

export function PageTitle({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
  return <header className="page-heading"><p className="eyebrow">{label}</p><h1>{title}</h1>{children && <p className="lede">{children}</p>}</header>;
}

export function ProjectPanel({ project }: { project: Project }) {
  return (
    <article className="project-panel">
      <ProjectArtwork project={project} />
      <div className="project-copy"><p className="eyebrow">{project.type} project{project.status ? ` · ${project.status}` : ""}</p>{project.client?.photo && <AssetImage asset={project.client.photo} className="project-client-photo" />}<h2><Link href={`/projects/${project.slug}`}>{project.title}</Link></h2><p>{project.summary}</p></div>
    </article>
  );
}

export function ProjectArtwork({ project }: { project: Project }) {
  if (project.screenshots[0]) return <AssetImage asset={project.screenshots[0]} className="project-image" />;
  return <div className={`project-art project-art--${project.type}`} aria-hidden="true"><i /><i /><i /></div>;
}

export function ContactLink({ children = "Discuss a project" }: { children?: ReactNode }) {
  return <Link className="pill" href="/contact">{children}</Link>;
}
