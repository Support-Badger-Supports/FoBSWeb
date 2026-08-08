# Putting supportbadgers.org online — step by step

Everything here is free. Nothing goes public until step 12.

**Time:** about 40 minutes of clicking, then a wait for DNS that can be anything
from ten minutes to a day. You can stop after any step and pick it up later.

**What you need open:** the `publish` folder I sent, GitHub Desktop, a browser
signed in to github.com, and a browser signed in to Squarespace.

If something doesn't match what's written here, stop and tell me rather than
guessing. Every value below is already filled in for your accounts.

---

## Part 1 — Unpack the files (5 minutes)

**1.** In the `publish` folder, double-click `badgersupports-site-code.zip`.
It makes a pile of files, not a folder.

**2.** Make a new folder called exactly `badgersupports-site` and put all of
those files inside it.

**3.** Inside `badgersupports-site`, make a folder called exactly `images`.

**4.** Double-click both image zips and put everything they produce inside that
`images` folder.

**5.** Check it looks right. Inside `badgersupports-site` you should see
`index.html` sitting at the top level — not inside another folder. Inside
`images` you should see about 126 files.

> **The one thing that goes wrong here:** unzipping sometimes gives you
> `badgersupports-site/badgersupports-site/`. If you see that, use the inner
> folder. Files nested one level too deep are the reason a published site shows
> "404" instead of a homepage.

**6.** Move the `badgersupports-site` folder to your `Documents/GitHub/` folder.
**Not into Google Drive** — Drive's syncing and git fight each other and you lose
work.

---

## Part 2 — Put it on GitHub (10 minutes)

**7.** Open GitHub Desktop → **File** → **Add Local Repository** → choose your
`badgersupports-site` folder.

It will say *"this directory does not appear to be a Git repository."* That is
expected. Click **create a repository**.

**8.** Name: `badgersupports-site`. Leave everything else alone. Click
**Create Repository**.

**9.** It now lists the files for a first commit. **It should say about 202
files.**

> **Check this number.** If it says 330-odd, the hidden `.gitignore` file didn't
> come across, and you would be publishing photos that were deliberately pulled
> for trademark reasons. Stop and tell me.

In the Summary box type `first commit`, then click **Commit to main**.

**10.** Click **Publish repository** at the top.

- Owner: `nicholas-badgersupports`
- Name: `badgersupports-site`
- **Untick "Keep this code private."**

> GitHub Pages needs a public repo on a free plan. The password gate is what
> keeps the site private, not the repo setting. See the honest limit in Part 5.

Click **Publish repository**.

---

## Part 3 — Turn on GitHub Pages (5 minutes)

**11.** In a browser go to
`github.com/nicholas-badgersupports/badgersupports-site` →
**Settings** → **Pages** (left sidebar).

- Source: **Deploy from a branch**
- Branch: **main**
- Folder: **/ (root)**
- Click **Save**.

**12.** Wait about a minute, then reload. There should be a green banner with a
link. Click it. **The site is now live at the GitHub address** — you should see
the password box. Type `badgers2026` and check the homepage loads.

If you get a 404 instead, the files are nested a folder too deep. Go back to
step 5.

The **Custom domain** box should already say `supportbadgers.org` — the repo
carries a `CNAME` file that fills it in. If it's empty, type it and Save.

---

## Part 4 — Point the domain at it (10 minutes, then a wait)

This is the fiddly part, and it is fiddly for one reason:
**supportbadgers.org is a root domain, not a subdomain.** A root domain cannot
use the single CNAME record that `style.badgersupports.org` uses. It needs eight
records instead. Getting this wrong is the most common reason a domain never
starts working.

**13.** Squarespace → **Settings** → **Domains** → **supportbadgers.org** →
**DNS Settings**.

**14.** Look for existing records that point the root of the domain at
Squarespace's own site — a record whose Host is `@` or blank, of type `A`, or
anything labelled parking or forwarding. **Delete those.**

**Leave every MX record alone.** Those are email. Deleting them stops mail.

**15.** Add four **A** records. Host `@` (some screens want it blank for the
root). Same host four times, one per address:

```
@   A   185.199.108.153
@   A   185.199.109.153
@   A   185.199.110.153
@   A   185.199.111.153
```

**16.** Add four **AAAA** records, same idea. These are the IPv6 versions:

```
@   AAAA   2606:50c0:8000::153
@   AAAA   2606:50c0:8001::153
@   AAAA   2606:50c0:8002::153
@   AAAA   2606:50c0:8003::153
```

**17.** Add one **CNAME** so the www address works too:

```
www   CNAME   nicholas-badgersupports.github.io
```

> If Squarespace refuses to let you add A records on the root and offers
> **ALIAS** or **ANAME** instead, use one of those pointing at
> `nicholas-badgersupports.github.io`, and skip steps 15 and 16.

**18.** Save, and wait. Ten minutes is common; a full day is possible and
normal. Nothing is broken while you wait.

**19.** When `supportbadgers.org` loads the password box, go back to
GitHub → Settings → Pages and tick **Enforce HTTPS**. The tickbox is greyed out
until GitHub has checked the domain, which is why this is a separate step.

> **If it looks broken only on your computer** and works on your phone, that is
> your machine remembering the old address. Try it on cellular data or in a
> private window.

---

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
