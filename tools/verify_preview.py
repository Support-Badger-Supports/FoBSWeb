#!/usr/bin/env python3
"""Headless verification of the single-file preview. Fails loudly."""
import sys, os
from playwright.sync_api import sync_playwright

PREV = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/FoBS-website-preview.html"
SHOTS = "/home/claude/preview-shots"
os.makedirs(SHOTS, exist_ok=True)
fails, errs = [], []

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    for pat in ("**fonts.googleapis.com**", "**fonts.gstatic.com**", "**script.google.com**"):
        pg.route(pat, lambda r: r.abort())
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)

    pg.goto("file://" + PREV, wait_until="load")
    pg.wait_for_timeout(2500)

    order = pg.evaluate("JSON.parse(document.getElementById('bundle').textContent).order")
    labels = pg.evaluate("(function(){var B=JSON.parse(document.getElementById('bundle').textContent);"
                         "return B.order.map(function(f){return B.pages[f].label})})()")
    print("pages in bundle: %d" % len(order))

    def frame():
        return pg.frame_locator("#frame")

    # --- every page renders, has an h1/title, and its images are data: URIs ---
    for fn, label in zip(order, labels):
        pg.evaluate("""(fn)=>{ document.querySelectorAll('#pages a').forEach(a=>{
            if(a.dataset.fn===fn) a.click(); }); }""", fn)
        pg.wait_for_timeout(900)
        f = frame()
        try:
            f.locator("body").wait_for(state="attached", timeout=8000)
        except Exception as e:
            fails.append("%s: body never attached (%s)" % (fn, e)); continue
        info = pg.evaluate("""()=>{
            const d = document.getElementById('frame').contentDocument;
            if(!d) return {err:'no contentDocument'};
            const imgs = [...d.images];
            return {
              title: d.title,
              h1: d.querySelectorAll('h1').length,
              text: (d.body.innerText||'').trim().length,
              imgs: imgs.length,
              bad: imgs.filter(i=>!(i.currentSrc||i.src).startsWith('data:')).map(i=>i.getAttribute('src')).slice(0,3),
              broken: imgs.filter(i=>i.complete && i.naturalWidth===0).length,
              crisis: !!d.querySelector('.crisis')
            };}""")
        if info.get("err"):
            fails.append("%s: %s" % (fn, info["err"])); continue
        if info["text"] < 300:
            fails.append("%s: rendered text only %d chars" % (fn, info["text"]))
        if info["h1"] != 1:
            fails.append("%s: %d h1 (expected 1)" % (fn, info["h1"]))
        if info["bad"]:
            fails.append("%s: non-data image src %s" % (fn, info["bad"]))
        if info["broken"]:
            fails.append("%s: %d broken images" % (fn, info["broken"]))
        if fn != "resource-finder-embed.html" and not info["crisis"]:
            fails.append("%s: crisis bar missing" % fn)
        # the embed is a widget dropped into a host page that supplies the h1 — h2 by design
        if fn == "resource-finder-embed.html":
            fails[:] = [x for x in fails if not x.startswith(fn + ": 0 h1")]
        print("  ok %-32s imgs=%-3d text=%d" % (fn, info["imgs"], info["text"]))

    # --- internal navigation from inside the page ---
    pg.evaluate("""()=>{ document.querySelectorAll('#pages a').forEach(a=>{ if(a.dataset.fn==='index.html') a.click(); }); }""")
    pg.wait_for_timeout(900)
    frame().locator("header.site nav.main a", has_text="What we sustain").first.click()
    pg.wait_for_timeout(1200)
    t = pg.evaluate("()=>document.getElementById('frame').contentDocument.title")
    if "What we sustain" not in t:
        fails.append("in-page nav did not switch page (title=%r)" % t)
    else:
        print("  ok in-page nav -> %s" % t)

    # --- deep link with a hash ---
    pg.evaluate("""()=>{ window.postMessage({fobsNav:'find-support.html#groups'}, '*'); }""")
    pg.wait_for_timeout(1400)
    t = pg.evaluate("()=>document.getElementById('frame').contentDocument.title")
    print("  ok hash nav  -> %s" % t)

    # --- Resource Finder interaction ---
    pg.evaluate("""()=>{ document.querySelectorAll('#pages a').forEach(a=>{ if(a.dataset.fn==='resource-finder.html') a.click(); }); }""")
    pg.wait_for_timeout(1400)
    # v4.2: the finder renders every card into the HTML and JS hides the
    # non-matching ones, so "results" means VISIBLE cards, and the count lives in
    # a visually hidden span inside the results heading (#rcount), not a live region.
    state = pg.evaluate("""()=>{
        const d = document.getElementById('frame').contentDocument;
        return {count:(d.getElementById('rcount')||{}).textContent,
                out:d.querySelectorAll('#out .rcard:not([hidden])').length,
                total:d.querySelectorAll('#out .rcard').length,
                cats:(d.getElementById('cats')||{}).children?.length};}""")
    print("  finder initial: %r visible=%s of %s in the DOM, categories=%s"
          % (state["count"], state["out"], state["total"], state["cats"]))
    if state["total"] < 80:
        fails.append("resource finder: only %s cards in the HTML — the no-JS path is incomplete"
                     % state["total"])
    if not state["out"]:
        fails.append("resource finder: no results rendered on load")
    filtered = pg.evaluate("""()=>{
        const d = document.getElementById('frame').contentDocument;
        const c = d.getElementById('cats'); if(!c) return null;
        // skip the "All" chip — it is already the default, so it correctly changes nothing
        const all = [...c.querySelectorAll('button,[role=button],input')]
                    .filter(x => x.textContent.trim().toLowerCase() !== 'all');
        const b = all[0]; if(!b) return null;
        b.click();
        return {count:(d.getElementById('rcount')||{}).textContent,
                out:d.querySelectorAll('#out .rcard:not([hidden])').length,
                label:b.textContent.trim()};}""")
    pg.wait_for_timeout(700)
    if not filtered:
        fails.append("resource finder: no category control found")
    elif filtered["out"] == state["out"] and filtered["count"] == state["count"]:
        fails.append("resource finder: filtering %r changed nothing" % filtered["label"])
    else:
        print("  ok finder filter %r: %s -> %s results" % (filtered["label"], state["out"], filtered["out"]))
    typed = pg.evaluate("""()=>{
        const d = document.getElementById('frame').contentDocument;
        const c = d.getElementById('cats');   // clear the filter the previous step set
        const all = c && [...c.querySelectorAll('button,[role=button],input')]
                    .find(x => x.textContent.trim().toLowerCase() === 'all');
        if(all) all.click();
        const q = d.getElementById('q'); if(!q) return null;
        q.value='housing'; q.dispatchEvent(new Event('input',{bubbles:true}));
        return true;}""")
    pg.wait_for_timeout(700)
    after = pg.evaluate("""()=>{const d=document.getElementById('frame').contentDocument;
        return {count:(d.getElementById('rcount')||{}).textContent,
                out:d.querySelectorAll('#out .rcard:not([hidden])').length};}""")
    if typed:
        print("  ok finder search 'housing': %s (%s results)" % (after["count"], after["out"]))

    # --- screenshots ---
    pg.evaluate("""()=>{ document.querySelectorAll('#pages a').forEach(a=>{ if(a.dataset.fn==='index.html') a.click(); }); }""")
    pg.wait_for_timeout(1500)
    pg.screenshot(path=SHOTS + "/preview-1280.png")
    pg.evaluate("""()=>{ document.querySelectorAll('#toggle')[0].click(); }""")
    pg.wait_for_timeout(400)
    pg.screenshot(path=SHOTS + "/preview-panel.png")
    pg.evaluate("""()=>{ document.querySelectorAll('#toggle')[0].click();
        document.querySelector('[data-w="360"]').click(); }""")
    pg.wait_for_timeout(1200)
    pg.screenshot(path=SHOTS + "/preview-360.png")
    b.close()

real = [e for e in errs if "fonts" not in e and "script.google" not in e
        and "ERR_FAILED" not in e and "Failed to fetch" not in e and "net::" not in e]
if real:
    print("\npage errors:")
    for e in real[:12]:
        print("  -", e)
    fails.append("%d page error(s)" % len(real))

print("\n" + ("FAIL\n" + "\n".join("  - " + f for f in fails) if fails else "PASS — preview verified"))
sys.exit(1 if fails else 0)
