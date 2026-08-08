#!/usr/bin/env python3
"""Generate the Resource Finder's STATIC card list from assets/finder.js.

Why static: the finder is the page a student in distress lands on, and the
no-JS path has to be the complete directory, not a four-item teaser. So every
resource is rendered into the HTML at build time and JavaScript only filters
what is already there (show/hide), rather than rendering the list itself.

Reads tools/finder-data.json (single source of truth for the data) and writes
tools/bodies/_finder-list.html, which gen.py splices into the resource-finder
body at <!--INCLUDE:finder-list-->.
"""
import json, os, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'tools', 'finder-data.json')
OUT = os.path.join(ROOT, 'tools', 'bodies', '_finder-list.html')

CATLBL = {'mental': 'Mental health', 'crisis': 'Urgent', 'housing': 'Housing',
          'money': 'Money', 'basicneeds': 'Basic needs', 'academics': 'Academics',
          'identity': 'LGBTQIA+ & identity', 'survivor': 'Survivor & safety',
          'disability': 'Disability', 'substance': 'Alcohol & drugs',
          'physical': 'Wellbeing'}
# The four filter attributes, said in plain words on the card itself. These are
# the "what will this cost me / do I need an appointment" facts students say
# they are missing; they were filter-only before, which meant you could filter
# on them but not read them.
ATTRLBL = {'free': 'Free or low-cost', 'confidential': 'Confidential',
           'inperson': 'In person', 'university': 'University resource'}


def load_R():
    """The directory data. Lives here, not in the shipped JS: the cards are
    rendered into the HTML at build time, so the browser never needs the array
    (which was ~26KB of script doing nothing but re-drawing what was already
    on the page)."""
    return json.load(open(DATA, encoding='utf-8'))


def order(R):
    """Crisis resources pinned first — same rule the runtime filter uses."""
    return [r for r in R if 'crisis' in r['c']] + [r for r in R if 'crisis' not in r['c']]


def card(r):
    e = lambda t: html.escape(t, quote=True)
    ext = ' target="_blank" rel="noopener"' if r['u'].startswith('http') else ''
    crisis = ' crisis-pin' if 'crisis' in r['c'] else ''
    tags = ''.join(f'<span class="t">{e(CATLBL.get(c, c))}</span>' for c in r['c'])
    facts = ''.join(f'<li>{e(ATTRLBL[a])}</li>' for a in r['a'] if a in ATTRLBL)
    facts = f'<ul class="facts">{facts}</ul>' if facts else ''
    loc = f'<div class="loc">{e(r["loc"])}</div>' if r.get('loc') else ''
    # data-s is the haystack the search box matches against, lowercased at build
    # time so filtering never has to touch the DOM's text content.
    # r['syn'] carries the words students actually type. It is search-only —
    # it never renders — because "anxious", "overwhelmed" and "lonely" returned
    # nothing when the haystack was just the provider's own wording.
    hay = ' '.join([r['n'], r['info'], r.get('loc', ''), r.get('syn', ''),
                    ' '.join(CATLBL.get(c, c) for c in r['c']),
                    ' '.join(r['c']), ' '.join(r['a'])]).lower()
    return (f'<a class="rcard{crisis}" href="{e(r["u"])}"{ext}'
            f' data-c="{e(" ".join(r["c"]))}" data-a="{e(" ".join(r["a"]))}"'
            f' data-s="{e(hay)}">'
            f'<div class="tags">{tags}</div>'
            f'<h3>{e(r["n"])}</h3><p>{e(r["info"])}</p>{loc}{facts}'
            f'<span class="visit">Visit</span></a>')


def build():
    R = load_R()
    cards = '\n      '.join(card(r) for r in order(R))
    doc = f'''<div class="rlist stickies" id="out" data-nostamp>
      {cards}
    </div>'''
    open(OUT, 'w', encoding='utf-8').write(doc)
    print(f'wrote {os.path.relpath(OUT, ROOT)}: {len(R)} resources '
          f'({sum(1 for r in R if "crisis" in r["c"])} crisis pinned first)')
    return len(R)


if __name__ == '__main__':
    build()
