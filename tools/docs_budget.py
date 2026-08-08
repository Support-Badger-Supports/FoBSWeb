#!/usr/bin/env python3
"""Enforce the reading budget — how much a session must read before it writes code.

Ported (trimmed) from the Badger Supports intranet, where the set of documents a
session had to read first grew to ~320 KB and one fact lived in four files.

Three checks, deliberately not five:

  1. BOOTSTRAP (CLAUDE.md + RUN.md) is under BOOTSTRAP_BUDGET_KB.
  2. BUILD-STATE.md's STATE block exists, parses, and is at or under the
     12-line ceiling.
  3. Every doc in SUPERSEDED carries a supersession banner near the top.

The two checks NOT ported: the queue-index cross-reference (there is no separate
QUEUE.md here — the queue is inline in RUN.md, and it should stay that way until
this script says the bootstrap is over budget), and the drift list (it needs a
history of measured-false claims this project does not have yet).

Design note worth keeping: the banner regex matches the PASSIVE voice only.
"This file SUPERSEDES X" is the opposite claim, and over there it once let a file
carrying no banner pass.

  python3 tools/docs_budget.py            report
  python3 tools/docs_budget.py --strict   exit 1 on any P1
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOTSTRAP = ["CLAUDE.md", "RUN.md"]
BOOTSTRAP_BUDGET_KB = 40
STATE_FILE = "BUILD-STATE.md"
STATE_LINE_CEILING = 12
STATE_KEYS = re.compile(r"^\s*(next|open|now|blocked|done)\s*:")
SUPERSEDED = []          # add a filename here the moment something replaces it
BANNER = re.compile(r"superseded|do not follow|open `?RUN\.md", re.I)

findings = []


def p1(msg): findings.append(("P1", msg))
def p2(msg): findings.append(("P2", msg))


def read(rel):
    p = os.path.join(ROOT, rel)
    return open(p, encoding="utf-8").read() if os.path.exists(p) else None


# --- 1. bootstrap size -------------------------------------------------------
total = 0
sizes = []
for f in BOOTSTRAP:
    s = read(f)
    if s is None:
        p1(f"{f} is missing — it is part of the bootstrap")
        continue
    n = len(s.encode("utf-8"))
    total += n
    sizes.append(f"{f} {n/1024:.1f} KB")
pct = total / 1024 / BOOTSTRAP_BUDGET_KB * 100
if total / 1024 > BOOTSTRAP_BUDGET_KB:
    p1(f"bootstrap is {total/1024:.1f} KB against a {BOOTSTRAP_BUDGET_KB} KB budget "
       f"({pct:.0f}%) — split something out or cut it")

# --- 2. the STATE block ------------------------------------------------------
state = read(STATE_FILE)
state_lines = 0
if state is None:
    p1(f"{STATE_FILE} is missing")
else:
    m = re.search(r"STATE:BEGIN(.*?)STATE:END", state, re.S)
    if not m:
        p1(f"{STATE_FILE} has no STATE block — a session would have to read the whole file")
    else:
        body = m.group(1)
        machine = [ln for ln in body.splitlines() if STATE_KEYS.match(ln)]
        state_lines = len(machine)
        if state_lines == 0:
            p1("the STATE block parses to zero lines — check the key names (next/open/blocked/done)")
        if state_lines > STATE_LINE_CEILING:
            p1(f"the STATE block is {state_lines} machine-read lines, ceiling is {STATE_LINE_CEILING} "
               "— compress it, do not grow it")
        blockers = [ln for ln in machine if ln.strip().startswith("blocked")]
        if not blockers and "BLOCKED" in (read("RUN.md") or "").upper():
            p2("RUN.md names something BLOCKED but the STATE block has no blocked: line — "
               "a blocker in prose only is an unrecorded blocker")

# --- 3. supersession banners -------------------------------------------------
for f in SUPERSEDED:
    s = read(f)
    if s is None:
        p2(f"{f} is listed as superseded but does not exist — drop it from the list")
        continue
    head = "\n".join(s.splitlines()[:8])
    if not BANNER.search(head):
        p1(f"{f} is superseded and carries no banner in its first 8 lines")

# --- report ------------------------------------------------------------------
# Law 2: print the corpus size. "0 findings" is also what a check that never ran prints.
print(f"docs budget: bootstrap {total/1024:.1f} KB of {BOOTSTRAP_BUDGET_KB} KB ({pct:.0f}%) "
      f"[{', '.join(sizes)}], STATE block {state_lines}/{STATE_LINE_CEILING} lines, "
      f"{len(SUPERSEDED)} superseded doc(s) checked")
for sev, msg in findings:
    print(f"  {sev} {msg}")
print(f"{len(findings)} findings — " + ("BUDGET OK" if not any(s == 'P1' for s, _ in findings)
                                        else "BUDGET FAIL"))

if "--strict" in sys.argv and any(s == "P1" for s, _ in findings):
    sys.exit(1)
