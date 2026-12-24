# BUILD-STATE — supportbadgers.org

Append-only work log. **Only the STATE block below is read at session start.** Everything under
it is history: grep it, do not read it.

<!-- STATE:BEGIN — the ONLY lines in this file a machine reads. Update at the end of every
     session. Ceiling is 12 machine-read lines; older entries move below the terminator.
     (This comment deliberately does not spell the closing marker: writing that literal string
     inside the block makes the block's own parser match this line as the end, and every entry
     silently falls outside it. The sibling project shipped that bug on 2 August 2026.) -->
next:  F1 — Nicholas publishes the repo and turns on Pages. DNS measured already correct 8 Aug 2026; only the HTTPS cert waits on the repo claiming the domain.
open:  F5 pantry detail (needs the source sheet) · F7 editor Publish button (needs a Worker + token)
blocked: F2 how people give · F3 board/EIN/financials · F4 output numbers · F6 mission wording — all Nicholas or the board
done:  v4.3 — pages 15% shorter desktop / 13% mobile; the two help pages reachable from every page; finder search learned the words students type
done2: v4.2 — edit layer replaced cms.js; Resource Finder rendered statically (82 cards, works with JS off); 85 links checked, 6 repaired, 3 removed; 3 photos remediated, 1 excluded
done3: 8 Aug 2026 — repo named `fobsweb` (was badgersupports-site); worker.js REPO/LOG_REPO updated and gated by check.mjs; DNS measured already correct; operating system ported from the intranet
<!-- STATE:END -->

---

## History

### 25 July 2026 — repo initialised, operating system ported

Six systems carried across from the Badger Supports intranet package, chosen by reading it and
ranking what actually transfers to a one-contributor static site:

1. **The reply contract** (3–5 plain steps), **one visible improvement per session**, and **no new
   gate, document or step without naming a retirement** — `CLAUDE.md` rules 1, 2, 3.
2. **`ops/check.mjs`** — one command, a line per check, a plain verdict sentence at the end.
3. **The three honesty laws** — stdout is the result, a check that printed no findings line failed
   under its own name, every check prints its corpus size.
4. **Enforced tier budgets** — Reflex ≤ 10 s, Check ≤ 90 s, Sweep on demand. The runner times
   itself and fails a tier that runs over, which is what stops a 90-second check becoming a
   35-minute one.
5. **`CLAUDE.md` + `RUN.md` + this STATE block**, with `tools/docs_budget.py` enforcing a 40 KB
   bootstrap ceiling and the 12-line STATE ceiling.
6. **`ASK-LEDGER.md`** — what Nicholas asked for, in his words, and whether it is done.

Deliberately **not** ported, and why: the nine-document split (exists for a 40-item queue and two
concurrent sessions), `BUILD-LOCK.md` and the lock tooling (26 KB of clock-skew reasoning,
irrelevant with one writer), the full brief/report subagent loop (33 YAML pairs, more written
material than this site has pages), the manifest generator, the copy-export coverage ratchet, and
the observation-log numbering machinery. The intranet's own `RUN.md` opens by describing the stall
that porting all of it would reproduce.

Repo initialised on `main`, 202 files tracked. `images/_excluded/` is gitignored — this repo is
public and one of those photos carries UW marks.
