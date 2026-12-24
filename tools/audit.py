#!/usr/bin/env python3
"""site-v3 audit: image placement, links, headings, alt text, copy tells."""
import os, re, sys, glob, json, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
pages = [p for p in sorted(glob.glob('*.html')) if p != 'resource-finder-embed.html']
fail = 0

# ---------- image placement: every photo on exactly one page ----------
use = collections.defaultdict(set)
missing = []
for p in pages:
    s = open(p).read()
    for m in re.finditer(r'images/([\w-]+?)(?:-480|-960)?\.(?:jpg|webp)', s):
        use[m.group(1)].add(p)
        path = m.group(0)
        if not os.path.exists(path): missing.append((p, path))
dupes = {k: v for k, v in use.items() if len(v) > 1}
placed = set(use)
# images/_excluded/ holds photos pulled by the compliance scan (kept, not
# deleted, so the reason stays auditable) — it is a directory, not a placed asset.
onfile = {re.sub(r'(-480|-960)?\.(jpg|webp)$', '', os.path.basename(f))
          for f in glob.glob('images/*') if os.path.isfile(f)}
unused = sorted(onfile - placed)
print(f'IMG: {len(placed)} unique photos placed | dupes: {len(dupes)} | missing files: {len(missing)} | staged-unused: {len(unused)}')
if dupes: fail = 1; print('  DUPES:', {k: sorted(v) for k, v in dupes.items()})
if missing: fail = 1; print('  MISSING:', missing[:10])
if unused: print('  unused (prune before ship):', ' '.join(unused))

# ---------- internal links ----------
bad = []
for p in pages:
    s = open(p).read()
    for m in re.finditer(r'href="([^"#]+?)(#[^"]*)?"', s):
        h = m.group(1)
        if h.startswith(('http', 'mailto:', 'tel:', 'sms:')): continue
        if not os.path.exists(h): bad.append((p, h))
print(f'LINKS: internal broken: {len(bad)}')
if bad: fail = 1; print('  ', bad)

# ---------- structure ----------
for p in pages:
    s = open(p).read()
    h1 = len(re.findall(r'<h1[\s>]', s))
    noalt = len(re.findall(r'<img(?![^>]*alt=)[^>]*>', s))
    if h1 != 1: fail = 1; print(f'STRUCT {p}: h1 count = {h1}')
    if noalt: fail = 1; print(f'STRUCT {p}: {noalt} img without alt')

# ---------- copy tell-scan (visible text only) ----------
TELLS = [
  (r'isn[’\']t just', "isn't-just-X"),
  (r'not just [a-z]', 'not-just'),
  (r'more than (just )?a\b', 'more-than-a'),
  (r'\bn?o [A-Za-z]+\. No [A-Za-z]+\.', 'no-X-no-Y fragments'),
  (r'\. Just [a-z]+\.', 'just-X fragment'),
  (r'\b(delve|tapestry|testament|beacon|realm|vibrant|robust|seamless|elevate|unlock|unleash|empower|foster|journey|landscape|ecosystem|game-chang|paradigm)', 'AI vocab'),
  (r'(stands|serves) as', 'significance inflation'),
  (r'\bboasts?\b', 'boasts'),
  (r"(here'?s the thing|the answer (lies|is)|at its core|in today'?s)", 'stock phrase'),
  (r'from [a-z][\w\s]{0,20} to [a-z][\w\s]{0,20}\b.*\bto\b', 'false range (check)'),
]
def visible(s):
    s = re.sub(r'<script.*?</script>', '', s, flags=re.S)
    s = re.sub(r'<style.*?</style>', '', s, flags=re.S)
    s = re.sub(r'<[^>]+>', ' ', s)
    return s

def own_voice(s):
    """Visible text the organization actually wrote. EXEMPTION, written down:
    the Resource Finder's 82 cards are third-party organization names and the
    providers' own descriptions of their services (built from
    tools/finder-data.json). "Journey Mental Health Center" is a real agency,
    not the AI word "journey", and a provider's em dash is not ours to edit.
    Rewriting a resource description to pass a voice scan would make the
    directory less accurate, so the generated list is excluded here and
    accuracy-checked instead (see the link check in tools/genfinder.py notes)."""
    s = re.sub(r'<a class="rcard.*?</a>', '', s, flags=re.S)
    return visible(s)

tellhits = 0
for p in pages:
    txt = own_voice(open(p).read())
    for rx, name in TELLS:
        for m in re.finditer(rx, txt, re.I):
            tellhits += 1
            print(f'TELL {p}: [{name}] ...{txt[max(0,m.start()-40):m.end()+40].strip()}...')
