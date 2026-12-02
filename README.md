# Portfolio Website v2

Static site (HTML/CSS/JS, no build step) for Ashish Gupta's portfolio. v1 lives in `../Portfolio Website` for comparison.

- Run locally: `powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8082` → http://localhost:8082/
- Page: `index.html` · Styles: `css/site.css` · Behaviour: `js/main.js` · Media: `assets/`
- Sub-pages (same CSS/JS): `product-design.html` (app catalogue) and `real-estate.html` (real estate work, ads and results).
- App walkthrough loops (`assets/ui/pd-*`) are built from screen captures with `project-notes/tools/walk.ps1`.
- After changing CSS/JS, bump the `?v=` query on the links in every page.
- Hosting: Netlify, connected to GitHub `ashishgupta1350/ashish-gupta-portfolio` (branch `main`). Every push deploys.
  `netlify.toml` publishes the repo root and strips private working files during the build.
- Notes and TODOs: `project-notes/handoff.md`
