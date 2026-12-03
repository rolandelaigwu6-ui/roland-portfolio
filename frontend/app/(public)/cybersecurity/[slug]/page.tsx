import { notFound } from "next/navigation";
import { AssetImage } from "../../../../components/asset";
import { EditorialBody } from "../../../../components/editorial";
import { PageTitle } from "../../../../components/public-ui";
import { getEntry } from "../../../../lib/public-api";
import { pageMetadata } from "../../../../lib/seo";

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
  const sections = [["Scope", entry.scope], ["Methodology", entry.methodology], ["Findings", entry.findings], ["Remediation", entry.remediation], ["Disclosure status", entry.disclosure]];
  return <article className="wrap research"><PageTitle label="Security research" title={entry.title}>{entry.excerpt}</PageTitle>
    <p>{entry.author}{entry.date && <> · <time dateTime={entry.date}>{entry.date}</time></>}</p>
    {entry.cover && <AssetImage asset={entry.cover} className="editorial-cover" />}
    <EditorialBody body={entry.content} />
    <div className="prose-copy">{sections.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</div>
  </article>;
}
