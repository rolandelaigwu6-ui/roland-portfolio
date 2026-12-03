import { pageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/public-ui";
import { getCollection } from "../../../lib/public-api";
import { Certificate } from "../../../components/certificate";

export const metadata = pageMetadata("Achievements", "/achievements");
export default async function Achievements() {
  const achievements = await getCollection("achievements");
  return <div className="wrap achievements"><PageTitle label="Education" title="Achievements" /><section className="credential"><h2>Formal credential</h2>{achievements.filter(item => item.type === "credential").map(item => <div key={item.title}><h3>{item.title}</h3><p>{item.description}</p>{item.date && <time dateTime={item.date}>{item.date}</time>}{item.certificate && <Certificate asset={item.certificate} />}{item.credential_url && <a className="text-link" href={item.credential_url}>Verify credential</a>}</div>)}</section><section className="section"><h2 className="section-title">Learning milestones</h2><ul className="milestones">{achievements.filter(item => item.type === "milestone").map(item => <li key={item.title}><h3>{item.title}</h3><p>{item.description}</p></li>)}</ul></section></div>;
}
