import { pageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/public-ui";
import { JournalFilter } from "../../../components/public-controls";
import { getCollection } from "../../../lib/public-api";
import { ArticleFeature } from "../../../components/article-feature";

export const metadata = pageMetadata("Journal", "/journal");
export default async function Journal() {
  const articles = await getCollection("articles");
  const published = articles.filter(article => article.destinations.includes("journal"));
  const featured = published.find(article => article.featured) ?? published[0];
  return <div className="wrap journal"><PageTitle label="Writing" title="Journal">Notes on engineering, security, and the work of becoming.</PageTitle>
    {featured && <section className="journal-feature" aria-label="Featured article"><ArticleFeature article={featured} /></section>}
    <section className="journal-archive" aria-labelledby="journal-archive-title"><p className="eyebrow">From the journal</p><h2 className="section-title" id="journal-archive-title">All writing</h2><JournalFilter articles={published.filter(article => article.slug !== featured?.slug)} /></section>
  </div>;
}
