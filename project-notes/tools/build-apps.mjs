// Builds one page per app (apps/<slug>.html) from apps-data.mjs.
//   node project-notes/tools/build-apps.mjs
// Edit the copy in apps-data.mjs, not the generated HTML: a rebuild overwrites it.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { apps, CSS_V, JS_V } from "./apps-data.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, "apps");
mkdirSync(out, { recursive: true });

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Copy may use **bold**; everything else is escaped
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const ratio = (m) => (m.w && m.h ? ` style="aspect-ratio: ${m.w} / ${m.h}"` : "");

function asset(p) {
  const file = join(root, "assets", p);
  if (!existsSync(file)) throw new Error("Missing asset: assets/" + p);
  return "../assets/" + p;
}

// One screen: an image (opens in the lightbox) or a looping video
function media(m, alt) {
  const kind = { phone: "shot-phone", framed: "shot-framed", desk: "shot-desk" }[m.t];
  const extra = m.two ? " two" : "";
  if (m.video) {
    const deskCls = m.t === "desk" ? " device-desk" : "";
    return `<figure class="device ${kind}${deskCls}${extra}"><video muted loop playsinline preload="none"${ratio(m)} data-poster="${asset(m.video + ".webp")}" data-src="${asset(m.video + ".mp4")}" aria-label="${esc(alt)}"></video></figure>`;
  }
  const src = asset(m.src);
  return `<button class="${kind}${extra}" data-full="${src}"><img${ratio(m)} data-src="${src}" alt="${esc(m.alt || alt)}" loading="lazy"></button>`;
}

function stage(app) {
  const s = app.stage;
  if (!s) return "";
  const parts = [];
  if (s.desk) parts.push(`<figure class="device device-desk"><video muted loop playsinline preload="none" data-poster="${asset(s.desk + ".webp")}" data-src="${asset(s.desk + ".mp4")}" aria-label="${esc(app.name)} desktop walkthrough"></video></figure>`);
  for (const p of s.phones || []) {
    const cls = p.framed ? "device-shot" : "device-phone";
    const cap = p.cap ? `<figcaption class="device-cap">${esc(p.cap)}</figcaption>` : "";
    parts.push(`<figure class="device ${cls}"><video muted loop playsinline preload="none" style="aspect-ratio: ${p.w} / ${p.h}" data-poster="${asset(p.video + ".webp")}" data-src="${asset(p.video + ".mp4")}" aria-label="${esc(app.name)} walkthrough"></video>${cap}</figure>`);
  }
  const cls = s.desk ? (s.phones && s.phones.length ? "has-desk has-phone" : "has-desk") : "phones-only";
  return `<div class="app-stage reveal"><div class="devices ${cls}">${parts.join("")}</div></div>`;
}

