# supportbadgers.org — Build Status & Locked Decisions
Memory file for the site build + GitHub port. Update every session; never rewrite locked language.
Last updated: 2026-07-25 (v4.3).

## Where it stands
- Site content/design: **v4.2 complete** (16 pages, 42 photos, signature layer, audits clean). Source of truth: this repo (`badgersupports-site/`). Build history in `V4-BUILD-LOG.md`, then `V42-BUILD-LOG.md`.
- v4.2 (2026-07-25) added: the **edit layer** (`assets/editor.js` + `icons.js`, replacing `cms.js`) with text/link/format/icon/block/theme editing behind `?edit`; the **Resource Finder rendered statically** (82 cards in the HTML, complete with JS off, 4.5KB of script instead of 29KB); a **link check of all 85 resource URLs** (6 repaired, 3 removed); a **full-resolution photo compliance scan** (2 photos re-cropped, `up-arena.jpg` excluded for Motion W); sticky crisis bar; self-hosted fonts; and new audit gates for safe messaging, WCAG 2.2 Consistent Help, live regions, edit coverage, and image dimensions.
- GitHub port: **repo prepared, not yet pushed.** Apex CNAME, `.nojekyll`, `content.json`/`history.json` scaffold, `worker.js`, `gate.js`, `editor.js`, `functions/_middleware.js` all in place. gen.py stamps `data-edit*` / `data-block*` keys and wires gate + editor.
- Pre-launch gate: **client-side (Path A)** built and verified — `assets/gate.js`, default password `badgers2026` (change before sharing). Real server-side gate (Path B, Cloudflare Pages) also included but not the default.
- On-page editor: **built, publish off until wired** — set `workerUrl` in the `window.EDIT_CONFIG` block in `tools/gen.py` after deploying the Worker, then rebuild. Until then the editor still works locally (browser draft + export); only Publish needs the Worker.

## Pending Nicholas actions (accounts/DNS — mine to click, steps in DEPLOY.md)
1. Create/push the public repo `badgersupports-site` (GitHub Desktop).
2. Turn on GitHub Pages; set apex A/AAAA records at Squarespace; tick Enforce HTTPS.
3. Choose the gate: Path A (client, recommended) or Path B (Cloudflare Pages, real lock).
4. For the editor: create private `badgersupports-site-logs`, a fine-grained PAT (Contents R/W on both repos), deploy the `bs-site-editor` Worker (paste whole `worker.js`), set `EDIT_PASSWORD` + `GH_TOKEN` secrets, paste the Worker URL into the `EDIT_CONFIG` block in `tools/gen.py` and re-run `python3 tools/gen.py`.

## v4.3 (2026-07-25) — density + quality of life
- Pages are **15% shorter on desktop and 13% on mobile** (54,718→46,401px / 76,120→65,896px across 16 pages). Levers: `--section` 96px→60px, fixed 4:3 photo ratios in grids, 3-col grids going to **2 columns on mobile not 1**, `.steps`/`.pathway` side by side above 820px, line-height 1.6→1.55. Homepage 5.8→4.8 screens; finder 9.6→6.4 on mobile; get-help 4.0→2.8.
- **Desktop header is now sticky** under the crisis bar (≥900px only — on a phone the two together would be 120px of a 780px screen).
- **The two help pages were unreachable from the homepage.** `get-help.html` and `resource-finder.html` are now in the footer nav on all 16 pages (footer budget raised 6→8, audit gate added). Reaching the finder used to cost 2 taps and 2,644px of scrolling.
- **Finder search now knows the words students type** — "anxious"/"overwhelmed"/"lonely"/"someone to talk to" all returned 0 of 82; each record carries a search-only `syn` string (never rendered) built in `finder-data.json` and folded into `data-s` by genfinder.py.
- **"Basic needs" led with clinical services and "Free/low-cost" deleted every pantry.** 7 clinical entries un-filed from `basicneeds`; 25 food resources marked free + in person.
- Crisis bar on mobile 136px (17% of screen, 3 rows, label hidden) → **72px (9%), label restored**. get-help's crisis links were 23px tall (min-height ignored on an inline element) → 44px.
- Nav CTA is **"Support us"**; the homepage giving band makes Support us primary; all 13 mailto links carry a subject.

