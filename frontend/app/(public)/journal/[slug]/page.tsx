import Link from "next/link";
import { notFound } from "next/navigation";
import { AssetImage } from "../../../../components/asset";
import { ArticleBlocks } from "../../../../components/article-blocks";
import { ReadingProgress } from "../../../../components/public-motion";
import { PageTitle } from "../../../../components/public-ui";
import { getCollection, getEntry } from "../../../../lib/public-api";
import { pageMetadata } from "../../../../lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const article = await getEntry("articles", slug);
  return article ? pageMetadata(article.seo_title ?? article.title, `/journal/${slug}`, article.seo_description ?? article.excerpt) : { title: "Article not found | RE" };
}

export default async function Article({ params }: Props) {
  const { slug } = await params;
  const entry = await getEntry("articles", slug);
  if (!entry) notFound();
  const related = (await getCollection("articles")).filter(item => item.slug !== slug && item.category === entry.category).slice(0, 3);
  return <article className="wrap reading"><ReadingProgress /><PageTitle label={entry.category} title={entry.title}>{entry.excerpt}</PageTitle>
    <p>{entry.author}{entry.date && <> · <time dateTime={entry.date}>{entry.date}</time></>}</p>
    {entry.cover && <AssetImage asset={entry.cover} className="editorial-cover" />}
    <ArticleBlocks blocks={entry.blocks} legacy={entry.content} />
    {!!related.length && <section><h2>Related articles</h2><ul>{related.map(item => <li key={item.slug}><Link className="text-link" href={`/journal/${item.slug}`}>{item.title}</Link></li>)}</ul></section>}
  </article>;
}
