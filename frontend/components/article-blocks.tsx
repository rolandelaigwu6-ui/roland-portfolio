import Markdown from "react-markdown";
import type { ArticleBlock } from "../lib/public-contract";
import { AssetImage } from "./asset";
import { EditorialBody } from "./editorial";

type MarkdownNode = {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  data?: { hName: string };
};

function underline() {
  return (tree: MarkdownNode) => {
    function transform(node: MarkdownNode) {
      if (!node.children) return;
      node.children = node.children.flatMap(child => {
        if (child.type !== "text" || !child.value?.includes("++")) {
          transform(child);
          return [child];
        }
        return child.value.split(/(\+\+[^+\n]+\+\+)/g).filter(Boolean).map(part =>
          part.startsWith("++") && part.endsWith("++") && part.length > 4
            ? { type: "emphasis", data: { hName: "u" }, children: [{ type: "text", value: part.slice(2, -2) }] }
            : { type: "text", value: part });
      });
    }
    transform(tree);
  };
}

function Inline({ text }: { text: string }) {
  return <Markdown skipHtml remarkPlugins={[underline]} allowedElements={["p", "strong", "em", "u", "a", "code", "br"]} unwrapDisallowed
    components={{ p: ({ children }) => <span>{children}</span> }}>{text}</Markdown>;
}

const keywords = new Set("as async await break case catch class const continue def else elif except export false finally for from func function if import in let new null None package pass public raise return select SELECT FROM WHERE struct switch throw true try type var void while with yield".split(" "));
const tokens = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|#[^\n]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g;

export function HighlightedCode({ text, language }: { text: string; language: string }) {
  return <figure className="article-code">
    {language !== "text" && <figcaption>{language}</figcaption>}
    <pre><code>{language === "text" ? text : text.split(tokens).map((token, index) => {
      const style = /^["']/.test(token) ? "string" : /^(\/\/|#)/.test(token) ? "comment" :
        /^\d/.test(token) ? "number" : keywords.has(token) ? "keyword" : null;
      return style ? <span key={index} className={`code-${style}`}>{token}</span> : token;
    })}</code></pre>
  </figure>;
}

export function ArticleBlocks({ blocks, legacy }: { blocks: ArticleBlock[]; legacy: string }) {
  if (!blocks.length) return legacy ? <EditorialBody body={legacy} /> : null;
  return <div className="prose-copy editorial-copy article-blocks">
    {blocks.map((block, index) => {
      switch (block.kind) {
        case "heading": return <h2 key={index}><Inline text={block.text} /></h2>;
        case "subheading": return <h3 key={index}><Inline text={block.text} /></h3>;
        case "image": return block.image && <AssetImage key={index} asset={{ ...block.image, caption: block.caption || block.image.caption }} />;
        case "code": return <HighlightedCode key={index} text={block.text} language={block.language} />;
        case "markdown": return <EditorialBody key={index} body={block.text} />;
        case "numbered":
        case "bullets": {
          const List = block.kind === "numbered" ? "ol" : "ul";
          return <List key={index}>{block.text.split("\n").filter(line => line.trim()).map((line, item) => <li key={item}><Inline text={line} /></li>)}</List>;
        }
        default: return <p key={index}><Inline text={block.text} /></p>;
      }
    })}
  </div>;
}