# em-dash density in visible text (allow locked canon/mission quotes)
for p in pages:
    txt = own_voice(open(p).read())
    n = txt.count('—')
    if n > 3: print(f'TELL {p}: {n} em dashes (check against locked-quote allowance)')
# triads: three parallel adjectives (rough)
print(f'TELLS flagged: {tellhits} (locked canon/mission quotes are the allowed em-dash carriers)')

# ---------- constraint scan ----------
for p in pages:
    s = open(p).read(); low = s.lower()
    if 'bucky' in low: fail = 1; print(f'CONSTRAINT {p}: Bucky reference')
    if 'badger support network' in low or 'bsnwisco' in low: fail = 1; print(f'CONSTRAINT {p}: BSN mention')
    vt = visible(s)
    if re.search(r'coming soon|\[at launch\]|posted when real|placeholder|\bTBD\b', vt, re.I): fail = 1; print(f'CONSTRAINT {p}: placeholder language')
    if re.search(r'tax[- ]deductible(?! \(deductibility)', low) and 'not yet tax-deductible' not in low:
        fail = 1; print(f'CONSTRAINT {p}: deductibility phrasing issue')
for p in ['index.html','partner.html','governance.html']:
    s = open(p).read()
    if 'not yet tax-deductible (deductibility pending IRS determination)' not in s:
        fail = 1; print(f'CONSTRAINT {p}: exact deductibility phrase missing')
for p in pages:
    s = open(p).read()
    for req in ['tel:988', 'sms:741741', 'tel:+16082655600', 'id="qexit"']:
        if req not in s: fail = 1; print(f'CONSTRAINT {p}: crisis element missing: {req}')
# mission verbatim only on about + governance
MISSION = 'living classroom'
for p in pages:
    has = MISSION in open(p).read()
    want = p in ('about.html',)
    if has and p not in ('about.html','governance.html'): fail = 1; print(f'CONSTRAINT {p}: mission text outside about/governance')
# nav count
s = open('index.html').read()
navlinks = re.findall(r'<nav class="main"[^>]*>(.*?)</nav>', s, re.S)[0]
n = len(re.findall(r'<a ', navlinks))
print(f'NAV: {n} links incl. CTA (max 5)')
if n > 5: fail = 1
foot = re.findall(r'<nav aria-label="Footer">(.*?)</nav>', s, re.S)[0]
fn = len(re.findall(r'<a ', foot))
# Budget raised from 6 to 8 on 2026-07-25: the footer is the only nav present
# at the bottom of a long page on mobile, and "Get help now" and the Resource
# Finder were reachable from exactly one page on the whole site.
print(f'FOOTER row: {fn} links (max 8)')
if fn > 8: fail = 1
foot_txt = re.findall(r'<nav aria-label="Footer">(.*?)</nav>', open('index.html').read(), re.S)[0]
for req in ['get-help.html', 'resource-finder.html']:
    if req not in foot_txt:
        fail = 1; print(f'CONSTRAINT footer: {req} missing — the help pages must be reachable from every page')

# personal names spot-check (known leadership names would need a roster; check common tell "Nicholas")
for p in pages:
    if re.search(r'Nicholas|Sinn', open(p).read()): fail = 1; print(f'CONSTRAINT {p}: personal name found')

print('AUDIT', 'FAIL' if fail else 'PASS (tells above need human-judgment review)')

