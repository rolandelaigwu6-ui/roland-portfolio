import { pageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/public-ui";
import { getCollection } from "../../../lib/public-api";
import { Certificate } from "../../../components/certificate";

export const metadata = pageMetadata("Achievements", "/achievements");
export default async function Achievements() {
  const achievements = await getCollection("achievements");
  const credentials = achievements.filter(item => item.type === "credential");
  const milestones = achievements.filter(item => item.type === "milestone");
  return <div className="wrap achievements"><PageTitle label="Archive" title="Achievements and learning." />
    <section className="credential"><p className="eyebrow">Verified credentials</p><h2>Formal learning</h2>{credentials.length ? credentials.map(item => <article key={item.title}><h3>{item.title}</h3><p>{item.description}</p>{item.date && <time dateTime={item.date}>{item.date}</time>}{item.certificate && <Certificate asset={item.certificate} />}{item.credential_url && <a className="text-link" href={item.credential_url}>Verify credential</a>}</article>) : <p>No formal credentials have been published.</p>}</section>
    <section className="section"><p className="eyebrow">Progress in practice</p><h2 className="section-title">Learning milestones</h2>{milestones.length ? <ul className="milestones">{milestones.map(item => <li key={item.title}><p className="eyebrow">{item.date ?? "Milestone"}</p><h3>{item.title}</h3><p>{item.description}</p></li>)}</ul> : <p className="empty">Learning milestones will appear here as they are added.</p>}</section></div>;
}
