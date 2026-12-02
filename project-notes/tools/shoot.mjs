// Screenshots web pages with headless Edge over the DevTools protocol (no dependencies).
//   node shoot.mjs job.json
// job.json: { "width": 390, "height": 844, "dpr": 2, "shots": [
//   { "url": "http://...", "out": "a.png", "wait": 2500, "eval": "js run before the shot",
//     "selector": "css: capture only this element (nth via index)", "index": 0, "full": false } ] }
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";

const job = JSON.parse(readFileSync(process.argv[2], "utf8"));
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "shoot-"));
const edge = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--mute-audio", "--ignore-certificate-errors", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(path, method = "GET") {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}${path}`, { method }); return await r.json(); } catch { await sleep(200); }
  }
  throw new Error("Edge did not start");
}

const target = await json("/json/new?about:blank", "PUT");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
});
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: job.width, height: job.height, deviceScaleFactor: job.dpr || 1, mobile: !!job.mobile });
if (job.mobile) await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36" });

let lastUrl = null;
for (const s of job.shots) {
  if (s.url && s.url !== lastUrl) { await send("Page.navigate", { url: s.url }); lastUrl = s.url; }
  await sleep(s.wait ?? 2000);
  if (s.eval) { await send("Runtime.evaluate", { expression: s.eval, awaitPromise: true }); await sleep(s.after ?? 800); }
  if (s.each) {
    // One normal viewport shot per match, with the element's on-screen box in <out>-NN.json for cropping
    const n = (await send("Runtime.evaluate", { expression: `document.querySelectorAll(${JSON.stringify(s.each)}).length`, returnByValue: true })).result.value;
    for (let i = 0; i < n; i++) {
      const r = await send("Runtime.evaluate", { expression: `(() => { const el = document.querySelectorAll(${JSON.stringify(s.each)})[${i}]; window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 20); const b = el.getBoundingClientRect(); return JSON.stringify({x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height)}); })()`, returnByValue: true });
      await sleep(s.settle ?? 700);
      const shot = await send("Page.captureScreenshot", { format: "png" });
      const base = s.out.replace(/\.png$/, "") + "-" + String(i).padStart(2, "0");
      mkdirSync(dirname(base), { recursive: true });
      writeFileSync(base + ".png", Buffer.from(shot.data, "base64"));
      writeFileSync(base + ".json", r.result.value);
    }
    console.log("saved", n, "shots for", s.each);
    continue;
  }
  const params = { format: "png", captureBeyondViewport: !!s.full };
  if (s.boxes) {
    // Full-page shot plus the page boxes of every match, written to <out>.json for cropping
    // grow the viewport to the whole page first, then measure, so nothing reflows between the two
    const m = await send("Page.getLayoutMetrics");
    await send("Emulation.setDeviceMetricsOverride", { width: job.width, height: Math.ceil(m.cssContentSize.height), deviceScaleFactor: job.dpr || 1, mobile: !!job.mobile });
    await sleep(1500);
    const r = await send("Runtime.evaluate", { expression: `JSON.stringify([...document.querySelectorAll(${JSON.stringify(s.boxes)})].map(el => { const b = el.getBoundingClientRect(); return {x: Math.round(b.left + scrollX), y: Math.round(b.top + scrollY), w: Math.round(b.width), h: Math.round(b.height)}; }))`, returnByValue: true });
    writeFileSync(s.out + ".json", r.result.value);
  }
  if (s.selector) {
    const r = await send("Runtime.evaluate", { expression: `(() => { const el = document.querySelectorAll(${JSON.stringify(s.selector)})[${s.index || 0}]; if (!el) return null; el.scrollIntoView({block: "center"}); const b = el.getBoundingClientRect(); return JSON.stringify({x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height}); })()`, returnByValue: true });
    if (!r.result.value) { console.log("MISSING", s.selector, s.index || 0); continue; }
    const b = JSON.parse(r.result.value);
    await sleep(300);
    Object.assign(params, { clip: { x: b.x, y: b.y, width: b.w, height: b.h, scale: 1 }, captureBeyondViewport: true });
  }
  const shot = await send("Page.captureScreenshot", params);
  mkdirSync(dirname(s.out), { recursive: true });
  writeFileSync(s.out, Buffer.from(shot.data, "base64"));
  console.log("saved", s.out);
}
ws.close();
edge.kill();
await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
