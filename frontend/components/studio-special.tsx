"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { Page } from "../lib/admin-api";
import { useStudio } from "./studio-shell";

const describe = (failure: unknown) => failure instanceof Error ? failure.message : "The request could not be completed.";

function useStudioData<T>(path: string) {
  const { request } = useStudio();
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    request<T>(path).then(value => {
      if (active) { setData(value); setError(""); }
    }).catch(failure => { if (active) setError(describe(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, request, revision]);
  return { data, loading, error, setError, reload: () => { setLoading(true); setRevision(value => value + 1); } };
}

function Feedback({ loading = false, error = "", notice = "" }: { loading?: boolean; error?: string; notice?: string }) {
  return <>{error && <p className="studio-error" role="alert">{error}</p>}<p role="status">{loading ? "Loading…" : notice}</p></>;
}

const dateText = (value: string) => new Date(value).toLocaleString();
const counts = { projects: "Published projects", personal_projects: "Personal projects", client_projects: "Client projects", clients: "Clients", credentials: "Formal credentials", articles: "Articles", unread: "Unread enquiries" } as const;

export function Dashboard() {
  const result = useStudioData<{ counts: Record<keyof typeof counts, number>; recent: { action: string; resource: string; at: string }[] }>("/dashboard");
  return <><h1>Dashboard</h1><Feedback loading={result.loading} error={result.error} />
    {result.data && <><dl className="studio-metrics">{Object.entries(result.data.counts).map(([key, value]) => <div key={key}><dt>{counts[key as keyof typeof counts]}</dt><dd>{value}</dd></div>)}</dl>
      <div className="studio-actions"><Link href="/admin/projects">Manage projects</Link><Link href="/admin/media">Upload media</Link><Link href="/admin/messages">View enquiries</Link></div>
      <section className="studio-section"><h2>Recent changes</h2>{result.data.recent.length ? <ul className="studio-list">{result.data.recent.map((item, index) => <li key={`${item.at}-${index}`}><time dateTime={item.at}>{dateText(item.at)}</time> · {item.action.replaceAll("_", " ")} · {item.resource}</li>)}</ul> : <p>No changes recorded.</p>}</section></>}
  </>;
}

const mediaCategories = {
  uncategorized: "Uncategorized", personal: "Personal photographs", client: "Client photographs",
  project: "Project screenshots", article: "Article photographs", certificate: "Certificates",
  brand: "Brand assets", cv: "CV PDFs",
} as const;
type MediaCategory = keyof typeof mediaCategories;

function sendMedia(path: string, data: FormData, token: string, progress: (value: number | null) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open("POST", `/api/v1/admin/media${path}`);
    upload.setRequestHeader("X-CSRF-Token", token);
    upload.responseType = "json";
    upload.timeout = 30000;
    upload.upload.addEventListener("progress", event => progress(event.lengthComputable ? Math.round(event.loaded * 100 / event.total) : null));
    upload.onload = () => {
      if (upload.status >= 200 && upload.status < 300) resolve();
      else {
        const detail = upload.response?.detail;
        reject(new Error(typeof detail === "string" ? detail : "Upload rejected. Check the file type and size."));
      }
    };
    upload.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    upload.ontimeout = () => reject(new Error("The upload request timed out. Refresh Media to check whether it completed."));
    upload.send(data);
  });
}

type MediaRecord = { id: string; category: MediaCategory; mime: string; size: number; width: number | null; height: number | null; alt: string; caption: string; approved: boolean; usage: { resource: string; count: number }[]; url: string };

