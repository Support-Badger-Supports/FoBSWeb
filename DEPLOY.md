# Deploying supportbadgers.org

The full plumbing to put this site on GitHub, gate it with a password before launch, and turn on the on-page editor so non-technical staff can change wording and images on the live site — the same rig as style.badgersupports.org, adapted for the **apex/root domain** supportbadgers.org.

Everything here is free. The steps that touch accounts or DNS are yours to click; this doc has the exact values already filled in for your account. Nothing publishes without you.

Your values (already filled in below): GitHub account **nicholas-badgersupports** · public site repo **badgersupports-site** · private log repo **badgersupports-site-logs** · Cloudflare Worker **bs-site-editor**.

---

## The shape in one paragraph
The site's files live in a **public GitHub repo**. GitHub Pages serves them at supportbadgers.org. A small **content.json** data file holds any on-page edits (the built pages are the fallback). A tiny **Cloudflare Worker** holds a GitHub token as a secret and is the only thing allowed to write to the repo — the page calls it to save edits, so no token ever sits in the public site. A **password gate** keeps the site private until launch. All free tier.

---

## Part 1 — Put the repo on GitHub

**The `.gitignore` is already written and already proved.** It was tested against a real commit
here: 202 files tracked, and the things that must never be public — the compliance-excluded
photos in `images/_excluded/`, macOS `.DS_Store` files, Python bytecode — correctly left out. Every
comment in it sits on its own line, because git reads a comment on the same line as a pattern as
*part of the pattern*, which is how the sibling project once staged a deploy credential for a
public push.

The repo history itself is not shipped (git stores every photo, which makes the archive too big to
hand over in one piece), so GitHub Desktop makes the first commit. That is the only difference.