# ============ v4 scans ============
def v4_scans():
    import re, glob
    fail4 = 0
    STUDENT = ['index.html','find-support.html','get-involved.html','updates.html','resource-finder.html','what-we-sustain.html','housing-hub.html']
    CONVENTIONAL = ['partner.html','governance.html','get-help.html','privacy.html','privacy-badger-supports.html','terms.html','accessibility.html']
    SIG = ['stickynote','polaroid','class="steps"','id="wall"','id="dots"','nextband','rlist stickies','threadrail','collage']
    NOTE_POOL = ["You've got this!","I am here for you 💛","You matter","It's okay to ask for help",
                 "You belong here","Proud of you for showing up","You are special & cared for",
                 "Being sad is normal — you'll get through it"]
    # signature presence
    for p in STUDENT:
        s = open(p).read()
        if not any(k in s for k in SIG):
            print(f'V4 {p}: NO signature moment'); fail4 = 1
    # register boundary: no motif/motion markers on conventional pages
    for p in CONVENTIONAL:
        s = open(p).read()
        for k in ['stickynote','polaroid','class="steps"','id="dots"','threadrail','class="hand','collage']:
            if k in s:
                print(f'V4 {p}: motif "{k}" on conventional page'); fail4 = 1
    # home completeness
    s = open('index.html').read()
    for k in ['threadrail','class="steps"','id="wall"','id="dots"','data-n=','nextband']:
        if k not in s:
            print(f'V4 index.html: missing {k}'); fail4 = 1
    # flat-section scan (student surfaces): section with h2, <=2 <p>, a btn, and no rich element
    RICH = ['<figure','class="card','stickynote','class="steps"','id="wall"','id="dots"','nextband','rlist','collage','pathway','doclist','stats','note ']
    for p in STUDENT:
        s = open(p).read()
        for m in re.finditer(r'<section[^>]*>(.*?)</section>', s, re.S):
            body = m.group(1)
            if '<h1' in body: continue
            hid = re.search(r'aria-labelledby="([^"]+)"', m.group(0))
            hkey = hid.group(1) if hid else '?'
            if (p, hkey) in [('find-support.html','h-now')]:
                continue  # calm-by-design crisis block (register-boundary)
            if 'class="btn' in body and not any(r in body for r in RICH):
                print(f'V4 {p}: FLAT section ({hkey})'); fail4 = 1
    # sticky text must come from the real-notes pool (outside the wall, which is checked by inclusion)
    for p in glob.glob('*.html'):
        s = open(p).read()
        for m in re.finditer(r'<div class="stickynote[^"]*"[^>]*>([^<]+)</div>', s):
            txt = m.group(1).replace('&amp;','&').replace('&mdash;','—').replace("&#39;","'").strip()
            if txt not in NOTE_POOL:
                print(f'V4 {p}: sticky text not in real-notes pool: "{txt}"'); fail4 = 1
    print('V4 SCANS', 'FAIL' if fail4 else 'PASS')
    return fail4

