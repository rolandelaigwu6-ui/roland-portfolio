import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.env.RE_BROWSER_ORIGIN ?? "http://127.0.0.1:53000";
const artifacts = new URL("../artifacts/qa/", import.meta.url);
const axe = await readFile(new URL("../frontend/node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
const routes = [
  "/", "/about", "/engineering", "/cybersecurity", "/projects", "/projects/web-vulnerability-scanner",
  "/experience", "/achievements", "/services", "/journal", "/contact",
];
for (const path of routes) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  assert.match(await response.text(), /<h1/);
}
for (const path of ["/projects/missing", "/journal/missing", "/cybersecurity/missing"]) {
  assert.equal((await fetch(base + path)).status, 404, path);
}
console.log("Public HTTP assertions passed");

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
  await send("Page.addScriptToEvaluateOnNewDocument", { source: axe });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.reVitals = { lcp: null, cls: 0, interaction: null };
    const supported = PerformanceObserver.supportedEntryTypes;
    if (supported.includes("largest-contentful-paint"))
      new PerformanceObserver(list => {
        const entry = list.getEntries().at(-1);
        window.reVitals.lcp = entry.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    if (supported.includes("layout-shift"))
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.reVitals.cls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    if (supported.includes("event"))
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (entry.interactionId)
          window.reVitals.interaction = Math.max(window.reVitals.interaction ?? 0, entry.duration);
      }).observe({ type: "event", buffered: true, durationThreshold: 16 });
  ` });
  const findings = [];
  for (const width of [360, 768, 1024, 1440]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
    const tested = width === 360 || width === 1440 ? [...routes, "/admin/login"] : routes;
    for (const path of tested) {
      await open(path);
      assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `${path} at ${width}`);
      if (width === 360 || width === 1440) {
        const results = await evaluate(`axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } }).then(out => out.violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })))`);
        for (const result of results) findings.push({ width, path, ...result });
        if (path === "/" || path === "/projects" || path === "/admin/login") {
          const { data } = await send("Page.captureScreenshot", { format: "png" });
          const name = path === "/" ? "home" : path === "/projects" ? "projects" : "studio-login";
          await writeFile(new URL(`${name}-${width === 360 ? "mobile" : "desktop"}.png`, artifacts), Buffer.from(data, "base64"));
        }
      }
    }
    console.log(`No horizontal overflow on ${tested.length} pages at ${width}px`);
  }
  console.log("Accessibility findings", JSON.stringify(findings));
  for (const width of [360, 1440]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Emulation.setCPUThrottlingRate", { rate: width === 360 ? 4 : 1 });
    await send("Network.enable");
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await open("/");
    await wait(1400);
    const bounds = await evaluate('(() => { const r = document.querySelector(".site-header > .menu-button").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
    await send("Input.dispatchMouseEvent", { type: "mousePressed", ...bounds, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...bounds, button: "left", clickCount: 1 });
    await wait(250);
    console.log(`Local lab home ${width}px`, JSON.stringify(await evaluate("window.reVitals")));
  }
  assert.deepEqual(findings, []);
  await open("/projects");
  await wait(600);
  await evaluate('document.querySelector(".filter-bar button:last-child").click()');
  assert.equal(await evaluate('document.querySelectorAll(".project-panel").length'), 1);
  await evaluate('document.querySelector(".site-header > .menu-button").click()');
  assert.equal(await evaluate('document.querySelector("dialog").open'), true);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await wait(100);
  assert.equal(await evaluate('document.querySelector("dialog").open'), false);
  assert.deepEqual(errors, []);
  ws.close();
} finally {
  browser.kill();
}
