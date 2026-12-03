import { pageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/public-ui";
import { JournalFilter } from "../../../components/public-controls";
import { getCollection } from "../../../lib/public-api";

export const metadata = pageMetadata("Journal", "/journal");
export default async function Journal() {
  const articles = await getCollection("articles");
  return <div className="wrap journal"><PageTitle label="Writing" title="Journal">Notes on engineering and security.</PageTitle><JournalFilter articles={articles.filter(article => article.destinations.includes("journal"))} /></div>;
}
