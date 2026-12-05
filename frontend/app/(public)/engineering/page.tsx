import { ArticleHighlights } from "../../../components/article-highlights";
import { pageMetadata } from "../../../lib/seo";
import { PageTitle, ProjectPanel } from "../../../components/public-ui";
import { Architecture } from "../../../components/public-controls";
import { getCollection } from "../../../lib/public-api";

export const metadata = pageMetadata("Engineering", "/engineering");
export default async function Engineering() {
  const [projects, skills, articles] = await Promise.all([getCollection("projects"), getCollection("skills"), getCollection("articles")]);
  const groups = Object.groupBy(skills, skill => skill.category);
  return <div className="wrap engineering"><PageTitle label="Discipline 01" title="Software engineering">Interfaces, APIs and the data behind them.</PageTitle>
    <section className="engineering-practice" aria-labelledby="engineering-practice-title"><p className="eyebrow">A developing practice</p><h2 id="engineering-practice-title">Make unfamiliar problems workable.</h2><ol><li><span>01</span><h3>Break it down</h3><p>Separate a difficult problem into smaller parts.</p></li><li><span>02</span><h3>Look for patterns</h3><p>Understand the relationships before choosing a solution.</p></li><li><span>03</span><h3>Reason and build</h3><p>Work through the logic, then turn it into something testable.</p></li></ol><p className="engineering-practice__note">This approach is still developing through practical work and structured learning.</p></section>
    <Architecture /><section className="section"><p className="eyebrow">Current toolkit</p><h2 className="section-title">Technologies I work with</h2><div className="skill-grid">{Object.entries(groups).filter(([category]) => category !== "Cybersecurity").map(([category, items]) => <section key={category}><h3>{category}</h3><ul className="tags">{items?.map(item => <li key={item.name}>{item.name}</li>)}</ul></section>)}</div></section><section className="section"><p className="eyebrow">Selected work</p><h2 className="section-title">Applied engineering</h2><div className="exhibition">{projects.map(project => <ProjectPanel key={project.slug} project={project} />)}</div></section><ArticleHighlights articles={articles.filter(article => article.destinations.includes("engineering"))} /></div>;
}
