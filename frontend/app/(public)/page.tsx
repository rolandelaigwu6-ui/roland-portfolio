import { AssetImage } from "../../components/asset";
import { isPersonal } from "../../lib/project-categories";
import Link from "next/link";
import { getSettings } from "../../lib/public-api";
import { pageMetadata } from "../../lib/seo";
import { ContactLink, ProjectPanel } from "../../components/public-ui";
import { getCollection, getProfile } from "../../lib/public-api";
import { notFound } from "next/navigation";
import { FirstVisitReveal, Universe } from "../../components/public-motion";
import { ArticleFeature } from "../../components/article-feature";

export async function generateMetadata() {
  const settings = await getSettings();
  return pageMetadata(settings?.seo_title || "Roland Elaigwu", "/", settings?.seo_description || undefined);
}

export default async function Home() {
  const [profile, projects, skills, articles, experience] = await Promise.all([
    getProfile(), getCollection("projects"), getCollection("skills"), getCollection("articles"), getCollection("experience"),
  ]);
  if (!profile) notFound();
  const featuredArticle = articles.find(article => article.featured && article.destinations.includes("journal"))
    ?? articles.find(article => article.destinations.includes("journal"));
  const featuredProjects = projects.filter(project => project.featured).slice(0, 2);
  return (
    <>
      <section className="home-hero">
        <Universe /><FirstVisitReveal />
        <div className="hero-copy"><p className="eyebrow">{profile.headline}</p><h1>{profile.name.split(" ").slice(0, -1).join(" ")}<br />{profile.name.split(" ").at(-1)}<span>.</span></h1><p className="lede">{profile.tagline}</p><div className="actions"><Link className="pill pill--primary" href="/projects">Explore my work</Link><ContactLink>Get in touch</ContactLink></div></div>
      </section>
      {profile.portrait && <section className="wrap section home-portrait">
        <AssetImage asset={profile.portrait} />
        <div><h2 className="section-title">{profile.name}</h2><p>{profile.headline}</p><Link className="text-link" href="/about">About me</Link></div>
      </section>}
      {featuredArticle && <section className="wrap section home-editorial" aria-label="Featured writing">
        <ArticleFeature article={featuredArticle} />
      </section>}
      <section className="wrap section"><p className="eyebrow">Selected work</p><h2 className="section-title">Projects</h2><dl className="portfolio-counts">
        <div><dt>Total projects</dt><dd>{projects.length}</dd></div>
        <div><dt>Personal projects</dt><dd>{projects.filter(isPersonal).length}</dd></div>
        <div><dt>Client projects</dt><dd>{projects.filter(project => project.type === "client").length}</dd></div>
      </dl><div className="exhibition">{featuredProjects.map(project => <ProjectPanel key={project.slug} project={project} />)}</div><Link className="text-link" href="/projects">Explore all projects</Link></section>
      <section className="wrap section disciplines"><Link href="/engineering"><p className="eyebrow">Discipline 01</p><h2>Software<br />Engineering</h2><p>Frontend, backend and the systems that connect them.</p></Link><Link href="/cybersecurity"><p className="eyebrow">Discipline 02</p><h2>Cybersecurity</h2><p>Authorized penetration testing and vulnerability assessment.</p></Link></section>
      <section className="wrap section journey-callout"><h2 className="section-title">From uncertainty<br />to purpose.</h2><div><p>{profile.professional_summary || profile.biography[0]}</p><Link className="text-link" href="/about">Read my story</Link></div></section>
      <section className="wrap section"><h2 className="section-title">Tools I work with</h2><ul className="tags">{skills.slice(0, 12).map(skill => <li key={`${skill.category}-${skill.name}`}>{skill.name}</li>)}</ul><Link className="text-link" href="/engineering">See my engineering toolkit</Link></section>
      {experience.length > 0 && <section className="wrap section home-experience"><div><p className="eyebrow">Learning and practice</p><h2 className="section-title">The work behind the work.</h2></div><ol>{experience.slice(0, 2).map((item, index) => <li key={`${item.role}-${index}`}><p className="eyebrow">{item.project?.title ?? item.client?.name ?? "Professional development"}</p><h3>{item.role}</h3><p>{item.description}</p></li>)}</ol><Link className="text-link" href="/experience">View experience</Link></section>}
      <section className="wrap section closing"><h2 className="section-title">Let’s discuss<br />your project.</h2><ContactLink /></section>
    </>
  );
}
