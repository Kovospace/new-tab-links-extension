# Chrome Web Store update — version 0.6.0

What 0.6.0 is, in one breath: **groups that live in more than one space.** **Show a group on
every space** - one group of search engines, AI chats or mail, the same links everywhere, edited
from any space, while each space keeps its own place and size for it; **copy a group to another
space**, merged into a group of the same name or replacing it; **duplicate a link** from its
right-click menu; **drop a whole group on the trash**, after a confirmation.

And saving that says so: **"Tabilinks - saved"** appears on the page for a second after a save from
the right-click menu or with Alt+Shift+F, and **"Fast link grabbing mode"** is a checkbox in the new
tab's menu, no longer only in Settings.

Also in it: the search bar no longer runs past the edge of the window when the side panel opens
under the pointer (#226), and Flash save names its group in the language chosen in Settings even when
the browser had put the extension's worker to sleep (#242).

| Area | Pull requests |
|---|---|
| Show a group on every space (copies kept alike, accent-coloured head line and resize corner) | #236 (#229) |
| Copy a group to another space - merge / replace | #234 (#228) |
| Duplicate a link | #232 (#230) |
| A group dropped on the trash, confirmed | #233 (#231) |
| "Tabilinks - saved" on the page; "Fast link grabbing mode" in the menu | #242 (no issue) |
| Mirrored group drawn as one; Slovak quotes around space names | #240 (#229) |
| Search bar beside the side panel opened by the pointer | #226 (no issue) |

**What changes for the store:**
- **One new permission: `scripting`**, for the "Tabilinks - saved" message. Chrome shows no warning
  for it, so the update disables nothing and asks the user nothing - but the Privacy tab needs its
  justification, and the `<all_urls>` and `contextMenus` ones changed (section 2). No new host, no
  new command; `public/_locales` is unchanged, so the name and summary stay as they are.
- **The account already knows about mirrored groups**: migration V21 and the backend storing
  `link_group.mirror_id` are merged, and the backend was released to the cluster on 2026-12-11.

---

## 0. Order of work

1. **Website** - the 0.6.0 pages are live. What #242 adds to the changelog and two tips (1f) is
   on its own branch: merge it and deploy before submitting.
2. **Merge this PR**; `tabilinks.zip` in it is the package to upload (section 6).
3. **Screenshots** - the five store pictures of 0.5.0 still describe the extension truthfully
   (section 4); re-rendering for 0.6.0 is optional.
4. **Paste** the Privacy tab (2), the descriptions (3) and the test instructions (5).
5. **Upload** `tabilinks.zip`, submit for review. Then move the cards Merged → Deployed (the board,
   below).

## 1. Website — in the release PR

Branch `feature/release-0.6.0` in `new-tab-links-frontend`.

### 1a. Changelog — `public/content/changelog/{en,sk}/0.6.0.md`
Lead bullets in this order: a group on every space, copying a group, duplicating a link, a group
in the trash, and the search bar fix. One section per feature follows, each linking its tips by
their own titles; "Also in this release" explains the search bar fix.

### 1b. A home page highlight — "The same group in every space"
`public/content/home-features/{en,sk}/5-same-group-everywhere.md`, placed right after "Organize
your agenda"; the points after it are renumbered 6-9 (the number only orders the list, their
images are keyed by slug and did not move). The picture is a hand-made SVG in the house style,
`public/images/{en,sk}/home-features/same-group-everywhere/same-group-everywhere.svg`: three
spaces, the same amber-framed group standing in a different column in each, joined by dotted
connectors. The Slovak copy differs only in its `<title>`.

### 1c. New tips — written, text only
Four new tips, in English and Slovak:
- `groups-on-every-space`, "Show a group on every space" / "Skupina na každej ploche";
- `copy-group-to-another-space`, "Copy a group to another space" / "Skopírujte skupinu na inú plochu";
- `duplicate-link`, "Duplicate a link" / "Duplikujte odkaz";
- `drag-to-trash`, "Drop a link or a group on the trash" / "Pustite odkaz alebo skupinu do koša".

The extension's tips bar teases all four (this PR, `src/ui/tips/tips.json`), and the website's
`.claude/extension-tips.json` records them as dealt with. Each tip's file ends with an HTML comment
listing the pictures it should get - all of them can be rendered as scenes by `screenshot-maker`:

| Tip | Pictures to render |
|---|---|
| `groups-on-every-space` | 1 the menu with "Show on all spaces" ticked and the accent-coloured head line and corner; 2 the "Merge groups of the same name?" dialog; 3 two spaces, the same group in a different column and size |
| `copy-group-to-another-space` | 1 the group menu with "Copy to other space"; 2 the "A group of this name is already there" dialog |
| `duplicate-link` | 1 a link's right-click menu with "Duplicate link", and the copy below the original |
| `drag-to-trash` | 1 a group dragged, the red bar "Drop it here to destroy it"; 2 the "Delete group" confirmation |

