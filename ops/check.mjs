#!/usr/bin/env node
/**
 * ops/check.mjs — the one command that says whether this site is any good.
 *
 * No deploy, no network, no cost. Run it before showing Nicholas anything.
 *
 *   node ops/check.mjs              the Check tier (budget 90s)
 *   node ops/check.mjs --reflex     the Reflex tier only (budget 10s) — after every edit
 *   node ops/check.mjs --calibrate  prove the checks can actually fail
 *
 * Three laws, ported from the sibling project, which lost weeks to each of them:
 *
 *   1. A check's result is its STDOUT, never its exit code. An empty stdout means
 *      "did not run", never "found nothing". This runner fails any check that
 *      printed no findings line, under that check's own name. (Over there,
 *      check.mjs once resolved its gate directory one level too high; every gate
 *      file was missing, the catch folded the spawn error into an empty string,
 *      and five gates printed "ok — clean" without executing.)
 *   2. Every check prints its CORPUS SIZE. "0 findings in 16 pages, 481 KB
 *      scanned" is a claim a reader can check. "0 findings" is also exactly what
 *      a check that never ran prints.
 *   3. A check that has never failed is not evidence. --calibrate breaks each
 *      thing deliberately and requires the check to go red NAMING THE RIGHT CAUSE.
 *
 * And the budgets are enforced, not aspirational: a tier that runs over its own
 * budget FAILS. That is the mechanism that stops a 90-second check quietly
 * becoming a 35-minute one — it cannot creep, because creeping is a red line.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const REFLEX_ONLY = process.argv.includes("--reflex");
const CALIBRATE = process.argv.includes("--calibrate");
const BUDGET = REFLEX_ONLY ? 10 : 90;          // seconds — enforced below
const t0 = Date.now();

let failures = 0;
const results = [];

function line(ok, name, detail) {
  results.push({ ok, name, detail });
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${name.padEnd(26)} ${detail}`);
  if (!ok) failures++;
}

/** Run a subprocess and judge it by what it PRINTED, not by how it exited. */
function runCheck(name, cmd, args, { needs = /\d+ (findings|pages|files|checks|resources)|^wrote |no findings|PASS|OK/im } = {}) {
  let out = "";
  try {
    out = execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    out = `${e.stdout || ""}${e.stderr || ""}`;
    if (!out.trim()) { line(false, name, "did not run — no output at all"); return ""; }
  }
  if (!out.trim()) { line(false, name, "did not run — printed nothing (law 1)"); return ""; }
  if (!needs.test(out)) {
    line(false, name, "printed no findings line — treat as did-not-run (law 1)");
    return out;
  }
  return out;
}

const pages = readdirSync(ROOT).filter(f => f.endsWith(".html") && f !== "resource-finder-embed.html");
const bytes = pages.reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);

console.log(`\nsupportbadgers.org — ${REFLEX_ONLY ? "Reflex" : "Check"} tier (budget ${BUDGET}s)\n`);

/* ---------------------------------------------------------------- REFLEX ---
   Under ten seconds, no browser. "Did I just break the build?" */

console.log("reading the source");

// 1. The pages are actually generated from the bodies. A stale root .html is the
//    single most common way work looks done and isn't.
{
  const before = pages.map(f => readFileSync(join(ROOT, f), "utf8"));
  runCheck("regenerates", "python3", ["tools/genfinder.py"]);
  runCheck("assembles", "python3", ["tools/gen.py"]);
  const after = pages.map(f => readFileSync(join(ROOT, f), "utf8"));
  const stale = pages.filter((f, i) => before[i] !== after[i]);
  line(stale.length === 0, "build is current",
    stale.length ? `${stale.length} page(s) were stale: ${stale.join(", ")}` :
      `${pages.length} pages regenerated identically, ${(bytes / 1024).toFixed(0)} KB`);
}

// 2. Content, constraint and structure gates.
{
  const out = runCheck("content gates", "python3", ["tools/audit.py"]);
  const pass = /AUDIT PASS/.test(out) && /V4\.2 SCANS PASS/.test(out) && !/\bFAIL\b/.test(out);
  const imgs = (out.match(/IMG: (\d+) unique/) || [])[1] || "?";
  const res = (out.match(/FINDER: (\d+) resources/) || [])[1] || "?";
  line(pass, "content + constraints",
    `${pages.length} pages, ${imgs} photos, ${res} resources scanned`);
}

