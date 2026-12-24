#!/usr/bin/env python3
"""site-v3 page assembler. Bodies live in tools/bodies/*.html; this wraps them
in the shared chrome (crisis bar, header, footer) and writes the site root."""
import os, re, sys, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BODIES = os.path.join(ROOT, 'tools', 'bodies')
DOMAIN = 'https://supportbadgers.org'

NAV = [('find-support.html', 'Find support'),
       ('what-we-sustain.html', 'What we sustain'),
       ('get-involved.html', 'Get involved'),
       ('about.html', 'About')]

# slug, file, title, meta description, active nav file, og image
PAGES = [
    ('home', 'index.html', 'Friends of Badger Supports — student peer support at UW–Madison',
     'Friends of Badger Supports raises and stewards support for Badger Supports, the student organization that runs free peer support groups, craft nights, and workshops at UW–Madison.',
     None, 'images/hero-craft-night.jpg'),
    ('find-support', 'find-support.html', 'Find support — Friends of Badger Supports',
     'Badger Supports runs free, drop-in peer support groups, craft nights, and workshops for UW–Madison students.',
     'find-support.html', 'images/fs-facilitators.jpg'),
    ('what-we-sustain', 'what-we-sustain.html', 'What we sustain — Friends of Badger Supports',
     'The programs and initiatives Badger Supports runs at UW–Madison, sustained by Friends of Badger Supports.',
     'what-we-sustain.html', 'images/home-housing.jpg'),
    ('housing-hub', 'housing-hub.html', 'Housing Hub — Friends of Badger Supports',
     'Navigating Madison Housing is a Badger Supports initiative that helps students get a head start on Madison’s early leasing season.',
     'what-we-sustain.html', 'images/hh-talk.jpg'),
    ('resource-finder', 'resource-finder.html', 'Resource Finder — Friends of Badger Supports',
     'Filter campus and community resources by what you need. Crisis resources are always listed first.',
     'find-support.html', 'images/rf-stickers.jpg'),
    ('get-involved', 'get-involved.html', 'Get involved — Friends of Badger Supports',
     'Join a Badger Supports group, train as a peer facilitator, or help run the organization.',
     'get-involved.html', 'images/gi-social.jpg'),
    ('partner', 'partner.html', 'Partner with us — Friends of Badger Supports',
     'Partner with Friends of Badger Supports to sustain student peer support at UW–Madison.',
     'partner.html', 'images/pt-openhouse.jpg'),
    ('governance', 'governance.html', 'Governance — Friends of Badger Supports',
     'How Friends of Badger Supports is organized, its tax status, and its documents.',
     None, 'images/gv-hub.jpg'),
    ('about', 'about.html', 'About — Friends of Badger Supports',
     'Friends of Badger Supports is a Wisconsin nonprofit in formation that supports Badger Supports at UW–Madison.',
     'about.html', 'images/ab-lineup.jpg'),
    ('get-help', 'get-help.html', 'Get help now — Friends of Badger Supports',
     'Call or text 988, text HOME to 741741, or call the UHS 24-hour crisis line at 608-265-5600 (option 9).',
     None, None),
    ('updates', 'updates.html', 'Updates — Friends of Badger Supports',
     'Recent Badger Supports events and program updates.',
     None, 'images/up-oh-mingle.jpg'),
    ('privacy', 'privacy.html', 'Privacy Policy — Friends of Badger Supports',
     'Privacy policy for supportbadgers.org.', None, None),
    ('privacy-bs', 'privacy-badger-supports.html', 'Badger Supports Privacy Policy — Friends of Badger Supports',
     'Privacy policy for Badger Supports programs.', None, None),
    ('terms', 'terms.html', 'Terms of Use — Friends of Badger Supports',
     'Terms of use for supportbadgers.org.', None, None),
    ('accessibility', 'accessibility.html', 'Accessibility — Friends of Badger Supports',
     'Accessibility statement for supportbadgers.org.', None, None),
    ('404', '404.html', 'Page not found — Friends of Badger Supports',
     'That page could not be found.', None, None),
]

