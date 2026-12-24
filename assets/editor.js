/* Edit Layer — drop-in runtime + on-page editor for maximum editability.
 *
 * Two jobs, one file:
 *  1) ALWAYS (every visitor): load saved overrides and apply them over the
 *     built page. Built page is the fallback — missing file/keys = no-op.
 *  2) EDITORS: an Edit button opens a full editing surface — text (rich),
 *     links, images (+alt), icons, per-element formatting, block operations
 *     (duplicate / reorder / hide), and site-wide theme tokens.
 *
 * Persistence tiers, auto-detected:
 *   T1 localStorage draft (always, debounced autosave)
 *   T2 Export/Import overrides JSON + "Download edited HTML" (no backend)
 *   T3 Publish via Cloudflare Worker -> GitHub (deploy-editable-static-site
 *      rig) when EDIT_CONFIG.workerUrl is set. Sign-in required for T3 only.
 *
 * Page hooks (stamped at build time — see scripts/stamp_editable.py):
 *   data-edit / data-cms           editable text (dual namespace: cms.js compat)
 *   data-edit-img / data-cms-img   swappable image
 *   data-edit-icon                 icon slot (inline SVG or small <img>)
 *   data-block                     structural block (section/card/li)
 *   data-block-list                container whose children are blocks
 *
 * Optional globals set by the build BEFORE this script:
 *   window.EDIT_CONFIG = { workerUrl:"", file:"content.json", requireQuery:false }
 *   window.EDIT_TOKENS = { colors:[{name,value}], fonts:[..], sizeSteps:[..] }
 *   window.EDIT_ICONS  = { name: "<svg .../>", ... }
 * Inline overrides (single-file pages): a script tag with
 * type="application/json" and id="edit-overrides" containing the JSON.
 * NOTE: this file is often inlined into HTML — never write a literal
 * closing script tag anywhere in it (comments included).
 */