// 3. Every script parses. Cheap, and a syntax error here breaks the whole site.
{
  const js = ["assets/site.js", "assets/finder.js", "assets/editor.js", "assets/icons.js",
    "assets/gate.js", "worker.js"].filter(f => existsSync(join(ROOT, f)));
  let bad = [];
  for (const f of js) {
    try { execFileSync("node", ["--check", f], { cwd: ROOT, stdio: "ignore" }); }
    catch { bad.push(f); }
  }
  line(bad.length === 0, "javascript parses", bad.length ? bad.join(", ") : `${js.length} files checked`);
}

// 4. Documents budget. The bootstrap a session must read before writing code.
{
  const out = runCheck("docs budget", "python3", ["tools/docs_budget.py"]);
  line(/BUDGET OK/.test(out), "docs budget",
    (out.match(/bootstrap [\d.]+ KB[^\n]*/) || ["no reading"])[0]);
}

/* ----------------------------------------------------------------- CHECK ---
   Under ninety seconds. "Is this worth Nicholas's time?" */

if (!REFLEX_ONLY) {
  console.log("\nwhat the browser would be sent");

  // 5. Leak audit on what would go public. Allowlist, never blocklist, wherever
  //    the domain is closed — and write the explanation without the payload, or
  //    the scanner finds its own source. (Ported: the sibling project's
  //    portready gate caught the address it existed to look for, in its own comment.)
  {
    const ALLOWED = new Set([".html", ".css", ".js", ".json", ".jpg", ".webp", ".png", ".svg",
      ".woff2", ".xml", ".txt", ".md", ".mjs", ".py", ".toml", ".ico", ".command", ""]);
    const skip = new Set([".git", "node_modules", "_excluded", "shots", "screenshots", "_pkg", "__pycache__"]);
    const bad = [];
    let scanned = 0, scannedBytes = 0;
    (function walk(dir, rel = "") {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (skip.has(e.name) || e.name.startsWith(".git")) continue;
        const p = join(dir, e.name), r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) { walk(p, r); continue; }
        scanned++;
        // A leading dot is a NAME, not an extension: ".nojekyll" is a file GitHub
        // Pages requires, and reading its ext as ".nojekyll" made the allowlist reject it.
        const dotted = e.name.startsWith(".");
        const ext = (!dotted && e.name.includes(".")) ? e.name.slice(e.name.lastIndexOf(".")) : "";
        if (!ALLOWED.has(ext)) bad.push(`${r} (unexpected type ${ext})`);
        if (/\.(html|css|js|mjs|json|md|py|command|sh)$/.test(e.name)) {
          const s = readFileSync(p, "utf8"); scannedBytes += s.length;
          // Live credentials only. A documented SHAPE ending in an ellipsis is
          // instructions, not a secret — DEPLOY.md has to be able to say what a
          // token looks like without carrying one.
          for (const rx of [/ghp_[A-Za-z0-9]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/,
            /AKIA[0-9A-Z]{16}/, /-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----/,
            /xox[baprs]-[A-Za-z0-9-]{10,}/]) {
            const m = s.match(rx); if (m) bad.push(`${r}: credential-shaped string`);
          }
          for (const m of s.matchAll(/[A-Za-z0-9._%+-]+@(?:wisc\.edu|gmail\.com|yahoo\.com)/g)) {
            bad.push(`${r}: personal address ${m[0].replace(/^[^@]+/, "***")}`);
          }
        }
      }
    })(ROOT);
    line(bad.length === 0, "leak audit",
      bad.length ? bad.slice(0, 4).join(" | ") :
        `${scanned} files, ${(scannedBytes / 1024).toFixed(0)} KB read, nothing to redact`);
  }

  // 5b. The repo name lives in worker.js and in the deploy docs. A mismatch
  //     costs nothing until someone wires up the editor, and then it fails at
  //     publish time by writing to a repo that is not the site.
  {
    const w = readFileSync(join(ROOT, "worker.js"), "utf8");
    const repo = (w.match(/const REPO\s*=\s*"([^"]+)"/) || [])[1];
    const logRepo = (w.match(/const LOG_REPO\s*=\s*"([^"]+)"/) || [])[1];
    const docs = ["DEPLOY.md", "PUBLISH-STEPS.md", "RUN.md", "CLAUDE.md"].filter(f => existsSync(join(ROOT, f)));
    const wrong = docs.filter(f => {
      const d = readFileSync(join(ROOT, f), "utf8");
      // a doc that names ANY nicholas-badgersupports/<repo> must name this one
      const named = [...d.matchAll(/nicholas-badgersupports\/([\w.-]+)/g)].map(m => m[1]);
      return named.length && !named.every(n => n === repo || n === logRepo);
    });
    line(wrong.length === 0, "repo name agrees",
      wrong.length ? `worker.js says "${repo}" but ${wrong.join(", ")} name a different repo`
        : `"${repo}" in worker.js and ${docs.length} documents, logs to "${logRepo}"`);
  }

  // 6. Every internal link and every referenced asset resolves.
  {
    let links = 0, broken = [];
    for (const f of pages) {
      const s = readFileSync(join(ROOT, f), "utf8");
      for (const m of s.matchAll(/(?:href|src)="([^"#:]+?)(?:#[^"]*)?"/g)) {
        const h = m[1];
        if (/^(https?:|mailto:|tel:|sms:|data:)/.test(h)) continue;
        links++;
        if (!existsSync(join(ROOT, h))) broken.push(`${f} -> ${h}`);
      }
    }
    line(broken.length === 0, "links resolve",
      broken.length ? broken.slice(0, 3).join(", ") : `${links} internal references across ${pages.length} pages`);
  }

  // 7. Page weight — measured as WHAT A BROWSER ACTUALLY DOWNLOADS.
  //    The first version of this check flagged every .jpg over 400 KB and found
  //    24 of them. That was the check forbidding a permitted state: the <picture>
  //    elements serve -960.webp, and the .jpg is a fallback old browsers take.
  //    Naming the change that would make a check fail, before writing it, is what
  //    catches this — "a 500 KB fallback behind a 90 KB webp" is a decision, not
  //    a defect. So: budget the webp a modern browser gets, and budget the
  //    heaviest single page rather than the library total.
  {
    const WEBP_CEILING_KB = 260;
    const PAGE_CEILING_KB = 1400;
    const size = f => existsSync(join(ROOT, f)) ? statSync(join(ROOT, f)).size / 1024 : 0;

    const webps = readdirSync(join(ROOT, "images")).filter(f => f.endsWith("-960.webp"));
    const heavy = webps.map(f => [size(`images/${f}`), f]).filter(([kb]) => kb > WEBP_CEILING_KB)
      .sort((a, b) => b[0] - a[0]).map(([kb, f]) => `${f} ${kb.toFixed(0)}KB`);
    const libKB = webps.reduce((n, f) => n + size(`images/${f}`), 0);
    line(heavy.length === 0, "image weight",
      heavy.length
        ? `${heavy.length} of ${webps.length} over ${WEBP_CEILING_KB} KB: ${heavy.slice(0, 3).join(", ")}${heavy.length > 3 ? ` (+${heavy.length - 3})` : ""}`
        : `${webps.length} webp variants, ${(libKB / 1024).toFixed(1)} MB library, none over ${WEBP_CEILING_KB} KB`);

    // What one visitor pays for one page: the CSS, the JS, the HTML and every
    // -960.webp that page references.
    const shell = ["assets/styles.css", "assets/site.js", "assets/editor.js", "assets/icons.js",
      "assets/gate.js", "assets/fonts.css", "assets/fonts/montserrat.woff2",
      "assets/fonts/caveat.woff2"].reduce((n, f) => n + size(f), 0);
    const perPage = pages.map(f => {
      const s2 = readFileSync(join(ROOT, f), "utf8");
      const imgs = new Set([...s2.matchAll(/images\/([\w-]+?)(?:-480|-960)?\.(?:jpg|webp)/g)].map(m => m[1]));
      const kb = shell + statSync(join(ROOT, f)).size / 1024 +
        [...imgs].reduce((n, b) => n + (size(`images/${b}-960.webp`) || size(`images/${b}.jpg`)), 0);
      return [kb, f];
    }).sort((a, b) => b[0] - a[0]);
    const over = perPage.filter(([kb]) => kb > PAGE_CEILING_KB);
    line(over.length === 0, "page weight",
      over.length
        ? `${over.length} page(s) over ${PAGE_CEILING_KB} KB: ${over.slice(0, 3).map(([kb, f]) => `${f} ${kb.toFixed(0)}KB`).join(", ")}`
        : `heaviest page ${perPage[0][1]} at ${perPage[0][0].toFixed(0)} KB (shell ${shell.toFixed(0)} KB), ceiling ${PAGE_CEILING_KB} KB`);
  }
}