# ============ v4.2 scans ============
def v42_scans():
    """Gates added in the v4.2 pass. Each one exists because a rule that lives
    only as judgment gets violated under load."""
    f = 0

    # --- safe messaging -----------------------------------------------------
    # Suicide-prevention safe-messaging guidance (Action Alliance, SPRC, JED,
    # Reporting on Suicide) applies to websites, not just news copy, and it
    # applies to fundraising pages too. The instinct to open a donor case with
    # an alarming statistic is exactly what it prohibits, so it is a gate.
    UNSAFE = [
        (r'\bepidemic\b', 'alarmist framing'), (r'\bskyrocket\w*', 'alarmist framing'),
        (r'\bsurg(e|es|ing)\b', 'alarmist framing'), (r'crisis levels?', 'alarmist framing'),
        (r'\bsoaring\b', 'alarmist framing'), (r'\balarming\b', 'alarmist framing'),
        (r'\bstaggering\b', 'alarmist framing'),
        (r'committed suicide', 'unsafe: "committed suicide" -> "died by suicide"'),
        (r'(successful|unsuccessful|completed|failed)\s+(suicide|attempt)', 'unsafe suicide-outcome language'),
        (r'\bmentally ill\b', 'not person-first'), (r'\bthe mentally\b', 'not person-first'),
        (r'\bcrazy\b', 'stigmatising'), (r'\bpsychotic\b', 'stigmatising'),
        (r'suffer(s|ing)? from', 'not person-first'),
        (r'struggl\w*\s+with\s+(a\s+)?mental', 'not person-first'),
    ]
    for p in pages:
        txt = own_voice(open(p).read())
        for rx, why in UNSAFE:
            for m in re.finditer(rx, txt, re.I):
                f = 1
                print(f'SAFEMSG {p}: [{why}] ...{txt[max(0,m.start()-50):m.end()+50].strip()}...')

    # --- WCAG 2.2 SC 3.2.6 Consistent Help (Level A) -------------------------
    # A help mechanism repeated across pages must sit in the same relative
    # order on each. The crisis trio is that mechanism, so it goes first in the
    # body on every page including the legal ones and the 404.
    for p in pages:
        s = open(p).read()
        body = s[s.index('<body>'):]
        order = re.findall(r'<(a class="skip"|div class="crisis"|header|main|footer)', body)
        if order[:3] != ['a class="skip"', 'div class="crisis"', 'header']:
            f = 1; print(f'A11Y {p}: crisis bar not in the consistent position (got {order[:3]})')
        if 'position:sticky' not in open('assets/styles.css').read():
            f = 1; print('A11Y: crisis bar is not sticky (quick exit must stay reachable while scrolling)')

    # --- live-region discipline ---------------------------------------------
    # One live region per page, and only for the "no matches" case. A region
    # that re-announces a filtered list on every keystroke is unusable.
    for p in pages:
        s = open(p).read()
        live = re.findall(r'aria-live="[^"]+"|role="status"|role="alert"', s)
        if len(live) > 1:
            f = 1; print(f'A11Y {p}: {len(live)} live regions ({live}) — expected at most 1')

    # --- edit layer ----------------------------------------------------------
    for p in pages:
        s = open(p).read()
        for req in ['assets/editor.js', 'assets/icons.js', 'window.EDIT_TOKENS', 'window.EDIT_CONFIG']:
            if req not in s:
                f = 1; print(f'EDIT {p}: missing {req}')
        # The crisis numbers must not be an editable field: chrome is stamped
        # nowhere, so no on-page edit can drop "option 9" from the UHS line.
        head_chunk = s[s.index('<body>'):s.index('<main')]
        foot_chunk = s[s.index('<footer'):]
        for name, chunk in (('chrome above main', head_chunk), ('footer', foot_chunk)):
            if 'data-edit' in chunk:
                f = 1; print(f'EDIT {p}: {name} carries an edit stamp — crisis/legal chrome must stay uneditable')
        # Reorder only saves when the block's parent carries a list key. The
        # top-level sections' parent is <main>, which gen.py adds after
        # stamping, so gen.py keys it itself.
        if 'data-block=' in s and 'data-block-list=' not in s:
            f = 1; print(f'EDIT {p}: blocks stamped but no data-block-list parent (order cannot save)')
        if 'data-block=' in s and '<main id="main" data-block-list=' not in s:
            f = 1; print(f'EDIT {p}: <main> not keyed — top-level section order cannot save')

    # --- Core Web Vitals: CLS ------------------------------------------------
    for p in pages:
        s = open(p).read()
        for m in re.finditer(r'<img\s[^>]*>', s):
            if 'width=' not in m.group(0) or 'height=' not in m.group(0):
                f = 1; print(f'CWV {p}: <img> without width/height (layout shift): {m.group(0)[:90]}')
        if 'fonts.googleapis.com' in s or 'fonts.gstatic.com' in s:
            f = 1; print(f'CWV {p}: render-blocking third-party font request (fonts are self-hosted)')

    # --- resource directory --------------------------------------------------
    # The embeddable widget is a separate deliverable (it goes on the Google
    # Site), so it is excluded from the page loop — which is exactly how it
    # drifted to a rejected palette, stale data, and no crisis trio. Gate it here.
    emb = open('resource-finder-embed.html').read()
    for req in ['tel:988', 'sms:741741', 'tel:+16082655600']:
        if req not in emb:
            f = 1; print(f'EMBED: crisis element missing: {req}')
    if '#2E6B50' in emb:
        f = 1; print('EMBED: rejected sage palette colour present')
    emb_n = emb.count('"n": "')
    if emb_n != len(json.load(open('tools/finder-data.json'))):
        f = 1; print(f'EMBED: {emb_n} records vs {len(json.load(open("tools/finder-data.json")))} '
                     'in finder-data.json (the widget has drifted from the data file)')
    else:
        print(f'EMBED: {emb_n} records, in sync with finder-data.json, crisis trio present')

    rf = open('resource-finder.html').read()
    n_cards = len(re.findall(r'class="rcard', rf))
    data = json.load(open('tools/finder-data.json'))
    if n_cards != len(data):
        f = 1; print(f'FINDER: {n_cards} cards in HTML vs {len(data)} in finder-data.json '
                     '(run tools/genfinder.py)')
    else:
        print(f'FINDER: {n_cards} resources rendered statically (complete with JavaScript off)')
    if 'id="rcount"' not in rf or 'id="rf-none"' not in rf:
        f = 1; print('FINDER: results-count span or no-results region missing')

    # --- promises to members, checked against the code that would implement them ---
    # A stale build note is untidy. A stale PROMISE is the organisation telling
    # students something untrue about their own data, and it is the least-read
    # sentence in the repo because nobody re-reads a page they wrote months ago.
    # For each factual sentence, name the file that would implement it and open it.
    served_by_google = any('fonts.googleapis.com' in open(q).read() or 'gstatic' in open(q).read()
                           for q in pages + ['resource-finder-embed.html'])
    claims_google = 'Google Fonts' in open('privacy.html').read()
    if claims_google != served_by_google:
        f = 1
        print('PROMISE privacy.html: the Google Fonts disclosure and the code disagree — '
              f'policy says {"yes" if claims_google else "no"}, the pages actually load '
              f'{"a Google font" if served_by_google else "self-hosted fonts only"}')
    else:
        print(f'PROMISE: privacy.html font disclosure matches the code '
              f'({"third-party fonts" if served_by_google else "self-hosted, no third party"})')

    print('V4.2 SCANS', 'FAIL' if f else 'PASS')
    return f


if __name__ == '__main__' or True:
    sys.exit((fail or 0) | v4_scans() | v42_scans())
