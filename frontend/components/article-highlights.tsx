import Link from "next/link";
import type { Article } from "../lib/public-contract";
import { AssetImage } from "./asset";

export function ArticleHighlights({ articles }: { articles: Article[] }) {
  if (!articles.length) return null;
  return <section className="section" aria-label="Articles">
    <h2 className="section-title">Articles</h2>
    {articles.map(article => <article className="security-chapter" key={article.slug}>
      <div>
        <p className="eyebrow">{article.category}</p>
        <h3><Link href={`/journal/${article.slug}`}>{article.title}</Link></h3>
      </div>
      <div className="security-prose">
        <p>{article.excerpt}</p>
        {article.cover && <AssetImage asset={article.cover} />}
        <Link className="text-link" href={`/journal/${article.slug}`} aria-label={`Read article: ${article.title}`}>Read article</Link>
      </div>
    </article>)}
  </section>;
}
