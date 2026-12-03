"use client";

import { useRef, useState } from "react";
import type { ArticleBlock, Asset } from "../lib/public-contract";
import { ArticleBlocks } from "./article-blocks";

export type DraftBlock = Omit<ArticleBlock, "image"> & { media_id: string | null };
export type ContentOption = { id: string; label: string; asset?: Asset };
const kinds: Record<DraftBlock["kind"], string> = {
  paragraph: "Paragraph", heading: "Heading", subheading: "Subheading", bullets: "Bulleted list",
  numbered: "Numbered list", code: "Code block", image: "Photograph", markdown: "Existing Markdown",
};
const languages = ["text", "python", "javascript", "typescript", "go", "sql", "bash", "json", "html", "css"];

export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const next = [...items];
  [next[index], next[index + direction]] = [next[index + direction], next[index]];
  return next;
}

export function previewBlocks(blocks: DraftBlock[], media: ContentOption[]): ArticleBlock[] {
  return blocks.map(({ media_id, ...block }) => ({
    ...block,
    image: media.find(item => item.id === media_id)?.asset ?? null,
  }));
}

function TextBlock({ block, update }: { block: DraftBlock; update: (value: DraftBlock) => void }) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  function format(before: string, after: string) {
    const input = textarea.current;
    if (!input) return;
    const { selectionStart: start, selectionEnd: end } = input;
    update({ ...block, text: block.text.slice(0, start) + before + block.text.slice(start, end) + after + block.text.slice(end) });
    requestAnimationFrame(() => { input.focus(); input.setSelectionRange(start + before.length, end + before.length); });
  }

  function link() {
    try {
      const value = new URL(url);
      if (!["http:", "https:"].includes(value.protocol) || !textarea.current ||
          textarea.current.selectionStart === textarea.current.selectionEnd) throw new Error();
      format("[", `](<${value.href.replaceAll("<", "%3C").replaceAll(">", "%3E")}>)`);
      setError("");
      setUrl("");
    } catch { setError("Select link text and enter a full HTTP or HTTPS address."); }
  }

  const formatted = block.kind !== "code";
  return <>
    {formatted ? <div className="studio-format">
      <div className="studio-actions" role="group" aria-label="Format selected text">
        <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => format("**", "**")}>Bold</button>
        <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => format("*", "*")}>Italic</button>
        <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => format("++", "++")}>Underline</button>
      </div>
      <label>Link address<input type="url" value={url} onChange={event => setUrl(event.target.value)} /></label>
      <button type="button" onClick={link}>Apply link to selection</button>
      {error && <p role="alert">{error}</p>}
    </div> : <label>Code language<select value={block.language} onChange={event => update({ ...block, language: event.target.value })}>{languages.map(language => <option key={language}>{language}</option>)}</select></label>}
    <label>{block.kind === "code" ? "Code" : "Text"}<textarea ref={textarea} maxLength={20000} rows={block.kind === "heading" || block.kind === "subheading" ? 2 : 5} value={block.text} onChange={event => update({ ...block, text: event.target.value })} /></label>
    {(block.kind === "bullets" || block.kind === "numbered") && <p className="studio-hint">Enter one list item per line.</p>}
  </>;
}

export function ArticleEditor({ blocks, legacy, media, change }: {
  blocks: DraftBlock[]; legacy: string; media: ContentOption[]; change: (blocks: DraftBlock[]) => void;
}) {
  function update(index: number, block: DraftBlock) {
    change(blocks.map((item, position) => position === index ? block : item));
  }

  return <fieldset className="studio-blocks">
    <legend>Article body</legend>
    {!blocks.length && legacy && <button type="button" onClick={() => change([{ kind: "markdown", text: legacy, language: "text", media_id: null, caption: "" }])}>Edit existing article body</button>}
    {blocks.map((block, index) => <section className="studio-article-block" key={index}>
      <div className="studio-actions">
        <label>Block type<select value={block.kind} onChange={event => {
          const kind = event.target.value as DraftBlock["kind"];
          update(index, { ...block, kind, media_id: kind === "image" ? block.media_id : null });
        }}>{Object.entries(kinds).filter(([kind]) => kind !== "markdown" || block.kind === "markdown").map(([kind, label]) =>
          <option key={kind} value={kind}>{label}</option>)}</select></label>
        <button type="button" disabled={index === 0} onClick={() => change(moveItem(blocks, index, -1))}>Move up</button>
        <button type="button" disabled={index === blocks.length - 1} onClick={() => change(moveItem(blocks, index, 1))}>Move down</button>
        <button type="button" onClick={() => change(blocks.filter((_, position) => position !== index))}>Remove block</button>
      </div>
      {block.kind === "image" ? <>
        <label>Photograph<select value={block.media_id ?? ""} onChange={event => update(index, { ...block, media_id: event.target.value || null })}>
          <option value="">Select a library image</option>{media.filter(option => option.asset?.mime.startsWith("image/")).map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select></label>
        <label>Caption<input maxLength={500} value={block.caption} onChange={event => update(index, { ...block, caption: event.target.value })} /></label>
      </> : <TextBlock block={block} update={value => update(index, value)} />}
      {(block.text || block.media_id) && <ArticleBlocks blocks={previewBlocks([block], media)} legacy="" />}
    </section>)}
    <div className="studio-actions">
      <button type="button" disabled={blocks.length >= 60} onClick={() => change([...blocks, { kind: "paragraph", text: "", language: "text", media_id: null, caption: "" }])}>Add block</button>
      <button type="button" disabled={blocks.length >= 60} onClick={() => change([...blocks, { kind: "image", text: "", language: "text", media_id: null, caption: "" }])}>Add photograph</button>
    </div>
  </fieldset>;
}
