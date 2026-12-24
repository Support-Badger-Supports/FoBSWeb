# Ask ledger — supportbadgers.org

Every request Nicholas has made about this site, **in his own words**, with where it landed and
whether it is done. One row per ask.

**The rule: open the artefact before quoting a row at him.** A row is a claim about a file, and a
row written the same day as the work is the highest-risk kind — the sibling project put one to
Nicholas the day it was written and got back *"that was already fixed."* He was right.

**"All clear" means every row is DONE, DEFERRED or DROPPED.** No rounding, no "essentially".

| ID | The ask, verbatim | Where it lives | State |
|---|---|---|---|
| N01 | "build the FoBS sites, use all the new skills, the edit-layer, the intranet skills, any other relevant skills" | v4.2 — `V42-BUILD-LOG.md` | **DONE** |
| N02 | "remember the purpose of the FoBS site" | Two-entity rule held throughout; `CLAUDE.md` rule 5 | **DONE** |
| N03 | "look online for best pratices" | 37 searches → safe messaging, WCAG 2.2, CWV, nonprofit conversion; applied in v4.2 | **DONE** |
| N04 | "this entire site feels way too roomy and there is so much scrolling going on" | v4.3 — 54,718→46,401px desktop, 76,120→65,896px mobile across 16 pages | **DONE** |
| N05 | "try to do other quality of life anyalis from a user or a donor using the website" | Two measured walkthroughs; 10 fixes shipped, 5 escalated | **DONE** |
| N06 | "port this over the supportbadgers.org through a github repo, have it be as a page" | F1 — repo initialised and committed; push and DNS are his | **READY for him** |
| N07 | "View the Intranet to see what lessons can be learned and what can be ported over" | This ledger, `CLAUDE.md`, `RUN.md`, `BUILD-STATE.md`, `ops/check.mjs`, `tools/docs_budget.py` | **DONE** |
| N08 | "Build some of the same memory and systems to get the Friends of Badger Supports up and running" | The six ranked systems; the other seven deliberately declined, with reasons in `BUILD-STATE.md` | **DONE** |
| N09 | "this proejct never touches the intranet" | `CLAUDE.md`, third paragraph. Standing rule. | **DONE** |
| N10 | Colour: deep collegiate green `#006747` locked; coral `#CF5655` the accent; no yellow; avoid UW cardinal and BSS red while licensing is pending | `assets/styles.css` `:root`, and the editor's token manifest in `tools/gen.py` | **DONE** |
| N11 | Voice: operational, plain, not promotional, not tacky. Active Minds is the model | `tools/audit.py` tell-scan; org-voice profile | **DONE — enforced by a gate** |
| N12 | "these look nothing like industry standard — see NAMI/ActiveMinds/AFSP" (legal pages) | `privacy.html`, `terms.html`, `accessibility.html`, `privacy-badger-supports.html` | **DONE** |
| N13 | Earlier programme names were "lame" / "promotional" | Renamed to plain labels | **DONE** |
| N14 | Stat numbers on the homepage were "too large" | `.stat .big` reduced | **DONE** |
| N15 | How people give — amount, tier, monthly, processor | F2. Site's only action today is "Email us" | **OPEN — his decision** |
| N16 | Board roster, EIN, financials, a named public contact | F3 | **OPEN — his decision** |
| N17 | Output numbers for the work | F4 | **OPEN — his decision** |
| N18 | Pantry addresses, hours and phones | F5 | **OPEN — needs the source sheet** |
| N19 | The mission paragraph vs the two-entity rule | F6 | **OPEN — board ruling** |
| N20 | "provide me step by step instruction on how to do this" | `PUBLISH-STEPS.md` — 15 steps, plain language | **DONE** |
| N21 | "nicholas-badgersupports.github.io currently also has a style CNAME will that be a problem?" | No. Measured the live DNS: those four IPs are GitHub's, routing is by hostname. Found the apex DNS already correct and a wrong test URL in step 12 | **DONE** |
| N22 | "I tried the repo name to be fobsweb" | 48 references updated incl. `worker.js` `REPO`/`LOG_REPO`; `ops/check.mjs` now gates the two against drifting apart | **DONE** |
