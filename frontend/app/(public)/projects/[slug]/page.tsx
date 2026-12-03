import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectGallery } from "../../../../components/project-gallery";
import { AssetImage } from "../../../../components/asset";
import { PageTitle, ProjectArtwork } from "../../../../components/public-ui";
import { getCollection, getEntry } from "../../../../lib/public-api";
import { pageMetadata } from "../../../../lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const project = await getEntry("projects", slug);
  return project ? pageMetadata(project.title, `/projects/${slug}`, project.summary) : { title: "Project not found | RE" };
}

export default async function CaseStudy({ params }: Props) {
  const { slug } = await params;
  const project = await getEntry("projects", slug);
  if (!project) notFound();
  const projects = await getCollection("projects");
  const index = projects.findIndex(item => item.slug === slug);
  const next = projects.length > 1 ? projects[(index + 1) % projects.length] : null;
  const sections = [["Scope", project.scope], ["Challenge", project.challenge], ["Approach", project.approach], ["Outcome", project.outcome]];
  return <article className="wrap case-study">
    <Link className="text-link" href="/projects">All projects</Link>
    <PageTitle label={`${project.type} project${project.status ? ` · ${project.status}` : ""}`} title={project.title}>{project.summary}</PageTitle>
    <ProjectArtwork project={project} />
    {project.client && <section className="section case-client"><div><h2 className="section-title">Client</h2><p>{project.client.name}</p>{project.client.role && <p>{project.client.role}</p>}{project.client.organization && <p>{project.client.organization}</p>}</div>{project.client.photo && <AssetImage asset={project.client.photo} />}</section>}
    {project.role && <p className="case-meta">Role · {project.role}</p>}
    {(project.start_date || project.end_date) && <p className="case-meta">{[project.start_date, project.end_date].filter(Boolean).join(" – ")}</p>}
    {sections.map(([title, content]) => content && <section key={title} className="section"><h2 className="section-title">{title}</h2><p>{content}</p></section>)}
    {!!project.features.length && <section className="section"><h2 className="section-title">Features</h2><ul>{project.features.map(feature => <li key={feature}>{feature}</li>)}</ul></section>}
    {!!project.stack.length && <section className="section"><h2 className="section-title">Stack</h2><ul className="tags">{project.stack.map(skill => <li key={skill}>{skill}</li>)}</ul></section>}
    {project.screenshots.length > 0 && <section className="section"><h2 className="section-title">Project screenshots</h2><ProjectGallery images={project.screenshots} /></section>}
    {project.live_url && <div className="actions"><a className="pill pill--primary" href={project.live_url}>Visit Live Project</a></div>}
    {!!Object.keys(project.links).length && <ul className="actions">{Object.entries(project.links).map(([label, href]) => <li key={label}><a className="pill" href={href}>{label}</a></li>)}</ul>}
    {next && <nav className="next-project" aria-label="Next project"><p className="eyebrow">Next project</p><Link href={`/projects/${next.slug}`}>{next.title}</Link></nav>}
  </article>;
}
