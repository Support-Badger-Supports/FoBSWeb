---
describes:
  - tools/gen.py
  - ops/check.mjs
  - DEPLOY.md
checked: 2026-07-25
---

# RUN.md — the operating contract for supportbadgers.org

`CLAUDE.md` says how to behave. **This file says what to do next.** Where the two disagree,
this file and the source code win, and `CLAUDE.md` gets corrected in the same session.

Last updated: 25 July 2026.

---

## 1 · Start of session, in order

1. Read `CLAUDE.md` and this file. That is the whole bootstrap.
2. Read the **STATE block** at the top of `BUILD-STATE.md` — twelve lines, not the file.
3. Take the top unblocked row from the queue below. Open **that one item**, not the queue file.
4. Build. Refold. Run `node ops/check.mjs`.
5. Update the STATE block, update the queue row, and end the reply with 3–5 steps for Nicholas.

---

## 2 · The queue

One row per open item. **The state column is the truth**; prose elsewhere is a claim with a date.
Full acceptance criteria live under the matching `### ` heading further down this file — while the
queue is this small there is no separate `QUEUE.md`, and there should not be one until
`ops/check.mjs` says the bootstrap is over budget.

| Item | What it delivers | State |
|---|---|---|
| **F1** | Publish: push to GitHub, turn on Pages, point the apex DNS at it | **READY — waiting on Nicholas's clicks.** `.gitignore` written and proved against a real commit (202 files tracked, `_excluded` correctly out); see DEPLOY.md Part 1 |
| **F2** | A way to give — amount, tier, monthly, processor | **BLOCKED on Nicholas.** The site's only action today is "Email us" |
| **F3** | Governance page carries a board, an EIN and financials | **BLOCKED on Nicholas.** Today its "Documents" list is four website legal pages |
| **F4** | Output numbers — groups per week, facilitators trained, attendance | **BLOCKED on Nicholas.** Every figure on the site describes the problem, none describes the work |
| **F5** | Resource Finder: address, hours and phone for the 26 food pantries | **OPEN.** `loc` is empty on all 26 and 17 share one description. Needs the source sheet, not invented text |
| **F6** | The mission paragraph, re-read against the two-entity rule | **BLOCKED on Nicholas.** Governance-locked language; a board decision, not an edit |
| **F7** | Wire the on-page editor's Publish button to a Cloudflare Worker | **OPEN.** Editing works locally today; only Publish needs the Worker |

### F1 · Publish

```
State: READY — waiting on Nicholas
```

**The walkthrough Nicholas follows is `PUBLISH-STEPS.md`** — plain language, 19 numbered steps,
no commands until the last section. `DEPLOY.md` is the fuller reference behind it, including the
on-page editor's Cloudflare Worker, which is not needed to launch.

**Accept:**

- `github.com/nicholas-badgersupports/fobsweb` exists, public, `main` pushed.
- GitHub Pages serves from `main` / root, Enforce HTTPS ticked.
- ~~Squarespace DNS carries four A + four AAAA records for the apex, plus a `www` CNAME.~~
  **MEASURED DONE, 8 August 2026.** `supportbadgers.org` already resolves to exactly
  185.199.108–111.153 and 2606:50c0:8000–8003::153, and `www` is a CNAME to
  `nicholas-badgersupports.github.io`. Nothing to change at Squarespace.
  The rule still holds for any future apex: **A and AAAA records, not a CNAME** — the one real
  difference from `style.` and `home.`, which are subdomains and do use a CNAME.
- `https://supportbadgers.org` loads over HTTPS with the gate in front of it. As of 8 Aug 2026
  the certificate there is **not valid for the name** — the expected state when DNS points at
  Pages but no repo has claimed the domain. Publishing the repo is what claims it; GitHub then
  issues a real certificate and **Enforce HTTPS** becomes tickable.
- Verified by fetching the live URL and reading it — **never by trusting the deploy's own "ready".**

### F5 · Pantry detail

```
State: OPEN
```

**Accept:** every `basicneeds` record in `tools/finder-data.json` carries a real `loc`, and no two
records share an `info` string. **Invented hours are worse than none** — a student who walks to a
closed pantry is worse off than one who called first. If the data is not available, the honest fix
is a phone number, not a sentence.

### F7 · Publish button

```
State: OPEN
```