function page(app, i) {
  const next = apps[(i + 1) % apps.length];
  const prev = apps[(i - 1 + apps.length) % apps.length];
  const tags = app.tags.map((t) => `<span${t.c ? ` class="${t.c}"` : ""}>${esc(t.l)}</span>`).join("");
  // Every page gets a main button on top: the APK when it can be shared, otherwise an email request
  const ask = app.ask || "Ask for the app";
  const dl = app.download
    ? `<a class="btn btn-primary download-btn" href="${esc(app.download.url)}" target="_blank" rel="noopener">Download the APK</a>`
    : `<a class="btn btn-primary" href="mailto:ashishgupta1350@gmail.com?subject=${encodeURIComponent(ask.replace(/^Ask for /, "") + ": " + app.name)}">${esc(ask)}</a>`;
  const live = app.link ? `<a class="btn btn-glass" href="${esc(app.link.url)}" target="_blank" rel="noopener">${esc(app.link.label)}</a>` : "";
  const note = app.download && app.download.note ? `<p class="note">${esc(app.download.note)}</p>` : app.askNote ? `<p class="note">${esc(app.askNote)}</p>` : "";
  const features = app.features
    .map(
      (f) => `
          <article class="feature glass reveal">
            <div class="feature-text">
              <h3>${esc(f.h)}</h3>
              ${f.p.map((p) => `<p>${rich(p)}</p>`).join("\n              ")}
            </div>
            <div class="feature-media">${f.m.map((m) => media(m, `${app.name}: ${f.h}`)).join("")}</div>
          </article>`
    )
    .join("");

  return `<!doctype html>
<html lang="en" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(app.name)} | Ashish Gupta</title>
  <meta name="description" content="${esc(app.meta)}">
  <meta name="theme-color" content="#f5f5f7">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400;14..32,500;14..32,600;14..32,700&display=swap" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="../css/site.css?v=${CSS_V}">
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="logo" href="../index.html">Ashish Gupta</a>
      <button class="nav-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Menu"><span></span><span></span></button>
      <nav id="site-nav" class="site-nav" aria-label="Main">
        <a href="#top">Overview</a>
        <a href="#features">Features</a>
        <span class="nav-sep" aria-hidden="true"></span>
        <div class="nav-pages" aria-label="Pages">
          <a class="nav-page" href="../index.html">Home</a>
          <a class="nav-page" href="../product-design.html" aria-current="page">Product Design</a>
          <a class="nav-page" href="../real-estate.html">Real Estate</a>
        </div>
        <a class="nav-cta" href="#contact">Let's talk</a>
      </nav>
    </div>
  </header>

  <main id="top">
    <section class="page-hero app-hero">
      <div class="hero-mesh" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="container">
        <a class="crumb reveal" href="../product-design.html#${app.slug}"><span aria-hidden="true">‹</span> All apps</a>
        <p class="eyebrow reveal">${esc(app.eyebrow)}</p>
        <h1 class="reveal">${esc(app.name)}</h1>
        <p class="lead reveal">${rich(app.intro)}</p>
        <div class="meta-row reveal">${tags}</div>
        <div class="app-actions reveal">${dl}${live}<a class="btn-link" href="#features">See what it does <span aria-hidden="true">›</span></a>${note}</div>
        ${stage(app)}
      </div>
    </section>

    <section id="features" class="section section-apps" style="padding-top: 40px;">
      <div class="container">
        <div class="section-head reveal">
          <p class="eyebrow">What it does</p>
          <h2>${esc(app.featuresTitle || "Here's what's inside.")}</h2>
        </div>
        <div class="features">${features}
        </div>
        <p class="built-with reveal">Built with <b>${esc(app.stack)}</b>${app.honest ? `. ${esc(app.honest)}` : "."}</p>
        <nav class="next-app reveal" aria-label="More apps">
          <a href="${prev.slug}.html">‹ ${esc(prev.name)}</a>
          <a href="${next.slug}.html">${esc(next.name)} ›</a>
        </nav>
      </div>
    </section>

    <section id="contact" class="section contact">
      <div class="hero-mesh mesh-soft" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="container contact-inner reveal">
        <h2>Have a product to build? Let's talk.</h2>
        <div class="contact-actions">
          <button class="btn btn-primary" type="button" data-copy="ashishgupta1350@gmail.com">Copy email</button>
          <a class="btn btn-glass" href="https://linkedin.com/in/ashishgupta1350" target="_blank" rel="noopener">LinkedIn</a>
          <a class="btn btn-glass" href="../product-design.html">All apps</a>
        </div>
        <p class="contact-mail">ashishgupta1350@gmail.com</p>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container">
      <p>© <span data-year></span> Ashish Gupta · Delhi NCR</p>
    </div>
  </footer>

  <dialog class="lightbox" aria-label="Preview">
    <button class="lightbox-close" type="button" aria-label="Close">×</button>
    <div class="lightbox-body"></div>
  </dialog>

  <script src="../js/main.js?v=${JS_V}"></script>
</body>
</html>
`;
}

apps.forEach((app, i) => {
  writeFileSync(join(out, app.slug + ".html"), page(app, i), "utf8");
  console.log("apps/" + app.slug + ".html  " + app.features.length + " features");
});

// Personal-app cards on product-design.html, between <!--APPCARDS--> and <!--/APPCARDS-->
const CARD_ORDER = ["whisperash", "passdrawer", "storage", "aftertone", "redframe", "reelhouse", "hindsight"];
const cards = apps
  .filter((a) => a.card)
  .sort((a, b) => CARD_ORDER.indexOf(a.slug) - CARD_ORDER.indexOf(b.slug))
  .map((a) => {
    const c = a.card;
    const cls = c.desk ? "device-desk" : c.framed ? "device-shot" : "device-phone";
    const tags = a.tags.map((t) => `<span${t.c ? ` class="${t.c}"` : ""}>${esc(t.l)}</span>`).join("");
    const rel = (p) => asset(p).replace(/^\.\.\//, "");
    const dl = a.download ? `<a class="btn-link" href="${esc(a.download.url)}" target="_blank" rel="noopener">Download APK ›</a>` : "";
    return `
          <article class="app-card glass reveal" id="${a.slug}">
            <figure class="device ${cls}"><video muted loop playsinline preload="none" style="aspect-ratio: ${c.w} / ${c.h}" data-poster="${rel(c.video + ".webp")}" data-src="${rel(c.video + ".mp4")}" aria-label="${esc(a.name)} walkthrough"></video></figure>
            <div class="app-card-text">
              <div class="meta-row">${tags}</div>
              <h3>${esc(a.name)}</h3>
              <p>${rich(c.text)}</p>
              <div class="btn-row"><a class="btn btn-primary" href="apps/${a.slug}.html">See all features</a>${dl}</div>
            </div>
          </article>`;
  })
  .join("");
const pd = join(root, "product-design.html");
const html = readFileSync(pd, "utf8");
const re = /<!--APPCARDS-->[\s\S]*?<!--\/APPCARDS-->/;
if (!re.test(html)) throw new Error("APPCARDS markers missing in product-design.html");
writeFileSync(pd, html.replace(re, `<!--APPCARDS-->${cards}\n          <!--/APPCARDS-->`), "utf8");
console.log("product-design.html  " + apps.filter((a) => a.card).length + " personal app cards");
