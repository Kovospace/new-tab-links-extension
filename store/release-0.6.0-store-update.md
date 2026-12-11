# Chrome Web Store update — version 0.6.0

What 0.6.0 is, in one breath: **groups that live in more than one space.** **Show a group on
every space** - one group of search engines, AI chats or mail, the same links everywhere, edited
from any space, while each space keeps its own place and size for it; **copy a group to another
space**, merged into a group of the same name or replacing it; **duplicate a link** from its
right-click menu; **drop a whole group on the trash**, after a confirmation.

Also in it: the search bar no longer runs past the edge of the window when the side panel opens
under the pointer (#226).

| Area | Pull requests |
|---|---|
| Show a group on every space (copies kept alike, accent-coloured head line and resize corner) | #236 (#229) |
| Copy a group to another space - merge / replace | #234 (#228) |
| Duplicate a link | #232 (#230) |
| A group dropped on the trash, confirmed | #233 (#231) |
| Search bar beside the side panel opened by the pointer | #226 (no issue) |

**What changes for the store:**
- **Nothing in the manifest but the version.** No new permission, no new host, no new command;
  `public/_locales` is unchanged, so the name and summary stay as they are.
- **The account has to know about mirrored groups before this ships.** "Show on all spaces" is
  stored on the account as `link_group.mirror_id` (migration V21 in `new-tab-links-migrations`,
  stored and returned by the backend on `feature/229-group-mirroring`). An older backend ignores
  the field - nothing breaks - but a mirrored group would come back unmirrored after the next
  synchronisation. Deploy the migration image and the backend first (section 0).
- **#236 has an English wording slip to fix before merging:** its menu item reads "Show on all
  workspaces", but English says "space" everywhere since 0.5.0. The website tips, the changelog,
  the listing and the test instructions all say **"Show on all spaces"** - change
  `group.menu.showOnAllWorkspaces` in `src/i18n/locales/en/group.json` to match (the key itself
  can stay). The Slovak "Zobraziť na všetkých plochách" is right.

---

## 0. Order of work

1. **Account side first** - merge the V21 migration PR in `new-tab-links-migrations`, run its
   **Build & push migrations image** workflow (it tags 0.0.21), then merge and deploy the backend
   PR (`feature/229-group-mirroring`, which pins schema 0.0.21).
2. **Fix the wording in #236** (above), then **merge the feature PRs** in this order: #232, #233,
   #234, #236 (#236 contains #234's commit; merged after it, its diff is #229 alone).
3. **Website** - the release PR on `feature/release-0.6.0` in `new-tab-links-frontend` (section 1).
   Merge it and deploy the site.
4. **Merge this PR** (`feature/release-0.6.0`), then build the zip from `main` (section 6).
5. **Screenshots** - the five store pictures of 0.5.0 still describe the extension truthfully
   (section 4); re-rendering for 0.6.0 is optional.
6. **Paste** the descriptions (3) and the test instructions (5); the Privacy tab is unchanged (2).
7. **Upload** `tabilinks.zip`, submit for review. Then move the cards Merged → Deployed (the board,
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

## 2. Privacy tab — unchanged

No permission changed, and `tabs` is read for nothing new. **Data usage** is unchanged too:
which groups are shown on every space travels with the groups, like a link's favorite mark.

## 3. Store listing — detailed descriptions

`store/chrome-web-store-listing.md` is updated; paste both descriptions whole. What changed, in
both languages: "A real hierarchy" gains two lines - one group shown on every space with its own
place and size in each, and copying a group, duplicating a link and dropping a link or a group on
the trash.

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
"Duplicate link", and a group dropped on the trash. The 0.5.0 features are kept as one line.
Paste it whole; replace the reviewer account placeholders.

## 6. Package

**Not built yet** - the feature PRs #232, #233, #234 and #236 are not merged. Once they and this
PR are on `main`:

```
npm test
npm run build && rm -f tabilinks.zip && (cd dist && zip -qr -X ../tabilinks.zip .)
unzip -p tabilinks.zip manifest.json | grep version     # "version": "0.6.0", manifest at the root
npx web-ext lint --source-dir dist                      # 0 errors, the three expected warnings
```

- `public/manifest.json` `"version": "0.6.0"`.
- Review: no permission or host changed - expect the usual short review.

## The board

The cards shipping in 0.6.0 are #228, #229, #230 and #231 - in **In review** now, **Merged** once
their PRs merge (set them back from Done by hand: the board moves a card to Done when `Closes #N`
closes its issue). When the upload is submitted, move them to **Deployed**; when review passes, to
**Done**. Released without an issue: the search bar fix (#226).