**Accept:** `workerUrl` set in the `EDIT_CONFIG` block in `tools/gen.py`, site rebuilt, an edit
made through `?edit`, published, and read back from the live URL. `worker.js` in the repo root is
the reference copy — **paste it whole into Cloudflare**, or you get "No event handlers were
registered."

---

## 3 · Verifying

```bash
node ops/check.mjs
```

Source and constraint gates, the real page build, the link and asset checks, the leak audit on
what would go public, and the documents budget. It prints a line per check and **ends with a
verdict sentence.** That sentence is the only thing that should start a deploy conversation.

**Do not quote a runtime from this document.** The runner prints its own, and a number written in
prose rots faster than anything else in a repo.

Three laws decide whether green means anything, and the runner enforces them:

- **A check's result is its stdout, never its exit code.** An empty stdout means *did not run*,
  never *found nothing*. The runner fails any check that printed no findings line, under that
  check's own name.
- **Every check prints its corpus size.** "0 findings in 16 pages, 481 KB scanned" is a claim a
  reader can check. "0 findings" is also what a check that never ran prints.
- **A check that has never failed is not evidence.** Break the thing deliberately, confirm the
  check goes red *naming the right cause*, then restore it. `node ops/check.mjs --calibrate` does
  this for the checks that have a calibration.

The browser suite — screenshots at three widths, the no-JS run, the reduced-motion run — is the
**Sweep** tier and runs only when Nicholas asks. Offer it as one plain step: *"Want me to run the
full check? It takes a few minutes."* Then wait.

---

## 4 · Deploying

**Publishing is `git push` to `main`.** GitHub Pages rebuilds automatically. Pages has no build
minutes and no credit meter, so a push costs nothing in money — but it is **instantly public**,
which is why it needs Nicholas every time.

Before proposing a push, run `git show --stat HEAD` and say what is in it.

Afterwards, **check the live URLs yourself** — fetch the changed pages from supportbadgers.org and
read them. A deploy that says "ready" has said nothing about whether the right thing shipped.

---

## 5 · Waiting on a person

Lead with this list whenever it blocks something.

| What | Who | Blocks |
|---|---|---|
| Create and push the GitHub repo, turn on Pages, set the apex DNS | Nicholas | F1, and everything downstream of the site being live |
| Decide how people give | Nicholas | F2 |
| Board roster, EIN, financials, a named public contact | Nicholas | F3 |
| Output numbers for the work | Nicholas | F4 |
| Pantry addresses and hours from the source sheet | Nicholas / Badger Supports | F5 |
| Ruling on the mission paragraph | Board | F6 |
| Cloudflare Worker + a GitHub token for the editor's Publish | Nicholas | F7 |

---

## 6 · Things already paid for — do not rediscover these

- **The generated root `*.html` files are overwritten by `tools/gen.py`.** Editing one looks like
  it worked and silently isn't.
- **`content.json` on `file://` throws a fetch error in the console.** Expected and harmless; it
  works over https, and it is exactly why the single-file preview exists.
- **The pre-launch gate covers every page.** Any screenshot or browser check must stub
  `assets/gate.js`, or the whole suite captures a password box. That is what it did until
  25 July 2026.
- **`tools/gen.py` reserialises page bodies through BeautifulSoup, which reorders attributes.**
  A regex that expects `src` first will silently stop matching. Match attributes anywhere in the tag.
- **A partial or hand-edited `content.json` used to throw and drop every override.** Fixed by
  normalising through `mergeData` before applying. Do not reintroduce a raw assign.
- **`worker.js`'s `save()` must merge every override group**, not just text and images, or
  publishing silently discards link, icon, style, block and theme edits.
- **An apex domain needs four A + four AAAA records, not a CNAME.**
- **Those four IPs are GitHub's, not any one site's.** Every GitHub Pages site on earth resolves
  to them; routing happens on the Host header, and each repo's `CNAME` file is what claims a
  hostname. `style.badgersupports.org` and `supportbadgers.org` sharing them is normal, not a
  collision. The one real constraint is that **a given hostname can be claimed by only one repo
  across all of GitHub** — different hostnames never conflict.
- **A repo with a `CNAME` file redirects its `<user>.github.io/<repo>` address to the custom
  domain.** So that address is the wrong way to test this site: it lands on
  `supportbadgers.org/fobsweb/`, which does not exist, and 404s. Test the custom
  domain directly.