/* ------------------------------------------------------------- CALIBRATE ---
   Law 3: a check that has never failed is not evidence.

   Each case breaks ONE thing, re-runs the whole runner in a scratch copy, and
   requires the failure to name the RIGHT check. A check that goes red for a
   reason it does not name sends you to the wrong place with confidence — and a
   case is proved per case, never per file: a runner at 2/5 reads identically to
   one at 5/5 until each is exercised alone.

   The scratch copy is in the SYSTEM TEMP DIR, never inside the tree. A
   calibration that writes fixtures into the repo leaves them behind when
   teardown fails, and the next run reports them as real findings. */

if (CALIBRATE) {
  const { mkdtempSync, cpSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const cases = [
    ["build is current", d => {
      const f = join(d, "index.html");
      writeFileSync(f, readFileSync(f, "utf8").replace("</main>", "<p>stale</p></main>"));
    }],
    ["content + constraints", d => {
      // Put a banned word in VISIBLE text — the tell scan strips tags, so an
      // attribute would never be seen. Then regenerate, so the tree is
      // self-consistent and "build is current" does not fire first and mask
      // this case. A calibration that trips a neighbouring check has proved
      // the neighbour, not the target.
      const f = join(d, "tools/bodies/home.html");
      writeFileSync(f, readFileSync(f, "utf8").replace("</section>", "<p>Bucky</p></section>"));
      execFileSync("python3", ["tools/gen.py"], { cwd: d, stdio: "ignore" });
    }],
    ["javascript parses", d => {
      const f = join(d, "assets/finder.js");
      writeFileSync(f, readFileSync(f, "utf8") + "\nfunction ( { syntax error\n");
    }],
    ["links resolve", d => {
      const f = join(d, "tools/bodies/about.html");
      writeFileSync(f, readFileSync(f, "utf8").replace("<section", '<section><a href="no-such-page.html">x</a>'));
    }],
    ["leak audit", d => {
      writeFileSync(join(d, "assets/leak-test.js"),
        "// " + "ghp_" + "A".repeat(30) + "\n");
    }],
    ["repo name agrees", d => {
      const f = join(d, "worker.js");
      writeFileSync(f, readFileSync(f, "utf8").replace(/const REPO\s*=\s*"[^"]+"/, 'const REPO   = "wrong-repo"'));
    }],
    ["docs budget", d => {
      const f = join(d, "BUILD-STATE.md");
      writeFileSync(f, readFileSync(f, "utf8").replace(/STATE:BEGIN/, "STATE-DISABLED"));
    }],
  ];
  console.log("\ncalibration — breaking one thing at a time\n");
  let passed = 0;
  for (const [name, breakIt] of cases) {
    const d = mkdtempSync(join(tmpdir(), "sb-cal-"));
    try {
      cpSync(ROOT, d, { recursive: true,
        filter: src => !/(\.git|node_modules|__pycache__|_excluded|shots|screenshots)/.test(src) });
      breakIt(d);
      let out = "";
      try { out = execFileSync("node", ["ops/check.mjs"], { cwd: d, encoding: "utf8" }); }
      catch (e) { out = `${e.stdout || ""}${e.stderr || ""}`; }
      const named = new RegExp(`FAIL\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(out);
      const red = /check\(s\) failed/.test(out);
      if (named) { passed++; console.log(`  ok    ${name.padEnd(26)} went red under its own name`); }
      else if (red) console.log(`  FAIL  ${name.padEnd(26)} went red under the WRONG name — sends you to the wrong place`);
      else console.log(`  FAIL  ${name.padEnd(26)} stayed green with the break in place`);
    } finally { rmSync(d, { recursive: true, force: true }); }
  }
  console.log(`\ncalibration ${passed}/${cases.length} — ` +
    (passed === cases.length ? "every check proved it can fail, naming itself"
      : "some checks cannot fail; a green run from them means nothing"));
  process.exit(passed === cases.length ? 0 : 1);
}

/* ---------------------------------------------------------------- VERDICT --- */

const secs = (Date.now() - t0) / 1000;
if (secs > BUDGET) {
  line(false, "tier budget", `${secs.toFixed(1)}s over the ${BUDGET}s budget — a tier that creeps is a tier that gets skipped`);
}

console.log("");
if (failures === 0) {
  console.log(`everything passed in ${secs.toFixed(1)}s — this is worth showing Nicholas`);
} else {
  console.log(`${failures} check(s) failed in ${secs.toFixed(1)}s — nothing should be published`);
}
process.exit(failures === 0 ? 0 : 1);
