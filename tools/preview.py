#!/usr/bin/env python3
"""
Fold the whole FoBS site into ONE self-contained .html the user can double-click.

Design (see skill: self-contained-preview)
- Every page body is stored once, with markers for shared assets.
- styles.css / site.js / finder.js are stored ONCE, not per page.
- Each photo is stored ONCE as a data: URI, keyed by its resolved path.
- A tiny shell renders the selected page into an <iframe srcdoc>, substituting
  the markers at navigation time. Each page's scripts therefore run exactly as
  they do live, on every navigation, with no duplication of bytes.
- Internal <a href="*.html"> clicks postMessage() up to the shell, which swaps
  the page. postMessage is used deliberately: file:// documents are opaque
  origins, so direct parent<->iframe DOM access is not reliable.

Preview-only patches (each one documented in the shell's About panel):
- quick exit / Escape would replace window.top and destroy the preview, so in
  the preview it reports up to the shell and shows a toast instead.
- <picture> is collapsed to its <img> at 960px webp (the preview has no network
  and no responsive source selection to do).
- loading="lazy" is stripped (lazy images can fail to trigger in a static file).
- the pre-launch gate is dropped (a preview is the thing you send someone to look
  at; a password box in front of it defeats the point).
- the edit layer IS included, with requireQuery off and an inline overrides tag,
  so a reviewer can open Edit and try changing wording. Edits stay in their own
  browser: this file has no Worker, so there is nothing to publish to.
"""
import base64, json, os, re, sys

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(SRC, "FoBS-website-preview.html")

PAGES = [
    ("index.html",                   "Home"),
    ("find-support.html",            "Find support"),
    ("resource-finder.html",         "Resource Finder"),
    ("housing-hub.html",             "Housing Hub"),
    ("get-help.html",                "Get help now"),
    ("what-we-sustain.html",         "What we sustain"),
    ("get-involved.html",            "Get involved"),
    ("partner.html",                 "Partner with us"),
    ("about.html",                   "About"),
    ("governance.html",              "Governance"),
    ("updates.html",                 "Updates"),
    ("accessibility.html",           "Accessibility"),
    ("privacy.html",                 "Privacy Policy"),
    ("privacy-badger-supports.html", "Badger Supports Privacy"),
    ("terms.html",                   "Terms of Use"),
    ("resource-finder-embed.html",   "Resource Finder (embed)"),
    ("404.html",                     "404"),
]

