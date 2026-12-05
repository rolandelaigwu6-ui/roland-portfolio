import Link from "next/link";
import type { Article } from "../lib/public-contract";
import { AssetImage } from "./asset";

export function articleReadingMinutes(article: Article) {
  const text = [article.excerpt, article.content, ...article.blocks.map(block => block.text)].join(" ");
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function ArticleCover({ article }: { article: Article }) {
  if (article.cover) return <AssetImage asset={article.cover} className="article-feature__image" />;
  return <div className="article-cover-art" aria-hidden="true">
    <span className="article-cover-art__folio">RE / FIELD NOTES</span>
    <span className="article-cover-art__word">becoming</span>
    <span className="article-cover-art__line" />
    <span className="article-cover-art__issue">{article.category}</span>
  </div>;
}

export function ArticleFeature({ article, label = "Featured article", compact = false }: {
  article: Article; label?: string; compact?: boolean;
}) {
  const minutes = articleReadingMinutes(article);
  return <article className={`article-feature${compact ? " article-feature--compact" : ""}`}>
    <Link className="article-feature__art-link" href={`/journal/${article.slug}`}>
      <ArticleCover article={article} />
      <span className="sr-only">Read the article: {article.title}</span>
    </Link>
    <div className="article-feature__copy">
      <p className="eyebrow">{label} <span aria-hidden="true">/</span> {article.category}</p>
      <h2><Link href={`/journal/${article.slug}`}>{article.title}</Link></h2>
      <p className="article-feature__excerpt">{article.excerpt}</p>
      <p className="article-feature__meta">
        <span>{article.author}</span><span>{minutes} min read</span>
        {article.date && <time dateTime={article.date}>{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(`${article.date}T00:00:00`))}</time>}
      </p>
      <Link className="text-link" href={`/journal/${article.slug}`}>Read the story <span aria-hidden="true">↗</span></Link>
    </div>
  </article>;
}
