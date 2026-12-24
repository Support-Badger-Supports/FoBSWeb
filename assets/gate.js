/* Pre-launch password gate (client-side).
 *
 * HONEST LIMITS: this hides the site from casual visitors and search
 * engines before launch. It is NOT real security — the page HTML still
 * ships to the browser, so anyone who opens "View Source" can read it.
 * It is meant for "don't share this around yet," not for protecting
 * secrets. For a true lock, serve the site through Cloudflare (see
 * DEPLOY.md, Path B) instead of GitHub Pages.
 *
 * LAUNCH DAY: set GATE_PASSWORD to '' below (or delete this <script>
 * from tools/gen.py and rebuild). Empty = the site is public.
 */
(function () {
  var GATE_PASSWORD = "badgers2026"; // <-- set to '' to make the site public
  if (!GATE_PASSWORD) return;

  try { if (sessionStorage.getItem("sb_gate") === "ok") return; } catch (e) {}

  // Keep search engines out while gated.
  var m = document.createElement("meta");
  m.name = "robots"; m.content = "noindex, nofollow";
  document.head.appendChild(m);

  function build() {
    var o = document.createElement("div");
    o.setAttribute("role", "dialog");
    o.setAttribute("aria-modal", "true");
    o.setAttribute("aria-label", "This site is not public yet");
    o.style.cssText = "position:fixed;inset:0;z-index:99999;background:#00523A;color:#fff;" +
      "display:flex;align-items:center;justify-content:center;padding:24px;" +
      "font-family:Montserrat,system-ui,sans-serif;";
    o.innerHTML =
      '<div style="max-width:380px;width:100%;text-align:center">' +
        '<p style="font-weight:800;font-size:1.3rem;margin:0 0 8px">Friends of Badger Supports</p>' +
        '<p style="margin:0 0 20px;color:#C9DAD2">This site is not public yet. Enter the password to preview it.</p>' +
        '<form id="sb-gate-form">' +
          '<input id="sb-gate-input" type="password" autocomplete="current-password" ' +
            'aria-label="Password" placeholder="Password" ' +
            'style="width:100%;min-height:48px;padding:0 14px;border:0;border-radius:6px;' +
            'font:inherit;font-size:1rem;box-sizing:border-box;margin-bottom:12px" />' +
          '<button type="submit" ' +
            'style="width:100%;min-height:48px;border:0;border-radius:6px;background:#B0403F;' +
            'color:#fff;font:inherit;font-weight:700;font-size:1rem;cursor:pointer">Enter</button>' +
        '</form>' +
        '<p id="sb-gate-msg" aria-live="polite" style="min-height:20px;margin:12px 0 0;color:#F2C9C8;font-size:.9rem"></p>' +
      '</div>';
    document.body.appendChild(o);
    document.documentElement.style.overflow = "hidden";
    var input = o.querySelector("#sb-gate-input");
    var msg = o.querySelector("#sb-gate-msg");
    input.focus();
    o.querySelector("#sb-gate-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (input.value === GATE_PASSWORD) {
        try { sessionStorage.setItem("sb_gate", "ok"); } catch (e2) {}
        document.documentElement.style.overflow = "";
        o.remove();
        if (m.parentNode) m.parentNode.removeChild(m); // allow indexing once unlocked (still noindex if you left it public-gated)
      } else {
        msg.textContent = "Incorrect password.";
        input.select();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else { build(); }
})();
