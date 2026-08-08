# supportbadgers.org — how to work in this folder

**This is the Friends of Badger Supports public website.** Seventeen pages of static HTML,
built from `tools/bodies/` by `tools/gen.py`, served from GitHub Pages.

**Read this file, then `RUN.md`.** Those two are the whole bootstrap — under 20 KB together,
and `ops/check.mjs` fails the build if they grow past 40 KB. Everything else is read on demand.

**This project NEVER touches the Badger Supports intranet.** Nicholas's ruling, 25 July 2026.
`home.badgersupports.org` is a separate site, a separate repo, a separate Netlify account and a
separate database. Its package may be open beside this one as a reference; reading it is fine,
writing to it from a session about this site is not. If a task seems to need an intranet change,
stop and say so.

---

## RULE 1 — How to talk to Nicholas

He runs the organisation. He is not a developer. Write to him the way you would write to a
smart colleague in a different department.

**Every reply ends with 3–5 numbered things HE does next. Never more than five.** Each one is a
real action of his — click something, look at something, decide something, say go. Plain words,
under about fifteen words, no filenames, no commands, no gate names inside the step text.

> Good: "Open the preview and check the Find Support page reads right."
> Bad: "Verify `tools/audit.py` stdout for the new ROUTES entry."

Commands go in a fenced block *below* the steps, never inside them. If nothing needs him, say so
in one line and skip the list.

**Every real fork is a multiple-choice question, not a paragraph asking him to explain himself.**
Recommendation first, labelled "(Recommended)", with the trade-off stated. A routine call with an
obvious default is made, not asked — and named in one line so he can veto it. Open the artefact
before asking about it; a question the folder has already answered spends his attention and costs
credibility for the questions that matter.

The rest of the reply is short too. Say what changed *to the site* and what it means. If a
technical detail matters to his decision, one plain sentence. He can always ask for more.
**Never make him ask for less.**

---

## RULE 2 — Ship one visible improvement to the site per session, minimum

This rule is here because the sibling project learned it the hard way: the build grew a second
workstream about its own test harness, a 35-minute suite on every change, and four state documents
read before anyone touched code. Every layer was defensible. None of it put anything on the site.

**If a session produces only process, tests or documentation, it failed. Say so plainly rather
than reporting it as progress.**

---

## RULE 3 — Do not re-grow the stack

**Adding a gate, a document, or a required step means naming one to retire.** No exceptions, and
the trade has to be visible in the reply. A protocol corrected twice is a candidate for deletion,
not a third correction.

Three numbers keep this honest, and `ops/check.mjs` enforces all three:

| | budget | what it answers |
|---|---|---|
| **Reflex** | ≤ 10 s | did I just break the build? |
| **Check** | ≤ 90 s | is this worth Nicholas's time? |
| **Sweep** | on demand only | everything, including the slow and the rare |

**The budgets are enforced, not aspirational.** The runner times itself and fails the tier if it
runs over. That is the mechanism that stops a 90-second check quietly becoming a 35-minute one:
it cannot creep, because creeping is a red line.

---

## RULE 4 — Edit the real files, then rebuild

Everything you change lives in `tools/bodies/` (page bodies), `tools/gen.py` (the shared crisis
bar, header and footer), `tools/finder-data.json` (the 82 resources) and `assets/`. The root
`*.html` files are **generated and overwritten** — hand-editing one looks like it worked and
silently isn't.

```bash
python3 tools/genfinder.py      # rebuild the Resource Finder cards from finder-data.json
python3 tools/gen.py            # assemble the 16 pages
node ops/check.mjs              # the one command that says whether it is any good
```

`ops/check.mjs` ends with a verdict line. **That sentence is the only thing that should ever start
a deploy conversation.**

---

## RULE 5 — Keep it safe to publish

This repo is **public on GitHub**. Anything committed is readable by anyone, forever, including
after it is deleted.

- No real member names, emails or phone numbers. Demo people stay fictional.
- No UW–Madison marks, no Motion W, no Bucky — **including inside photographs**, on clothing, and
  on anything in the background. Screen every photo at full resolution, not at the size it appears
  on the page. `images/_excluded/` holds the ones that failed and why; it is gitignored.
- No legible personal names inside photos — name tags, name tents, badges, whiteboards, screens.
- Every link real and checked. Every image no bigger than it needs to be.

---

## RULE 6 — What needs Nicholas, not a commit

Anything that spends money, changes DNS, publishes to members, or pushes to GitHub.
**Nothing goes live until he says go.**

Publishing is a push to `main` on `github.com/nicholas-badgersupports/badgersupports-site`.
GitHub Pages then serves supportbadgers.org. Pages has no build minutes and no credits, so a push
costs nothing — but it is instantly public, which is the part that needs him. `DEPLOY.md` has the
click-by-click.

**The pre-launch gate is obfuscation, not security.** The page HTML still ships to the browser, so
anyone who opens View Source can read the password. It is right for "don't share this around yet."
It is not right for protecting anything. Say that out loud whenever the gate comes up.

---

## Where things are

| Path | What it is |
|---|---|
| `tools/bodies/` | The page bodies. **This is what you edit.** |
| `tools/gen.py` | The assembler: crisis bar, header, footer, edit-layer wiring, JSON-LD |
| `tools/finder-data.json` | The 82 Resource Finder records. One source of truth. |
| `assets/` | `styles.css`, `site.js`, `finder.js`, `editor.js` + `icons.js` (the on-page editor), `gate.js` |
| `ops/check.mjs` | The one command. Verdict line at the end. |
| `tools/audit.py` | The content and constraint gates the runner calls |
| `*.html` (root) | **Generated. Never hand-edit.** |
| `RUN.md` | The operating contract and the queue. Read it every session. |
| `BUILD-STATE.md` | Where the work is. **Read the STATE block, not the file.** |
| `ASK-LEDGER.md` | What Nicholas asked for, verbatim, and whether it is done |
| `PUBLISH-STEPS.md` | The 19-step walkthrough Nicholas follows to go live |
| `DEPLOY.md` | The fuller deploy reference, incl. the editor's Worker |
| `HOW-TO-EDIT.md` | For staff editing the live site. No code. |

Anything a document claims about the code is a claim with a date on it. **Check the code.**