MISSING = []
IMG = {}           # resolved path -> data URI
MIME = {".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".png": "image/png", ".gif": "image/gif", ".svg": "image/svg+xml"}


def best(path):
    """Pick the 960px webp for any referenced variant of a photo."""
    p = path.split("?")[0].split("#")[0]
    base = re.sub(r"-(480|960)\.webp$", "", p)
    base = re.sub(r"\.(jpe?g|png|webp)$", "", base)
    for cand in (base + "-960.webp", base + ".webp", base + ".jpg", base + ".png", p):
        if os.path.exists(os.path.join(SRC, cand)):
            return cand
    return None


def datauri(rel):
    if rel in IMG:
        return rel
    full = os.path.join(SRC, rel)
    if not os.path.exists(full):
        MISSING.append(rel)
        return None
    ext = os.path.splitext(rel)[1].lower()
    b = open(full, "rb").read()
    IMG[rel] = "data:%s;base64,%s" % (MIME.get(ext, "application/octet-stream"),
                                      base64.b64encode(b).decode("ascii"))
    return rel


def collapse_pictures(html):
    """<picture><source ...><img ...></picture>  ->  the <img> alone."""
    def repl(m):
        inner = m.group(0)
        img = re.search(r"<img\b[^>]*>", inner, re.S)
        return img.group(0) if img else ""
    return re.sub(r"<picture\b.*?</picture>", repl, html, flags=re.S)


def rewrite_images(html):
    def repl(m):
        tag, src = m.group(0), m.group(1)
        if src.startswith(("http", "data:")):
            return tag
        target = best(src)
        if not target:
            MISSING.append(src)
            return tag
        key = datauri(target)
        if not key:
            return tag
        out = tag.replace('src="%s"' % src, 'src="%%%%IMG:%s%%%%"' % key)
        out = re.sub(r'\s+loading="lazy"', "", out)
        out = re.sub(r'\s+srcset="[^"]*"', "", out)
        out = re.sub(r'\s+sizes="[^"]*"', "", out)
        return out
    return re.sub(r'<img\b[^>]*\ssrc="([^"]+)"[^>]*>', repl, html)


BOOT = r"""
<script>
/* ---- preview shim (not part of the live site) ---- */
(function(){
  function isInternal(h){
    return h && !/^(https?:|mailto:|tel:|sms:|data:|javascript:)/i.test(h)
             && /\.html(\?|#|$)/i.test(h);
  }
  document.addEventListener('click', function(e){
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if(!a) return;
    var h = a.getAttribute('href');
    if(!h) return;
    if(/^https?:/i.test(h)){ a.target='_blank'; a.rel='noopener'; return; }
    if(!isInternal(h)) return;              /* #anchors, mailto:, tel:, sms: behave normally */
    e.preventDefault();
    parent.postMessage({fobsNav:h}, '*');
  }, true);
  window.addEventListener('load', function(){
    var h = window.__FOBS_HASH__;
    if(h){ var t = document.getElementById(h.slice(1)); if(t) t.scrollIntoView(); }
    parent.postMessage({fobsReady:1, title:document.title}, '*');
  });
})();
</script>
"""


def _swap_script(html, src, token, required=True):
    """Replace <script ... src="<src>" ...></script> with token, whatever the
    attribute order. Raises if the tag isn't there, so a renamed asset fails the
    build instead of quietly producing a preview with a broken script tag."""
    rx = re.compile(r'<script\b[^>]*\bsrc="' + re.escape(src) + r'"[^>]*>\s*</script>')
    out, n = rx.subn(token, html)
    if n == 0 and required:
        raise SystemExit('preview: no <script src="%s"> found to inline' % src)
    return out


def build_page(fn):
    html = open(os.path.join(SRC, fn)).read()
    html = collapse_pictures(html)
    html = rewrite_images(html)
    html = html.replace('<link rel="stylesheet" href="assets/fonts.css">', "%%FONTCSS%%")
    html = re.sub(r'<link rel="preload" href="assets/fonts/[^"]+"[^>]*>', "", html)
    html = html.replace('<link rel="stylesheet" href="assets/styles.css">', "%%CSS%%")
    # the pre-launch gate has no place in front of a review copy
    html = _swap_script(html, "assets/gate.js", "", required=False)
    html = _swap_script(html, "assets/icons.js", "%%JS:icons%%", required=False)
    html = _swap_script(html, "assets/editor.js", "%%JS:editor%%", required=False)
    # editor.js reads this tag instead of fetching content.json (fetch is blocked
    # on file://), and "Download edited HTML" rewrites it
    html = html.replace("%%JS:icons%%",
                        '<script type="application/json" id="edit-overrides">{}</script>%%JS:icons%%')
    # a reviewer has no ?edit in an iframe srcdoc, so show the Edit button here
    html = html.replace('requireQuery:true', 'requireQuery:false')
    # NB: match the src anywhere in the tag. The body stamper reserialises the
    # HTML through BeautifulSoup, which reorders attributes — `<script defer=""
    # src="assets/finder.js">` silently stopped matching a src-first pattern and
    # the preview shipped with a dead <script src>, which is why these are loose.
    html = _swap_script(html, "assets/site.js", "%%JS:site%%", required=False)
    html = _swap_script(html, "assets/finder.js", "%%JS:finder%%", required=False)
    html = html.replace("</body>", BOOT + "</body>")
    # The guard that actually matters: a preview is offline, so ANY surviving
    # local <script src> or <link href> is a dead reference. Renaming an asset
    # used to produce a preview with a silently broken script; now it fails here.
    left = re.findall(r'(?:src|href)="(assets/[^"]+)"', html)
    if left:
        raise SystemExit("preview: %s still references %s — nothing local may "
                         "survive un-inlined" % (fn, ", ".join(sorted(set(left)))))
    return html


def inline_fonts():
    """fonts.css with the two woff2 files as data: URIs, so the preview shows the
    real typefaces with no network. Without this the whole file falls back to a
    system sans and the reviewer judges the wrong thing."""
    css = open(os.path.join(SRC, "assets/fonts.css")).read()
    def repl(m):
        rel = os.path.join("assets", m.group(1))
        b = open(os.path.join(SRC, rel), "rb").read()
        return "url(data:font/woff2;base64,%s)" % base64.b64encode(b).decode("ascii")
    return re.sub(r"url\((fonts/[\w.-]+\.woff2)\)", repl, css)


def patch_js(js):
    """Neutralise the quick-exit top-level navigation for the preview only."""
    js = js.replace("window.top.location.replace('https://www.google.com');",
                    "parent.postMessage({fobsExit:1},'*');")
    js = js.replace("location.replace('https://www.google.com');",
                    "parent.postMessage({fobsExit:1},'*');")
    return js


def main():
    pages = {}
    for fn, label in PAGES:
        if not os.path.exists(os.path.join(SRC, fn)):
            MISSING.append(fn)
            continue
        pages[fn] = {"label": label, "html": build_page(fn)}

    bundle = {
        "css": open(os.path.join(SRC, "assets/styles.css")).read(),
        "fontcss": inline_fonts(),
        "js": {"site":   patch_js(open(os.path.join(SRC, "assets/site.js")).read()),
               "finder": patch_js(open(os.path.join(SRC, "assets/finder.js")).read()),
               "icons":  open(os.path.join(SRC, "assets/icons.js")).read(),
               "editor": open(os.path.join(SRC, "assets/editor.js")).read()},
        "img": IMG,
        "pages": pages,
        "order": [fn for fn, _ in PAGES if fn in pages],
    }

    if MISSING:
        print("MISSING local assets (%d):" % len(MISSING))
        for m in sorted(set(MISSING)):
            print("  -", m)
        sys.exit(1)

    blob = json.dumps(bundle, ensure_ascii=False).replace("</", r"<\/")
    shell = open(os.path.join(SRC, "tools", "preview-shell.html")).read()
    out = shell.replace("/*__BUNDLE__*/", blob)
    open(OUT, "w").write(out)

    print("pages: %d   photos inlined: %d   size: %.2f MB"
          % (len(pages), len(IMG), os.path.getsize(OUT) / 1e6))


if __name__ == "__main__":
    main()