## Open, for Nicholas (from the v4.2 simulated-owner review — details in V42-BUILD-LOG.md)
- Mission paragraph: reviewer flags "living classroom," the statewide promise, and FoBS-develops-programs against the two-entity rule. Governance-locked, so a board call.
- 16 food pantries share one generic description; needs hours/offerings from the source sheet.
- Resource cards take their colour from `nth-child(4n+…)`; colour implies meaning it does not carry, and shifts on filter.
- `pt-openhouse.jpg` name badges: illegible at 1600px (passes), but recognisable to people who know them.
- Green CTA bands on home + what-we-sustain are thin; get-involved rows are starved next to tall photos.
- Whether to promise donors a letter either way once the IRS decides.
- **There is no way to give.** No amount, tier, monthly option, or processor — the only action on the site is "Email us". DECISION: stand up Stripe/Givebutter/PayPal, or stay email-only and publish three suggested amounts with what each covers.
- **No one is named on the site** and governance.html has no board, EIN, or financials (its "Documents" list is four website legal pages). A funder's screening stops there. DECISION: who is the named public contact, and what gets published.
- **No output numbers** — every figure describes the problem, none describes what Badger Supports does (groups per week, facilitators trained, attendance).
- **The 26 food pantries have no address, hours, or phone** (`loc` empty on all of them) and 17 share one identical description. Needs the real data from the source sheet.
- What FoBS money pays for that campus student-org funding does not — the first question a funder asks.

## Locked decisions
- Domain: **supportbadgers.org (apex)** → GitHub Pages via four A records (185.199.108–111.153) + four AAAA (2606:50c0:8000–8003::153), www → CNAME `<OWNER>.github.io`. (Not a single CNAME — this is a root domain, unlike style.badgersupports.org.)
- Hosting sibling to style.badgersupports.org: GitHub repo = source of truth; Cloudflare Worker = the only writer; content-as-data editing via `content.json`.
- Editable via editor: text (incl. rich text + links), images with alt, icons, per-element formatting from the brand token manifest, block move/duplicate/hide, and site-wide theme tokens. New pages and new section types still go via `tools/bodies/` + gen.py + a GitHub Desktop push.
- **Chrome is not editable, on purpose.** The crisis bar, header, and footer carry no edit handles, so no on-page edit can drop "option 9" from the UHS line. `tools/audit.py` enforces it.
- Editor is behind **`?edit`** (`requireQuery: true`) — no Edit button for ordinary visitors. See HOW-TO-EDIT.md.
- Owner/repo names to confirm: `<OWNER>` (Brand Guide used `nicholas-badgersupports`), site repo `badgersupports-site`, private log repo `badgersupports-site-logs`, Worker `bs-site-editor`.
- All content constraints from v4 hold: crisis trio every page, exact deductibility phrase, mission verbatim on About+Governance only, no names/BSN/Bucky/placeholders, WCAG AA, reduced-motion + no-JS complete.

## Gotchas already handled in the code
- `worker.js`'s `save()` merges EVERY override group, not just text/images — a merge that names only those two silently drops link, icon, style, block, and theme edits at publish time. `editor.js` normalises a draft through `mergeData` before applying, so a hand-edited or partial `content.json` can't throw and wipe all overrides.
- `tools/shots.py` stubs `gate.js`; without that the whole screenshot suite captures the password overlay instead of the site.
- `editor.js` cache-busts `content.json` (`?ts=`). `worker.js` is a complete module (avoids "no event handlers"), reads secrets as string or Secrets Store binding, keeps last 5 history snapshots, logs sign-ins best-effort to the private repo. Apex A/AAAA verified against GitHub docs 2026.
- On file:// preview, `content.json` fetch errors in console — expected; works on https.
