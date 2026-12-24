/* Resource Finder — filters the cards already in the page.
 *
 * The directory is rendered into the HTML at build time (tools/genfinder.py),
 * so with JavaScript off a student gets the complete list, not a teaser. This
 * script only hides and shows what is already there, which is also why it is
 * small: no data array ships to the browser.
 *
 * Announcement pattern: the match count lives in a visually hidden span inside
 * the results heading, and the one live region on the page is reserved for the
 * "no matches" case. A live region that re-reads on every keystroke is
 * unusable with a screen reader, which is what the old chatty count did.
 *
 * The quick exit is not here — it is in site.js, so it works on every page.
 */
(function () {
  var out = document.getElementById('out');
  if (!out) return;
  var cards = [].slice.call(out.querySelectorAll('.rcard'));
  var cats = document.getElementById('cats');
  var attrs = document.getElementById('attrs');
  var q = document.getElementById('q');
  var moreBtn = document.getElementById('more');
  var countEl = document.getElementById('rcount');   /* inside the results h2 */
  var noneEl = document.getElementById('rf-none');   /* the only live region  */
  var heading = document.getElementById('h-results');

  // Fewer cards per page on a phone: twelve sticky cards in one column is a
  // 4,500px scroll before you reach "Show more".
  var STEP = (window.matchMedia && window.matchMedia('(max-width:620px)').matches) ? 6 : 12;
  var cat = 'all', attrsel = [], query = '', shown = STEP, firstPaint = true;

  function matches(el) {
    if (cat !== 'all' && (' ' + el.getAttribute('data-c') + ' ').indexOf(' ' + cat + ' ') < 0) return false;
    var a = ' ' + el.getAttribute('data-a') + ' ';
    for (var i = 0; i < attrsel.length; i++) {
      if (a.indexOf(' ' + attrsel[i] + ' ') < 0) return false;
    }
    if (query && el.getAttribute('data-s').indexOf(query) < 0) return false;
    return true;
  }

  function render(moveFocus) {
    var n = 0, visible = 0;
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      if (matches(el)) {
        n++;
        if (visible < shown) { el.hidden = false; visible++; } else { el.hidden = true; }
      } else {
        el.hidden = true;
      }
    }
    if (countEl) countEl.textContent = n === 1 ? ' — 1 resource' : ' — ' + n + ' resources';
    if (noneEl) noneEl.textContent = n === 0 ? 'No matches. Try fewer filters, or a different word.' : '';
    if (moreBtn) {
      if (n > visible) { moreBtn.hidden = false; moreBtn.textContent = 'Show more (' + (n - visible) + ' more)'; }
      else { moreBtn.hidden = true; }
    }
    /* Move focus to the results heading when a filter button is pressed, so a
       keyboard or screen-reader user lands on the results. Never while typing:
       that would pull focus out of the search box. */
    if (moveFocus && heading && !firstPaint) heading.focus();
    firstPaint = false;
  }

  cats && cats.addEventListener('click', function (e) {
    var b = e.target.closest('.rfchip');
    if (!b) return;
    cat = b.dataset.cat;
    [].forEach.call(cats.children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
    shown = STEP; render(true);
  });

  attrs && attrs.addEventListener('click', function (e) {
    var b = e.target.closest('.rfchip');
    if (!b) return;
    var a = b.dataset.attr, i = attrsel.indexOf(a);
    if (i > -1) { attrsel.splice(i, 1); b.setAttribute('aria-pressed', 'false'); }
    else { attrsel.push(a); b.setAttribute('aria-pressed', 'true'); }
    shown = STEP; render(true);
  });

  q && q.addEventListener('input', function (e) {
    query = e.target.value.trim().toLowerCase();
    shown = STEP; render(false);
  });

  moreBtn && moreBtn.addEventListener('click', function () { shown += STEP; render(false); });

  /* Progressive enhancement: show the controls that only do something with
     JavaScript, and drop the "everything is listed below" note once the list
     is filterable. */
  var tool = document.getElementById('rf-tool');
  if (tool) tool.hidden = false;
  var staticNote = document.getElementById('rf-static-note');
  if (staticNote) staticNote.hidden = true;

  /* Deep link from the printed referral cards: resource-finder.html?cat=housing */
  var qs = (location.search.match(/[?&]cat=([a-z]+)/) || [])[1];
  if (qs && cats) {
    var pre = cats.querySelector('.rfchip[data-cat="' + qs + '"]');
    if (pre) {
      cat = qs;
      [].forEach.call(cats.children, function (c) { c.setAttribute('aria-pressed', c === pre ? 'true' : 'false'); });
    }
  }
  render(false);
})();
