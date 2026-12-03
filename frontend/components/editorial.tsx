import Markdown from "react-markdown";
import { Children, type ReactNode } from "react";

const headingId = (value: ReactNode) => Children.toArray(value).map(item => typeof item === "string" ? item : "").join(" ")
  .toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-");

export function EditorialBody({ body }: { body: string }) {
  const headings = [...body.matchAll(/^##\s+(.+)$/gm)].map(([, label]) => ({ label, id: headingId(label) })).filter(heading => heading.id);
  return <>
    {headings.length >= 3 && <nav className="editorial-contents" aria-label="Article contents"><h2>Contents</h2><ul>{headings.map(({ label, id }, index) => <li key={`${id}-${index}`}><a href={`#${id}`}>{label}</a></li>)}</ul></nav>}
    <div className="prose-copy editorial-copy">
      <Markdown skipHtml components={{
        h2: ({ children }) => <h2 id={headingId(children)}>{children}</h2>,
        img: ({ alt }) => alt ? <span>{alt}</span> : null,
      }}>{body}</Markdown>
    </div>
  </>;
}
