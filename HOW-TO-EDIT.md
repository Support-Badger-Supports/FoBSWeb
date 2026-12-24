# How to edit supportbadgers.org

For anyone on the team who needs to change the site without touching code. No GitHub account — just the shared editor password.

## Open the editor

1. Go to the page you want to change at supportbadgers.org.
2. Add **`?edit`** to the end of the address and press Enter — for example
   `supportbadgers.org/about.html?edit`.
3. An **Edit** button appears in the bottom-right corner. Click it.

The `?edit` step is deliberate: without it there is no Edit button, so a student
who lands on the site never sees editing controls they can't use.

## What you can change

Editable things get a dashed outline in edit mode.

- **Text** — click into it and type. Select words for **bold**, *italic*, underline, or to add a link. The toolbar also sets alignment, text size, and colour.
- **Photos** — click a photo to replace it from your computer, or to fix its alt text (the description a screen reader reads out). Please write a real description, not "photo".
- **Sections and cards** — hover one and use the chips that appear to move it up or down, duplicate it, or hide it. "Hidden…" in the bottom bar brings anything back.
- **Site colours** — the **Theme** button changes a brand colour everywhere at once.

Colour and font pickers offer the organization's palette by default. There is an
**Advanced** toggle for free values; the palette exists for a reason, so use it sparingly.
**Green (brand)** and **Coral (brand)** are the organization's two colours — the label
is a reminder, not a lock, so treat changing either as a decision, not a tweak.

## Saving

Your work saves to a draft in your own browser as you go — the bottom bar says
"draft saved". **A draft is only on your computer.** To put changes on the live
site, click **Publish** and sign in with your `@badgersupports.org` email and the
shared editor password. Until you publish, nobody else sees the change.

**Cancel** drops the current edit. **Discard** throws away the whole draft and puts
the built page back.

## Undo

The last 5 published versions are kept. Ask whoever set up the editor to restore one.

## What the editor does not cover

New pages, new kinds of sections, and layout changes go through the build files
(`tools/bodies/` + `python3 tools/gen.py`) and a push from GitHub Desktop — see
DEPLOY.md, Part 7. Note that a published on-page edit **wins over a later rebuild**,
so anything meant to be permanent should also be written into the body file.

The crisis bar, the header, and the footer are not editable on the page, on purpose.
The crisis numbers are not a field anyone can accidentally break; they change in
`tools/gen.py` and go out with a build.

## A few rules the site already follows (keep to them)

- Copy stays plain and direct — write like a student telling a friend what's true. Avoid hype and slogans.
- Every crisis line stays exactly as it is: 988, Text HOME to 741741, UHS 608-265-5600 option 9.
- The giving line stays word-for-word: "not yet tax-deductible (deductibility pending IRS determination)."
- Photos: real Badger Supports event photos, faces uncropped, no name tags readable, no UW logos, no Motion W, no Bucky. Check at full size, not at the size it appears on the page.
- Avoid personal names anywhere on the public pages.

Questions: hello@supportbadgers.org.
