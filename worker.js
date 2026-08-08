// =====================================================================
// supportbadgers.org — on-page editor Worker (reference copy)
// The RUNNING copy lives in Cloudflare (Workers & Pages), not here.
// This file is the source of truth for that code — paste the WHOLE file
// into the Worker editor (pasting a partial file gives Cloudflare's
// "No event handlers were registered. This script does nothing." error).
//
// What it does: the only thing allowed to write to the GitHub repo.
// The page (editor.js) sends edits here; this verifies the shared password,
// commits text/image changes to content.json + images/ via the GitHub
// Contents API, snapshots the previous content.json into history.json,
// and appends a best-effort sign-in line to a PRIVATE log repo.
// The GitHub token lives here as a secret and never touches the public page.
// =====================================================================

const OWNER  = "nicholas-badgersupports"; // GitHub user/org that owns the repos
const REPO   = "badgersupports-site";     // public site repo
const BRANCH = "main";
const LOG_OWNER = "nicholas-badgersupports";
const LOG_REPO  = "badgersupports-site-logs"; // PRIVATE repo for sign-in logs
const HISTORY_KEEP = 5;

// Origins allowed to call this Worker (the live site + local preview).
const ALLOWED = [
  "https://supportbadgers.org",
  "https://www.supportbadgers.org",
  "https://nicholas-badgersupports.github.io",
  "http://localhost:8000",
];

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return json({ error: "POST only" }, 405, cors);

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "bad json" }, 400, cors); }

    const password = await readSecret(env.EDIT_PASSWORD);
    const token    = await readSecret(env.GH_TOKEN);
    const given    = String(body.password || "");

    if (!password || !constantEq(given, password)) {
      // Log the failed attempt too (best-effort), then generic error.
      logSignin(request, token, body.email, "denied").catch(() => {});
      return json({ error: "Incorrect email or password." }, 401, cors);
    }

    // Password OK — log the sign-in (best-effort; never blocks the action).
    logSignin(request, token, body.email, "ok").catch(() => {});

    try {
      if (body.action === "verify") {
        return json({ ok: true }, 200, cors);
      }
      if (body.action === "save") {
        await save(token, body.changes || {});
        return json({ ok: true }, 200, cors);
      }
      if (body.action === "restore") {
        await restore(token, body.index);
        return json({ ok: true }, 200, cors);
      }
      return json({ error: "unknown action" }, 400, cors);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500, cors);
    }
  },
};

// ---- GitHub Contents API helpers ----
function ghHeaders(token) {
  return {
    "Authorization": "Bearer " + token,
    "Accept": "application/vnd.github+json",
    "User-Agent": "supportbadgers-editor",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}
async function getFile(token, owner, repo, path) {
  const r = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${BRANCH}`,
    { headers: ghHeaders(token) });
  if (r.status === 404) return { sha: null, json: null };
  if (!r.ok) throw new Error(`GET ${path}: ${r.status}`);
  const data = await r.json();
  const text = data.content ? b64decode(data.content) : "";
  let parsed = null;
  try { parsed = JSON.parse(text); } catch {}
  return { sha: data.sha, text, json: parsed };
}
async function putFile(token, owner, repo, path, contentB64, message, sha) {
  const payload = { message, content: contentB64, branch: BRANCH };
  if (sha) payload.sha = sha;
  const r = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
    { method: "PUT", headers: ghHeaders(token), body: JSON.stringify(payload) });
  if (!r.ok) throw new Error(`PUT ${path}: ${r.status} ${await r.text()}`);
  return r.json();
}

// ---- actions ----
async function save(token, changes) {
  const cur = await getFile(token, OWNER, REPO, "content.json");
  const content = cur.json || { text: {}, images: {}, adds: {} };

  // Snapshot the current content.json into history.json (keep last N).
  const hist = await getFile(token, OWNER, REPO, "history.json");
  const snapshots = Array.isArray(hist.json) ? hist.json : [];
  snapshots.unshift({ at: new Date().toISOString(), content });
  while (snapshots.length > HISTORY_KEEP) snapshots.pop();
  await putFile(token, OWNER, REPO, "history.json",
    b64encode(JSON.stringify(snapshots, null, 2)),
    "history snapshot", hist.sha);

  // Images arrive as { key: {path, dataB64} }. Commit the binary first, then
  // record its path (with a cache-busting query) instead of the payload.
  if (changes.images) {
    for (const k in changes.images) {
      const img = changes.images[k];
      if (img && img.dataB64 && img.path) {
        const existing = await getFile(token, OWNER, REPO, img.path);
        await putFile(token, OWNER, REPO, img.path, img.dataB64,
          "update image " + img.path, existing.sha);
        changes.images[k] = img.path + "?v=" + Date.now();
      }
    }
  }

  // Merge every override group the editor sends, not just text and images.
  // assets/editor.js also writes links, icons, styles, blocks, and theme; a
  // merge that names only text/images drops those silently at publish time.
  // Object groups merge key-by-key so one page's save can't wipe another's;
  // blocks/theme and any future group are replaced wholesale.
  content.version = 2;
  const MERGE_BY_KEY = ["text", "links", "images", "icons", "styles", "adds"];
  for (const group in changes) {
    if (MERGE_BY_KEY.indexOf(group) !== -1) {
      if (!content[group] || typeof content[group] !== "object") content[group] = {};
      for (const k in changes[group]) content[group][k] = changes[group][k];
    } else {
      content[group] = changes[group];
    }
  }

  await putFile(token, OWNER, REPO, "content.json",
    b64encode(JSON.stringify(content, null, 2)),
    "content update", cur.sha);
}

async function restore(token, index) {
  const hist = await getFile(token, OWNER, REPO, "history.json");
  const snapshots = Array.isArray(hist.json) ? hist.json : [];
  const snap = snapshots[index];
  if (!snap) throw new Error("no snapshot at " + index);
  const cur = await getFile(token, OWNER, REPO, "content.json");
  await putFile(token, OWNER, REPO, "content.json",
    b64encode(JSON.stringify(snap.content, null, 2)),
    "restore snapshot " + index, cur.sha);
}

// ---- sign-in log (private repo, best-effort) ----
async function logSignin(request, token, email, result) {
  if (!token) return;
  const cf = request.cf || {};
  const line = JSON.stringify({
    at: new Date().toISOString(),
    email: String(email || "").slice(0, 200),
    result,
    ip: request.headers.get("CF-Connecting-IP") || "",
    ua: request.headers.get("User-Agent") || "",
    country: cf.country || "", region: cf.region || "", city: cf.city || "",
  }) + "\n";
  const path = "signins.jsonl";
  const cur = await getFile(token, LOG_OWNER, LOG_REPO, path).catch(() => ({ sha: null, text: "" }));
  const next = (cur.text || "") + line;
  await putFile(token, LOG_OWNER, LOG_REPO, path, b64encode(next),
    "signin " + result, cur.sha);
}

// ---- utilities ----
function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), {
    status, headers: { "Content-Type": "application/json", ...cors },
  });
}
// Read a secret whether it's a plain per-Worker secret (string) or a
// Secrets Store binding (object with .get()).
async function readSecret(v) { return (v && typeof v.get === "function") ? await v.get() : v; }
function constantEq(a, b) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\n/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
