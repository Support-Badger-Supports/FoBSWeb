#!/usr/bin/env python3
"""Stamp edit hooks onto an HTML page (or page body) so editor.js has handles.

Adds, idempotently (existing keys are never re-stamped or renumbered):
  data-edit="slug:tN"       on text-bearing tags (h1-h4, p, figcaption, blockquote, li, dt, dd)
  data-edit-img="slug:imgN" on <img>
  data-edit-icon="slug:icN" on elements with class "icon" or attr data-icon
  data-block="slug:bN"      on repeating structures (config selectors)
  data-block-list="slug:LN" on the PARENT of any stamped block (required for reorder save)

Usage:
  python stamp_editable.py page.html --slug home                 # in place
  python stamp_editable.py page.html --slug home -o out.html
  python stamp_editable.py page.html --slug home --blocks "main > section" --blocks ".cards > *"

Rules encoded here (mirror of the skill):
  * Stamp the content body, not chrome — pass --skip-chrome (default) to leave
    header/footer/nav untouched; chrome is edited in the build, not on-page.
  * Never stamp inside [data-nostamp] — mark dynamic/data-driven widgets with it.
  * Keys are index-ordered per page; a structural rebuild may shift them —
    overrides apply by key and unmatched keys are ignored, so nothing breaks,
    but re-check pages after structural changes and clear stale keys.
Requires: beautifulsoup4  (pip install beautifulsoup4 --break-system-packages)
"""
import argparse
import re
import sys

try:
    from bs4 import BeautifulSoup
except ImportError:
    sys.exit("beautifulsoup4 required: pip install beautifulsoup4 --break-system-packages")

TEXT_TAGS = ["h1", "h2", "h3", "h4", "p", "figcaption", "blockquote", "li", "dt", "dd"]
DEFAULT_BLOCKS = ["main > section", "section"]
CHROME = ["header", "footer", "nav"]


def in_chrome(el, skip_chrome):
    if not skip_chrome:
        return False
    return el.find_parent(CHROME) is not None or el.name in CHROME


def nostamped(el):
    if el.has_attr("data-nostamp"):
        return True
    return el.find_parent(attrs={"data-nostamp": True}) is not None


def stamp(html, slug, block_sels, skip_chrome=True, text_tags=None):
    soup = BeautifulSoup(html, "html.parser")
    counts = {"t": 0, "img": 0, "ic": 0, "b": 0, "L": 0}

    def key(prefix):
        counts[prefix] += 1
        return f"{slug}:{prefix}{counts[prefix]}"

    # --- blocks first (so li-as-block and li-as-text can coexist) ---
    seen_blocks, lists = [], []
    for sel in block_sels:
        try:
            found = soup.select(sel)
        except Exception as e:
            print(f"  ! bad selector {sel!r}: {e}", file=sys.stderr)
            continue
        for el in found:
            if el in seen_blocks or in_chrome(el, skip_chrome) or nostamped(el):
                continue
            # a block nested inside another stamped block is allowed (cards in
            # a section) — both get controls; the editor scopes ops per element
            if not el.has_attr("data-block"):
                el["data-block"] = key("b")
            seen_blocks.append(el)
            parent = el.parent
            if parent and parent not in lists:
                lists.append(parent)
    for parent in lists:
        if not parent.has_attr("data-block-list") and getattr(parent, "name", None):
            parent["data-block-list"] = key("L")

    # --- text ---
    for tag in (text_tags or TEXT_TAGS):
        for el in soup.find_all(tag):
            if el.has_attr("data-edit") or el.has_attr("data-cms"):
                continue
            if in_chrome(el, skip_chrome) or nostamped(el):
                continue
            # skip text elements that CONTAIN stamped text elements (avoid
            # nested contenteditable, e.g. a <li> wrapping a <p>)
            if el.find(attrs={"data-edit": True}) or el.find(text_tags or TEXT_TAGS):
                if el.name == "li" and el.find(["p", "h3", "h4"]):
                    continue
            el["data-edit"] = key("t")

    # --- images ---
    for el in soup.find_all("img"):
        if el.has_attr("data-edit-img") or el.has_attr("data-cms-img"):
            continue
        if in_chrome(el, skip_chrome) or nostamped(el):
            continue
        el["data-edit-img"] = key("img")

    # --- icon slots ---
    for el in soup.find_all(attrs={"class": re.compile(r"(^|\s)icon(\s|$)")}):
        if not el.has_attr("data-edit-icon") and not nostamped(el):
            el["data-edit-icon"] = key("ic")
    for el in soup.find_all(attrs={"data-icon": True}):
        if not el.has_attr("data-edit-icon"):
            el["data-edit-icon"] = key("ic")

    return str(soup), counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--slug", required=True, help="per-page key prefix, e.g. 'home'")
    ap.add_argument("--blocks", action="append", default=None,
                    help="CSS selector for structural blocks (repeatable). Default: 'main > section', 'section'")
    ap.add_argument("--stamp-chrome", action="store_true", help="also stamp header/footer/nav")
    ap.add_argument("-o", "--out", default=None)
    a = ap.parse_args()

    html = open(a.file, encoding="utf-8").read()
    out, counts = stamp(html, a.slug, a.blocks or DEFAULT_BLOCKS, skip_chrome=not a.stamp_chrome)
    open(a.out or a.file, "w", encoding="utf-8").write(out)
    print(f"stamped {a.file} -> {a.out or a.file}: "
          f"{counts['t']} text, {counts['img']} images, {counts['ic']} icons, "
          f"{counts['b']} blocks in {counts['L']} lists")


if __name__ == "__main__":
    main()
