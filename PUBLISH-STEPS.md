# Putting supportbadgers.org online — step by step

**Repo name: `fobsweb`** (renamed from `badgersupports-site`, 8 August 2026).
The name costs nothing anywhere else — no page on the site references it, the
domain is driven by the `CNAME` file rather than the repo name, and GitHub Pages
does not care. One file did need it: `worker.js`, which the on-page editor's
Publish button uses to write back to the repo. That is corrected.

Everything here is free. Nothing goes public until step 12.

**Time:** about 20 minutes of clicking, then a short wait for GitHub to issue the
HTTPS certificate. **The domain is already pointed** — I checked the live DNS on
8 August 2026 — so the fiddly part of this job is already behind you.

**What you need open:** the `publish` folder I sent, GitHub Desktop, and a
browser signed in to github.com. You do **not** need Squarespace.

If something doesn't match what's written here, stop and tell me rather than
guessing. Every value below is already filled in for your accounts.

---

## Part 1 — Unpack the files (5 minutes)

**1.** In the `publish` folder, double-click `fobsweb-code.zip`
(the earlier one was named `badgersupports-site-code.zip` — either is the same site;
use the newest).
It makes a pile of files, not a folder.

**2.** Make a new folder called `fobsweb` and put all of those files inside it.
The folder name only decides what GitHub Desktop suggests as the repo name —
if your folder is still called `badgersupports-site`, that is fine, git does not
care, and you can rename the folder any time.

**3.** Inside `fobsweb`, make a folder called exactly `images`.

**4.** Double-click both image zips and put everything they produce inside that
`images` folder.

**5.** Check it looks right. Inside `fobsweb` you should see
`index.html` sitting at the top level — not inside another folder. Inside
`images` you should see about 126 files.

> **The one thing that goes wrong here:** unzipping sometimes gives you
> `fobsweb/fobsweb/`. If you see that, use the inner
> folder. Files nested one level too deep are the reason a published site shows
> "404" instead of a homepage.

**6.** Move the `fobsweb` folder to your `Documents/GitHub/` folder.
**Not into Google Drive** — Drive's syncing and git fight each other and you lose
work.

---

## Part 2 — Put it on GitHub (10 minutes)

**7.** Open GitHub Desktop → **File** → **Add Local Repository** → choose your
`fobsweb` folder.

It will say *"this directory does not appear to be a Git repository."* That is
expected. Click **create a repository**.

**8.** Name: `fobsweb`. Leave everything else alone. Click
**Create Repository**.

**9.** It now lists the files for a first commit. **It should say about 202
files.**

> **Check this number.** If it says 330-odd, the hidden `.gitignore` file didn't
> come across, and you would be publishing photos that were deliberately pulled
> for trademark reasons. Stop and tell me.

In the Summary box type `first commit`, then click **Commit to main**.

**10.** Click **Publish repository** at the top.

- Owner: `nicholas-badgersupports`
- Name: `fobsweb`
- **Untick "Keep this code private."**

> GitHub Pages needs a public repo on a free plan. The password gate is what
> keeps the site private, not the repo setting. See the honest limit in Part 5.

Click **Publish repository**.

---

## Part 3 — Turn on GitHub Pages (5 minutes)

**11.** In a browser go to
`github.com/nicholas-badgersupports/fobsweb` →
**Settings** → **Pages** (left sidebar).

- Source: **Deploy from a branch**
- Branch: **main**
- Folder: **/ (root)**
- Click **Save**.

**12.** Wait about a minute, then reload. There should be a green banner.

**Do not use the `nicholas-badgersupports.github.io/fobsweb/` address
to test it.** Because this repo carries a `CNAME` file, GitHub redirects that
address to `supportbadgers.org/fobsweb/`, which does not exist, and
you get a 404 that looks like a failed setup. **Test at `https://supportbadgers.org`
instead** — the domain is already pointed (Part 4).

You should see the password box. Type `badgers2026` and check the homepage loads.

If you get *"There isn't a GitHub Pages site here"*, give it another minute.
If you get a certificate warning, that is expected for the first few minutes —
see step 15.

The **Custom domain** box should already say `supportbadgers.org` — the repo
carries a `CNAME` file that fills it in. If it is empty, type it and Save.

## Part 4 — The domain (already done — just confirm it)

**Measured on 8 August 2026, and this is the good news: the DNS is already
correct. You have nothing to change at Squarespace.**

What is live right now:

```
supportbadgers.org       A     185.199.108.153  185.199.109.153
                               185.199.110.153  185.199.111.153
supportbadgers.org       AAAA  2606:50c0:8000::153  2606:50c0:8001::153
                               2606:50c0:8002::153  2606:50c0:8003::153
www.supportbadgers.org   CNAME nicholas-badgersupports.github.io
```

That is exactly the eight records plus the www alias that GitHub Pages wants for
a root domain. Someone set this up already. **Do not open Squarespace DNS and do
not delete anything** — the risky part of this whole job just disappeared.

**13.** Skip to step 15. There is nothing to do here.

**14.** *(Only if step 12 never works.)* Check in Squarespace that the records
above are still what is there, and that you are looking at **supportbadgers.org**
and not badgersupports.org. Those are two different domains in two different
zones, and badgersupports.org carries the Badger Supports website, the intranet
and the email. Nothing on this job requires touching it.

**15.** **The certificate.** Right now `https://supportbadgers.org` serves a
certificate that is not valid for that name. That is not a fault — it is exactly
what GitHub does while the domain is pointed at Pages but no repository has
claimed it. Publishing the repo in Part 2 is what claims it. Within a few
minutes to an hour GitHub issues a real certificate.

When it has, go to **Settings → Pages** and tick **Enforce HTTPS**. That box is
greyed out until GitHub has finished, which is why it is its own step. Check
back rather than waiting on the page.

> **If it looks broken only on your computer** and works on your phone, that is
> your machine remembering the old address. Try it on cellular data or in a
> private window.

## Part 5 — Before you share the link

The site is behind a password: `badgers2026`. To change it, open
`assets/gate.js` in TextEdit, change the word in quotes on the line that says
`GATE_PASSWORD`, save, then commit and push in GitHub Desktop.

**The honest limit, and please do repeat it to anyone you share this with:**
this password keeps casual visitors and Google out. It is **not** security. The
page is still sent to the browser, so anyone who knows to click "View Source"
can read the password. It is right for *"don't share this around yet."* It is
not right for protecting anything.

**On launch day:** change that same line to two empty quotes — `""` — commit,
push, and the site is public.

---

## Part 6 — Optional, and only when you want it

**The on-page editor.** Staff can already edit any page by adding `?edit` to the
address. Those edits stay in that person's own browser until a Cloudflare Worker
is wired up to publish them. That is Part 5 of `DEPLOY.md` — about 20 minutes,
needs a Cloudflare account and a GitHub token. It is not needed to launch.

**Search engines.** Once the gate is off: Google Search Console → add
`supportbadgers.org` → submit `https://supportbadgers.org/sitemap.xml`.

---

## How to change the site from now on

Wording and photos, no code: add `?edit` to a page's address and use the Edit
button. See `HOW-TO-EDIT.md`.

Anything structural: change the files in `tools/bodies/`, then in Terminal from
inside the folder:

```bash
python3 tools/gen.py
node ops/check.mjs
```

`check.mjs` ends with one plain sentence. If it says *"everything passed — this
is worth showing Nicholas,"* commit and push in GitHub Desktop and it is live in
about a minute. If it says anything else, don't push.

**Never edit the `.html` files sitting at the top of the folder.** They are
rebuilt from `tools/bodies/` every time, and your change disappears without
telling you.