export function MediaStudio() {
  const { auth, request } = useStudio();
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [category, setCategory] = useState("");
  const params = new URLSearchParams({ q: search, offset: String(offset) });
  if (category) params.set("category", category);
  const result = useStudioData<Page<MediaRecord>>(`/media?${params}`);
  const [editing, setEditing] = useState<MediaRecord>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [replacement, setReplacement] = useState<MediaRecord>();
  const [pendingFile, setPendingFile] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty || pendingFile);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setUploading(true);
    setProgress(0);
    result.setError("");
    try {
      await sendMedia(replacement ? `/${replacement.id}/replace` : "/upload", data, auth.csrf_token, setProgress);
      form.reset();
      setPendingFile(false);
      setNotice(replacement ? "Replacement saved privately. Review its description and visibility before making it public." : "Media saved as private.");
      setReplacement(undefined);
      result.reload();
    } catch (failure) { result.setError(describe(failure)); }
    finally { setBusy(false); setUploading(false); }
  }

  async function importInbox() {
    setBusy(true);
    result.setError("");
    try {
      const resultData = await request<{ imported: number; skipped: number; rejected: { path: string; message: string }[] }>("/media/import", { method: "POST" });
      setNotice(`Imported ${resultData.imported} private files. Skipped ${resultData.skipped} existing or reference files.`);
      if (resultData.rejected.length) result.setError(resultData.rejected.map(item => `${item.path} · ${item.message}`).join(" "));
      result.reload();
      if (resultData.rejected.length) setNotice(`Imported ${resultData.imported} private files. ${resultData.rejected.length} files were rejected: ${resultData.rejected.map(item => `${item.path} · ${item.message}`).join(" ")}`);
    } catch (failure) { result.setError(describe(failure)); }
    finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    result.setError("");
    try {
      await request(`/media/${editing.id}`, { method: "PUT", body: JSON.stringify({ alt: editing.alt, caption: editing.caption, approved: editing.approved, category: editing.category }) });
      setEditing(undefined);
      setDirty(false);
      setNotice("Media details saved.");
      result.reload();
    } catch (failure) { result.setError(describe(failure)); }
    finally { setBusy(false); }
  }

  async function remove(item: MediaRecord) {
    if (!window.confirm("Delete this file permanently?")) return;
    try {
      await request(`/media/${item.id}`, { method: "DELETE" });
      setNotice("Media deleted.");
      result.reload();
    } catch (failure) { result.setError(describe(failure)); }
  }

  function discard() {
    if (dirty && !window.confirm("Discard unsaved changes?")) return false;
    setEditing(undefined);
    setDirty(false);
    return true;
  }

  return <><h1>Media</h1><Feedback loading={result.loading} error={result.error} notice={notice} />
    <div className="studio-actions"><button type="button" disabled={busy} onClick={importInbox}>Import private inbox files</button>
      <Link href="/admin/profile">Assign to profile or CV</Link><Link href="/admin/projects">Assign to projects</Link>
      <Link href="/admin/clients">Assign to clients</Link><Link href="/admin/articles">Assign to articles</Link><Link href="/admin/achievements">Assign to achievements</Link><Link href="/admin/settings">Assign brand mark</Link>
    </div>
    <form key={replacement?.id ?? "upload"} className="studio-form studio-section" onChange={() => setPendingFile(true)} onSubmit={upload}>
      <h2>{replacement ? "Replace file" : "Upload media"}</h2>
      {replacement && <p>{replacement.alt || replacement.caption || replacement.id}. The replacement will be private until approved.</p>}
      <label>Choose a file from your device<input name="file" type="file" accept={replacement?.mime === "application/pdf" ? "application/pdf" : replacement ? "image/*" : "image/*,application/pdf"} required /></label>
      <p className="studio-hint">Images are optimized to WebP after upload. Supported image formats: JPEG, PNG, WebP, GIF, BMP, and TIFF. Upload PDFs only in the Certificates or CV PDFs category.</p>
      {!replacement && <>
        <label>Category<select name="category">{Object.entries(mediaCategories).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
        <label>Alt text<input name="alt" maxLength={240} /></label><label>Caption<input name="caption" maxLength={500} /></label>
      </>}
      {uploading && <label>{progress === 100 ? "Validating and optimizing file…" : "Uploading file"}<progress max={100} value={progress ?? undefined} /></label>}
      <div className="studio-actions"><button type="submit" disabled={busy}>{replacement ? "Save replacement" : "Upload file"}</button>
        {replacement && <button type="button" disabled={busy} onClick={() => { setReplacement(undefined); setPendingFile(false); }}>Cancel replacement</button>}
      </div>
    </form>
    <div className="studio-tools"><label>Search media<input type="search" value={search} onChange={event => { setSearch(event.target.value); setOffset(0); }} /></label>
      <label>Filter by category<select value={category} onChange={event => { setCategory(event.target.value); setOffset(0); }}><option value="">All categories</option>{Object.entries(mediaCategories).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
    </div>
    {editing && <form className="studio-form studio-section" onSubmit={save}>
      <h2>Edit media</h2><label>Category<select value={editing.category} onChange={event => { setDirty(true); setEditing({ ...editing, category: event.target.value as MediaCategory }); }}>{Object.entries(mediaCategories).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label><label>Alt text<input value={editing.alt} maxLength={240} onChange={event => { setDirty(true); setEditing({ ...editing, alt: event.target.value }); }} /></label>
      <label>Caption<input value={editing.caption} maxLength={500} onChange={event => { setDirty(true); setEditing({ ...editing, caption: event.target.value }); }} /></label>
      <label className="studio-check"><input type="checkbox" checked={editing.approved} onChange={event => { setDirty(true); setEditing({ ...editing, approved: event.target.checked }); }} />Approve for public content</label>
      <div className="studio-actions"><button type="submit" disabled={busy}>Save details</button><button type="button" onClick={discard}>Cancel</button></div>
    </form>}
    {result.data?.items.length ? <div className="studio-media-grid">{result.data.items.map(item => <article key={item.id}>
      {item.mime.startsWith("image/") && item.width && item.height
        ? <Image src={item.url} alt={item.alt || "Private media preview"} width={item.width} height={item.height} unoptimized />
        : <a href={item.url} target="_blank" rel="noreferrer">Open PDF</a>}
      <h2>{item.alt || item.caption || "Untitled file"}</h2><p>{mediaCategories[item.category]} · {item.approved ? "Approved" : "Private"} · {Math.ceil(item.size / 1024)} KiB</p>
      <p>{item.usage.length ? item.usage.map(ref => `${ref.resource} (${ref.count})`).join(", ") : "No references"}</p>
      <div className="studio-actions"><button type="button" onClick={() => { if (discard()) setEditing(item); }}>Edit</button><button disabled={busy} type="button" onClick={() => { if (!pendingFile || window.confirm("Discard the file selected for upload?")) { setPendingFile(false); setReplacement(item); } }}>Replace file</button><button disabled={item.usage.length > 0} type="button" onClick={() => remove(item)}>Delete</button></div>
    </article>)}</div> : !result.loading && <p className="studio-empty">No media matches this view.</p>}
    <Pagination offset={offset} next={result.data?.next_offset} change={setOffset} />
  </>;
}

function Pagination({ offset, next, change }: { offset: number; next?: number | null; change: (value: number) => void }) {
  if (offset === 0 && next == null) return null;
  return <div className="studio-actions"><button type="button" disabled={offset === 0} onClick={() => change(Math.max(0, offset - 30))}>Previous</button><button type="button" disabled={next == null} onClick={() => { if (next != null) change(next); }}>Next</button></div>;
}

function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    const leave = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest("a[href]");
      if (link && !window.confirm("Discard unsaved changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", leave, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", leave, true);
    };
  }, [dirty]);
}

