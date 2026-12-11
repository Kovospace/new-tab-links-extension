# Screenshot catalogue

What can be rendered, where it is kept, and where it is used. Read by the `screenshot-maker`
agent (`.claude/agents/screenshot-maker.md`) before every job; **a new scene adds a row here**.

## Where pictures are kept

```
screenshots/versions/<version>/<target>/<language>/<name>.png
```

- `<version>` is `public/manifest.json`'s `version` at the time of rendering. Rendering again
  before a release overwrites that version's pictures; older versions stay, for documenting an
  older release. **The website publishes only the newest version** - Chrome and Firefox update
  extensions on their own, within hours to a day or two for nearly everybody.
- `<target>` is the scene file: `store.shots.ts` renders `store`.
- A picture name may carry a folder: `tips` keeps one per tip slug,
  `versions/<version>/tips/<language>/<slug>/<name>_3x.png` - the website's own layout.
- Committed. A version folder is a record; never edit an old one by hand.
- `screenshots/out/` holds only what a failed run leaves behind (trace, screenshot) - not committed.

## Running

```bash
npx playwright install chromium        # once per machine
npm run screenshots                    # build, then every target, every language
npm run screenshots -- store           # build, then one target (a file-name filter)
npx playwright test -c screenshots store -g "home" --project=sk   # one scene, one language, no build
npx playwright test -c screenshots --ui                         # watch it step by step
```

## Targets

Status: **ready** = scenes exist and render; **planned** = asked for, no scenes yet.

