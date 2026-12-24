# supportbadgers.org

Website of Friends of Badger Supports. Static HTML, no frameworks, built to be edited by non-technical staff on the live page.



**Status:** Pre-launch — the site is behind its pre-launch password gate. Support Badger Supports, Inc. is planned to take effect on 1 January 2027, and the site launches with it.

## Layout
- Root `.html` files are **generated** — do not edit them directly. Edit `tools/bodies/*.html`, then run `python3 tools/gen.py`. Shared header, footer, and crisis bar live in `tools/gen.py`.
- `assets/styles.css` — the whole design system. `assets/site.js` — motion + Wall of Support. `assets/gate.js` — pre-launch password. `assets/editor.js` + `assets/icons.js` — the on-page editor (behind `?edit`). `assets/finder.js` — filters the statically rendered Resource Finder; its data lives in `tools/finder-data.json` and is rendered by `tools/genfinder.py`.
- `content.json` — on-page edits (overrides; the built pages are the fallback). `history.json` — last 5 saved versions for undo.
- `worker.js` — reference copy of the Cloudflare Worker that saves edits to GitHub (the running copy lives in Cloudflare).
- `CNAME` + `.nojekyll` — GitHub Pages custom-domain + build config. `functions/_middleware.js` — a real password gate used **only** if hosted on Cloudflare Pages (Path B).

## Before any deploy
`python3 tools/gen.py` then `python3 tools/audit.py` (must pass), and `tools/shots.py` for screenshots. Copy, photo, and component rules live in the project skills: student-real-copy, fobs-design-system, photo-compliance-scan, site-audit-harness.

## Set-up and editing
- Deploy to GitHub Pages, the apex-domain DNS, the pre-launch password, and turning on the editor: **DEPLOY.md**.
- Day-to-day editing for staff: **HOW-TO-EDIT.md**.
- Project state and locked decisions: **SITE — Build Status & Locked Decisions.md**.

Built for Friends of Badger Supports · 2026.
