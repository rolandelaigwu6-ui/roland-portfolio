import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.env.RE_BROWSER_ORIGIN ?? "http://127.0.0.1:53000";
const { hostname } = new URL(base);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(hostname), "Use an isolated local browser test server.");
const credentialPath = process.env.RE_BROWSER_TEST_CREDENTIAL;
assert.ok(credentialPath, "Set RE_BROWSER_TEST_CREDENTIAL to the disposable owner credential file.");
const credential = JSON.parse(await readFile(credentialPath, "utf8"));
const routeNames = ["dashboard", "profile", "projects", "experience", "clients", "skills", "achievements",
  "articles", "research", "services", "media", "messages", "settings", "security"];

function totp(key) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...key].map(character => alphabet.indexOf(character).toString(2).padStart(5, "0")).join("");
  const bytes = Buffer.from(bits.match(/.{8}/g).map(word => Number.parseInt(word, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac("sha1", bytes).update(counter).digest();
  const offset = hash.at(-1) & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}
const profile = await mkdtemp(join(tmpdir(), "re-browser-"));
const browser = spawn("chromium", ["--headless", "--disable-dev-shm-usage", "--no-first-run",
  "--enable-unsafe-swiftshader", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
try {
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Chrome did not start")), 10000);
    browser.once("exit", code => reject(new Error(`Chrome exited ${code}`)));
    browser.stderr.on("data", chunk => {
      const match = String(chunk).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timeout); resolve(match[1]); }
    });
  });
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(pages.find(page => page.type === "page").webSocketDebuggerUrl);
  await new Promise(resolve => ws.addEventListener("open", resolve, { once: true }));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const next = ++id;
    pending.set(next, message => message.error ? reject(message.error) : resolve(message.result));
    ws.send(JSON.stringify({ id: next, method, params }));
  });
  const evaluate = async expression => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description);
    return result.result.value;
  };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function open(path) {
    await send("Page.navigate", { url: base + path });
    for (let i = 0; i < 120; i++) {
      try {
        if (await evaluate(`location.pathname === ${JSON.stringify(path)} && document.readyState === "complete" && !!document.querySelector("h1")`)) return;
      } catch {}
      await wait(100);
    }
    throw new Error("Page did not finish loading: " + path);
  }
  await send("Page.enable");
  await send("Runtime.enable");
  const ready = async (expression, label = expression) => {
    for (let attempt = 0; attempt < 120; attempt++) {
      try { if (await evaluate(expression)) return; } catch {}
      await wait(125);
    }
    throw new Error("Timed out waiting for " + label);
  };
  const click = async selector => {
    await ready(`!!document.querySelector(${JSON.stringify(selector)})`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const fill = async (selector, value) => {
    await ready(`!!document.querySelector(${JSON.stringify(selector)})`);
    await evaluate(`(() => {
      const node = document.querySelector(${JSON.stringify(selector)});
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value").set.call(node, ${JSON.stringify(value)});
      node.dispatchEvent(new Event(node.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
    })()`);
  };
  const request = async (path, method = "GET", body = null) => evaluate(`(async () => {
    const opts = { method: ${JSON.stringify(method)}, headers: { "Content-Type": "application/json" } };
    if (opts.method !== "GET") opts.headers["X-CSRF-Token"] = (await (await fetch("/api/v1/admin/auth/me")).json()).csrf_token;
    if (${JSON.stringify(body)} !== null) opts.body = JSON.stringify(${JSON.stringify(body)});
    const response = await fetch(${JSON.stringify(path)}, opts);
    return { status: response.status, json: response.status === 204 ? null : await response.json() };
  })()`);
  const location = path => `location.pathname === ${JSON.stringify(path)}`;

  for (const route of routeNames) {
    const response = await fetch(base + "/admin/" + route, { redirect: "manual" });
    assert.ok([307, 308].includes(response.status), `${route} ${response.status}`);
    assert.equal(response.headers.get("location"), "/admin/login");
  }
  console.log("Unauthenticated Studio route redirects passed");
  await open("/admin/login");
  await fill('input[name="email"]', credential.email);
  await fill('input[name="password"]', credential.password);
  await click('button[type="submit"]');
  await ready('Array.from(document.querySelectorAll("button")).some(button => button.textContent === "Begin MFA setup")', "MFA enrollment state");
  await evaluate('Array.from(document.querySelectorAll("button")).find(button => button.textContent === "Begin MFA setup").click()');
  await ready('!!document.querySelector(".setup-key")');
  const key = await evaluate('document.querySelector(".setup-key").textContent');
  await fill('input[name="code"]', totp(key));
  await click('button[type="submit"]');
  await ready('document.querySelectorAll(".studio-codes li").length === 10', "recovery codes");
  await evaluate('Array.from(document.querySelectorAll("button")).find(button => button.textContent === "Open Studio").click()');
  await ready(location("/admin/dashboard"), "Studio landing");
  await ready('!!document.querySelector(".studio-metrics")', "database counts");

  for (const route of routeNames) {
    await open("/admin/" + route);
    await ready('!document.querySelector(".studio-error") && !!document.querySelector(".studio-workspace h1")');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  }
  console.log("All 15 Studio routes and browser MFA enrollment passed");

  const slug = "browser-fixture-" + Date.now();
  await open("/admin/media");
  await ready('!!document.querySelector("input[type=file]")');
  await evaluate(`(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 24;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#7975ff";
    ctx.fillRect(0, 0, 40, 24);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob], "browser-test.png", { type: "image/png" }));
    const input = document.querySelector("input[type=file]");
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  await fill('input[name="alt"]', "Generated browser test swatch");
  await fill('select[name="category"]', "article");
  await click(".studio-form button[type=submit]");
  await ready('document.body.textContent.includes("Media saved as private.")', "media upload");
  const api = "/api/v1/admin";
  const gallery = await request(api + "/media?category=article&q=Generated");
  const mediaId = gallery.json.items.find(item => item.alt === "Generated browser test swatch").id;
  assert.equal(gallery.json.items.find(item => item.id === mediaId).approved, false);
  assert.equal((await request(`${api}/media/${mediaId}`, "PUT", { alt: "Generated browser test swatch", caption: "", approved: true })).status, 200);
  await open("/admin/projects");
  await ready('Array.from(document.querySelectorAll("button")).some(button => button.textContent === "Create record" && !button.disabled)', "editor schema");
  await evaluate('Array.from(document.querySelectorAll("button")).find(button => button.textContent === "Create record").click()');
  await ready('!!document.querySelector("dialog[open] .studio-fields")', "editor fields");
  const field = (label, type = "input") => `Array.from(document.querySelectorAll(".studio-fields label")).find(item => item.firstChild.textContent === ${JSON.stringify(label)}).querySelector(${JSON.stringify(type)})`;
  for (const [label, value, type] of [
    ["Title", "Browser staging fixture", "input"], ["Slug", slug, "input"], ["Type", "personal", "select"],
    ["Summary", "Database-backed browser test.", "textarea"], ["Scope", "Local integration verification.", "textarea"],
  ]) {
    await evaluate(`(() => { const node = ${field(label, type)}; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value").set.call(node, ${JSON.stringify(value)}); node.dispatchEvent(new Event(node.tagName === "SELECT" ? "change" : "input", { bubbles: true })); })()`);
  }
  await evaluate(`(() => { const node = ${field("Add photograph", "select")}; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value").set.call(node, ${JSON.stringify(mediaId)}); node.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  await click('dialog[open] button[type="submit"]');
  await ready('document.body.textContent.includes("Record saved.")', "project saved from Studio form");
  let list = await request(api + "/projects?q=" + encodeURIComponent(slug));
  const project = list.json.items.find(item => item.slug === slug);
  assert.equal(project?.state, "draft");
  const projectPath = "/projects/" + slug;
  assert.equal((await fetch(base + projectPath)).status, 404);
  assert.equal((await request(api + "/projects/" + project.id + "/publish", "POST")).status, 200);
  await open(projectPath);
  assert.equal(await evaluate('document.querySelector("h1").textContent'), "Browser staging fixture");
  await ready('document.querySelector("figure img")?.naturalWidth > 0', "approved public image");

  const revised = { title: "Edited browser fixture", slug, type: "personal", summary: "Edited and persisted.",
    scope: "Local integration verification.", media_ids: [mediaId] };
  assert.equal((await request(api + "/projects/" + project.id, "PUT", revised)).status, 200);
  assert.match(await (await fetch(base + projectPath)).text(), /Edited browser fixture/);
  assert.equal((await request(api + "/projects/" + project.id + "/unpublish", "POST")).status, 200);
  assert.equal((await fetch(base + projectPath)).status, 404);
  assert.equal((await fetch(base + "/api/v1/media/" + mediaId)).status, 404);
  await open("/admin/projects");
  assert.equal((await request(api + "/projects/" + project.id, "DELETE")).status, 204);
  console.log("Browser draft, upload, publish, edit, unpublish and deletion passed");

  await open("/contact");
  await fill('[name="name"]', "Local browser test");
  await fill('[name="email"]', "browser-test@example.com");
  await fill('[name="subject"]', slug);
  await fill('[name="message"]', "Browser integration contact enquiry.");
  await click('.contact-form button[type="submit"]');
  await ready('document.body.textContent.includes("Your enquiry was received.")', "contact durably submitted");
  await open("/admin/messages");
  await ready(`document.body.textContent.includes(${JSON.stringify(slug)})`, "enquiry visible in Studio");
  list = await request(api + "/messages?q=" + encodeURIComponent(slug));
  assert.equal(list.json.items[0].subject, slug);
  assert.equal((await request(api + "/messages/" + list.json.items[0].id, "DELETE")).status, 204);

  await open("/admin/articles");
  const press = text => evaluate(`Array.from(document.querySelectorAll("button")).find(button => button.textContent === ${JSON.stringify(text)} && !button.disabled).click()`);
  await ready('Array.from(document.querySelectorAll("button")).some(button => button.textContent === "Create record" && !button.disabled)', "article schema");
  await press("Create record");
  await ready('!!document.querySelector("dialog[open] .studio-fields")', "article editor");
  const articleSlug = slug + "-article";
  for (const [label, value, type] of [
    ["Slug", articleSlug, "input"], ["Title", "Owner editor browser fixture", "input"],
    ["Excerpt", "An isolated editor verification.", "textarea"], ["Category", "Testing", "input"],
    ["Author", "Local verification", "input"], ["Seo title", "Browser test SEO", "input"],
  ]) {
    await evaluate(`(() => { const node = ${field(label, type)}; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value").set.call(node, ${JSON.stringify(value)}); node.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  }
  await evaluate('Array.from(document.querySelectorAll(".studio-fields .studio-check")).filter(label => ["Engineering", "Cybersecurity"].includes(label.textContent.trim())).forEach(label => label.querySelector("input").click())');
  await press("Add block");
  await fill('.studio-article-block textarea', "Editor formatting");
  await evaluate('document.querySelector(".studio-article-block textarea").setSelectionRange(0, 6)');
  await press("Bold");
  await ready('document.querySelector(".studio-article-block strong")?.textContent === "Editor"', "bold toolbar");
  await evaluate('document.querySelector(".studio-article-block textarea").setSelectionRange(11, 21)');
  await press("Underline");
  await ready('document.querySelector(".studio-article-block u")?.textContent === "formatting"', "underline toolbar");
  await press("Add block");
  await fill('.studio-article-block:nth-of-type(2) select', "code");
  await fill('.studio-article-block:nth-of-type(2) textarea', "const fixture = 1;");
  await fill('.studio-article-block:nth-of-type(2) > label > select', "javascript");
  await press("Add photograph");
  await fill('.studio-article-block:nth-of-type(3) > label > select', mediaId);
  await fill('.studio-article-block:nth-of-type(3) input', "Editor fixture caption");
  await press("Preview");
  await ready('document.querySelector(".studio-preview u")?.textContent === "formatting" && !!document.querySelector(".studio-preview .code-keyword")', "formatted draft preview");
  await ready('document.querySelector(".studio-preview figure img")?.naturalWidth > 0', "private draft photo preview");
  await press("Edit fields");
  await press("Save draft");
  await ready('document.body.textContent.includes("Draft saved.")', "editor draft persisted");
  const articleList = await request(api + "/articles?q=" + encodeURIComponent(articleSlug));
  const drafted = articleList.json.items[0];
  assert.equal(drafted.state, "draft");
  assert.equal(drafted.blocks.length, 3);
  const articleEndpoint = api + "/articles/" + drafted.id;
  const articlePath = "/journal/" + articleSlug;
  assert.equal((await fetch(base + articlePath)).status, 404);
  assert.equal((await request(articleEndpoint + "/publish", "POST")).status, 200);
  await open(articlePath);
  await ready('document.querySelector(".article-blocks u")?.textContent === "formatting" && !!document.querySelector(".code-keyword")', "public formatted article");
  await ready('document.querySelector(".article-blocks img")?.naturalWidth > 0', "public embedded photograph");
  await ready('document.title.includes("Browser test SEO")', "editable article SEO");
  for (const location of ["/cybersecurity", "/engineering", "/journal"]) {
    await open(location);
    assert.equal(await evaluate(`!!document.querySelector('a[href="${articlePath}"]')`), true, location);
  }
  assert.equal((await request(articleEndpoint + "/unpublish", "POST")).status, 200);
  assert.equal((await fetch(base + articlePath)).status, 404);
  assert.equal((await fetch(base + "/api/v1/media/" + mediaId)).status, 404);
  assert.equal((await request(articleEndpoint, "DELETE")).status, 204);
  assert.equal((await request(api + "/media/" + mediaId, "DELETE")).status, 204);
  console.log("Article editor, private preview, upload, destinations, SEO and publication verified");

  for (const [resource, prefix] of [["articles", "/journal/"], ["research", "/cybersecurity/"]]) {
    const data = { slug, title: "Local verification article", excerpt: "Browser test", content: "## Local heading\n\nLiteral **Markdown** testing.\n\n`sample`", category: "Test", author: "Local verification",
      ...(resource === "research" ? { scope: "Local test", methodology: "Manual review", findings: "None", remediation: "None", disclosure: "Test fixture only", authorized: true, sanitized: true } : {}) };
    const created = await request(api + "/" + resource, "POST", data);
    assert.equal(created.status, 201, JSON.stringify(created));
    const endpoint = api + "/" + resource + "/" + created.json.id;
    assert.equal((await request(endpoint + "/publish", "POST")).status, 200);
    await open(prefix + slug);
    assert.equal(await evaluate('document.querySelector("article h1").textContent'), data.title);
    assert.equal(await evaluate('document.querySelector(".editorial-copy strong").textContent'), "Markdown");
    assert.equal((await request(endpoint, "DELETE")).status, 204);
  }
  assert.deepEqual(errors, []);
  console.log("Durable contact and dynamic editorial route fixtures passed");
  ws.close();
} finally {
  browser.kill();
}