| Target | Status | Size, density | Used by | Notes |
|---|---|---|---|---|
| `store` | ready (6 pictures; the store takes 5) | 1280×800, 1× | Chrome Web Store listing, copied by hand into `store/materials/screenshots/<lang>/` | Order and content: `store/chrome-web-store-listing.md`, "Suggested screenshots". #4 (right-click submenu) cannot be rendered - browser UI. |
| `tips` | every tip the website has (23; `saving-from-webpage` 1 is Chrome's own right-click menu and is not rendered) | 1280×800, 3× | website `public/images/<lang>/tips/<slug>/<name>_3x.png` | One `test.describe` and one folder per tip slug; names follow what is there now. `image-maintainer` derives `_2x`/`_1x` from `_3x` and converts to WebP. |
| `demo` | planned | 3× | website `public/images/<lang>/demo/<n>_3x.png` | Numbered. |
| `theme-showcase` | ready (6 pairs) | 1280×800, 3× | website `public/images/<lang>/theme-showcase/<n>-<dark\|light>_3x.png` | Every scene rendered once per theme (`for (const theme of ["light", "dark"])`), so a pair differs in the theme alone - the home page lays the dark one over the light one and clips it. |
| `home-features` | planned | 3× | website `public/images/<lang>/home-features/<feature>/` | One folder per feature section. |
| `install` | ready (7 of the download page's 9; the other 2 are the website's own "My devices" page) | close-ups, 3× | website `public/images/<lang>/install/<name>_3x.png` | Dark, as the website is. The menu with Log in, the method choice framed on each method, both forms, the signed-in menu. The account's API is refused here, so the signed-in menu's status is rewritten to "Synchronised" - what a user whose account answers sees. |
| `tour` | planned | - | website tour page | Uses no pictures yet. |

`shootThemeSplit(name, splitAt?)` (a fixture beside `shoot`) saves one picture light left of a
vertical seam and dark right of it - both rendered from the same page, joined on a canvas.

A website target renders at 3× (`test.use({ deviceScaleFactor: 3 })` at the top of its file) and
names each picture `<name>_3x`: the website derives the smaller densities itself.

## Scenes

| Target | Scene (`test` title) | Picture | What it shows |
|---|---|---|---|
| `store` | light theme › home | `1-home` | The example workspace, light, Aero, background 3 |
| `store` | light theme › recently closed › side panel, a row hovered | `2-recently-closed` | Light, background 3: the side panel open on Recently closed, the work computer's row hovered, pointer drawn |
| `store` | light theme › search suggestions | `3-search` | Light, background 3: "music" typed - links, a history entry (hovered, pointer drawn), "search the web" |
| `store` | dark theme › subgroup menu | `4-subgroup-menu` | Dark, Aero, background 12: the Directories subgroup's menu, "Edit subgroup title & description" hovered, pointer drawn |
| `store` | dark theme › flat › link context menu | `5-link-context-menu` | Dark, flat, background 12: Brave Search right-clicked, "Edit link" hovered, pointer drawn |
| `store` | light theme › settings, background | `6-settings-background` | Settings → Background, light |
| `tips` | change-background › settings, choosing a built-in picture | `change-background/pozadie_nastavenia_3x` | Dark, background 6: Settings → Background, tile 6 hovered, pointer drawn |
| `tips` | change-background › settings, the user's own picture | `change-background/pozadie_vlastne_3x` | Dark: `support/assets/own-background.jpg` added with "+", its tile (first) hovered, the picture behind |
| `tips` | change-background › home | `change-background/pozadie_priklad_3x` | Dark, background 6: the example workspace - as theme-showcase `1-dark` |
| `tips` | choose-theme › flat › home, light and dark | `choose-theme/1_3x` | Flat, background 6: light left of the seam, dark right of it; the seam through the middle of the group columns |
| `tips` | choose-theme › aero › home, light and dark | `choose-theme/2_3x` | As above, Aero |
| `tips` | discover-history › side panel folded, framed | `discover-history/panel-zrolovany_3x` | Dark, background 6, card History: the folded rail in a red frame |
| `tips` | discover-history › side panel open | `discover-history/panel-otvoreny_3x` | As above, the panel open on History, no row hovered |
| `tips` | discover-history › history entries, one from another device hovered | `discover-history/panel-pridat-link_3x` | Close-up (clip) of three history rows, the middle one - Stack Overflow, "Work computer" - hovered with its buttons, pointer drawn |
| `tips` | discover-profiles › home, the profile button framed | `discover-profiles/profil-lokacia_3x` | Dark, background 6, two more profiles (Work/Home, sk Práca/Doma): the page with the "Profile:" button in a thick red frame |
| `tips` | discover-profiles › the profile button, close | `discover-profiles/profil_3x` | Close-up (clip) of the header around the "Profile:" button |
| `tips` | discover-profiles › the profiles menu | `discover-profiles/profil-menu_3x` | Close-up of the open profiles menu with its button: Work, Home, Default (current) and the export/import/create/manage entries |
| `tips` | discover-profiles › the profile manager | `discover-profiles/profil-manage_3x` | Close-up of the Manage profiles dialog: Work 5 workspaces/64 links, Home 4/37, Default (current) |
| `tips` | discover-workspaces › home, the workspace switcher framed | `discover-workspaces/pracovne-plochy-lokacia_3x` | Dark, background 6, three more workspaces (Garage/Music/Development, sk Garáž/Hudba/Vývoj) after Examples: the page with the switcher and its "+" in a thick red frame |
| `tips` | discover-workspaces › the workspace switcher, close | `discover-workspaces/pracovne-plochy_3x` | Close-up (clip) of the switcher with its "+" and the open workspace's heading and "+ Add group" under it |
| `tips` | use-searchbar › home, the search bar framed | `use-searchbar/searchbar-location_3x` | Dark, background 6: the page with the search bar (engine button, field, submit) in a thick red frame |
| `tips` | use-searchbar › the search bar, close | `use-searchbar/searchbar-detail_3x` | Close-up (clip) of the search bar |
| `tips` | use-searchbar › suggestions, a group's links first | `use-searchbar/searchbar-suggestions_3x`, `use-searchbar/searchbar-suggestions-detail_3x` | "music" (sk "hudba") typed: the Music group's links first, by where they are kept, then the history, then the web; the page, and a close-up of the bar with its list |
| `tips` | use-searchbar › google chosen › the search engine dropdown | `use-searchbar/searchbar-change_3x` | Search engine Google: close-up of the bar with the engine dropdown open, Google marked as in use |
| `tips` | ctrl-d-saves-here › settings, the save page shortcut framed | `ctrl-d-saves-here/skratka-nastavenia_3x` | Close-up of Settings → UI and behavior, the "Shortcut to save a page" row framed |
| `tips` | disable-ads › free with the ad bar, premium without it | `disable-ads/odstran-reklamu_3x`, `disable-ads/odstran-reklamu-2_3x` | Signed out (free): the ad bar - the website's slot page - framed; then premium again, the same place framed and empty |
| `tips` | hide-tips › home, the tips bar framed | `hide-tips/tipy-lokacia_3x` | Tips shown (`hideTips` off): the page with the tips bar framed |
| `tips` | hide-tips › the tips bar, its buttons framed | `hide-tips/tipy_3x` | Close-up of the tips bar, its buttons framed |
| `tips` | hide-tips › settings, hide tips framed | `hide-tips/tipy-obnovit_3x` | Close-up of Settings → Functions (since 0.5.0), "Hide tips" framed |
| `tips` | lets-begin › first run | `lets-begin/1_3x` | Profiles, data and the account removed: the starter workspace and its widget (#182) |
| `tips` | lets-begin › home with the examples | `lets-begin/2_3x` | The examples with a tip along the bottom |
| `tips` | lets-begin › closed tabs › side panel open on the closed tabs | `lets-begin/3_3x` | The side panel open on Closed |
| `tips` | lets-begin › a subgroup's menu | `lets-begin/4_3x` | The AI subgroup's menu open |
| `tips` | lets-begin › a link's context menu | `lets-begin/5_3x` | AI unfolded, ChatGPT's context menu open, pointer drawn |
| `tips` | open-all-subgroups-link › a subgroup, its open-all button ringed | `open-all-subgroups-link/podskupina-otvorit-linky_3x` | Close-up of the AI subgroup unfolded, its "⇉" in a red ring |
| `tips` | roll-the-subgroup › home, the subgroup framed | `roll-the-subgroup/podskupina-lokacia_3x` | AI unfolded and framed |
| `tips` | roll-the-subgroup › the subgroup unfolded / folded | `roll-the-subgroup/podskupina-rozbalena_3x`, `roll-the-subgroup/podskupina-zrolovana_3x` | Close-ups of AI unfolded, and folded ("4 hidden items") |
| `tips` | set-size › settings, the size slider framed | `set-size/settings_size_3x` | Close-up of Settings → UI and behavior, "Size" framed |
| `tips` | set-size › home at 100% / 75% | `set-size/velkost-100_3x`, `set-size/velkost-75_3x` | The page at size 1 and 0.75 (`scale`) |
| `tips` | subgroup-links-into-tab-group › a subgroup's menu, … framed | `subgroup-links-into-tab-group/podskupina-zachytavat-do-kariet_3x`, `…/podskupina-farba-kariet_3x` | Close-up of AI unfolded with its menu open, "Catch links into tab group" / "Grouped tabs color" framed |
| `tips` | bookmark-into-new-group › side panel, a closed tab's + ringed | `bookmark-into-new-group/panel-ulozit_3x` | Side panel on Closed, the first row hovered, its "+" ringed |
| `tips` | bookmark-into-new-group › the bookmarking popup, a new group being named | `bookmark-into-new-group/nova-skupina_3x` | The popup (`bookmark.html` in a tab, a Wikipedia page waiting in session storage), "New group…" chosen and named "Reading" / "Na čítanie" |
| `tips` | discover-premium-features › application menu, the upgrade framed | `discover-premium-features/premium-menu_3x` | Signed in, not premium (ad bar shown): the application menu open, "Upgrade to premium" framed |
| `tips` | saving-from-webpage › the bookmarking popup | `saving-from-webpage/2_3x` | The popup as the toolbar button opens it, on a Wikipedia page in the picture's language |
| `tips` | setup-privacy › settings, sync & privacy | `setup-privacy/nastavenia-sukromie_3x` | `syncEnabled` on: close-up of Settings → Sync & privacy |
| `tips` | use-drag-and-drop › a link held over another group | `use-drag-and-drop/presun-odkazu_3x` | Spotify picked up and held over LinkedIn: the drop line, the tips bar turned trash, pointer drawn |
| `tips` | use-drag-and-drop › settings, enable drag & drop framed | `use-drag-and-drop/nastavenia-presun_3x` | Close-up of Settings → Functions (since 0.5.0), "Enable drag & drop" framed |
| `install` | signed out › the menu, log in hovered | `standart-login-menu_3x` | The application menu signed out, "Log in" hovered and framed |
| `install` | signed out › the method, username and password pointed at | `standart-login-method_3x` | "Log in or set up sync", the pointer on "I have a username and password", framed |
| `install` | signed out › the username and password form | `standart-login-form_3x` | The log-in form |
| `install` | signed out › the method, sync code pointed at | `use-connection-code-3_3x` | The same choice, the pointer on "I have a sync code", framed |
| `install` | signed out › the sync code form | `use-connection-code-4_3x` | The enter sync code form |
| `install` | signed in › the menu, signed in and synchronised | `standart-login-menu-logged_3x`, `use-connection-code-5_3x` | The menu signed in as "alex", synchronising, status "Synchronised" |
| `tips` | favorites › settings, favorites framed | `favorites/1_3x` | Light. Close-up of Settings → Functions, "Favorites" ticked and framed |
| `tips` | favorites › a group, its circles, one framed | `favorites/2_3x` | Music group: YouTube and Spotify golden, the pointer on SoundCloud's circle, framed |
| `tips` | favorites › a link's context menu, add to favorites framed | `favorites/3_3x` | Bandcamp's right-click menu, "Add to favorites" hovered and framed |
| `tips` | favorites › the favorites card › side panel open on favorites | `favorites/4_3x` | The whole page, the side panel open on the Favorites card, four favorites |
| `tips` | favorites › the toolbar popup, favorites under the form | `favorites/5_3x` | The bookmarking popup with the favorites list under its form |
| `tips` | flash-save › the flash save group | `flash-save/3_3x` | Light. A "Flash save" group of research pages for a video, staged into storage, framed |
| `tips` | flash-save › settings, fast-paced link grabbing chosen and framed | `flash-save/4_3x` | Close-up of Settings → UI and behavior, "Browser context menu actions" on fast-paced, framed |
| `tips` | accent-colour › settings, the accent swatches framed | `accent-colour/1_3x` | Light, panel kept open. Close-up of Settings, the "Accent colour" row framed |
| `tips` | accent-colour › three accents side by side, light / dark | `accent-colour/2_3x`, `3_3x` | The page's top-left corner in amber, blue and magenta, joined side by side (`shootSideBySide`) |
| `tips` | resize-and-sort-groups › a group being resized by its corner | `resize-and-sort-groups/1_3x` | Light. Socials held mid-drag, wider and taller, the corner ringed under the pointer |
| `tips` | resize-and-sort-groups › a group shorter than its links, scrolled | `resize-and-sort-groups/2_3x` | The first group made shorter than its links and scrolled half way, framed |
| `tips` | resize-and-sort-groups › a resized group's menu, reset size framed | `resize-and-sort-groups/3_3x` | Socials resized, its menu open, "Reset size" hovered and framed |
| `tips` | resize-and-sort-groups › the sort links dialog | `resize-and-sort-groups/4_3x` | Close-up of the "Sort links" dialog |
| `tips` | import-bookmarks › first run, the dialog, the space after it | `import-bookmarks/1_3x`, `3_3x`, `5_3x` | Light. The first-run welcome with the import tile framed; the dialog, every folder ticked; the space after Import. The browser's bookmarks are stood in (`standInBrowserBookmarks`) |
| `tips` | import-bookmarks › the dialog over a limit | `import-bookmarks/4_3x` | 30 folders: the dialog names the groups limit, Import disabled |
| `tips` | groups-on-every-space › a group's menu, show on all spaces ticked | `groups-on-every-space/1_3x` | Light, two more spaces (Work/Home, sk Práca/Domov, `MORE_SPACES`). Socials ticked "Show on all spaces", reloaded, its menu open, the item hovered and framed. In 0.6.0 the accent line and corner are not drawn (see the scene's comment) |
| `tips` | groups-on-every-space › the merge groups of the same name dialog | `groups-on-every-space/2_3x` | Work holds a "Socials" of its own: close-up of "Merge groups of the same name?" |
| `tips` | groups-on-every-space › two spaces side by side, the same group placed and sized apart | `groups-on-every-space/3_3x` | The top 520px of Examples (Socials second, automatic size) beside Work (Projects, Docs, then Socials made wider and taller) |
| `tips` | copy-group-to-another-space › a group's menu, copy to other space framed | `copy-group-to-another-space/1_3x` | Light. Socials' menu, "Copy to other space" hovered and framed |
| `tips` | copy-group-to-another-space › the same-named group dialog | `copy-group-to-another-space/2_3x` | Socials copied to Work, which has a "Socials": close-up of the merge / replace / cancel dialog |
| `tips` | duplicate-link › a link's context menu, duplicate framed, the copy below | `duplicate-link/1_3x` | Light. Spotify duplicated, then right-clicked at its row's end: "Duplicate link" hovered and framed, the copy under the original |
| `tips` | drag-to-trash › a group held over the trash, then the confirmation | `drag-to-trash/1_3x`, `drag-to-trash/2_3x` | Light. Socials carried onto the bar, red, "Drop it here to destroy it", pointer drawn; let go, close-up of the "Delete group" confirmation |
| `theme-showcase` | <theme> › home | `1-<theme>_3x` | The example workspace, background 6 |
| `theme-showcase` | <theme> › recently closed › side panel, a row hovered | `2-<theme>_3x` | As store #2, background 6 |
| `theme-showcase` | <theme> › search suggestions | `3-<theme>_3x` | As store #3, background 6 |
| `theme-showcase` | <theme> › settings, background | `4-<theme>_3x` | Settings → Background, background 6 chosen |
| `theme-showcase` | <theme> › subgroup menu | `5-<theme>_3x` | As store #4, background 6 |
| `theme-showcase` | <theme> › link context menu | `6-<theme>_3x` | As store #5, Aero, background 6 |

## What every scene starts from (`support/stage.ts`)

"Load examples", then made to look used before the first picture:

- **Not example data** - the example mark is cleared as a first edit would, so no "only an example" notice.
- **No tips** - the profile's "hide tips" is on.
- **The profile is named in the reader's language** - "Default" / "Predvolený" (`PROFILE_NAME`).
  The extension seeds "Default" everywhere on purpose: first contact pairs profiles by name.
- **X, LinkedIn and Claude have their icons** - those sites refuse headless Chromium, so their icons are
  put into the favicon cache from Google's favicon service before the examples are even stored
  (`FAVICONS_FROM_GOOGLE`): an open page draws a storage write at once, and the worker keeps a miss
  in memory, so an icon cached after that is never read. Another refused site goes into that list.
- **History and closed tabs** - history recording on; four pages really visited and closed
  (`VISITED_PAGES`, per language), then two more from "Work computer" / "Pracovný počítač"
  (`OTHER_DEVICE_PAGES`), plus Apple Music in the history only - open there, never closed - so
  a search can suggest a history entry; all moved to just before the frozen clock.
- **Premium, no ad slot** - a stored session with a premium standing and synchronisation off, so
  nothing asks the account. Only `api.tabilinks.app` is blocked; the website is reachable, for the
  full-size background pictures.

## Page actions (`support/newTabPage.ts`)

| Method | Does |
|---|---|
| `pointerAway()` | Moves the pointer where it opens nothing |
| `openSettings(category?)` | Application menu → Settings, that category alone unfolded and at the top |
| `openSidePanel()` | Rests the pointer on the rail until the panel is open; the card is the `sidePanelCard` preference |
| `hoverClosedTab(index)` | Hovers that row of Recently closed and draws the pointer on it |
| `hoverSuggestion(kind)` | Hovers the first search suggestion of that kind and draws the pointer on it |
| `openSubgroupMenu(index)` | Opens that subgroup's ⋮ menu (0 = first on the page) |
| `openLinkContextMenu(title, across?)` | Right-clicks the link with that title (at `across` of its width, 0.5), pointer drawn where it clicked |
| `hoverMenuItem(key)` | Hovers the open menu's item with that locale key's wording and draws the pointer |
| `movePointerTo(x, y)` | Moves the pointer and draws it - headless pictures have none of their own |
| `search(query)` | Types into the search bar, waits for suggestions |
| `hoverBackgroundTile(number)` | Settings → Background open: hovers that tile (the user's own come first) and draws the pointer |
| `addOwnBackground(file)` | Settings → Background open: "+", the file, waits for it behind the page, scrolls back to the section's top |
| `setPreferences(changes)` | Writes device preferences while the page is open; the page follows them as Settings' own |
| `groupsCentre()` | The horizontal middle of the group columns, for a split picture's seam |
| `outline(target, air?, width?, round?)` | Draws a red frame around a selector's first match or an area, kept inside the window; `air` (2) and `width` (4) in CSS px; `round` makes it a ring |
| `boxOf(selector)` | Where the first match is, in CSS px |
| `reload()` | Reloads and waits for the groups |
| `setProfileSettings(changes)` | Merges into the open profile's settings (`{ hideTips: false }`), reloads |
| `becomeFree()` | Removes the staged premium session, reloads, waits for the ad slot to be ready |
| `wipeToFirstRun()` | Removes profiles, their data and the session, keeps device preferences and background: the starter space and its welcome widget (no first-run screen since #182) |
| `toggleSubgroup(index)` / `subgroupBox(index)` / `subgroupCloseUp(index)` | Folds/unfolds by its heading; its area; a close-up as wide as its group |
| `settingsRow(key)` / `scrollToMiddle(selector)` | A Settings row's selector by its title key; scrolls it to the middle |
| `menuItem(key)` | The selector of an open options menu's item by its wording key |
| `addProfiles(profiles)` | Adds profiles beside the open one - names, workspaces, a link count - under fixed ids (so the listed order is stable), and reloads |
| `addWorkspaces(names)` | Adds empty workspaces to the open profile after its own, under fixed ids, and reloads; the open one stays open |
| `openBookmarkPopup(request)` | Leaves a page to bookmark in session storage and opens `bookmark.html` in its own tab at popup size; returns it for `shoot(name, { page })` |
| `holdLinkOver(title, overTitle)` | Picks a link up and holds it over another (drag in progress), pointer drawn; the scene lets go after shooting |
| `openSearchEngines()` | Opens the search engine dropdown at the search bar's left end |
| `openProfilesMenu()` / `openProfileManager()` | Opens the header's profiles menu / its "Manage profiles" dialog |
| `areaAround(selectors, margin)` | The area holding the first match of each selector plus a margin, inside the window - a `clip` |
| `restPointerInSidePanel()` | Pointer to the open panel's foot: it stays open, no row hovered |
| `hoverHistoryEntry(title)` | Hovers the history row whose title starts so, pointer drawn |
| `historyRowsAround(title)` | That row and its neighbours' area - a `clip` for `shoot(name, { clip })` |
| `chooseBackground(number)` | Settings → Background → that built-in tile, waits for the picture, closes Settings |
| `favoriteCircle(title)` / `markFavorites(titles)` / `hoverFavoriteCircle(title)` | A link's favorite circle; clicks circles to mark links; rests the pointer on one, drawn |
| `group(index)` / `openGroupMenu(index)` | A group's column by its place from 0 (names differ per language); opens its ⋮ menu |
| `resizeCorner(index)` / `dragResizeCorner(index, by, release?)` | A group's resize corner; drags it by `{x, y}` and returns where it ended - `release: false` holds it mid-drag, so touch nothing else before shooting |
| `addGroup(title, links, workspace?)` | Appends a group with links to the open space - or the named one - straight into storage, and reloads |
| `standInBrowserBookmarks(tree)` | Makes the bookmarks permission answer yes and `chrome.bookmarks.getTree()` return this tree - the test browser has none, and Chrome's prompt cannot be clicked |
| `chooseMenuItem(key)` | Clicks the open menu's item with that locale key's wording |
| `openWorkspace(name)` | Switches to that space by its switcher button and waits for its groups |
| `holdGroupOverTrash(index)` | Picks a group up by its heading and holds it over the bar at the bottom - the trash - pointer drawn; the scene lets go after shooting |
| `shootSideBySide(name, clip, steps)` (fixture) | Takes the same area once per step and joins the takes side by side with a narrow gap |

## Not yet possible

- **Browser UI** - the right-click submenu, tab groups in the tab strip, the popup's bubble.
  Headless Chromium draws the page only.
