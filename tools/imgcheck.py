#!/usr/bin/env python3
"""FoBS duplication checker: every photo used exactly once sitewide.
Scans site-v2/*.html for local image references; fails on
(a) any photo base used on more than one page,
(b) any two files in images/ with identical content but different base names,
(c) any reference to an image file that does not exist on disk.
Resource-logo PNGs under images/resources/ (embed widget) are exempt from (a):
they are UI artifacts of the preserved embeddable widget, not event photographs.
"""
import re, os, sys, hashlib, collections, glob

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(root)

def norm(url):
    """images/foo-480.webp | images/foo-960.webp | images/foo.jpg -> images/foo"""
    url = re.sub(r'-(480|960)\.(webp|jpg)$', '', url)
    url = re.sub(r'\.(jpg|jpeg|webp|png)$', '', url)
    return url

use_pages = collections.defaultdict(set)
missing = []
for f in sorted(glob.glob('*.html')):
    html = open(f).read()
    refs = re.findall(r'(?:src|srcset)="(images/[^"]+)"', html)
    urls = []
    for r in refs:
        for part in r.split(','):
            u = part.strip().split(' ')[0]
            if u: urls.append(u)
    for u in urls:
        if not os.path.exists(u):
            missing.append((f, u))
        if u.startswith('images/resources/'):
            continue
        use_pages[norm(u)].add(f)

page_reuse = {k: sorted(v) for k, v in use_pages.items() if len(v) > 1}

hashes = collections.defaultdict(set)
for p in glob.glob('images/*'):
    if os.path.isfile(p):
        hashes[hashlib.sha256(open(p,'rb').read()).hexdigest()].add(norm(p))
content_dupes = [sorted(v) for v in hashes.values() if len(v) > 1]

ok = not page_reuse and not content_dupes and not missing
print("PAGE-REUSE:", page_reuse or "none")
print("CONTENT-DUPES:", content_dupes or "none")
print("MISSING FILES:", missing or "none")
print("UNIQUE PHOTOS IN USE:", len(use_pages))
print("RESULT:", "PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)
