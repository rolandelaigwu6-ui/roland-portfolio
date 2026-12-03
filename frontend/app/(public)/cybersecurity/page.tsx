import { ArticleHighlights } from "../../../components/article-highlights";
import Link from "next/link";
import { Universe } from "../../../components/public-motion";
import { PageTitle, ProjectArtwork, ProjectPanel } from "../../../components/public-ui";
import { getCollection } from "../../../lib/public-api";
import { pageMetadata } from "../../../lib/seo";

export const metadata = pageMetadata("Cybersecurity", "/cybersecurity");
export default async function Cybersecurity() {
  const [projects, research, skills, articles] = await Promise.all([
    getCollection("projects"), getCollection("research"), getCollection("skills"), getCollection("articles"),
  ]);
  const scanner = projects.find(project => project.slug === "web-vulnerability-scanner");
  const moreProjects = projects.filter(project => project.type === "security" && project !== scanner);

  return <div className="wrap security">
    <div className="security-hero"><PageTitle label="Discipline 02" title="Cybersecurity">Penetration testing and vulnerability assessment within authorized scope.</PageTitle><Universe network /></div>
    {scanner && <section className="section scanner-showcase" aria-labelledby="scanner-title">
      <div className="scanner-feature">
        <div className="scanner-details">
          <p className="eyebrow">Featured security project</p>
          <h2 className="section-title" id="scanner-title">{scanner.title}</h2>
          <p>{scanner.summary}</p>
          <dl className="scanner-meta">
            <div><dt>Classification</dt><dd>Independent personal project</dd></div>
            {scanner.status && <div><dt>Status</dt><dd>{scanner.status}</dd></div>}
            <div><dt>Discipline</dt><dd>Cybersecurity and software engineering</dd></div>
          </dl>
          <Link className="pill pill--primary" href={`/projects/${scanner.slug}`}>Read the case study</Link>
        </div>
        <div className="scanner-visual">
          <div className="scanner-orbits" aria-hidden="true"><span /><span /><span /></div>
          <p>Illustrative security visualization</p>
        </div>
      </div>
      {scanner.screenshots.length > 0 && <div className="scanner-evidence"><ProjectArtwork project={scanner} /></div>}
    </section>}
    <ArticleHighlights articles={articles.filter(article => article.destinations.includes("cybersecurity"))} />
    {scanner && scanner.roadmap.length > 0 && <section className="section" aria-labelledby="scanner-roadmap">
      <p className="eyebrow">Planned improvements</p>
      <h2 className="section-title" id="scanner-roadmap">Development roadmap</h2>
      <ul className="scanner-roadmap">{scanner.roadmap.map((goal, index) => <li key={index}>{goal}</li>)}</ul>
    </section>}
    <section className="section"><h2 className="section-title">Assessment methodology</h2><ol className="method"><li>Agree on authorization and scope.</li><li>Assess the application within agreed limits.</li><li>Document findings and remediation.</li></ol></section>
    {moreProjects.length > 0 && <section className="section"><h2 className="section-title">More security projects</h2><div className="exhibition">{moreProjects.map(project => <ProjectPanel key={project.slug} project={project} />)}</div></section>}
    <section className="section"><h2 className="section-title">Assessment tools</h2><ul className="tags">{skills.filter(skill => skill.category === "Cybersecurity").map(skill => <li key={skill.name}>{skill.name}</li>)}</ul></section>
    <section className="section"><h2 className="section-title">Research</h2>{research.length ? <ul>{research.map(item => <li key={item.slug}><Link href={`/cybersecurity/${item.slug}`}>{item.title}</Link></li>)}</ul> : <p>No research has been published yet.</p>}<p>I conduct assessments only with authorization and disclose findings responsibly.</p></section>
  </div>;
}