# Structured data. Google's Organization docs list no required properties and
# recommend adding every relevant one; NGO is valid schema.org but is not among
# the subtypes Google documents, so we declare both and let Google fall back to
# Organization. Home page only — Google recommends a single Organization block
# per site, not one per page.
JSONLD = {
    'home': '''<script type="application/ld+json">
{"@context":"https://schema.org","@type":["NGO","Organization"],
"name":"Friends of Badger Supports","alternateName":"FoBS",
"legalName":"Friends of Badger Supports",
"url":"https://supportbadgers.org/","email":"hello@supportbadgers.org",
"logo":"https://supportbadgers.org/images/hero-craft-night.jpg",
"areaServed":{"@type":"State","name":"Wisconsin"},
"description":"Friends of Badger Supports raises and stewards support to keep Badger Supports' peer work going at UW\\u2013Madison.",
"contactPoint":[{"@type":"ContactPoint","contactType":"general","email":"hello@supportbadgers.org","areaServed":"US","availableLanguage":"English"}],
"knowsAbout":["student mental health","peer support","campus resources"]}
</script>''',
    'about': '''<script type="application/ld+json">
{"@context":"https://schema.org","@type":"AboutPage","name":"About Friends of Badger Supports",
"url":"https://supportbadgers.org/about.html"}
</script>''',
}


def head(slug, fname, title, desc, og):
    canonical = DOMAIN + '/' + ('' if fname == 'index.html' else fname)
    og_img = f'\n  <meta property="og:image" content="{DOMAIN}/{og}">' if og else ''
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{html.escape(desc, quote=True)}">
  <link rel="canonical" href="{canonical}">
  <meta property="og:title" content="{html.escape(title, quote=True)}">
  <meta property="og:description" content="{html.escape(desc, quote=True)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{canonical}">{og_img}
  <link rel="preload" href="assets/fonts/montserrat.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="assets/fonts.css">
  <link rel="stylesheet" href="assets/styles.css">
  {JSONLD.get(slug, '')}
  <script src="assets/gate.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
'''


CRISIS = '''<div class="crisis" role="region" aria-label="Crisis support">
  <div class="wrap">
    <span class="lbl">In crisis?</span>
    <a href="tel:988">Call or text 988</a>
    <a href="sms:741741">Text HOME to 741741</a>
    <a href="tel:+16082655600">UHS 608-265-5600 (opt.&nbsp;9)</a>
    <button id="qexit" class="qexit" type="button" aria-label="Quick exit: leave this site immediately">Leave this site</button>
  </div>
</div>
'''


def header(active):
    links = []
    for href, label in NAV:
        cur = ' aria-current="page"' if href == active else ''
        links.append(f'      <a href="{href}"{cur}>{label}</a>')
    return f'''<header class="site">
  <div class="wrap">
    <a class="brand" href="index.html">Friends of<br>Badger Supports</a>
    <nav class="main" aria-label="Main">
{chr(10).join(links)}
      <a class="btn btn-coral" href="partner.html">Support us</a>
    </nav>
  </div>
</header>
'''


# ---------------------------------------------------------------- edit layer
# The on-page editor (edit-layer skill). Replaces assets/cms.js, which could
# only do text and images. EDIT_TOKENS is transcribed from the FoBS profile in
# the web-design-system skill — the manifest IS the brand lock, so the pickers
# offer these values and nothing else unless an editor flips Advanced on.
# requireQuery:true keeps the Edit button off the public page: staff add ?edit
# to the address to bring it up (see HOW-TO-EDIT.md). Chrome (crisis bar,
# header, footer) is deliberately NOT stamped — the crisis numbers are not an
# editable field, so no well-meaning edit can drop "option 9" from the UHS line.
EDIT_LAYER = '''<script>
window.EDIT_TOKENS = {
  colors: [
    {name:"Green (brand)",      var:"--green",      value:"#006747"},
    {name:"Green deep", var:"--green-deep", value:"#00523A"},
    {name:"Green tint", var:"--green-tint", value:"#E9F1ED"},
    {name:"Coral (brand)",      var:"--coral",      value:"#CF5655"},
    {name:"Coral deep", var:"--coral-deep", value:"#B0403F"},
    {name:"Ink",        var:"--ink",        value:"#2B2A27"},
    {name:"Ink soft",   var:"--ink-soft",   value:"#57534C"},
    {name:"Paper",      var:"--paper",      value:"#FAF7F2"},
    {name:"Card",       var:"--card",       value:"#FFFFFF"},
    {name:"Border",     var:"--border",     value:"#EAE4DA"}
  ],
  fonts: [
    {name:"Montserrat (all organization voice)", stack:"'Montserrat',system-ui,-apple-system,'Segoe UI',sans-serif"},
    {name:"Caveat (student artifacts only)",     stack:"'Caveat',ui-rounded,cursive"}
  ],
  sizeSteps: [13,14,15,17,19,22,26,32,40,52]
};
window.EDIT_CONFIG = { workerUrl:"", file:"content.json", requireQuery:true, maxImgWidth:1600 };
</script>
<script src="assets/icons.js" defer></script>
<script src="assets/editor.js" defer></script>
'''


FOOTER = '''<footer class="site">
  <div class="wrap">
    <p class="canon">Friends of Badger Supports raises and stewards support to keep Badger Supports&rsquo; peer work going at UW&ndash;Madison &mdash; and to help it reach more Wisconsin students.</p>
    <nav aria-label="Footer">
      <a href="get-help.html"><strong>Get help now</strong></a>
      <a href="resource-finder.html">Resource Finder</a>
      <a href="find-support.html">Find support</a>
      <a href="what-we-sustain.html">What we sustain</a>
      <a href="get-involved.html">Get involved</a>
      <a href="about.html">About</a>
      <a href="governance.html">Governance</a>
      <a href="updates.html">Updates</a>
    </nav>
    <p class="contact"><a href="mailto:hello@supportbadgers.org?subject=Question%20for%20Friends%20of%20Badger%20Supports">hello@supportbadgers.org</a></p>
    <p class="fine">Friends of Badger Supports is a Wisconsin nonprofit in formation. Gifts are not yet tax-deductible (deductibility pending IRS determination). If you or someone you know is in crisis, call or text <a href="tel:988">988</a>.<br>
    &copy; 2026 Friends of Badger Supports &middot; <a href="privacy.html">Privacy</a> &middot; <a href="privacy-badger-supports.html">Badger Supports Privacy</a> &middot; <a href="terms.html">Terms</a> &middot; <a href="accessibility.html">Accessibility</a></p>
  </div>
