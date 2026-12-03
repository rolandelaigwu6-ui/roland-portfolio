import { ArticleHighlights } from "../../../components/article-highlights";
import { pageMetadata } from "../../../lib/seo";
import { PageTitle, ProjectPanel } from "../../../components/public-ui";
import { Architecture } from "../../../components/public-controls";
import { getCollection } from "../../../lib/public-api";

export const metadata = pageMetadata("Engineering", "/engineering");
export default async function Engineering() {
  const [projects, skills, articles] = await Promise.all([getCollection("projects"), getCollection("skills"), getCollection("articles")]);
  const groups = Object.groupBy(skills, skill => skill.category);
  return <div className="wrap engineering"><PageTitle label="Discipline 01" title="Software engineering">Interfaces, APIs and the data behind them.</PageTitle><Architecture /><section className="section"><h2 className="section-title">Engineering toolkit</h2><div className="skill-grid">{Object.entries(groups).filter(([category]) => category !== "Cybersecurity").map(([category, items]) => <section key={category}><h3>{category}</h3><ul className="tags">{items?.map(item => <li key={item.name}>{item.name}</li>)}</ul></section>)}</div></section><section className="section"><h2 className="section-title">Applied engineering</h2><div className="exhibition">{projects.map(project => <ProjectPanel key={project.slug} project={project} />)}</div></section><ArticleHighlights articles={articles.filter(article => article.destinations.includes("engineering"))} /></div>;
}
