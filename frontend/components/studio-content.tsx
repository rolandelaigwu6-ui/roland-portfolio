"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Markdown from "react-markdown";
import { ArticleEditor, moveItem, previewBlocks, type ContentOption, type DraftBlock } from "./studio-article-editor";
import { ArticleBlocks } from "./article-blocks";
import { AssetImage } from "./asset";
import type { Asset } from "../lib/public-contract";
import { useStudio } from "./studio-shell";
import type { Page } from "../lib/admin-api";
import { modules, type ModuleName } from "../lib/studio-routes";

type FieldValue = string | number | boolean | string[] | DraftBlock[] | Record<string, string> | null;
type ContentRecord = Record<string, FieldValue> & { id: string; state?: string };
type FieldDefinition = { type?: string; format?: string; enum?: string[]; maxLength?: number; minLength?: number; minimum?: number; maximum?: number; default?: FieldValue; anyOf?: FieldDefinition[] };
type Schema = { properties: Record<string, FieldDefinition>; required?: string[] };
type Option = ContentOption;

const references: Record<string, string> = {
  brand_asset_id: "media", cv_id: "media", contact_photo_id: "media", biography_photo_id: "media", journey_photo_id: "media", portrait_id: "media", photo_id: "media", media_id: "media", cover_id: "media",
  media_ids: "media", skill_ids: "skills", client_id: "clients", project_id: "projects",
};
const multiParagraph = new Set(["professional_summary", "summary", "description", "scope", "deliverables", "challenge", "approach", "outcome", "content", "excerpt", "findings", "methodology", "remediation"]);
const titleOf = (item: ContentRecord) => String(item.title ?? item.name ?? item.role ?? item.seo_title ?? "Site configuration");
const labelOf = (key: string) => ({ brand_asset_id: "Brand mark", cv_id: "Downloadable CV PDF", headline: "Professional title", professional_summary: "Professional summary", live_url: "Live project URL", biography_photo_id: "Biography photograph", journey_photo_id: "Second biography photograph", contact_photo_id: "Contact photograph", biography: "Biography chapters", media_ids: "Gallery media", skill_ids: "Project skills", portrait_id: "Portrait", photo_id: "Client photograph", media_id: "Certificate", cover_id: "Cover image", client_id: "Client", project_id: "Project", authorized: "Assessment authorization confirmed", sanitized: "Sensitive content reviewed", consent: "Client consent recorded", featured: "Feature this article on the homepage" }[key] ?? key.replaceAll("_", " ").replace(/^./, letter => letter.toUpperCase()));

function valuesFor(schema: Schema, record?: ContentRecord) {
  return Object.fromEntries(Object.entries(schema.properties).map(([key, def]) => [key, record?.[key] ?? def.default ?? null]));
}

const stringList = (value: FieldValue) => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
const blockList = (value: FieldValue) => Array.isArray(value) ? value.filter((item): item is DraftBlock => typeof item === "object") : [];
const destinationLabels = { journal: "Technical journal", engineering: "Engineering", cybersecurity: "Cybersecurity" };