### 1d. Tips corrected
- `use-drag-and-drop` (EN, SK): the trash takes a whole group too, after a confirmation; links the
  new `drag-to-trash` tip. Its picture `presun-odkazu` shows the bar while a link is dragged; the
  bar's sentence changed from "Drop the link here to destroy it" to "Drop it here to destroy it",
  so **re-render** it once #233 is merged.

### 1e. Claims sweep
- **Privacy policy:** unchanged. "Show on all spaces" is a property of a group, and the
  synchronised content it lists already names "groups"; nothing new is collected, no new request
  is made. So `LEGAL_DOCUMENTS_EFFECTIVE_DATE` does not move. (If you would rather name it the way
  favorites are named, that is a policy edit and moves the date.)
- **FAQ, comparison, `public/i18n`:** nothing they say became untrue.

### 1f. Added for #242
- **Changelog** (EN, SK): two lead bullets, a section "Saved, and it says so" and the worker
  language fix.
- **Tips** `flash-save` and `saving-from-webpage` (EN, SK): the message on the page, and the mode
  switched from the menu as well as from Settings. No picture became wrong. The tour page already
  describes both.
- **Privacy policy:** unchanged - the message is drawn, nothing is read from the page or sent.

## 2. Privacy tab — one permission added, two justifications changed

Paste from the table in `store/chrome-web-store-listing.md` (section 2 there):
- **`scripting`** - new: shows the one-second message in the tab just saved from, reads nothing.
- **`contextMenus`** - changed: the single-entry mode is also a checkbox in the new tab's menu.
- **Host permission `<all_urls>`** - changed: also used to show that message.

`tabs` is read for nothing new. **Data usage** is unchanged: which groups are shown on every space
travels with the groups, like a link's favorite mark.

## 3. Store listing — detailed descriptions

`store/chrome-web-store-listing.md` is updated; paste both descriptions whole. What changed, in
both languages: "A real hierarchy" gains two lines - one group shown on every space with its own
place and size in each, and copying a group, duplicating a link and dropping a link or a group on
the trash. "Save in one click, find in one" says that the page confirms a save, and that fast link
grabbing is switched from the menu. The paragraph on saving now lists the three ways to save, and
both descriptions end with a changelog of every version - add the new one on top at each release.

## 4. Graphics

The five store pictures of 0.5.0 (`store/materials/screenshots/{en,sk}/1-5.png`) are still true:
none of them shows a group menu, the link menu or the trash bar. Keep them, or render a 0.6.0 set
with `screenshot-maker` (`npm run screenshots -- store`) into `screenshots/versions/0.6.0/`.

Suggested, optional: swap picture 4 (a subgroup's menu) for a group's menu with "Show on all
spaces" ticked and the amber head line - there is no scene for it yet; it is the same scene as the
tip picture `groups-on-every-space/1`.

## 5. Test instructions tab

The text in the listing (section 4 there) is rewritten for 0.6.0: how to get a second space, then
"Show on all spaces" (edit in one space, see it in the other; move and resize independently; the
merge question; untick; delete), "Copy to other space" with its merge/replace question,
"Duplicate link", a group dropped on the trash, the "Tabilinks - saved" message and "Fast link
grabbing mode". The 0.5.0 features are kept as one line.
Paste it whole; replace the reviewer account placeholders.

## 6. Package

`tabilinks.zip` is **rebuilt on 2026-12-13**, with #242 and the interface polish made after it: a
group's "+" opens a menu (Add link / Add subgroup), add items in menus are green, checkboxes, radio
buttons, sliders and Settings headings wear the accent colour, and the space menu's "Add space",
which always added a group, says "Add group". Earlier packages lack these - do not upload them. To build it again after any later change:

```
npm test
npm run build && rm -f tabilinks.zip && (cd dist && zip -qr -X ../tabilinks.zip .)
unzip -p tabilinks.zip manifest.json | grep version     # "version": "0.6.0", manifest at the root
npx web-ext lint --source-dir dist                      # 0 errors, the three expected warnings
```

- Checked for this package: 1131 tests pass, lint 0 errors and the three expected warnings.
- Review: a permission was added, beside `<all_urls>` - it may take longer than 0.5.0 did.

## The board

The cards shipping in 0.6.0 are #228, #229, #230 and #231 - all in **Merged**. When the upload is
submitted, move them to **Deployed**; when review passes, to **Done**. Released without an issue: the
search bar fix (#226) and the saved message with the menu switch (#242).
