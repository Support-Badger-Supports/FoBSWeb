# v4.2 — edit layer, evidence pass, accessibility (25 July 2026)

Built on v4.1. Nothing was removed to fix something; where copy or a photo was
wrong it was repaired in place. Baseline before this session: `tools/audit.py`
exit 0, 17 pages, 43 photos.

## 1. Edit layer (replaces assets/cms.js)

`assets/editor.js` + `assets/icons.js` in, `cms.js` out. The old editor could do
text and images. This one also does rich text and links, per-element colour /
size / font / alignment from a brand-locked token manifest, icon slots, and
block operations (move, duplicate, hide) — plus site-wide theme tokens.

- `tools/gen.py` now stamps edit hooks with `tools/stamp_editable.py`
  (`data-edit`, `data-edit-img`, `data-edit-icon`, `data-block`,
  `data-block-list`): **343 text, 43 image, 97 block handles across 16 pages**.
  It also keys `<main>` as a block list, so top-level section order can save.
- `window.EDIT_TOKENS` is transcribed from the FoBS web-design-system profile.
  The manifest is the brand lock: pickers offer the palette, and free values need
  the Advanced toggle.
- `requireQuery: true` — the Edit button only exists with `?edit` in the address,
  so visitors never see controls they can't use.
- **Chrome is deliberately unstamped.** The crisis bar, header, and footer carry
  no edit handles, which is what makes it impossible for a well-meaning edit to
  drop "option 9" from the UHS line. The audit now enforces this.
- Live-fetched and JS-rendered widgets (`#wall`, `#dots`, the finder list and
  count) are marked `data-nostamp`.
- `worker.js` fixed: `save()` merged only `text` and `images`, so publishing
  would have silently dropped links, icons, styles, blocks, and theme edits. It
  now merges every group the editor sends.
- `editor.js` fixed: a hand-edited or partial overrides file (one missing a
  whole group — which is the shape of the shipped `content.json`) threw during
  apply and dropped **every** override, well-formed ones included. Drafts now go
  through `mergeData` before `applyAll`. Verified against the edit-layer
  self-test: 42/42 checks pass.

## 2. Resource Finder rebuilt around the no-JS path

The directory used to be an array inside `assets/finder.js` that JavaScript drew
on load. With JS off, a student got four cards and a link to another site.

- Data moved to `tools/finder-data.json`; `tools/genfinder.py` renders all
  **82 cards into the HTML at build time**, crisis pinned first.
  `assets/finder.js` now only shows and hides them: **29,183 bytes → 4,455.**
- Accessible results pattern: the match count lives in a visually hidden span
  inside the results heading; the page's single live region is reserved for "no
  matches"; focus moves to the results heading when a filter is pressed but never
  while typing; the search box has `aria-describedby`.
- Each card now states the facts in plain words — free or low-cost,
  confidential, in person, university resource — which were filter-only before.
- `?cat=` deep links from the printed referral cards still work.

**Link check, 25 July 2026.** All 85 URLs were requested. Seven were dead. Six
were repaired against the provider's live page; three entries were removed
because the link sent a student to an error page or a dead end:

| Fixed | New URL |
|---|---|
| BadgerFare | osas.wisc.edu/for-students/badger-fare-program/ |
| Catholic Multicultural Center Food Pantry | catholiccharitiesofmadison.org/cmc/food-essentials/ (CMC now under Catholic Charities) |
| Extended Hands Pantry | extendedhandspantry.org/services |
| Lakeview Lutheran Church Food Pantry | lakeviewlutheranchurch.org/food-pantry |
| Lussier Community Education Center | lcecmadison.org/pantry/ (canonical) |
| Domestic Abuse Intervention Services | abuseintervention.org (was pointing at an unrelated page) |
| PHamily Dinner at Pres House | renamed by the provider to Know Your Neighbor Dinner |

| Removed | Why |
|---|---|
| Mount Zion Baptist Church | programs page gone; nothing on the rebuilt site replaces it |
| Sankofa Behavioral & Community Health | domain serves a "launching soon" splash with no phone or hours |
| Therapy for Black Men | site returning a Vercel "deployment paused" screen — worth re-checking |

82 resources now. Four remaining URLs answer 403 to scripted requests; those are
bot-challenge screens (Cloudflare / SiteGround) that a real browser passes.

## 3. Photo compliance scan (full resolution, all 43)

Three findings, all repaired or excluded:

- **fs-totebag.jpg — REMEDIATED (crop).** A "HELLO my name is" tag with a legible
  first name. Cropped to the craft activity: the name is gone and no face is cut,
  because both faces are outside the frame rather than clipped. Alt text rewritten
  to match the new crop.