Using GitHub Desktop:
1. Unzip `badgersupports-site` and move the folder to `Documents/GitHub/` (**not** inside Google Drive — Drive's sync fights git).
2. GitHub Desktop → File → **Add Local Repository** → choose the `badgersupports-site` folder → it will say "this directory is not a repository" → click **create a repository** → Name `badgersupports-site` → Create Repository.
3. It shows the files as the first commit — **it should say about 202 files, not 330.** If it shows the `_excluded` photos, the `.gitignore` did not come across; stop and tell me. Summary: `first commit` → **Commit to main**.
4. **Publish repository** → Owner `nicholas-badgersupports` → **uncheck "Keep this code private"** (GitHub Pages needs a public repo on a free plan; the password gate handles privacy) → Publish.

Anything you change later: GitHub Desktop shows the changed files, you write a summary, commit, push. A push to `main` is what publishes.

The files must sit at the **repo root** (`index.html` at the top level, not inside a subfolder) — nested files make Pages 404. If you unzipped and got a `badgersupports-site/badgersupports-site/` double folder, use the inner one.

## Part 2 — Turn on GitHub Pages
On github.com open **nicholas-badgersupports/badgersupports-site** → Settings → Pages → Source: **Deploy from a branch** → Branch **main** → **/ (root)** → Save. Wait ~1 minute for the green build. It goes live at:

```
https://nicholas-badgersupports.github.io/badgersupports-site/
```

The `CNAME` file (contains `supportbadgers.org`) and the empty `.nojekyll` file are already in the repo, so the Custom domain box should already read `supportbadgers.org`.

## Part 3 — Point the apex domain (the one real difference from the Brand Guide)
supportbadgers.org is a **root/apex domain**, not a subdomain like `style.`, so it needs **A/AAAA records**, not a single CNAME. In Squarespace → Settings → Domains → **supportbadgers.org** → DNS / DNS Settings:

1. **Remove** any existing apex records that point the root at Squarespace's own site (a `@` A record, or a "Squarespace default" / parking / forwarding record). Leave MX and email records alone.
2. Add these **four A records** — Host `@` (or blank for root), each pointing to one IP:

   ```
   @   A   185.199.108.153
   @   A   185.199.109.153
   @   A   185.199.110.153
   @   A   185.199.111.153
   ```
3. Add these **four AAAA records** — Host `@` (IPv6; recommended):

   ```
   @   AAAA   2606:50c0:8000::153
   @   AAAA   2606:50c0:8001::153
   @   AAAA   2606:50c0:8002::153
   @   AAAA   2606:50c0:8003::153
   ```
4. Add one **CNAME** so www redirects to the root:

   ```
   www   CNAME   nicholas-badgersupports.github.io
   ```

If Squarespace refuses apex A records and offers **ALIAS/ANAME** instead, use one ANAME: `@ → nicholas-badgersupports.github.io`.

Back in Settings → Pages, Custom domain should read `supportbadgers.org`. When the DNS check passes (minutes to a day), tick **Enforce HTTPS**. Quick check from a terminal: `dig supportbadgers.org +short` should return the four `185.199.x.153` IPs.

## Part 4 — The pre-launch password (pick one)

**Path A — recommended, pure GitHub, matches the Brand Guide.** The gate is already built in. Open `assets/gate.js`, change:

```js
var GATE_PASSWORD = "badgers2026"; // <-- set to your passphrase
```

Commit and push. Visitors get a password screen (and search engines get `noindex`) until they enter it. **Honest limit:** this is client-side — it keeps casual visitors and search engines out, but the page HTML still reaches the browser, so someone who opens "View Source" can read it. It's for "don't share it around yet," not a vault. **Launch day:** set it to `""` and push — the site is public.

**Path B — a true server-side lock, if you want one during preview.** Serve the same repo on **Cloudflare Pages** instead of GitHub Pages (Cloudflare → Workers & Pages → Create → Pages → Connect to Git → `badgersupports-site`; build command empty, output `/`). The included `functions/_middleware.js` returns a real 401 password prompt while a `STAGING_PASSWORD` variable is set (Pages → Settings → Environment variables). Delete that variable to go public. Real gate, but the apex domain then needs its DNS on Cloudflare (move nameservers) — a bigger change. The editor below still works the same.

Recommendation: **Path A** now — it only needs to hold for a few weeks before launch; switch to Path B if the preview must be genuinely locked.

## Part 5 — Turn on the on-page editor (the day-to-day editing)
Lets a signed-in editor change **wording and images on the live page** with no code, exactly like style.badgersupports.org.

**5a. Private log repo.** github.com → New repository → Owner `nicholas-badgersupports` → Name `badgersupports-site-logs` → **Private** → check **Add a README** (gives it a `main` branch) → Create. Holds sign-in logs (emails/IPs), so it stays private.

**5b. GitHub token (fine-grained).** github.com → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
- Token name: `bs-site-editor`. Expiration: 1 year (calendar reminder to renew).
- Resource owner: **nicholas-badgersupports**.
- Repository access → **Only select repositories** → pick **both** `badgersupports-site` **and** `badgersupports-site-logs`.
- Permissions → Repository permissions → **Contents: Read and write** (Metadata: Read auto-adds; leave everything else No access).
- Generate token → copy the `github_pat_…` value (you paste it into Cloudflare once, in 5d — never into the site).

**5c. Deploy the Worker.** dash.cloudflare.com → Workers & Pages → Create → **Create Worker** (not "import a repository") → Name `bs-site-editor` → Deploy → **Edit code** → delete the sample → paste the **entire** `worker.js` from this repo → Deploy. (A partial paste gives Cloudflare's "No event handlers were registered" error.) The constants at the top of `worker.js` are already set to your names (`OWNER = "nicholas-badgersupports"`, `REPO = "badgersupports-site"`, `LOG_REPO = "badgersupports-site-logs"`).

**5d. Secrets.** Worker → Settings → Variables and Secrets → add two **Secrets** and Deploy:
- `EDIT_PASSWORD` — the shared editor password (keep it in the team password manager).
- `GH_TOKEN` — the `github_pat_…` from 5b.

**5e. Wire the page to the Worker.** Copy the Worker's URL from its Cloudflare page (looks like `https://bs-site-editor.nicholas-xxxx.workers.dev`). Open `tools/gen.py`, find the `window.EDIT_CONFIG` line in the `EDIT_LAYER` block, and set:

```js
window.EDIT_CONFIG = { workerUrl:"https://bs-site-editor.nicholas-xxxx.workers.dev", file:"content.json", requireQuery:true, maxImgWidth:1600 };
```

Then rebuild: `python3 tools/gen.py`. The key is `workerUrl`, lower-case w — an older version of this document said `WORKER_URL`, which is not the name the code reads.

Commit and push. An **Edit** button appears bottom-right on the live site. Sign in with any `@badgersupports.org` email + the `EDIT_PASSWORD`, edit text/images, Save — the change commits to GitHub and is live in ~1 minute.

**What the editor covers vs not.** Text (headings, paragraphs, captions) and images, per page, saved into `content.json`. New sections and layout go the other way: edit `tools/bodies/*.html`, run `python3 tools/gen.py`, push (Part 7). If an on-page edit and a body edit ever disagree, the on-page value wins at display time — to bake an on-page edit into the source, copy it into the body file and clear that key from `content.json`.

## Part 6 — Launch day checklist
1. Remove the gate: Path A → `GATE_PASSWORD = ""` in `assets/gate.js`, push; Path B → delete the `STAGING_PASSWORD` variable and redeploy.
2. ~~Self-host the fonts.~~ **Done, 25 July 2026.** Montserrat and Caveat are in `assets/fonts/` (120 KB, latin subset, `font-display: swap`), and the privacy policy's Google Fonts disclosure was removed because it had stopped being true. `tools/audit.py` now fails the build if the policy and the code ever disagree about this again.
3. Google Search Console → verify supportbadgers.org → submit `https://supportbadgers.org/sitemap.xml`.
4. From here, every push to `main` redeploys automatically.

## Part 7 — Editing the code later (structure/layout)
For anything the on-page editor doesn't cover: edit `tools/bodies/*.html` (never the generated root `.html` files) → `python3 tools/gen.py` → `python3 tools/audit.py` (must pass) → GitHub Desktop: Commit to main → Push origin. Live in ~1 minute.

## Gotchas (all paid for once already on the Brand Guide)
- 404 after publish → files nested in a subfolder; move them to the repo root (watch for the double `badgersupports-site/badgersupports-site/` from unzipping).
- "No event handlers registered" → re-paste the **whole** `worker.js`.
- Secret not read → per-Worker secrets are `env.NAME`; Secrets Store bindings are `await env.NAME.get()`. The `readSecret` helper in `worker.js` handles both.
- Edit button missing → the editor is behind `?edit`: add it to the address (`/about.html?edit`). If it is still missing, the browser cached the old file — hard-refresh (⌘⇧R) / incognito; give Pages ~1 min.
- Publish button missing → `workerUrl` still empty in the `EDIT_CONFIG` block in `tools/gen.py`, or the site was not rebuilt after setting it.
- Change not showing → the change may still be a local draft; click **Publish**. Otherwise Pages rebuild lag (~1 min) + content cache; `editor.js` already cache-busts `content.json`. Hard-refresh.
- Old/parked page only on your machine → local DNS cache; it's live for others. Test on cellular / incognito, or flush DNS.
- Worker can't write the log repo → the token must include `badgersupports-site-logs` with Contents R/W, and that repo must have a README (a `main` branch). Editing still works regardless — logging is best-effort.

## Where everything lives
| Thing | Value |
|---|---|
| Public site repo | nicholas-badgersupports/badgersupports-site |
| GitHub Pages test URL | https://nicholas-badgersupports.github.io/badgersupports-site/ |
| Live URL | https://supportbadgers.org (GitHub Pages + Squarespace apex A/AAAA) |
| www | CNAME → nicholas-badgersupports.github.io |
| Cloudflare Worker | bs-site-editor (its `*.workers.dev` URL → `workerUrl` in the `EDIT_CONFIG` block of `tools/gen.py`, then rebuild) |
| Secrets (Cloudflare) | `EDIT_PASSWORD`, `GH_TOKEN` |
| Private sign-in log repo | nicholas-badgersupports/badgersupports-site-logs → `signins.jsonl` |
| Pre-launch gate | `assets/gate.js` → `GATE_PASSWORD` (Path A) |
| Local clone (for pushing) | Documents/GitHub/badgersupports-site |
| Editable content | `content.json` (edits), `history.json` (undo, last 5) |

Built for Friends of Badger Supports · 2026.