</footer>
<script src="assets/site.js"></script>
''' + EDIT_LAYER + '''</body>
</html>
'''


sys.path.insert(0, os.path.join(ROOT, 'tools'))
from stamp_editable import stamp as stamp_editable  # noqa: E402

# Structural blocks an editor may reorder, duplicate, or hide. Every selector's
# PARENT gets data-block-list so order actually saves. Curated runs are left out
# on purpose: .steps are numbered, and .photos entries must stay one-photo-per-page
# for the asset-uniqueness audit, so cloning either would break a gate.
BLOCK_SELECTORS = ['section', '.grid-3 > *', '.grid-2 > *', '.doclist > *']


def stamp(body, slug):
    """Stamp edit hooks so assets/editor.js has handles: data-edit on text,
    data-edit-img on images, data-edit-icon on icon slots, data-block /
    data-block-list on structure. Only the page body is stamped — shared chrome
    (crisis bar, header, footer) is edited here in gen.py, which is what keeps
    the crisis numbers out of the editable content model. Anything marked
    data-nostamp (live-fetched or JS-rendered widgets) is skipped."""
    out, counts = stamp_editable(body, slug=slug, block_sels=BLOCK_SELECTORS)
    return out, counts


def includes(body):
    """Splice generated partials in at <!--INCLUDE:name-->. The Resource
    Finder's 82 cards are built from tools/finder-data.json by genfinder.py so
    the complete directory is in the HTML, not assembled by JavaScript."""
    def repl(m):
        part = os.path.join(BODIES, '_' + m.group(1) + '.html')
        if not os.path.exists(part):
            raise SystemExit('MISSING INCLUDE: ' + part + ' (run tools/genfinder.py)')
        return open(part, encoding='utf-8').read()
    return re.sub(r'<!--INCLUDE:([a-z-]+)-->', repl, body)


def build():
    written = []
    totals = {'t': 0, 'img': 0, 'ic': 0, 'b': 0, 'L': 0}
    for slug, fname, title, desc, active, og in PAGES:
        body_path = os.path.join(BODIES, slug + '.html')
        if not os.path.exists(body_path):
            print('MISSING BODY:', slug); continue
        body, counts = stamp(includes(open(body_path).read()), slug)
        for k in totals:
            totals[k] += counts.get(k, 0)
        doc = head(slug, fname, title, desc, og) + CRISIS + header(active) \
            + f'<main id="main" data-block-list="{slug}:L0">\n' + body + '\n</main>\n' + FOOTER
        out = os.path.join(ROOT, fname)
        open(out, 'w').write(doc)
        written.append(fname)
    print('wrote', len(written), 'pages:', ' '.join(written))
    print('edit hooks: {t} text, {img} images, {ic} icons, '
          '{b} blocks in {L} lists'.format(**totals))


if __name__ == '__main__':
    build()