- **fs-flowers.jpg — REMEDIATED (crop).** A UW–Madison Motion W legible on a
  shirt. The same crop fixed a second defect: the 4:3 layout crop had been showing
  two students, not the pipe-cleaner flowers the caption and alt text described.
- **up-arena.jpg — EXCLUDED.** Motion W marks on the scoreboard, banners,
  box-suite signage, and centre court; the subject makes the W hand sign and wears
  a badger-character graphic. No crop removes the marks without removing the
  subject. Files moved to `images/_excluded/` with the reason and restore steps.
  The "Org fairs" note on updates.html keeps its text and loses its photo.

Passed with a note: `pt-openhouse.jpg` shows printed name badges. At the shipped
1600px the text does not resolve into readable letters, so it passes the rule as
written — but someone who knows the people will recognise them. Nicholas's call.
`home-leaders.jpg` has an illegible badge (pass). "WISCONSIN" wordmarks on
people's own clothing are treated as ordinary life, not marks.

## 4. Accessibility, safe messaging, performance

- **Crisis bar is sticky.** The largest measured factor in whether a quick exit
  works is whether it stays visible while scrolling; a bar that scrolls away takes
  the crisis numbers with it. `scroll-padding-top` keeps a focused element from
  landing underneath (WCAG 2.2 SC 2.4.11).
- **Consistent Help (SC 3.2.6, Level A)** is now audited: the crisis bar must be
  in the same DOM position on every page, including the legal pages and the 404.
- New **get-help.html** section states plainly what the "Leave this site" button
  does and what it cannot do (it cannot clear history or synced history). A
  mechanism that implies more protection than it gives is worse than none.
- **Safe-messaging scan** added to the audit: alarmist framing (epidemic,
  skyrocketing, crisis levels, alarming), unsafe suicide-outcome language, and
  non-person-first phrasing all fail the build. The site was already clean — its
  stats are solution-framed, which is what the guidance asks for. The gate keeps
  it that way.
- **Fonts self-hosted** (`assets/fonts/`, 120KB, `font-display: swap`, preloaded).
  Two render-blocking third-party requests removed; the audit now fails if a
  `fonts.googleapis.com` link comes back.
- **Every `<img>` has width and height** (33 added) — CLS is the Core Web Vital
  most at risk on a photo-heavy static page. Audited.
- Live-region discipline audited: at most one per page. `#wall` and the old
  finder count were both announcing on every change.
- New **"Before you come"** section on find-support: cost, who runs it, what
  stays in the room, coming and going. Fear of a confidentiality breach is the
  best-documented barrier to students trying peer support, and the answer was
  only in the privacy policy. The wording restates policy §5 and links it.
- The invented "6–10 students" group size was cut from find-support (it had been
  removed elsewhere already).

## 5. Deductibility disclosure at the point of decision

`partner.html` now explains the mechanic, not just the status: no advance
assurance of deductibility while the application is pending, exempt status is
recognised back to formation if a timely-filed application is approved, and not
if it is denied. The exact locked phrase also sits inline directly above the
contact CTA, because Wisconsin prohibits misrepresenting deductibility and the
footer is not the point of decision.

**Open for Nicholas:** whether to add a commitment to write to everyone who gave,
either way, once the IRS decides. That is a promise on the organization's behalf,
so it is not mine to make.

## 6. Structured data

Home page only: `["NGO","Organization"]` with legalName, logo, areaServed,
contactPoint, knowsAbout. NGO is valid schema.org but is not among the subtypes
Google documents, so both are declared and Google falls back to Organization.
No donation markup — there is no Google rich result for it, whatever the
listicles say.

## Verification (all run this session, not inherited)

- `tools/audit.py` exit 0. New gates: safe messaging, consistent help, live
  regions, edit-layer coverage, chrome-not-editable, `<img>` dimensions,
  self-hosted fonts, HTML-card count vs the data file.
- 48 screenshots at 360 / 768 / 1280 across 16 pages. **`tools/shots.py` was
  stubbing nothing and screenshotting the pre-launch gate overlay on every page**
  — it now stubs `gate.js`, so the suite shows the site.
- 18 functional checks over HTTP: no-JS shows all 82 cards and the crisis trio as
  `tel:`/`sms:` links; JS reveals the filters, counts, moves focus, and speaks
  only on no-results; one live region; deep links work; the crisis bar stays on
  screen at scroll 2500; reduced motion leaves nothing invisible.
- 9 editor checks: no Edit button without `?edit`, edit mode, 35 handles, chrome
  unstamped, a text edit surviving reload, a partial overrides file applying, and
  discard restoring the built page.
- 42/42 edit-layer self-test checks after the `editor.js` change.
- 0 console errors and 0 failed requests across 16 pages over HTTP.
- 11 new colour pairs checked against WCAG AA — lowest is 5.38:1.

## Simulated owner review (run after the audits passed, before delivery)

