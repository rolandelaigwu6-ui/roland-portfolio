import { notFound } from "next/navigation";
import { AssetImage } from "../../../../components/asset";
import { EditorialBody } from "../../../../components/editorial";
import { PageTitle } from "../../../../components/public-ui";
import { getEntry } from "../../../../lib/public-api";
import { pageMetadata } from "../../../../lib/seo";
import Link from "next/link";
import { getCollection } from "../../../../lib/public-api";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const entry = await getEntry("research", slug);
  return entry ? pageMetadata(entry.title, `/cybersecurity/${slug}`, entry.excerpt) : { title: "Research not found | RE" };
}

export default async function Research({ params }: Props) {
  const { slug } = await params;
  const entry = await getEntry("research", slug);
  if (!entry) notFound();
  const related = (await getCollection("research")).filter(item => item.slug !== slug && item.category === entry.category).slice(0, 3);
  const sections = [["Scope", entry.scope], ["Methodology", entry.methodology], ["Findings", entry.findings], ["Remediation", entry.remediation], ["Disclosure status", entry.disclosure]];
  return <article className="wrap research"><Link className="text-link" href="/cybersecurity">Back to cybersecurity</Link><PageTitle label="Security research" title={entry.title}>{entry.excerpt}</PageTitle>
    <p className="reading-meta"><span>{entry.author}</span>{entry.date && <time dateTime={entry.date}>{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(`${entry.date}T00:00:00`))}</time>}</p>
    {entry.cover && <AssetImage asset={entry.cover} className="editorial-cover" />}
    <EditorialBody body={entry.content} />
    <div className="prose-copy">{sections.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</div>
    {!!entry.references.length && <section className="research-references"><h2>References and sources</h2><ol>{entry.references.map((url, index) => <li key={`${url}-${index}`}><a href={url} target="_blank" rel="noreferrer">{url}</a></li>)}</ol></section>}
    {!!related.length && <section className="reading-related"><p className="eyebrow">Continue exploring</p><h2>Related research</h2><ul>{related.map(item => <li key={item.slug}><Link className="text-link" href={`/cybersecurity/${item.slug}`}>{item.title}</Link><p>{item.excerpt}</p></li>)}</ul></section>}
  </article>;
}