function OrderedFields({ label, values, options, change }: {
  label: string; values: string[]; options?: Option[]; change: (values: string[]) => void;
}) {
  return <fieldset className="studio-blocks"><legend>{label}</legend>
    {values.map((value, index) => <div key={index} className="studio-article-block">
      {options ? <span>{options.find(item => item.id === value)?.label ?? "Unavailable image"}</span>
        : <label>{`Section ${index + 1}`}<textarea rows={4} required value={value} onChange={event => change(values.map((item, position) => position === index ? event.target.value : item))} /></label>}
      <div className="studio-actions">
        <button type="button" disabled={index === 0} onClick={() => change(moveItem(values, index, -1))}>Move up</button>
        <button type="button" disabled={index === values.length - 1} onClick={() => change(moveItem(values, index, 1))}>Move down</button>
        <button type="button" onClick={() => change(values.filter((_, position) => position !== index))}>Remove</button>
      </div>
    </div>)}
    {options ? <label>Add photograph<select value="" onChange={event => { if (event.target.value) change([...values, event.target.value]); }}>
      <option value="">Choose an image</option>{options.filter(option => !values.includes(option.id) && option.asset?.mime.startsWith("image/")).map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select></label> : <button type="button" onClick={() => change([...values, ""])}>Add section</button>}
  </fieldset>;
}

function ContentField({ name, field, value, required, options, change }: {
  name: string; field: FieldDefinition; value: FieldValue; required: boolean; options: Option[]; change: (value: FieldValue) => void;
}) {
  const definition = field.anyOf?.[0] ?? field;
  const label = labelOf(name);
  if (name === "destinations") {
    const selected = value === null ? ["journal"] : stringList(value);
    return <fieldset className="studio-blocks"><legend>Display on</legend>{Object.entries(destinationLabels).map(([id, title]) =>
      <label className="studio-check" key={id}><input type="checkbox" checked={selected.includes(id)} onChange={event => change(event.target.checked ? [...selected, id] : selected.filter(item => item !== id))} />{title}</label>
    )}</fieldset>;
  }
  if (name === "biography" || name === "education" || name === "roadmap" || name === "media_ids") {
    return <OrderedFields label={label} values={stringList(value)} options={name === "media_ids" ? options : undefined} change={change} />;
  }
  if (references[name]) {
    const multiple = name.endsWith("_ids");
    return <label>{label}<select multiple={multiple} value={multiple ? stringList(value) : typeof value === "string" ? value : ""} onChange={event => {
      change(multiple ? Array.from(event.target.selectedOptions, item => item.value) : event.target.value || null);
    }}>{!multiple && <option value="">None</option>}{options.filter(option => name === "cv_id" ? option.asset?.mime === "application/pdf" :
      references[name] !== "media" || name === "media_id" || option.asset?.mime.startsWith("image/")).map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>;
  }
  if (definition.type === "boolean") return <label className="studio-check"><input type="checkbox" checked={value === true} onChange={event => change(event.target.checked)} />{label}</label>;
  if (definition.enum) return <label>{label}<select required={required} value={String(value ?? "")} onChange={event => change(event.target.value || null)}><option value="">Select</option>{definition.enum.map(choice => <option key={choice}>{choice}</option>)}</select></label>;
  if (definition.type === "array" || definition.type === "object") {
    return <TextList name={name} definition={definition} value={value} required={required} change={change} />;
  }
  if (multiParagraph.has(name)) return <label>{label}<textarea rows={name === "content" ? 12 : 4} required={required} maxLength={definition.maxLength} value={String(value ?? "")} onChange={event => change(event.target.value || null)} /></label>;
  const type = definition.format === "date" ? "date" : definition.format === "uri" ? "url" : definition.type === "integer" ? "number" : "text";
  return <label>{label}<input type={type} required={required} maxLength={definition.maxLength} min={definition.minimum} max={definition.maximum} value={String(value ?? "")} onChange={event => change(type === "number" ? (event.target.value ? Number(event.target.value) : field.default ?? null) : event.target.value || null)} /></label>;
}

function TextList({ name, definition, value, required, change }: {
  name: string; definition: FieldDefinition; value: FieldValue; required: boolean; change: (value: FieldValue) => void;
}) {
  const links = definition.type === "object";
  const chapters = name === "biography";
  const [lines, setLines] = useState(links && value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value).map(([key, url]) => `${key} | ${url}`).join("\n")
    : Array.isArray(value) ? value.join(chapters ? "\n\n" : "\n") : "");
  return <label>{labelOf(name)}<span className="studio-hint">{links ? "One label | URL per line." : chapters ? "Separate chapters with a blank line." : "One item per line."}</span><textarea rows={chapters ? 12 : 4} required={required} value={lines} onChange={event => {
    const text = event.target.value;
    setLines(text);
    const parts = text.split(chapters ? /\n\s*\n/ : "\n").map(line => line.trim()).filter(Boolean);
    if (!links) { change(parts); return; }
    change(Object.fromEntries(parts.map(line => {
      const divider = line.indexOf("|");
      return divider < 0 ? [line, ""] : [line.slice(0, divider).trim(), line.slice(divider + 1).trim()];
    })));
  }} /></label>;
}

function Preview({ value, media, article }: { value: Record<string, FieldValue>; media: Option[]; article: boolean }) {
  const cover = media.find(item => item.id === value.cover_id)?.asset;
  return <div className="studio-preview">
    <h2>{String(value.title ?? value.name ?? value.headline ?? "Preview")}</h2>
    {cover && <AssetImage asset={cover} />}
    {article && <ArticleBlocks blocks={previewBlocks(blockList(value.blocks), media)} legacy={String(value.content ?? "")} />}
    {Object.entries(value).filter(([key, field]) => (!article || key !== "content") && (multiParagraph.has(key) || key === "biography" || key === "tagline") && field).map(([key, field]) =>
      <section key={key}><h3>{labelOf(key)}</h3><Markdown skipHtml>{Array.isArray(field) ? field.join("\n\n") : String(field)}</Markdown></section>
    )}
  </div>;
}

export function StudioContent({ resource }: { resource: ModuleName }) {
  const { request } = useStudio();
  const article = resource === "articles";
  const single = resource === "profile" || resource === "settings";
  const dialog = useRef<HTMLDialogElement>(null);
  const [schema, setSchema] = useState<Schema>();
  const [rows, setRows] = useState<ContentRecord[]>([]);
  const [options, setOptions] = useState<Record<string, Option[]>>({});
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [offset, setOffset] = useState(0);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [selected, setSelected] = useState<ContentRecord>();
  const [form, setForm] = useState<Record<string, FieldValue>>();
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, refresh] = useState(0);

  useEffect(() => {
    let active = true;
    const position = new URLSearchParams({ offset: String(offset), limit: "30" });
    if (search.trim()) position.set("q", search.trim());
    if (state) position.set("state", state);
    Promise.all([request<Schema>(`/${resource}/schema`), request<Page<ContentRecord>>(`/${resource}?${position}`)]).then(async ([definition, result]) => {
      const collections = [...new Set(Object.keys(definition.properties).map(field => references[field]).filter(Boolean))];
      const choices = await Promise.all(collections.map(async key => {
        let next: number | null = 0;
        const items: Option[] = [];
        while (next !== null) {
          const page: Page<ContentRecord & Partial<Asset>> = await request(`/${key}?limit=100&offset=${next}`);
          items.push(...page.items.map(item => ({
            id: item.id,
            label: key === "media" ? String(item.alt || item.caption || item.id) : titleOf(item),
            asset: key === "media" ? {
              url: String(item.url), mime: String(item.mime), alt: String(item.alt),
              caption: String(item.caption), width: item.width ?? null, height: item.height ?? null, responsive_widths: [],
            } : undefined,
          })));
          next = page.next_offset ?? null;
        }
        return [key, items] as const;
      }));
      if (!active) return;
      setSchema(definition);
      setRows(result.items);
      setNextOffset(result.next_offset ?? null);
      setOptions(Object.fromEntries(choices));
      setError("");
    }).catch(failure => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [offset, resource, revision, search, state, request]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function open(record?: ContentRecord) {
    if (!schema) return;
    setSelected(record);
    setForm(valuesFor(schema, record));
    setDirty(false);
    setFormError("");
    setPreview(false);
    dialog.current?.showModal();
  }

  function close() {
    if (saving || (dirty && !window.confirm("Discard unsaved changes?"))) return;
    dialog.current?.close();
    setDirty(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setFormError("");
    const data = Object.fromEntries(Object.entries(form).filter(([, value]) => value !== null));
    try {
      await request(`/${resource}${selected ? "/" + selected.id : ""}`, { method: selected ? "PUT" : "POST", body: JSON.stringify(data) });
      setDirty(false);
      dialog.current?.close();
      setNotice(article && selected?.state !== "published" ? "Draft saved." : "Record saved.");
      refresh(value => value + 1);
    } catch (failure) {
      setFormError(failure instanceof Error ? failure.message : "Save failed.");
    } finally { setSaving(false); }
  }

  async function mutate(row: ContentRecord, action: "publish" | "unpublish" | "archive" | "delete") {
    if (!window.confirm(`${labelOf(action)} “${titleOf(row)}”?`)) return;
    setError("");
    const remove = action === "delete";
    try {
      await request(`/${resource}/${row.id}${remove ? "" : "/" + action}`, { method: remove ? "DELETE" : "POST" });
      refresh(value => value + 1);
      setNotice(remove ? "Record deleted." : `Publication updated.`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Update failed."); }
  }

  return <>
    <h1>{modules[resource]}</h1>
    {resource === "profile" && <nav className="studio-actions" aria-label="Related professional content">
      <Link href="/admin/media">Upload CV or photographs</Link><Link href="/admin/skills">Technical skills</Link>
      <Link href="/admin/experience">Work experience</Link><Link href="/admin/projects">Projects</Link>
      <Link href="/admin/achievements">Certifications and achievements</Link>
    </nav>}
    <div className="studio-tools">
      {!single && <><label>Search<input type="search" value={search} onChange={event => { setSearch(event.target.value); setOffset(0); setLoading(true); }} /></label>
        <label>Publication<select value={state} onChange={event => { setState(event.target.value); setOffset(0); setLoading(true); }}><option value="">All states</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label></>}
      {(!single || !rows.length) && <button type="button" onClick={() => open()} disabled={!schema || loading}>Create record</button>}
    </div>
    <p role="status">{loading ? "Loading records…" : notice}</p>
    {error && <p className="studio-error" role="alert">{error}</p>}
    {!loading && !rows.length && <p className="studio-empty">No records to display.</p>}
    {!!rows.length && <div className="studio-table"><table><thead><tr><th scope="col">Record</th><th scope="col">State</th><th scope="col">Actions</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}>
      <th scope="row">{titleOf(row)}</th><td>{row.state ?? "Saved"}</td><td><div className="studio-actions">
        <button type="button" onClick={() => open(row)}>Edit</button>
        {row.state && <button type="button" onClick={() => mutate(row, row.state === "published" ? "unpublish" : "publish")}>{row.state === "published" ? "Unpublish" : "Publish"}</button>}
        {!single && row.state !== "archived" && <button type="button" onClick={() => mutate(row, "archive")}>Archive</button>}
        {!single && <button type="button" onClick={() => mutate(row, "delete")}>Delete</button>}
      </div></td>
    </tr>)}</tbody></table></div>}
    {(offset > 0 || nextOffset !== null) && <div className="studio-actions"><button type="button" disabled={offset === 0} onClick={() => { setOffset(Math.max(0, offset - 30)); setLoading(true); }}>Previous</button><button type="button" disabled={nextOffset === null} onClick={() => { setOffset(nextOffset ?? offset); setLoading(true); }}>Next</button></div>}
    <dialog className="studio-editor" ref={dialog} onCancel={event => { event.preventDefault(); close(); }} aria-labelledby="studio-editor-title">
      {schema && form && <>
        <div className="studio-editor-header"><h2 id="studio-editor-title">{selected ? "Edit record" : "Create record"}</h2><button type="button" onClick={close}>Close</button></div>
        {formError && <p className="studio-error" role="alert">{formError}</p>}
        <form onSubmit={save} className="studio-form">
          <div className="studio-actions"><button type="button" onClick={() => setPreview(!preview)} aria-pressed={preview}>{preview ? "Edit fields" : "Preview"}</button><button type="submit" disabled={saving || preview}>{saving ? "Saving…" : article ? selected?.state === "published" ? "Save published changes" : "Save draft" : "Save"}</button></div>
          <div hidden={preview} className="studio-fields">{Object.entries(schema.properties).filter(([key]) => !article || (key !== "content" && key !== "blocks")).map(([key, field]) => <ContentField key={`${selected?.id ?? "new"}-${key}`} name={key} field={field} value={form[key]} required={schema.required?.includes(key) ?? false} options={options[references[key]] ?? []} change={value => { setDirty(true); setForm(previous => ({ ...previous, [key]: value })); }} />)}</div>
          {!preview && article && <ArticleEditor blocks={blockList(form.blocks)} legacy={String(form.content ?? "")} media={options.media ?? []} change={blocks => {
            setDirty(true);
            setForm(previous => ({ ...previous, blocks, content: "" }));
          }} />}
          {preview && <Preview value={form} article={article} media={options.media ?? []} />}
        </form>
      </>}
    </dialog>
  </>;
}