type Enquiry = { id: string; name: string; email: string; subject: string; message: string; created_at: string; read: boolean; archived: boolean };

export function Messages() {
  const { request } = useStudio();
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const result = useStudioData<Page<Enquiry>>(`/messages?${new URLSearchParams({ archived: String(archived), q: search, offset: String(offset) })}`);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Enquiry>();
  async function change(item: Enquiry, flags: Partial<Pick<Enquiry, "read" | "archived">>) {
    try {
      const updated = await request<Enquiry>(`/messages/${item.id}`, { method: "PUT", body: JSON.stringify({ read: item.read, archived: item.archived, ...flags }) });
      setSelected(updated);
      setNotice("Enquiry updated.");
      result.reload();
    } catch (failure) { result.setError(describe(failure)); }
  }
  async function remove(item: Enquiry) {
    if (!window.confirm("Delete this enquiry permanently?")) return;
    try {
      await request(`/messages/${item.id}`, { method: "DELETE" });
      setSelected(undefined);
      setNotice("Enquiry deleted.");
      result.reload();
    } catch (failure) { result.setError(describe(failure)); }
  }
  return <><h1>Messages</h1><Feedback loading={result.loading} error={result.error} notice={notice} />
    <div className="studio-tools"><label>Search enquiries<input type="search" value={search} onChange={event => { setSearch(event.target.value); setOffset(0); }} /></label>
      <label>Mailbox<select value={archived ? "archive" : "inbox"} onChange={event => { setArchived(event.target.value === "archive"); setOffset(0); setSelected(undefined); }}><option value="inbox">Inbox</option><option value="archive">Archive</option></select></label></div>
    {result.data?.items.length ? <div className="studio-table"><table><thead><tr><th>Subject</th><th>Sender</th><th>Status</th></tr></thead><tbody>{result.data.items.map(item => <tr key={item.id}>
      <th scope="row"><button onClick={() => { setSelected(item); if (!item.read) void change(item, { read: true }); }}>{item.subject}</button></th><td>{item.name}</td><td>{item.read ? "Read" : "Unread"}</td>
    </tr>)}</tbody></table></div> : !result.loading && <p className="studio-empty">No enquiries in this view.</p>}
    <Pagination offset={offset} next={result.data?.next_offset} change={setOffset} />
    {selected && <article className="studio-section"><h2>{selected.subject}</h2><p>{selected.name} · {selected.email} · {dateText(selected.created_at)}</p><p className="studio-message">{selected.message}</p><div className="studio-actions">
      <a href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent("Re: " + selected.subject)}`}>Reply by email</a>
      <button onClick={() => change(selected, { read: !selected.read })}>Mark {selected.read ? "unread" : "read"}</button>
      <button onClick={() => change(selected, { archived: !selected.archived })}>{selected.archived ? "Restore" : "Archive"}</button>
      <button onClick={() => remove(selected)}>Delete</button>
    </div></article>}
  </>;
}

type Session = { id: string; current: boolean; stage: string; last_seen: string; expires_at: string };
type Audit = { id: string; action: string; resource: string; created_at: string };

export function Security() {
  const router = useRouter();
  const { request } = useStudio();
  const sessions = useStudioData<Page<Session>>("/security/sessions");
  const audit = useStudioData<Page<Audit>>("/security/audit");
  const [codes, setCodes] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  async function action(endpoint: string, options: RequestInit, redirect = false) {
    setError("");
    try {
      const result = await request<{ recovery_codes?: string[] } | undefined>(endpoint, options);
      if (result?.recovery_codes) setCodes(result.recovery_codes);
      if (redirect) { setDirty(false); router.replace("/admin/login"); router.refresh(); }
      else { sessions.reload(); audit.reload(); }
    } catch (failure) { setError(describe(failure)); }
  }
  return <><h1>Security</h1><Feedback loading={sessions.loading || audit.loading} error={error || sessions.error || audit.error} />
    <section className="studio-section"><h2>Password</h2><form className="studio-form" onChange={() => setDirty(true)} onSubmit={event => {
      event.preventDefault();
      if (window.confirm("Change your password and sign out all sessions?")) void action("/auth/password", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }, true);
    }}>
      <label>Current password<input name="current_password" autoComplete="current-password" type="password" required /></label>
      <label>New password<input name="new_password" autoComplete="new-password" type="password" minLength={14} maxLength={256} required /></label>
      <button type="submit">Change password</button>
    </form></section>
    <section className="studio-section"><h2>Two-factor authentication</h2><p>Authenticator verification is enabled.</p>
      <button onClick={() => { if (window.confirm("Invalidate all previous recovery codes?")) void action("/auth/recovery", { method: "POST" }); }}>Regenerate recovery codes</button>
      {!!codes.length && <><p>Store these privately. Each code can be used once.</p><ul className="studio-codes">{codes.map(code => <li key={code}><code>{code}</code></li>)}</ul><button type="button" onClick={() => setCodes([])}>Hide codes</button></>}
    </section>
    <section className="studio-section"><h2>Active sessions</h2><button onClick={() => { if (window.confirm("Sign out every Studio session?")) void action("/security/logout-all", { method: "POST" }, true); }}>Sign out all sessions</button>
      <ul className="studio-list">{sessions.data?.items.map(item => <li key={item.id}><strong>{item.current ? "Current session" : item.stage === "full" ? "Verified session" : "Pending challenge"}</strong><p>Last active {dateText(item.last_seen)} · Expires {dateText(item.expires_at)}</p><button onClick={() => { if (window.confirm("Revoke this session?")) void action(`/security/sessions/${item.id}`, { method: "DELETE" }, item.current); }}>Revoke</button></li>)}</ul>
    </section>
    <section className="studio-section"><h2>Audit log</h2>{audit.data?.items.length ? <ul className="studio-list">{audit.data.items.map(item => <li key={item.id}><time dateTime={item.created_at}>{dateText(item.created_at)}</time> · {item.action.replaceAll("_", " ")} · {item.resource}</li>)}</ul> : <p>No events to display.</p>}</section>
  </>;
}
