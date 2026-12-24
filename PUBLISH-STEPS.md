# Putting supportbadgers.org online

**Almost all of this is now a script.** Two double-clicks and one paste.

Repo: `nicholas-badgersupports/fobsweb`. Domain: already pointed at GitHub —
I checked the live DNS, and Squarespace does not need touching.

---

## Already done for you

The folder in `publish/badgersupports-site` is assembled and ready: 17 pages,
126 images, the current code, and a first commit already made — 206 files, with
the compliance-excluded photos and macOS junk correctly left out.

---

## Step 1 — Make a GitHub token (3 minutes, once)

1. Open **https://github.com/settings/tokens/new**
2. Note: `fobsweb publish` · Expiration: **90 days**
3. Tick the **`repo`** box — the whole box. It needs that to create the
   repository and turn on Pages.
4. **Generate token**, then copy it.

GitHub shows a token exactly once, which is why this part cannot be automated.
You can revoke it any time from that same page, and the script offers to keep it
in your Keychain so you never type it again.

## Step 2 — Double-click `publish.command`

It is in the site folder. The first time, macOS may refuse to open it because it
came from the internet — **right-click it → Open → Open**. After that a normal
double-click works.

It will ask for the token, then do all of this on its own:

- create the `fobsweb` repository, public
- commit anything uncommitted and push
- turn on GitHub Pages, pointed at `main`
- set the custom domain to supportbadgers.org
- wait for GitHub to issue the HTTPS certificate, then turn on Enforce HTTPS
- **open the live address and tell you what it actually saw there**

It stops with a plain sentence if anything is wrong, and it never force-pushes
or deletes. Running it again is safe — it picks up wherever it got to. If the
certificate is slow, it says so and you just run it again later.

## Step 3 — Look at it

Open **https://supportbadgers.org**. You should get the password screen; the
password is in `assets/gate.js` (`badgers2026` today).

That is the whole job.

---

## From now on: changing the site

Change wording or a photo → add `?edit` to any page's address and use the Edit
button. Nothing else needed. See `HOW-TO-EDIT.md`.

Anything bigger → edit the files in `tools/bodies/`, then **double-click
`update.command`**. It rebuilds the pages, runs every check, and **refuses to
publish if anything fails**. If they pass it shows you exactly what changed,
asks you to confirm, asks for one line about what you did, pushes, and waits
until the live site is serving.

**Never edit the `.html` files at the top of the folder.** They are rebuilt from
`tools/bodies/` every time, and your change disappears without telling you.

---

## When you launch

Open `assets/gate.js`, change the password to two empty quotes — `""` — and
double-click `update.command`. The site is public.

**Say this to anyone you share the preview link with:** the password keeps
casual visitors and Google out. It is *not* security. The page still reaches the
browser, so someone who clicks "View Source" can read it. It is right for
"don't share this around yet," and nothing more.

---

## If something goes wrong

The scripts stop with a plain sentence rather than a stack trace. Send me that
sentence.

Three known ones:

- **"GitHub has commits your folder does not"** — this happens when the
  repository was made on github.com with **"Add a README"** ticked. GitHub made
  one commit, your folder has its own, and neither descends from the other. It
  is not damage. The script now offers to join them: both commits are kept, and
  where a file exists on both sides the site's version wins. Nothing is deleted
  and nothing is force-pushed. Answer `y`.
- **The site 404s with everything else looking right** — the repository is
  private, and GitHub Pages will not serve a private repo on a free plan. The
  script now checks this and offers to make it public. The password gate is what
  keeps the site private, not the repo setting.
- **"Unable to create index.lock"** — both scripts clear this automatically now.
  It came from the folder being prepared over the desktop bridge, which can make
  files but not delete them, so git's own lock files were left behind.
- **A site that looks broken only on your Mac** and works on your phone is your
  machine remembering the old address. Try cellular data or a private window.

`DEPLOY.md` is the longer reference behind all of this, including the optional
Cloudflare Worker that makes the on-page editor's Publish button work.