A fresh-context agent briefed with Nicholas's verbatim corrections reviewed the
build as him. It caught three things every automated gate and the builder's own
review had missed. Applied:

- **`hero-craft-night.jpg` had two legible name tags** — on the homepage hero,
  the most-seen image on the site. My compliance pass had shortlisted "suspects"
  from thumbnails and the tags were too small to read at that size. Re-cropped to
  the right-hand group; the two legible tags are outside the frame and no face is
  cut. **Methodology fix: zoom every photo with people at the chest line, not a
  thumbnail-selected shortlist.**
- **`gh-room.jpg`** carried an American Foundation for Suicide Prevention
  tablecloth (another organization's branding on our crisis page) and a wall of
  ~25 headshots, under a caption calling it "a quiet corner." Re-cropped to the
  couch and the Garden of Support board; alt text rewritten to match.
- **`resource-finder-embed.html` was a v3 orphan** — the widget that goes on the
  Google Site. No crisis trio at all, the rejected sage `#2E6B50`, and stale data
  still carrying the three dead links, the truncated descriptions, and 20 entries
  reading "UW–Madison / community resource." Regenerated from
  `tools/finder-data.json`, crisis trio added, sage retired. It is now an audit
  gate, since being outside the page loop is exactly how it drifted.

Also applied: cut "Drop-in groups of 6–10 students" from the homepage (the
invented number, back after being cut elsewhere); repaired three resource
descriptions that ended mid-word and the "BlPOC" typo; re-filed five food
pantries and community centres from "mental health" to "basic needs" so they
surface under the filter a student would actually use; replaced "Three ways to
reach someone" / "Here are three ways to join" with plain labels and cut "Show
up once and see how it feels"; labelled the two brand tokens in the editor
manifest.

### Escalated, not changed — these are Nicholas's calls

1. **The mission paragraph.** The reviewer wants "living classroom," the
   statewide promise, and the two em dashes rewritten, and objects that it has
   FoBS developing and testing programs three sections after we say Badger
   Supports runs them. He is right on the substance — but that text is
   governance-locked and appears verbatim on About and Governance, so changing it
   is a board decision, not an edit.
2. **Sixteen food pantries share the line "Community food pantry in the Madison
   area."** True, but uninformative. Writing a real line each needs hours and
   offerings from the source sheet — inventing them is worse than the repetition.
3. **Resource cards take their paper colour from `nth-child(4n+…)`**, so the
   colours look meaningful when they are not, and a card changes colour when the
   list is filtered. Making every card one colour, with the coral edge as the
   only signal, is a taste call on the site's signature element.
4. **`pt-openhouse.jpg`** has printed name badges. Not readable at the shipped
   1600px, so it passes the rule as written, but someone who knows the people
   will recognise them.
5. **The green CTA bands on home and what-we-sustain** are a heading, a sentence,
   two buttons, and a mostly empty panel. Reviewer wants something real in the
   right half.
6. **get-involved's three photo rows** are a starved text column against a tall
   photo, and "Become a peer facilitator" is illustrated with fidget toys.
   Needs a facilitator or training photo, which we do not have staged.
7. **A student in the get-involved photo appears to be making a W with both
   hands.** Not a mark and not a violation — but a whole Kohl Center photo was
   just excluded over the same gesture plus real logos, so decide it on purpose.
8. **Whether to promise donors a letter either way** once the IRS decides.

---

# v4.3 — density + quality-of-life (25 July 2026)

The site read as "too roomy, way too much scrolling." Everything below was
measured before it was changed, and re-measured after.

## Where the space actually was

Section padding was `clamp(64px, 9vw, 96px)`, so every section boundary cost
192px: **26% of the homepage's 5,234px was padding**. Mobile was worse for a
different reason — three-column card grids collapsing to one column of
full-width portrait photos turned a 762px desktop section into **1,630px** on a
360px screen. And a third cause showed up only in the screenshots: single-column
stacking on a 1,080px grid. "How peer support works" spent ~700px on four cards
holding eight short lines, with the right fifth of the page empty.

## What changed

- `--section` → `clamp(40px, 4.5vw, 60px)`; heroes get their own tighter top.
- Photos in card grids get a fixed 4:3 (3:2 in the collage); split-row and
  standalone photos are capped. Faces were re-checked in the screenshot pass.
- Three-column grids go to **two columns on mobile instead of one**.
- `.steps`, `.pathway` and the get-help link list go **side by side** above
  820px; the crisis-line row moved from `.wrap-narrow` to `.wrap` so a phone
  number no longer wraps mid-string.
- Updates' one-per-note photos were rendering 527px tall against ~160px of text;
  capped at 300px.
- Resource cards drop from 32px to 16px padding on a phone, and the mobile page
  size drops from 12 cards to 6 — twelve sticky cards in one column was a
  4,500px scroll before you reached "Show more".
- Body line-height 1.6 → 1.55 (still above the 1.5 AA floor).
- Desktop ≥900px: the header is sticky under the crisis bar, so the nav stops
  scrolling away. Not on mobile — crisis bar plus header would be 120px of a
  780px screen, which costs more than it saves.

## Result, measured

| | before | after | |
|---|---|---|---|
| All 16 pages, desktop 1280×900 | 54,718px | **46,401px** | **−15%** |
| All 16 pages, mobile 360×780 | 76,120px | **65,896px** | **−13%** |
| Homepage | 5.8 → **4.8** screens | 9.7 → **8.6** screens (mobile) | |
| Resource Finder | 4.6 → **3.8** | 9.6 → **6.4** (mobile) | −33% |
| Get help now | 4.0 → **2.8** | | −29% |
| About | 3.2 → **2.7** | 5.9 → **4.0** (mobile) | −33% |
| Updates | 6.3 → **4.9** | | −22% |

## Quality-of-life pass

Two fresh-context reviewers drove the live site: one as a UW–Madison
undergraduate on an iPhone at 1am, one as a parent donor and a foundation
program officer on desktop. Both measured rather than opined. Fixed:

**For the student**

1. **The homepage linked to neither help page.** `get-help.html` and
   `resource-finder.html` were reachable from exactly one page on the whole
   site, both buried 73% of the way down find-support. Reaching the finder from
   the homepage took 2 taps and 2,644px of scrolling. Both are now in the footer
   nav on all 16 pages, "Get help now" first and in coral. The audit fails if
   either goes missing.
2. **The search didn't know the words a distressed student types.** "anxious",
   "overwhelmed", "lonely", "someone to talk to", "stressed", "panic",
   "can't sleep" — all returned **0 of 82**. The haystack was only the
   provider's own wording. Each record now carries a search-only synonym string
   (never rendered): "anxious" now returns **27**, "someone to talk to" **27**,
   "free food" **30**.
3. **"Basic needs" led with clinical services.** Tapping the category named for
   food returned Mental Health Services, Prevention Services, the Rape Crisis
   Center and Eating Disorders first, and no food at all. Seven clinical entries
   were mis-filed under `basicneeds`; the category now leads with Basic Needs
   Resources, The Open Seat, BadgerFare.
4. **"Free / low-cost" deleted every food pantry** — 37 results became 7, none
   of them food, because all 26 food entries had an empty attribute list. 25 are
   now marked free and in person: the same filter returns **25**.
5. **The crisis numbers on get-help were the smallest targets on the page** —
   23px tall, because `min-height` was declared on an inline element and
   silently ignored. Now 44px.
6. **The crisis bar ate 17.4% of a phone screen** (136px, three wrapped rows)
   and hid its own "In crisis?" label to save space, leaving three bare phone
   numbers. Shorter UHS label plus tighter rows: **72px, 9%**, label restored.
7. find-support now says plainly: "You do not have to be in crisis to come."

**For the donor**

8. **The homepage's giving band made the wrong button primary** — the filled
   CTA sent a donor to get-involved, which has no giving path and whose three
   links all leave for badgersupports.org. "Support us" is now primary;
   get-involved carries a one-line route back for people who aren't students.
9. The header CTA reads **"Support us"** rather than "Partner with us" — the
   nav contained no word a donor scanning for a way to give would recognise.
10. All 13 `mailto:` links now carry a prefilled subject.

## Escalated — decisions, not tasks

- **There is no way to give.** No amount, no tier, no monthly option, no
  processor; the only action is "Email us". Choosing whether to stand up
  Stripe/Givebutter/PayPal or stay email-only is the org's call. If it stays
  email-only, publish three suggested amounts and what each covers.
- **Nobody is named anywhere on the site**, and governance.html has no board,
  no EIN, and no financials — its "Documents" list is four website legal pages.
  A program officer's screening stops there.
- **No output numbers.** Every figure on the site describes the problem
  (76%, 49%, 36%, n=1,857, all sourced); none describes what Badger Supports
  does — groups per week, facilitators trained, attendance.
- **The pantries have no address, hours, or phone.** `loc` is empty on all 26
  and 17 share one identical description, so the directory can't be acted on.
  This needs the real data from the source sheet, not invented text.
- Whether FoBS money pays for something campus student-org funding doesn't —
  the first question a funder asks, and the site doesn't answer it.

## Verification

`tools/audit.py` exit 0 (with a new gate: the two help pages must appear in the
footer). 48 screenshots. 10 functional checks: no-JS still renders all 82 cards
and the crisis trio, the editor still works behind `?edit` with chrome
unstamped, both bars stay sticky, reduced motion leaves nothing invisible, 0
page errors. Single-file preview re-folded and verified.