(function () {
  "use strict";

  var CFG = assign({ workerUrl: "", file: "content.json", requireQuery: false, maxImgWidth: 1600 }, window.EDIT_CONFIG || {});
  var TOKENS = window.EDIT_TOKENS || null;
  var ICONS = window.EDIT_ICONS || {};
  var LS_KEY = "editlayer:" + location.pathname;

  var TEXT_SEL = "[data-edit],[data-cms]";
  var IMG_SEL = "[data-edit-img],[data-cms-img]";
  var ICON_SEL = "[data-edit-icon]";
  var BLOCK_SEL = "[data-block]";
  var LIST_SEL = "[data-block-list]";

  var state = {
    data: emptyData(),      // the overrides being displayed/edited
    orig: { text: {}, images: {}, icons: {} }, // pre-override snapshot (per-element Reset)
    editing: false, dirty: false, advanced: false, creds: null,
    toolbarEl: null, chipsEl: null, curEl: null
  };

  function emptyData() {
    return { version: 2, text: {}, links: {}, images: {}, icons: {}, styles: {},
             blocks: { hidden: [], order: {}, clones: [], nseq: 0 }, theme: {} };
  }

  /* ============================ BOOT ============================ */

  ready(function () {
    populateIcons();
    snapshotOriginals();
    var inline = readInlineOverrides();
    if (inline) { mergeData(inline); applyAll(); afterLoad(); return; }
    fetch(CFG.file + (CFG.file.indexOf("?") < 0 ? "?ts=" : "&ts=") + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) { mergeData(d); applyAll(); } })
      .catch(function () {})
      .then(afterLoad, afterLoad);
  });

  function afterLoad() {
    // Local tiers: a saved draft IS the working copy — apply it.
    // Worker tier: drafts only surface once an editor signs in.
    var draft = readDraft();
    // mergeData, not a raw assign: a hand-edited or older-schema overrides file
    // can be missing whole groups, and applyAll would throw on the first one it
    // touched — silently dropping every override, including the well-formed
    // ones. Normalising first is what makes "a broken draft still shows the
    // page" true rather than aspirational.
    if (draft && !CFG.workerUrl) { mergeData(draft); applyAll(); }
    maybeShowButton();
  }

  // An icon slot may declare data-icon="<name>" — rendered from the bundled
  // set at load, so builds reference icons by name instead of pasting SVG.
  function populateIcons() {
    qa(ICON_SEL).forEach(function (slot) {
      if (slot.firstChild) return;
      var name = slot.getAttribute("data-icon");
      if (name && ICONS[name]) slot.innerHTML = sanitizeSvg(ICONS[name]);
    });
  }

  function readInlineOverrides() {
    var tag = document.getElementById("edit-overrides");
    if (!tag) return null;
    try { return JSON.parse(tag.textContent); } catch (e) { return null; }
  }
  function readDraft() {
    try { var raw = localStorage.getItem(LS_KEY); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }
  function mergeData(d) {
    var base = emptyData();
    ["text", "links", "images", "icons", "styles", "theme"].forEach(function (k) {
      assign(base[k], d[k] || {});
    });
    var b = d.blocks || {};
    base.blocks.hidden = (b.hidden || []).slice();
    base.blocks.order = assign({}, b.order || {});
    base.blocks.clones = (b.clones || []).slice();
    base.blocks.nseq = b.nseq || 0;
    state.data = base;
  }
  function snapshotOriginals() {
    qa(TEXT_SEL).forEach(function (el) { state.orig.text[keyOf(el)] = el.innerHTML; });
    qa(IMG_SEL).forEach(function (el) { state.orig.images[imgKeyOf(el)] = { src: el.getAttribute("src"), alt: el.getAttribute("alt") || "" }; });
    qa(ICON_SEL).forEach(function (el) { state.orig.icons[el.getAttribute("data-edit-icon")] = el.innerHTML; });
  }

  /* ============================ APPLY ============================ */

  function applyAll() {
    var d = state.data;
    applyClones(d);                       // clones first, so their keys exist
    each(d.text, applyText);
    each(d.links, applyLink);
    each(d.images, applyImage);
    each(d.icons, applyIcon);
    each(d.styles, applyStyles);
    each(d.blocks.order, applyOrder);
    applyHidden(d.blocks.hidden);
    each(d.theme, function (k, v) { document.documentElement.style.setProperty(k, v); });
  }

  function applyText(key, html) { findAllText(key).forEach(function (el) { el.innerHTML = html; }); }
  function applyLink(key, href) {
    var el = findText(key); if (!el) return;
    var a = el.tagName === "A" ? el : el.querySelector("a");
    if (a) a.setAttribute("href", href);
  }
  function applyImage(key, v) {
    var img = findImg(key); if (!img) return;
    var pic = img.closest("picture");
    if (pic) qa("source", pic).forEach(function (s) { s.remove(); });
    img.src = v.src || v.path || img.src;
    if (v.alt != null) img.alt = v.alt;
    img.removeAttribute("srcset");
  }
  function applyIcon(key, svg) {
    var slot = q('[data-edit-icon="' + cssEsc(key) + '"]'); if (!slot) return;
    slot.innerHTML = sanitizeSvg(svg);
  }
  function applyStyleTo(el, map) { if (el) each(map, function (prop, v) { el.style.setProperty(prop, v); }); }
  function applyStylesOne(key, map) {
    var el = findText(key) || findBlock(key) || findImg(key); if (!el) return;
    each(map, function (prop, v) { el.style.setProperty(prop, v); });
  }
  function applyStyles(key, map) { findAllText(key).forEach(function (el) { applyStyleTo(el, map); }); }
  function applyClones(d) {
    d.blocks.clones.forEach(function (c) {
      if (findBlock(c.id)) return;                    // already in DOM
      var src = findBlock(c.of); if (!src) return;
      var n = src.cloneNode(true);
      var sfx = c.id.slice(c.of.length);              // "~1"
      rekey(n, sfx);
      n.setAttribute("data-block", c.id);
      src.parentNode.insertBefore(n, src.nextSibling);
    });
  }
  function applyOrder(listKey, ids) {
    var list = q('[data-block-list="' + cssEsc(listKey) + '"]'); if (!list) return;
    ids.forEach(function (id) {
      var el = findBlock(id);
      if (el && el.parentNode === list) list.appendChild(el);
    });
  }
  function applyHidden(ids) {
    qa("[data-edit-hidden]").forEach(function (el) { el.removeAttribute("data-edit-hidden"); });
    ids.forEach(function (id) { var el = findBlock(id); if (el) el.setAttribute("data-edit-hidden", "1"); });
  }
  function rekey(node, sfx) {
    var attrs = ["data-edit", "data-cms", "data-edit-img", "data-cms-img", "data-edit-icon", "data-block", "data-block-list"];
    [node].concat(qa("*", node)).forEach(function (el) {
      attrs.forEach(function (a) {
        var v = el.getAttribute && el.getAttribute(a);
        if (v) el.setAttribute(a, v + sfx);
      });
    });
  }

  /* ====================== EDIT MODE: ENTRY ====================== */

  function maybeShowButton() {
    if (CFG.requireQuery && !/[?&]edit(=|&|$)/.test(location.search)) return;
    injectCss();
    var btn = mk("button", "el-ui el-editbtn", "Edit");
    btn.type = "button"; btn.setAttribute("aria-label", "Edit this page");
    btn.addEventListener("click", function () { CFG.workerUrl && !state.creds ? signIn() : enterEditMode(); });
    document.body.appendChild(btn);
  }

  function signIn() {
    overlay(function (box, close) {
      box.innerHTML =
        '<p class="el-h">Sign in to edit</p>' +
        '<form id="el-si"><input id="el-em" type="email" placeholder="you@example.org" aria-label="Email">' +
        '<input id="el-pw" type="password" placeholder="Password" aria-label="Password">' +
        '<button type="submit" class="el-primary">Sign in</button></form>' +
        '<p id="el-msg" aria-live="polite" class="el-err"></p>';
      box.querySelector("#el-si").addEventListener("submit", function (e) {
        e.preventDefault();
        var email = box.querySelector("#el-em").value.trim(), pass = box.querySelector("#el-pw").value;
        box.querySelector("#el-msg").textContent = "Checking…";
        post({ action: "verify", email: email, password: pass }).then(function (res) {
          if (res && res.ok) {
            state.creds = { email: email, password: pass }; close();
            var draft = readDraft();
            if (draft) { mergeData(draft); applyAll(); toast("Local draft loaded — Publish to make it live."); }
            enterEditMode();
          } else box.querySelector("#el-msg").textContent = "Incorrect email or password.";
        }).catch(function () { box.querySelector("#el-msg").textContent = "Could not reach the save service."; });
      });
    });
  }

  function enterEditMode() {
    if (state.editing) return;
    state.editing = true;
    document.body.classList.add("el-editing");
    var eb = q(".el-editbtn"); if (eb) eb.style.display = "none";

    qa(TEXT_SEL).forEach(function (el) {
      el.setAttribute("contenteditable", "true");
      el.addEventListener("input", onTextInput);
      el.addEventListener("focus", onFocusText);
      var n = findAllText(keyOf(el)).length;
      if (n > 1) { el.setAttribute("data-edit-linked", n); el.title = "This text appears in " + n + " places and changes in all of them."; }
    });
    qa(IMG_SEL).forEach(function (el) { el.addEventListener("click", onClickImg); });
    qa(ICON_SEL).forEach(function (el) { el.addEventListener("click", onClickIcon); });
    document.addEventListener("mouseover", onHoverBlock);
    document.addEventListener("click", onDocClick, true);
    saveBar();
  }

  function exitEditMode() { location.reload(); }

  /* ====================== TEXT + FORMATTING ====================== */

  var warnedLinked = {};
  function onTextInput(e) {
    var el = e.currentTarget;
    var k = keyOf(el);
    var sibs = findAllText(k);
    if (sibs.length > 1 && !warnedLinked[k]) {
      warnedLinked[k] = 1;
      toast("This text appears in " + sibs.length + " places. You are changing all of them.");
    }
    state.data.text[k] = el.innerHTML;
    findAllText(k).forEach(function (o) { if (o !== el) o.innerHTML = el.innerHTML; });
    markDirty();
  }
  function onFocusText(e) { showToolbar(e.currentTarget, "text"); }
  function onClickImg(e) {
    if (!state.editing) return;
    e.preventDefault(); e.stopPropagation();
    showToolbar(e.currentTarget, "img");
  }
  function onClickIcon(e) {
    if (!state.editing) return;
    e.preventDefault(); e.stopPropagation();
    iconPanel(e.currentTarget);
  }
  function onDocClick(e) {
    if (!state.editing) return;
    if (state.toolbarEl && !state.toolbarEl.contains(e.target) && e.target !== state.curEl &&
        !(state.curEl && state.curEl.contains(e.target))) closeToolbar();
  }

  function showToolbar(el, kind) {
    closeToolbar();
    state.curEl = el;
    var tb = mk("div", "el-ui el-toolbar");
    if (kind === "text") buildTextToolbar(tb, el);
    if (kind === "img") buildImgToolbar(tb, el);
    document.body.appendChild(tb);
    state.toolbarEl = tb;
    positionNear(tb, el);
  }
  function closeToolbar() {
    if (state.toolbarEl) { state.toolbarEl.remove(); state.toolbarEl = null; }
    state.curEl = null;
  }

  function buildTextToolbar(tb, el) {
    var key = keyOf(el);
    // inline formatting (selection-based)
    ["bold", "italic", "underline"].forEach(function (cmd, i) {
      tb.appendChild(cmdBtn(["B", "I", "U"][i], function () { document.execCommand(cmd); recordText(el); }, ["Bold", "Italic", "Underline"][i]));
    });
    tb.appendChild(cmdBtn("🔗", function () { linkRow(tb, el); }, "Link"));
    tb.appendChild(sep());
    // alignment (element-level)
    [["⯇", "left"], ["≡", "center"], ["⯈", "right"]].forEach(function (p) {
      tb.appendChild(cmdBtn(p[0], function () { setStyle(el, "text-align", p[1]); }, "Align " + p[1]));
    });
    tb.appendChild(sep());
    // size steps
    tb.appendChild(cmdBtn("A−", function () { stepSize(el, -1); }, "Smaller"));
    tb.appendChild(cmdBtn("A+", function () { stepSize(el, +1); }, "Larger"));
    if (state.advanced) tb.appendChild(numInput(px(getComputedStyle(el).fontSize), function (v) { setStyle(el, "font-size", v + "px"); }));
    tb.appendChild(sep());
    // color + background — token swatches; advanced adds free pickers
    tb.appendChild(swatchBtn("A", "Text color", function (color) {
      if (hasSelectionIn(el)) { document.execCommand("foreColor", false, color); recordText(el); }
      else setStyle(el, "color", color);
    }));
    tb.appendChild(swatchBtn("▩", "Background", function (color) { setStyle(el, "background-color", color); }));
    // font
    if (TOKENS && TOKENS.fonts && TOKENS.fonts.length) tb.appendChild(fontSelect(el));
    if (state.advanced) tb.appendChild(textInputBtn("Font…", "font-family e.g. Georgia, serif", function (v) { setStyle(el, "font-family", v); }));
    tb.appendChild(sep());
    tb.appendChild(cmdBtn("⌫ fmt", function () { document.execCommand("removeFormat"); recordText(el); }, "Clear selection formatting"));
    tb.appendChild(cmdBtn("↺", function () { resetElement(el, key); }, "Reset to original"));
  }

  function buildImgToolbar(tb, img) {
    var key = imgKeyOf(img);
    tb.appendChild(cmdBtn("Replace…", function () { pickImage(img); }, "Upload a replacement image"));
    tb.appendChild(textInputBtn("Alt", (imgData(key).alt || img.alt || ""), function (v) {
      var d = imgData(key); d.alt = v; img.alt = v; state.data.images[key] = d; markDirty();
    }, true));
    tb.appendChild(rangeInput(Math.round((parseFloat(img.style.width) || 100)), 25, 100, function (v) {
      setStyle(img, "width", v + "%"); setStyle(img, "height", "auto");
    }));
    tb.appendChild(cmdBtn("↺", function () {
      delete state.data.images[key]; delete state.data.styles[key];
      var o = state.orig.images[key];
      if (o) { img.src = o.src; img.alt = o.alt; }
      img.removeAttribute("style"); markDirty(); closeToolbar();
    }, "Reset to original"));
  }

  function linkRow(tb, el) {
    var existing = tb.querySelector(".el-linkrow"); if (existing) { existing.remove(); return; }
    var row = mk("div", "el-linkrow");
    var inp = mk("input"); inp.type = "url"; inp.placeholder = "https://…";
    var a = el.tagName === "A" ? el : el.querySelector("a");
    var sel = hasSelectionIn(el);
    if (!sel && a) inp.value = a.getAttribute("href") || "";
    var go = mk("button", null, "Apply"); go.type = "button";
    go.addEventListener("click", function () {
      var url = inp.value.trim(); if (!url) return;
      if (sel) { document.execCommand("createLink", false, url); recordText(el); }
      else if (a) { a.setAttribute("href", url); state.data.links[keyOf(el)] = url; markDirty(); }
      else { document.execCommand("selectAll"); document.execCommand("createLink", false, url); recordText(el); }
      row.remove();
    });
    row.appendChild(inp); row.appendChild(go); tb.appendChild(row); inp.focus();
  }

  function stepSize(el, dir) {
    var steps = (TOKENS && TOKENS.sizeSteps) || [12, 13, 14, 15, 17, 19, 22, 26, 32, 40, 52, 64];
    var cur = px(getComputedStyle(el).fontSize), best = 0, bd = 1e9;
    steps.forEach(function (s, i) { var d = Math.abs(s - cur); if (d < bd) { bd = d; best = i; } });
    var next = steps[Math.max(0, Math.min(steps.length - 1, best + dir))];
    setStyle(el, "font-size", next + "px");
  }
  function setStyle(el, prop, v) {
    var key = keyOf(el) || el.getAttribute("data-block") || imgKeyOf(el);
    if (!key) return;
    el.style.setProperty(prop, v);
    var m = state.data.styles[key] || {}; m[prop] = v; state.data.styles[key] = m;
    markDirty();
  }
  function recordText(el) { state.data.text[keyOf(el)] = el.innerHTML; markDirty(); }
  function resetElementOne(el, key) {
    delete state.data.text[key]; delete state.data.styles[key]; delete state.data.links[key];
    if (state.orig.text[key] != null) el.innerHTML = state.orig.text[key];
    el.removeAttribute("style");
    markDirty(); closeToolbar();
  }
  function resetElement(el) {
    var k = keyOf(el);
    resetElementOne(el);
    findAllText(k).forEach(function (o) { if (o !== el) resetElementOne(o); });
  }
  function hasSelectionIn(el) {
    var s = window.getSelection();
    return s && !s.isCollapsed && el.contains(s.anchorNode);
  }

  /* ====================== IMAGES + ICONS ====================== */

  function pickImage(img) {
    filePick("image/*", function (file) {
      resizeToDataUrl(file, CFG.maxImgWidth, function (dataUrl) {
        img.src = dataUrl;
        var key = imgKeyOf(img);
        if (CFG.workerUrl) {
          var path = "images/" + key.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + ".jpg";
          state.data.images[key] = { path: path, dataB64: dataUrl.split(",")[1], alt: img.alt || "" };
        } else {
          state.data.images[key] = { src: dataUrl, alt: img.alt || "" };
        }
        markDirty();
      });
    });
  }

  function iconPanel(slot) {
    var key = slot.getAttribute("data-edit-icon");
    overlay(function (box, close) {
      box.innerHTML = '<p class="el-h">Choose an icon</p><div class="el-icongrid"></div>' +
        '<div class="el-iconrow"><button type="button" class="el-primary" id="el-icup">Upload SVG/PNG…</button>' +
        '<button type="button" id="el-icreset">Reset</button></div>';
      var grid = box.querySelector(".el-icongrid");
      each(ICONS, function (name, svg) {
        var b = mk("button", "el-icbtn"); b.type = "button"; b.title = name;
        b.innerHTML = sanitizeSvg(svg);
        b.addEventListener("click", function () { setIcon(slot, key, svg); close(); });
        grid.appendChild(b);
      });
      if (!Object.keys(ICONS).length) grid.innerHTML = '<p class="el-dim">No bundled icon set on this page — upload instead.</p>';
      box.querySelector("#el-icup").addEventListener("click", function () {
        filePick(".svg,image/svg+xml,image/png", function (file) {
          if (/svg/.test(file.type) || /\.svg$/i.test(file.name)) {
            var rd = new FileReader();
            rd.onload = function () { setIcon(slot, key, String(rd.result)); close(); };
            rd.readAsText(file);
          } else {
            resizeToDataUrl(file, 128, function (dataUrl) {
              setIcon(slot, key, '<img src="' + dataUrl + '" alt="" style="width:1em;height:1em;vertical-align:-0.125em">');
              close();
            });
          }
        });
      });
      box.querySelector("#el-icreset").addEventListener("click", function () {
        delete state.data.icons[key];
        if (state.orig.icons[key] != null) slot.innerHTML = state.orig.icons[key];
        markDirty(); close();
      });
    });
  }
  function setIcon(slot, key, svg) {
    var clean = sanitizeSvg(svg);
    slot.innerHTML = clean;
    state.data.icons[key] = clean;
    markDirty();
  }

  /* ====================== BLOCK OPERATIONS ====================== */

  function onHoverBlock(e) {
    if (!state.editing) return;
    var block = e.target.closest && e.target.closest(BLOCK_SEL);
    if (!block) return;
    if (state.chipsEl && state.chipsEl._for === block) return;
    if (state.chipsEl) { state.chipsEl.remove(); state.chipsEl = null; }
    var chips = mk("div", "el-ui el-chips");
    chips._for = block;
    var id = block.getAttribute("data-block");
    var isClone = id.indexOf("~") > -1;
    chips.appendChild(chipBtn("↑", "Move up", function () { moveBlock(block, -1); }));
    chips.appendChild(chipBtn("↓", "Move down", function () { moveBlock(block, +1); }));
    chips.appendChild(chipBtn("⧉", "Duplicate", function () { duplicateBlock(block); }));
    if (block.getAttribute("data-edit-hidden")) chips.appendChild(chipBtn("👁", "Show again", function () { unhideBlock(id); }));
    else chips.appendChild(chipBtn(isClone ? "✕" : "🚫", isClone ? "Remove this copy" : "Hide (restorable)", function () {
      isClone ? removeClone(id, block) : hideBlock(id, block);
    }));
    document.body.appendChild(chips);
    // Inside the block's top-right corner — the mouse path from anywhere in
    // the block to the chips never crosses a neighboring block (which would
    // swap the chips out from under the cursor).
    var r = block.getBoundingClientRect();
    chips.style.top = (window.scrollY + r.top + 6) + "px";
    chips.style.left = (window.scrollX + Math.max(8, r.right - chips.offsetWidth - 6)) + "px";
    state.chipsEl = chips;
  }

  function listOf(block) { return block.closest(LIST_SEL) || block.parentElement; }
  function listKeyOf(list) { return list.getAttribute("data-block-list") || null; }

  function moveBlock(block, dir) {
    var sib = dir < 0 ? block.previousElementSibling : block.nextElementSibling;
    while (sib && !sib.matches(BLOCK_SEL)) sib = dir < 0 ? sib.previousElementSibling : sib.nextElementSibling;
    if (!sib) return;
    var list = listOf(block);
    dir < 0 ? list.insertBefore(block, sib) : list.insertBefore(sib, block);
    recordOrder(list);
    refreshChips(block);
  }
  function recordOrder(list) {
    var lk = listKeyOf(list);
    if (!lk) { toast("This container has no data-block-list key — order can't be saved."); return; }
    state.data.blocks.order[lk] = qa(BLOCK_SEL, list).filter(function (b) { return b.parentElement === list; })
      .map(function (b) { return b.getAttribute("data-block"); });
    markDirty();
  }
  function duplicateBlock(block) {
    // `of` is the block actually duplicated (may itself be a clone); the
    // suffix counter is GLOBAL so every clone's "~n" is unique — child keys
    // can be attributed to exactly one clone.
    var of = block.getAttribute("data-block");
    var n = ++state.data.blocks.nseq;
    var sfx = "~" + n, id = of + sfx;
    var copy = block.cloneNode(true);
    rekey(copy, sfx);
    copy.setAttribute("data-block", id);
    copy.removeAttribute("data-edit-hidden");
    block.parentNode.insertBefore(copy, block.nextSibling);
    state.data.blocks.clones.push({ of: of, id: id });
    // Persist the copy verbatim: text as innerHTML; carry over the source's
    // image/icon/style/link overrides onto the suffixed keys.
    qa(TEXT_SEL, copy).concat(copy.matches(TEXT_SEL) ? [copy] : []).forEach(function (el) { state.data.text[keyOf(el)] = el.innerHTML; });
    ["images", "icons", "styles", "links"].forEach(function (mapName) {
      var map = state.data[mapName];
      Object.keys(map).forEach(function (srcKey) {
        // does this key live inside the duplicated block?
        var inCopy = qa("[data-edit-img],[data-cms-img],[data-edit-icon],[data-edit],[data-cms],[data-block]", copy)
          .concat([copy]).some(function (el) {
            return (keyOf(el) || imgKeyOf(el) || el.getAttribute("data-edit-icon") || el.getAttribute("data-block")) === srcKey + sfx;
          });
        if (inCopy) map[srcKey + sfx] = JSON.parse(JSON.stringify(map[srcKey]));
      });
    });
    wireBlock(copy);
    recordOrder(listOf(copy));
    markDirty();
    copy.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function wireBlock(root) {
    qa(TEXT_SEL, root).concat(root.matches && root.matches(TEXT_SEL) ? [root] : []).forEach(function (el) {
      el.setAttribute("contenteditable", "true");
      el.addEventListener("input", onTextInput);
      el.addEventListener("focus", onFocusText);
    });
    qa(IMG_SEL, root).forEach(function (el) { el.addEventListener("click", onClickImg); });
    qa(ICON_SEL, root).forEach(function (el) { el.addEventListener("click", onClickIcon); });
  }
  function hideBlock(id, block) {
    if (state.data.blocks.hidden.indexOf(id) < 0) state.data.blocks.hidden.push(id);
    block.setAttribute("data-edit-hidden", "1");
    markDirty(); refreshChips(block);
  }
  function unhideBlock(id) {
    state.data.blocks.hidden = state.data.blocks.hidden.filter(function (x) { return x !== id; });
    var el = findBlock(id); if (el) { el.removeAttribute("data-edit-hidden"); refreshChips(el); }
    markDirty();
  }
  function removeClone(id, block) {
    var sfx = id.slice(id.lastIndexOf("~")); // globally unique per clone
    state.data.blocks.clones = state.data.blocks.clones.filter(function (c) { return c.id !== id; });
    ["text", "links", "images", "icons", "styles"].forEach(function (k) {
      Object.keys(state.data[k]).forEach(function (key) {
        if (key.slice(-sfx.length) === sfx) delete state.data[k][key];
      });
    });
    var list = listOf(block);
    block.remove();
    if (state.chipsEl) { state.chipsEl.remove(); state.chipsEl = null; }
    recordOrder(list);
    markDirty();
  }
  function refreshChips(block) {
    if (state.chipsEl) { state.chipsEl.remove(); state.chipsEl = null; }
    onHoverBlock({ target: block });
  }

  /* ====================== THEME PANEL ====================== */

  function themePanel() {
    overlay(function (box, close) {
      box.innerHTML = '<p class="el-h">Theme — site-wide colors</p><div class="el-themerows"></div>' +
        '<p class="el-dim">Changes apply everywhere this token is used.</p>';
      var rows = box.querySelector(".el-themerows");
      var tokens = (TOKENS && TOKENS.colors) || [];
      if (!tokens.length) { rows.innerHTML = '<p class="el-dim">No token manifest on this page (window.EDIT_TOKENS). Add one at build time to enable theme editing.</p>'; return; }
      tokens.forEach(function (t) {
        if (!t.var) return;
        var row = mk("div", "el-themerow");
        var cur = state.data.theme[t.var] || getComputedStyle(document.documentElement).getPropertyValue(t.var).trim() || t.value || "#000000";
        row.innerHTML = '<span class="el-dot" style="background:' + esc(cur) + '"></span>' +
          '<span class="el-tname">' + esc(t.name || t.var) + '</span>' +
          '<code class="el-thex">' + esc(cur) + "</code>";
        var dot = row.querySelector(".el-dot"), hex = row.querySelector(".el-thex");
        var inp = mk("input"); inp.type = "color"; try { inp.value = toHex(cur); } catch (e) {}
        inp.addEventListener("input", function () {
          state.data.theme[t.var] = inp.value;
          document.documentElement.style.setProperty(t.var, inp.value);
          dot.style.background = inp.value; hex.textContent = inp.value;
          markDirty();
        });
        var rst = mk("button", "el-mini", "↺"); rst.type = "button"; rst.title = "Reset";
        rst.addEventListener("click", function () {
          delete state.data.theme[t.var];
          document.documentElement.style.removeProperty(t.var);
          inp.value = toHex(getComputedStyle(document.documentElement).getPropertyValue(t.var).trim() || t.value || "#000000");
          dot.style.background = inp.value; hex.textContent = inp.value;
          markDirty();
        });
        row.appendChild(inp); row.appendChild(rst); rows.appendChild(row);
      });
    });
  }

  /* ====================== SAVE BAR + TIERS ====================== */

  function saveBar() {
    var b = mk("div", "el-ui el-bar");
    b.innerHTML = '<span class="el-barlabel">Editing</span><span class="el-draftnote" aria-live="polite"></span>';
    b.appendChild(barBtn("Theme", themePanel));
    b.appendChild(barBtn("Hidden…", hiddenPanel));
    var adv = barBtn("Advanced: off", function () {
      state.advanced = !state.advanced;
      adv.textContent = "Advanced: " + (state.advanced ? "on" : "off");
      closeToolbar();
      toast(state.advanced ? "Advanced formatting unlocked — free colors, sizes, fonts." : "Back to brand-safe controls.");
    });
    b.appendChild(adv);
    b.appendChild(barBtn("Export ▾", function () { exportMenu(b); }));
    if (CFG.workerUrl) b.appendChild(barBtn("Publish", publish, "el-primary"));
    b.appendChild(barBtn("Done", exitEditMode));
    /* two-step rather than a native confirm: a modal dialog blocks the page (and any
       automation) and this button sits 14px from "Done". */
    var armed = false, disT = null;
    var dis = barBtn("Discard", function () {
      if (!armed) {
        armed = true; dis.textContent = "Discard everything?"; dis.classList.add("el-danger");
        clearTimeout(disT);
        disT = setTimeout(function () { armed = false; dis.textContent = "Discard"; dis.classList.remove("el-danger"); }, 4000);
        toast("Click again to throw away every edit in this browser.");
        return;
      }
      try { localStorage.removeItem(LS_KEY); } catch (e) {}
      location.reload();
    });
    b.appendChild(dis);
    document.body.appendChild(b);
  }
  function hiddenPanel() {
    overlay(function (box, close) {
      var ids = state.data.blocks.hidden;
      box.innerHTML = '<p class="el-h">Hidden blocks</p>' + (ids.length ? '' : '<p class="el-dim">Nothing hidden.</p>');
      ids.slice().forEach(function (id) {
        var row = mk("div", "el-themerow");
        row.innerHTML = '<span class="el-tname">' + esc(id) + '</span>';
        var r = mk("button", "el-mini", "Show"); r.type = "button";
        r.addEventListener("click", function () { unhideBlock(id); row.remove(); });
        row.appendChild(r); box.appendChild(row);
      });
    });
  }
  function exportMenu(bar) {
    overlay(function (box, close) {
      box.innerHTML = '<p class="el-h">Export / import</p>';
      box.appendChild(bigBtn("Download overrides JSON", function () {
        download(CFG.file.replace(/[^a-z0-9.]+/gi, "-"), JSON.stringify(state.data, null, 2), "application/json"); close();
      }));
      box.appendChild(bigBtn("Download edited HTML (single file)", function () { downloadHtml(); close(); }));
      box.appendChild(bigBtn("Import overrides JSON…", function () {
        filePick("application/json,.json", function (file) {
          var rd = new FileReader();
          rd.onload = function () {
            try {
              var d = JSON.parse(String(rd.result));
              try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch (e) {}
              location.reload();
            } catch (e) { toast("That file isn't valid JSON."); }
          };
          rd.readAsText(file);
        });
      }));
      var note = mk("p", "el-dim", CFG.workerUrl ?
        "Publish commits to the live site. Exports are for backup/handoff." :
        "No save service is wired to this page, so exports (or the local draft) ARE the save. Keep the JSON with the site files, or use the edited HTML as the new page.");
      box.appendChild(note);
    });
  }
  function downloadHtml() {
    var root = document.documentElement.cloneNode(true);
    qa(".el-ui", root).forEach(function (n) { n.remove(); });
    qa("#el-css", root).forEach(function (n) { n.remove(); });
    qa("[contenteditable]", root).forEach(function (n) { n.removeAttribute("contenteditable"); });
    root.querySelector("body").classList.remove("el-editing");
    var tag = root.querySelector("#edit-overrides");
    if (!tag) {
      tag = document.createElement("script");
      tag.id = "edit-overrides"; tag.type = "application/json";
      var body = root.querySelector("body"); body.insertBefore(tag, body.firstChild);
    }
    tag.textContent = JSON.stringify(state.data);
    download((location.pathname.split("/").pop() || "index.html").replace(/\.html?$/i, "") + "-edited.html",
      "<!DOCTYPE html>\n" + root.outerHTML, "text/html");
  }
  function publish(e) {
    var btn = e && e.target;
    if (btn) { btn.disabled = true; btn.textContent = "Publishing…"; }
    post({ action: "save", email: state.creds.email, password: state.creds.password, changes: state.data })
      .then(function (res) {
        if (res && res.ok) {
          try { localStorage.removeItem(LS_KEY); } catch (e) {}
          if (btn) btn.textContent = "Published ✓";
          toast("Published. The live site updates in about a minute.");
          setTimeout(function () { location.reload(); }, 1400);
        } else { if (btn) { btn.disabled = false; btn.textContent = "Publish"; } toast("Publish failed: " + ((res && res.error) || "unknown")); }
      })
      .catch(function (e) { if (btn) { btn.disabled = false; btn.textContent = "Publish"; } toast("Publish failed: " + e); });
  }
  var saveDraft = debounce(function () {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state.data)); } catch (e) { return; }
    var n = q(".el-draftnote"); if (n) { n.textContent = "· draft saved"; setTimeout(function () { if (n) n.textContent = ""; }, 1500); }
  }, 400);
  function markDirty() { state.dirty = true; saveDraft(); }

  /* ====================== UI WIDGETS + CSS ====================== */

  function cmdBtn(label, fn, title) {
    var b = mk("button", "el-tbtn", label); b.type = "button"; b.title = title || label;
    b.addEventListener("mousedown", function (e) { e.preventDefault(); }); // keep text selection
    b.addEventListener("click", function (e) { e.preventDefault(); fn(); });
    return b;
  }
  function chipBtn(label, title, fn) {
    var b = mk("button", "el-chip", label); b.type = "button"; b.title = title;
    b.addEventListener("click", function (e) { e.stopPropagation(); fn(); });
    return b;
  }
  function barBtn(label, fn, cls) {
    var b = mk("button", "el-barbtn" + (cls ? " " + cls : ""), label); b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function bigBtn(label, fn) {
    var b = mk("button", "el-big", label); b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function sep() { return mk("span", "el-sep"); }
  function swatchBtn(label, title, apply) {
    var wrap = mk("span", "el-swatchwrap");
    var b = cmdBtn(label, function () {
      var pop = wrap.querySelector(".el-swatches");
      if (pop) { pop.remove(); return; }
      pop = mk("div", "el-swatches");
      var colors = (TOKENS && TOKENS.colors || []).filter(function (t) { return t.value; });
      if (!colors.length) colors = ["#111111", "#555555", "#ffffff", "#b60000", "#0479a8", "#346b4f"];
      colors.forEach(function (c) {
        var s = mk("button", "el-swatch"); s.type = "button";
        s.style.background = c.value || c; s.title = (c.name ? c.name + " — " : "") + (c.value || c);
        s.addEventListener("mousedown", function (e) { e.preventDefault(); });
        s.addEventListener("click", function () { apply(c.value || c); pop.remove(); });
        pop.appendChild(s);
      });
      if (state.advanced) {
        var free = mk("input"); free.type = "color"; free.title = "Any color";
        free.addEventListener("input", function () { apply(free.value); });
        pop.appendChild(free);
      }
      var clear = mk("button", "el-swatch el-swclear", "✕"); clear.type = "button"; clear.title = "Clear";
      clear.addEventListener("click", function () { apply(""); pop.remove(); });
      pop.appendChild(clear);
      wrap.appendChild(pop);
    }, title);
    wrap.appendChild(b);
    return wrap;
  }
  function fontSelect(el) {
    var s = mk("select", "el-font");
    var opt0 = document.createElement("option"); opt0.textContent = "Font"; opt0.value = ""; s.appendChild(opt0);
    (TOKENS.fonts || []).forEach(function (f) {
      var o = document.createElement("option"); o.value = f.stack || f.value || f; o.textContent = f.name || f;
      s.appendChild(o);
    });
    s.addEventListener("change", function () { if (s.value) setStyle(el, "font-family", s.value); });
    return s;
  }
  function numInput(val, fn) {
    var i = mk("input", "el-num"); i.type = "number"; i.min = 8; i.max = 200; i.value = val;
    i.addEventListener("change", function () { fn(parseFloat(i.value) || val); });
    return i;
  }
  function textInputBtn(label, placeholder, fn, prefill) {
    var b = cmdBtn(label, function () {
      var row = state.toolbarEl.querySelector(".el-linkrow");
      if (row) row.remove();
      row = mk("div", "el-linkrow");
      var inp = mk("input"); inp.type = "text"; inp.placeholder = prefill ? "" : placeholder;
      if (prefill) inp.value = placeholder;
      var go = mk("button", null, "Apply"); go.type = "button";
      go.addEventListener("click", function () { fn(inp.value); row.remove(); });
      row.appendChild(inp); row.appendChild(go);
      state.toolbarEl.appendChild(row); inp.focus();
    }, label);
    return b;
  }
  function rangeInput(val, min, max, fn) {
    var i = mk("input", "el-range"); i.type = "range"; i.min = min; i.max = max; i.value = val; i.title = "Width %";
    i.addEventListener("input", function () { fn(i.value); });
    return i;
  }
  function positionNear(tb, el) {
    var r = el.getBoundingClientRect();
    var top = window.scrollY + r.top - tb.offsetHeight - 10;
    if (top < window.scrollY + 4) top = window.scrollY + r.bottom + 10;
    tb.style.top = top + "px";
    tb.style.left = Math.max(8, Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - tb.offsetWidth - 8)) + "px";
  }
  function injectCss() {
    if (document.getElementById("el-css")) return;
    var s = document.createElement("style"); s.id = "el-css";
    s.textContent =
      "[data-edit-hidden='1']{display:none!important}" +
      "body.el-editing [data-edit-hidden='1']{display:revert!important;opacity:.35;filter:grayscale(.8)}" +
      "body.el-editing [data-edit],body.el-editing [data-cms]{outline:2px dashed var(--edit-accent,#c46);outline-offset:2px;min-height:1em}" +
      "body.el-editing [data-edit-img],body.el-editing [data-cms-img],body.el-editing [data-edit-icon]{outline:2px dashed var(--edit-accent,#c46);outline-offset:2px;cursor:pointer}" +
      "body.el-editing [data-edit-icon]:empty{display:inline-block;min-width:24px;min-height:24px;background:rgba(0,0,0,.07)}" +
      "body.el-editing [data-block]{position:relative}" +
      ".el-editbtn{position:fixed;right:16px;bottom:16px;z-index:99990;min-height:48px;padding:0 22px;border:0;border-radius:999px;background:var(--edit-ui,#1f1f1f);color:#fff;font:700 15px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.3)}" +
      ".el-bar{position:fixed;left:0;right:0;bottom:0;z-index:99980;background:var(--edit-ui,#1f1f1f);color:#fff;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:10px;font:14px/1.2 system-ui,sans-serif}" +
      ".el-barlabel{font-weight:800}.el-draftnote{opacity:.8;min-width:86px}" +
      ".el-barbtn{min-height:40px;padding:0 14px;border:1px solid rgba(255,255,255,.4);border-radius:8px;background:transparent;color:#fff;font:700 13px/1 system-ui,sans-serif;cursor:pointer}" +
      ".el-barbtn.el-primary{background:#fff;color:#111;border-color:#fff}" +
      ".el-toolbar{position:absolute;z-index:99985;display:flex;flex-wrap:wrap;gap:4px;align-items:center;background:#fff;color:#111;border:1px solid #ddd;border-radius:10px;padding:6px;box-shadow:0 8px 28px rgba(0,0,0,.18);max-width:min(94vw,560px);font:13px/1 system-ui,sans-serif}" +
      ".el-tbtn{min-width:32px;min-height:32px;padding:0 8px;border:1px solid #e3e3e3;border-radius:7px;background:#fafafa;cursor:pointer;font:700 13px/1 system-ui,sans-serif}" +
      ".el-tbtn:hover{background:#efefef}.el-sep{width:1px;height:22px;background:#e3e3e3;margin:0 3px}" +
      ".el-font,.el-num{min-height:32px;border:1px solid #e3e3e3;border-radius:7px;font:13px system-ui,sans-serif;padding:0 6px}.el-num{width:64px}" +
      ".el-range{width:110px}" +
      ".el-swatchwrap{position:relative;display:inline-block}" +
      ".el-swatches{position:absolute;top:38px;left:0;z-index:99987;display:flex;gap:5px;flex-wrap:wrap;background:#fff;border:1px solid #ddd;border-radius:9px;padding:7px;box-shadow:0 8px 24px rgba(0,0,0,.18);width:172px}" +
      ".el-swatch{width:26px;height:26px;border-radius:6px;border:1px solid rgba(0,0,0,.15);cursor:pointer}.el-swclear{background:#fff;font:700 12px system-ui}" +
      ".el-chips{position:absolute;z-index:99986;display:flex;gap:5px;background:var(--edit-ui,#1f1f1f);border-radius:999px;padding:5px 7px;box-shadow:0 4px 14px rgba(0,0,0,.3)}" +
      ".el-chip{min-width:30px;min-height:30px;border:0;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;cursor:pointer;font:700 14px/1 system-ui,sans-serif}" +
      ".el-chip:hover{background:rgba(255,255,255,.3)}" +
      ".el-overlay{position:fixed;inset:0;z-index:99995;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:24px}" +
      ".el-box{background:#fff;color:#111;border-radius:12px;padding:22px;max-width:420px;width:100%;max-height:82vh;overflow:auto;font:15px/1.5 system-ui,sans-serif}" +
      ".el-box input[type=email],.el-box input[type=password],.el-box input[type=text]{width:100%;min-height:44px;padding:0 12px;border:1.5px solid #ddd;border-radius:8px;font:inherit;box-sizing:border-box;margin-bottom:10px}" +
      ".el-h{font-weight:800;font-size:17px;margin:0 0 12px}.el-err{min-height:18px;color:#b3261e;font-size:13px;margin:8px 0 0}" +
      ".el-primary{min-height:44px;padding:0 18px;border:0;border-radius:8px;background:#1f1f1f;color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer;width:100%}" +
      ".el-big{display:block;width:100%;min-height:46px;margin:0 0 9px;border:1.5px solid #ddd;border-radius:9px;background:#fafafa;font:700 14px system-ui,sans-serif;cursor:pointer}" +
      ".el-dim{color:#777;font-size:13px}.el-mini{min-height:30px;padding:0 10px;border:1px solid #ddd;border-radius:7px;background:#fafafa;cursor:pointer}" +
      "body.el-editing [data-edit-linked]{outline-color:#7A5AF8!important}" +
"body.el-editing [data-edit-linked]:after{content:\"x\" attr(data-edit-linked);position:absolute;transform:translate(4px,-14px);background:#7A5AF8;color:#fff;font:700 10px system-ui;border-radius:5px;padding:1px 5px;pointer-events:none;z-index:99979}" +
"body.el-editing [data-edit-linked]{position:relative}" +
".el-danger{color:#B3261E!important;border-color:#F0C4C0!important}" +
".el-themerow{display:flex;align-items:center;gap:10px;margin:0 0 9px}.el-tname{flex:1;font-size:14px}" +
      ".el-dot{width:20px;height:20px;border-radius:6px;border:1px solid rgba(0,0,0,.18);flex:none}" +
      ".el-thex{font:600 12px ui-monospace,SFMono-Regular,Menlo,monospace;color:#666;letter-spacing:.02em}" +
      ".el-themerow input[type=color]{width:44px;height:32px;border:1px solid #ddd;border-radius:7px;padding:2px;background:#fff}" +
      ".el-icongrid{display:grid;grid-template-columns:repeat(6,1fr);gap:7px;margin:0 0 14px}" +
      ".el-icbtn{aspect-ratio:1;border:1px solid #ddd;border-radius:9px;background:#fafafa;cursor:pointer;display:flex;align-items:center;justify-content:center}" +
      ".el-icbtn svg{width:22px;height:22px}.el-iconrow{display:flex;gap:8px}.el-iconrow .el-primary{width:auto;flex:1}" +
      ".el-linkrow{display:flex;gap:6px;width:100%;margin-top:6px}.el-linkrow input{flex:1;min-height:34px;border:1px solid #ddd;border-radius:7px;padding:0 8px;font:13px system-ui}" +
      ".el-linkrow button{min-height:34px;padding:0 12px;border:0;border-radius:7px;background:#1f1f1f;color:#fff;font:700 13px system-ui;cursor:pointer}" +
      ".el-toast{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:99996;background:#1f1f1f;color:#fff;border-radius:9px;padding:11px 18px;font:14px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3);max-width:90vw}";
    document.head.appendChild(s);
  }

  /* ====================== SMALL HELPERS ====================== */

  function ready(fn) { document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn) : fn(); }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function mk(tag, cls, text) { var el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; }
  function each(obj, fn) { for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) fn(k, obj[k]); }
  function assign(t, s) { for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; return t; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function cssEsc(s) { return String(s).replace(/["\\]/g, "\\$&"); }
  function px(v) { return Math.round(parseFloat(v) || 16); }
  function keyOf(el) { return el.getAttribute("data-edit") || el.getAttribute("data-cms"); }
  function imgKeyOf(el) { return el.getAttribute("data-edit-img") || el.getAttribute("data-cms-img"); }
  function findText(key) { return q('[data-edit="' + cssEsc(key) + '"]') || q('[data-cms="' + cssEsc(key) + '"]'); }
  /* Linked text: the same key may be stamped on several elements. Editing any one of
     them updates all of them, because they are one piece of content, not three copies. */
  function findAllText(key) {
    return qa('[data-edit="' + cssEsc(key) + '"]').concat(qa('[data-cms="' + cssEsc(key) + '"]'));
  }
  function findImg(key) { return q('[data-edit-img="' + cssEsc(key) + '"]') || q('[data-cms-img="' + cssEsc(key) + '"]'); }
  function findBlock(key) { return q('[data-block="' + cssEsc(key) + '"]'); }
  function imgData(key) { return state.data.images[key] || {}; }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }
  function toast(msg) {
    var t = mk("div", "el-ui el-toast", msg);
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }
  function overlay(fill) {
    var wrap = mk("div", "el-ui el-overlay");
    var box = mk("div", "el-box");
    wrap.appendChild(box); document.body.appendChild(wrap);
    var close = function () { wrap.remove(); };
    wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
    fill(box, close);
    return close;
  }
  function filePick(accept, fn) {
    var input = mk("input"); input.type = "file"; input.accept = accept;
    input.addEventListener("change", function () { if (input.files[0]) fn(input.files[0]); });
    input.click();
  }
  function resizeToDataUrl(file, maxW, cb) {
    var img = new Image();
    img.onload = function () {
      var scale = Math.min(1, maxW / img.width);
      var c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      cb(c.toDataURL("image/jpeg", 0.85));
    };
    img.src = URL.createObjectURL(file);
  }
  function sanitizeSvg(s) {
    s = String(s).replace(/<script[\s\S]*?<\/script>/gi, "")
                 .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
                 .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
                 .replace(/javascript:/gi, "");
    return s;
  }
  function toHex(c) {
    c = c.trim();
    if (/^#([0-9a-f]{6})$/i.test(c)) return c;
    if (/^#([0-9a-f]{3})$/i.test(c)) return "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    var m = c.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/);
    if (m) return "#" + [m[1], m[2], m[3]].map(function (n) { return ("0" + (+n).toString(16)).slice(-2); }).join("");
    // resolve named/other colors via a probe
    var probe = document.createElement("span"); probe.style.color = c; document.body.appendChild(probe);
    var rgb = getComputedStyle(probe).color; probe.remove();
    var m2 = rgb.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/);
    return m2 ? "#" + [m2[1], m2[2], m2[3]].map(function (n) { return ("0" + (+n).toString(16)).slice(-2); }).join("") : "#000000";
  }
  function post(payload) {
    return fetch(CFG.workerUrl, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json().catch(function () { return { error: "bad response" }; }); });
  }
  function download(name, content, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
})();
