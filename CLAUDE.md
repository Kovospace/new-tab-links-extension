# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server
npm run build        # Build extension to /dist (unpacked Chrome extension)
npm run preview      # Preview built extension
npm test             # Run the test suite once (Vitest)
npm run test:watch   # Re-run the affected tests as files change
npm run screenshots  # Build, then render every screenshot target (Playwright); `-- store` for one
```

**Screenshots are rendered, not taken by hand** (#129, `screenshots/`). Playwright's runner
drives its own Chromium - Google Chrome ignores `--load-extension` since 137 - with `dist/`
loaded into a fresh profile per language (one project per language in
`screenshots/playwright.config.ts`). A scene is a `*.shots.ts` "test" that names the fixtures
it needs (`support/test.ts`), acts through the page object `support/newTabPage.ts` - the one
place selectors live, buttons found by their wording from the extension's own locale JSON
(`support/i18n.ts`) so a scene works in every language - and calls `shoot`. `support/stage.ts`
sets device preferences (`test.use({ preferences })`), loads the data, freezes the clock and
the random tip; `support/browser.ts` loads the extension and refuses `tabilinks.app` and the
API, so the ad slot and the account stay out of the picture. Pictures go to
`screenshots/versions/<manifest version>/<target>/<lang>/` and are committed, one folder per
release; the website publishes only the newest. What exists and where each target lands:
`screenshots/CATALOGUE.md`. The `screenshot-maker` agent runs all of it. One-time setup:
`npx playwright install chromium`. To watch a scene step by step: `npx playwright test -c
screenshots --ui`. Vitest never looks in `screenshots/`, Playwright never in `test/`.

Tests run on **Vitest** in a jsdom environment, from **`test/`**, which mirrors `src/`:
`test/backend/sync/ChangeSetBuilder.test.ts` covers `src/backend/sync/ChangeSetBuilder.ts`.
What ships and what proves it are different things, and a bundler told to build `src` should
not have to be told which files in it are not really there. Helpers live in `test/support/`:
`chromeStorageStub.ts` fakes `chrome.storage.local` in memory and is reset before every test,
so repositories are exercised as themselves rather than against a mocked wrapper.

**`src/constants.ts` holds the element, action and class names**, not `main.ts`. The entry
point starts the new tab page, so a component importing a name from it used to pull the whole
bootstrap in - harmless on the page that was going to run it anyway, and in a test a suite that
quietly booted the application against a document with no workspace in it.

What is covered is the synchronisation layer, because that is where a bug costs a user their
links: the merge rules, the change set, identifier rewriting, the profile registry, and first
contact with an account. The UI components are not covered, with two deliberate exceptions:
the field rules in `ui/partials/fieldValidation.ts`, which are the account's constraints
applied early, and `InputDialog` itself, which is where they are wired to a button. jsdom has
no working `<dialog>`, so that test stands `showModal`/`close` in - on the prototype, which is
safe only because vitest gives every test file its own environment.

**A regression test has to fail against the bug it names.** Every test here that claims to pin a
past defect was checked by restoring the old behaviour and watching it fail - two of them passed
against the reverted code on the first attempt and were rewritten. A test that cannot fail is
worse than no test, because it is read as a guarantee.

**Debug logging exists only in development.** `Logger.level` is `import.meta.env.DEV ? DEBUG :
WARN` - every `LOG.debug` shows under `npm run dev` and in the tests, and a `npm run build`
(what goes to the store) keeps warnings and errors only. `vite/client` is in `tsconfig.json`'s
types for that reason.

To load the extension in Chrome: open `chrome://extensions`, enable Developer Mode, click "Load unpacked", select the `/dist` folder.

**One manifest serves Chrome and Firefox.** `background` carries both `service_worker` (Chrome)
and `scripts` (Firefox, which has no extension service workers); each browser ignores the key it
does not use, so neither is redundant. `browser_specific_settings.gecko` holds the Firefox add-on
id - permanent once published - and `strict_min_version` 139, the first Firefox with both
`tabs.group` and `tabGroups`. To check the build against Firefox's own rules:
`npx web-ext lint --source-dir dist` (expected warnings: the Chrome-only `favicon` permission and
the ignored `service_worker`). To load it: `about:debugging` → This Firefox → Load Temporary
Add-on → `dist/manifest.json`. The backend has to allow `moz-extension://*` as an origin, which
its defaults and the cluster's values do.

## Architecture

This is a Chrome Manifest v3 extension that replaces the new tab page. It uses a clean **MVVM + layered architecture**:

```
UI (Web Components) → ViewModel → Repository → Datasource (chrome.storage.local)
                                                     ↕
                         Background Service Worker (background.ts)
```

### Layers

- **`src/ui/components/`** — Native Web Components (no framework). Each component receives a DTO and re-renders on changes. Base class: `AbstractComponent`.
- **`src/viewModel/`** — ViewModels subscribe to `ObservableValue<AppState>` and map entities to DTOs for components. Base class: `AbstractViewModel`.
- **`src/backend/repository/`** — `AppStateRepository` holds all state CRUD. State is immutable (spread-based updates). `FavIconRepository` manages favicon caching.
- **`src/backend/datasource/`** — `ChromeStorageWrapper` persists state to `chrome.storage.local`. `IndexedDB` and `InMemoryGopnikCache` are additional datasource implementations.
- **`src/backend/worker/`** — Background service worker handles async tasks (favicon fetching, opening tab groups). Workers extend `BackgroundWorker` and communicate via `chrome.runtime.sendMessage`.
- **`src/utils/observableValue.ts`** — Custom reactive primitive using `fast-deep-equal` for change detection. Core to the reactive data flow.
- **`src/backend/sync/`** — synchronization with the NewTabLinks backend. See below.

Which file holds which concern, and which section of this file a task needs:

@.claude/CODEMAP.md

### Synchronization (`src/backend/sync/`)

Two-way, and entirely in the page — never the service worker, which MV3 stops after thirty
seconds of quiet. Nothing here blocks the user, and being offline is an ordinary state.

```
SyncCoordinator          orchestrates; everything below is its collaborator
├── SessionRepository    tokens, published so the menu redraws itself
├── BackendApiClient     bearer, 401 -> refresh -> retry once, "offline" as a value not a throw
├── SyncBaselineRepository   what the account is believed to hold, per account
├── ChangeSetBuilder     the difference between that baseline and now = what to push
├── SyncSnapshotMapper   the backend's flat snapshot <-> per-profile ProfileData
├── ProfileMergeEngine   first contact only: joins local data to the account's
├── RefreshChannel       minimal STOMP over WebSocket; no library, no new dependency
└── LocalIdentifierNormalizer   makes identifiers storable, and freshens imported ones
```

Rules that are load-bearing, and easy to break by accident:

- **Push, then pull. Always in that order.** A pull replaces a profile wholesale, so pulling
  first silently discards anything made offline.
- **The baseline only advances when the server confirms.** That is what makes a failed push
  cost nothing: the same difference is simply computed again next time.
- **The baseline is handed back whole, never field by field.** `SyncBaselineRepository.getFor`
  used to rebuild it from the two fields it knew about, so a kind of record added to the
  baseline later was stored and then forgotten on every read - and a baseline that forgets part
  of what the account holds is a device that offers that part again on every synchronisation.
  With a second browser connected, each offer drew a change notification and the two never ran
  out of things to tell each other.
- **Nothing may be transformed between the snapshot and local storage.** A pull replaces local
  state with what the account holds; anything filtered, capped or corrected on the way in is a
  permanent difference, which is the same loop by another road. Trimming belongs where a record
  is written or where it is drawn.
- **`test/backend/sync/syncSettles.test.ts` is the guard for both.** It pushes into a fake
  account, serves the result back, and asserts the second synchronisation has nothing to say.
  Every other sync test asks what one synchronisation sends; this one asks whether they stop.
- **No tombstones, deliberately.** A record absent from the snapshot has been deleted; a record
  absent from local state is a deletion to push. Nothing needs to remember what once existed.
- **Identifiers must be UUIDs.** The backend keys its rows by `uuid`. The seeded profile was
  once literally `"default"` and the example data `"env-1"`, so `LocalIdentifierNormalizer`
  rewrites anything unstorable before the first push. `uid()` mints UUIDv7 - time-ordered, so
  it does not scatter the server's B-tree.
- **The merge matches on the identifier; the name is only a fallback.** Both ends holding a
  record under the same uuid means one record described two ways, and the account's
  description wins. Only a record the account has never heard of is matched by name, which is
  all two devices that have never met can agree on. Matching on the name first was a data-loss
  bug: signing out used to clear the baseline and keep the data, so a device that came back
  still had the account's identifiers, and anything renamed or moved elsewhere meanwhile failed to
  match, took the "carry it over under its own identifier" branch, and overwrote the account's
  record in the merged map - then pushed it as an upsert, which first contact does not withhold.
  Identity is settled for a whole entity kind before any name is compared, so the outcome
  cannot depend on the order records happen to be iterated in.
- **Local data belongs to the account it was synchronised with.** The visible profile set
  (`profile_registry`) carries an `owner`, set when first contact merges it into an account.
  Signing out changes nothing - the links stay visible, stay that account's, and so does its
  baseline, which is now kept per account: signing back in pushes what was done meanwhile,
  deletions included, where a first contact would have withheld them. Another account signing
  in never merges them: `SyncCoordinator.showProfilesOf` hides the set under
  `profile_registry_<ownerId>` and shows that account's own - its hidden set if this browser
  has one, otherwise a single empty placeholder (`awaitingAccount`) that first contact drops
  once the account's profiles are in. Only the registry moves; profile data keys are unique.
  Merging the leftovers of whoever signed out last is what sent one person's links into
  another's account on a shared browser. `push`, `pull` and `mergeWithAccount` each refuse a
  visible set another account owns, and `pull` refuses one nobody owns yet, since it replaces
  local data. The swap runs under a cross-page lock from a registry re-read from storage, and
  every open page reloads when the visible set changes owner (`main.ts`) - a page acting on
  the registry it loaded at startup would merge the old set into the new account.
  While signed out with an owned set, the workspace head shows "Signed out of {username}"
  with a log-in button; a browser whose links belong to no account never shows it.
- **Synchronisation can be switched off per browser while staying signed in** (`syncEnabled`,
  a device preference, on by default; #80). For `SyncCoordinator` off is the same as no session
  (`followSessionAndSwitch`): no push, no pull, no refresh channel. The session stays, so premium
  still applies - signing in for premium's limits alone is the case it exists for. **The choice
  is asked in every sign-in dialog, before the tokens are stored** (`ui/partials/signInFields.ts`),
  because storing them starts first contact, which uploads this browser's links; unticked, the
  device name is greyed out. In the account menu the status row is the checkbox, greyed out
  while a synchronisation runs. On again is signing back in: the baseline was kept, so what
  changed meanwhile - deletions included - is pushed, then pulled. Every open page follows the
  switch, since `DevicePreferencesRepository` adopts other pages' writes.
  It is also the first checkbox of Settings → Sync & privacy (a device toggle in
  `SettingsViewModel`, routed to the device preferences rather than the profile).
- **Each log can be left out on its own** (`syncClosedTabs`, `syncBrowsingHistory`, device
  preferences, on by default, published to the coordinator as `logSync$`; #97). Off is offline
  for that log alone: nothing of it is sent, nothing of the account's is merged into or written
  over this device's list (`asTakenIn` reads it as a log the account does not keep), and the
  baseline holds that log where it was at every store (`holdingLogsNotSynced`) - never moving
  on to the account's list, or switching back on would delete what other devices recorded
  meanwhile; never to this device's, or what was recorded meanwhile would never be sent.
  Switching one on schedules a push and pull. `test/backend/sync/logSyncOptOut.test.ts` pins
  all three. In Settings each sits under the profile's recording setting it depends on, greyed
  out and unticked while that log is not recorded or the browser does not synchronise.
- **`persisted$`, not `state$`, is what synchronization listens to.** `state$` is for redrawing
  and is deliberately not fired by `saveQuiet()`; subscribing to it would never synchronize a
  collapsed subgroup.
- **Which profile and which workspace are open is per-device and never synchronized.** The data
  under them is shared; the choice is not.
- **A re-established refresh channel is a reason to pull.** A change notification is sent once
  and never replayed, so whatever the account announced while the socket was down - a backend
  pod replaced during a deploy, a laptop asleep - reached nobody. `RefreshChannel.onReconnected`
  fires on every STOMP session after the first (a deliberate `disconnect()` resets that), and
  `SyncCoordinator` schedules a pull on it. The first connection does not count: signing in
  already pulls.
- **Only a definitive refusal of the refresh token ends the session** - 400, 401 or 403. A 5xx
  or 429 on `/refresh` is the server, not the token, and is reported as offline; clearing on it
  signed out everybody whose access token expired while a deploy was rolling out.
- **Every open page shares one refresh token, and it is single use.** `SessionRepository`
  adopts what other pages store (`chrome.storage.onChanged`), and `BackendApiClient` refreshes
  under a lock all pages share (`utils/exclusiveLock.ts`, the Web Locks API), re-reading the
  stored session first: if the refresh token changed, another page already refreshed and its
  pair is used. Two pages spending the same token used to get the second refused, and that
  page cleared the session for all of them.

### Background service worker (`src/backend/worker/`)

Two kinds of thing live there, and they are not the same kind:

- **Request/response modules** extending `BackgroundWorker`, reached from the page through
  `sendToWorkerThread` and routed by `target` in `background.ts`.
- **Event listeners**, registered at the worker's top level. Registration has to happen
  during the worker's own evaluation - that is what Chrome restarts a stopped worker for.
  Anything registered later only runs while the worker is already awake. There are two:
  - `linkTabGroupCatcher` watches `chrome.tabs.onUpdated` and pulls a tab that navigates to
    a link of a subgroup marked `catchLinksIntoTabGroup` into that subgroup's tab group.
  - `bookmarkCurrentPage` watches `chrome.contextMenus.onClicked` for the two right-click
    entries and opens the bookmarking popup on what was clicked. The entries themselves are
    created in `chrome.runtime.onInstalled` - Chrome stores them and brings them back with
    the worker, so creating them on every wake would fail on the identifier already being
    taken. The keyboard shortcut needs no code: `_execute_action` is the browser's own.

MV3 stops the worker after thirty seconds of quiet, so it holds no state between events:
the catcher re-reads the active profile out of `chrome.storage.local` on every navigation,
through the keys in `datasource/chromeStorage/storageKeys.ts` (shared with the repositories,
which is why the background bundle now has an import of its own - both entry points use that
module, and Rollup gives them a shared chunk).

A subgroup's tab group is found by title within one window and created only when absent
(`worker/module/tabGroups.ts`), so opening a whole subgroup and catching its links one at a
time land in the same group. Grouping calls are queued, because two tabs finishing at once
would otherwise each create a group of the same name.

**A subgroup carries the colour its tab group is painted** (`entity/TabGroupColors.ts`), and
there are exactly nine of them because `chrome.tabGroups.update()` takes a name out of its own
list and refuses everything else. A palette of our own - sixteen swatches, a wheel, a hex box,
as TODOS.md originally asked for - could be shown but never applied, so the picker offers what
the browser will honour and says so. A new subgroup is given a colour nothing else in the
profile is using, at random; once all nine are taken, at random among the least used. Changing
one repaints the group already open, in every window, rather than waiting for it to be made
again.

### Bookmarking the current page (`src/bookmark.html`)

The extension's **action popup** - the bubble the browser draws under the toolbar icon - and a
second entry point of its own. It exists because the two halves of the job live in different
places: only the service worker can see the tab the user is looking at, and only a page can
draw a form. Injecting the form into the visited site is what this avoids. The one thing
ever drawn in a visited site is the "saved" message, below.

- **Three ways in, and only one of them is code here.** The toolbar icon and the keyboard
  shortcut (`_execute_action`, suggested Alt+Shift+D) are opened by the browser itself. The
  right-click entries go through `chrome.action.openPopup()`.
- **The right-click menu is one "Tabilinks" entry with three actions** (#204), for the page or,
  right-clicked on a link, for the link. Only one of the two entries is ever shown, which is what
  keeps Chrome from folding them into a submenu titled with the long store name: three entries
  would be, and Flash save would cost a submenu more.
  - **Flash save**, first, so it is where the pointer lands: kept at once with no question, in
    the open workspace's "Flash save" group, made the first time (`flashSave.ts`; the group is
    found by its name in any language, `flashSaveGroupId`). Its keyboard shortcut
    (`flash-save`, suggested Alt+Shift+F) needs no menu at all. Refused by a limit - a
    workspace with no room for the group says so by name - the popup opens on a notice the
    worker leaves in session storage (`storePendingNotice`): the worker cannot show an alert,
    and a system notification would need a permission more, which disables the extension on
    update until accepted. No workspace at all opens the form, which can make one.
  - **Add bookmark…**: the popup with the form, filled in.
  - **Save to group ▸**: the open workspace's groups and nothing else - a greyed-out heading
    naming the workspace read as a group that could not be chosen, and was removed; a
    group with subgroups is a submenu of its own, its first entry the group's root level. Greyed
    out with no group to offer. Choosing one saves there and then from the worker (`saveInto`,
    through `AppStateRepository` and `BookmarkViewModel.save`, so positions and the links limit
    are the popup's) and puts a tick on the toolbar icon; a save that cannot happen - a full
    workspace, a group deleted since the menu was drawn - falls back to the popup, which can
    say why.
- **"Tabilinks - saved" on the page, for one second** after every save from the worker - Flash
  save, its shortcut, "Save to group" (`worker/module/savedMessage.ts`). `chrome.scripting`
  draws it at the moment of the save; there is no content script, and nothing is read from the
  page. `scripting` carries no warning of its own, so an update adding it disables nothing -
  which `notifications` would, and the system would decide how long it stays. The function runs
  in the page from its source alone, so it may use nothing from its own file. Where a page
  refuses it (the Web Store, a site the user took access away from) the tick on the icon is
  still there, for two seconds. The worker reads the language before saving: one woken by the
  very click or shortcut would otherwise say it, and name the group, in the browser's language.
- **Or Flash save alone, at the menu's root** - the application menu's "Fast link grabbing mode"
  checkbox (`viewModel/fastGrabbingMenuViewModel.ts`), or Settings → UI and behavior → "Browser context
  menu actions", radio buttons, `contextMenuMode` (device preference, "standard" by default,
  "flashSave" for fast-paced link grabbing). Chrome folds an extension's entries into a submenu
  as soon as more than one applies to a click, and no API turns that off, so the only way to
  put an action at the root is to make it the only entry: "Tabilinks: Flash save", same
  identifiers, same handling. The setting's explanation names the Flash save shortcut as Chrome
  has it bound (`readFlashSaveShortcut`). The worker reads the mode with the language and
  rebuilds the menu when the device preferences change.
  Chrome has no "menu is about to show" event, so the menu is rebuilt from storage whenever the
  registry, a profile's data or the device preferences change - but only when the tree
  (`bookmarkMenuTree.ts`, pure) differs from the one last drawn, kept in session storage, or
  every collapsed subgroup would rebuild it. The target travels in the entry's identifier,
  since that is all `onClicked` reports to a worker that may have restarted in between.
- **The shortcut cannot be set from here, only read.** Chrome has no `commands.update`, and the
  suggested key applies to fresh installs only. The user can bind anything - Ctrl+D included,
  which then saves into Tabilinks instead of Chrome's bookmarks - on
  `chrome://extensions/shortcuts`. Settings → UI and behavior shows the current binding
  (`chrome.commands.getAll`, re-read when the page regains focus) with a button to that page,
  and so does a tip (`utils/extensionShortcuts.ts`). A chrome:// page opens only through
  `chrome.tabs.create`, never as a link.
- **Before anything is set up, the toolbar icon welcomes rather than asks** (#172). A fresh
  install opens a new tab (`worker/module/firstRunTab.ts`, `onInstalled` with `install` only), and
  while the active profile has no group - at most the starter workspace (#182) - a popup opened
  from the icon or the shortcut shows `renderWelcome`: "Open Tabilinks", "How it works" (the
  website's tour, per language in `bookmark.welcome.tourPath`) and, when the tab can be kept,
  "Save this page", which goes on to the form. A right-click entry is a deliberate save and skips it.
- **A popup takes no argument**, so the worker leaves the page to bookmark in
  `chrome.storage.session` and the popup takes it (`utils/bookmarkRequest.ts`). Taken, not
  read, and stamped: a request a dismissed popup left behind is never answered later. A popup
  opened from the toolbar icon finds nothing there, which means "the tab I am standing on"
  and is asked for directly. Only http(s) is offered.
- **Why not a window of its own.** It was one, and a window is a browser window: the browser
  furnishes it with a title bar and, since Chrome 138, the new tab page footer. It also had
  to measure and resize itself, since the subgroup dropdown makes the form's height unknowable
  in advance. A popup has none of that furniture and sizes itself to the document - which is
  why the form is rendered inline (`bookmarkForm.ts`) rather than in a `<dialog>`: a modal
  dialog is out of flow, so the document would measure as empty and the bubble collapse.
  The cost, accepted deliberately: a popup closes when it loses focus.
- The popup starts the repositories and nothing else. **It deliberately does not
  synchronise**: it holds no session and lives for seconds. The link it stores moves the
  stored profile on, and the next new tab page to synchronise pushes that difference, exactly
  as it would for anything made offline.
- **`AppStateRepository` adopts writes made in another page** (`chrome.storage.onChanged`),
  which is what a second page made necessary: without it a new tab page that was already open
  neither shows the new link nor keeps it - its next save puts its own older copy back over
  the stored one. A write the repository made itself is deep-equal to what it holds and is
  ignored, which also stops a pull from being pushed straight back.
- **There is always somewhere to put it** (#83). The group dropdown ends with "New group…"
  and the subgroup dropdown with "New subgroup…", each opening a name field; a workspace with
  no group opens on "New group…" (named "Ungrouped" unless changed), and a profile with no
  workspace asks for the workspace's name too. `BookmarkViewModel.saveInto` checks every limit
  before making anything, so a refused save leaves no empty group behind. The side panel's "+"
  uses the same form, so it gets this as well. A group made here is an ordinary group - no
  "ungrouped links" exist in the data model, which keeps the backend and its schema untouched.
- The workspace is a dropdown only when the active profile has more than one, starting on
  the one open on this device; with one it is only named. Choosing a workspace refills the
  groups, and the subgroup dropdown is hidden only while a new group is being named. A link
  takes its `environmentId` from its group in `createLink`, never from the open workspace,
  or a link saved into another workspace would claim the wrong one.

### First start: straight into a workspace (#182; `main.ts`, `ui/partials/workspaceWelcome.ts`)

There is no first-run screen. A profile with no workspace is given one, the **starter**
(`AppStateRepository.addStarterWorkspace`, "My workspace"), and the page opens on it.

- **The starter is example data with nothing in it** (`isStarterWorkspace`): flagged with the
  fingerprint of an empty workspace. Untouched, it is never synchronised, sign-in removes it
  (`removeUntouchedExamples`), and first contact counts a profile holding only a starter as
  empty (`SyncCoordinator.isEmpty`). Without that, every fresh install signing in would give
  the account one more empty workspace, and a fresh install's "Default" profile would be merged
  instead of replaced (`freshInstallSignIn.test.ts`). The first group or a rename makes it the
  user's, and from then on it synchronises. It carries no "only an example" notice.
- **A browser that synchronises waits for its account first** (`environmentToOpen`). Until the
  first synchronisation ends (or 15 s pass) the page says it is loading, and makes the starter
  only if nothing arrived. A profile left with no workspace at all reloads the page.
- **An empty workspace shows a widget where its columns would be**: part of the page, not a
  dialog. It has four flat icon tiles, 96x96 icons (6em) over their labels (`welcomeTiles.ts`):
  - create new group (green);
  - import bookmarks from the browser;
  - log in / set up sync (only while signed out);
  - on the first run only (the untouched starter, `isFirstRun`): import links from a backup
    file, and load the example links - both replace the profile's data, which holds nothing
    but the empty starter then, and reload the page;
  - Cancel (red).
  On the first run it is headed "Welcome to Tabilinks!". It goes away once the workspace has a group. Cancel puts it away for that workspace on this
  browser (`WorkspaceWelcomeRepository`, `workspace_welcome_dismissed`, never synchronised).
- **Deleting the last workspace leads to the page with no workspace** (`workspaceLessPage.ts`),
  not to a new starter: the user asked for it to be empty. `WorkspaceViewModel.deleteWorkspace`
  marks the profile before deleting (`profiles_emptied_by_user`, per device). The page offers:
  - create workspace (green);
  - import links from a backup file;
  - log in / set up sync (only while signed out);
  - Cancel (red), which makes the starter after all.
  The mark is cleared once the profile has a workspace again. Any other empty profile - a
  fresh install, a new profile, one emptied by a pull - gets the starter.
- **"Log in / set up sync" takes two steps** (`signInStepByStep`): first the method, "I have a
  username and password" or "I have a sync code", then that method's form only, with the usual
  device fields. Cancelling the form goes back to the choice, since a wrong guess at the method
  is the likely reason. It is the only way in: the application menu's "Log in", the
  "Signed out of {username}" notice and a limit's notice open it too, and the menu has no
  "Enter sync code" of its own any more.
- **The examples are offered only on the first run** (the welcome widget's "Load example
  links", `WorkspaceWelcomeViewModel.loadExamples`), flagged as example data: never
  synchronised, removed at sign-in while untouched. The screenshot staging builds them with
  `buildExampleProfileData` and stores them (`stage.ts`).
- **Bookmark import** (`viewModel/bookmarkImport.ts`, pure): every folder directly inside a
  browser root (Bookmarks bar, Other, Mobile; Firefox's toolbar, menu, unfiled) is offered as a
  group, plus each root's loose bookmarks under the root's name. All folders start ticked
  (`BookmarkImportDialog`). A folder's bookmarks become the group's links and its subfolders
  become subgroups. Anything deeper is flattened into that subgroup. Addresses go through the
  add-link dialog's rules, so no `javascript:` bookmarklet is imported. Titles are cut to the
  account's limits, and `dateAdded` becomes `createdAt`. The ticked set is checked whole
  against the limits (`refusalOfImport`). Import stays disabled while it would not fit, and
  `importGroups` makes everything in one save.
- **`bookmarks` is an optional permission**, requested on the click
  (`utils/browserBookmarks.ts`). Nothing may be awaited before `chrome.permissions.request`,
  because it needs the click that asked for it. Required, it would disable the extension on
  update until accepted.

### Groups on every workspace (#229; `repository/groupMirroring.ts`)

"Show on all workspaces", a checkbox in a group's menu. **A mirrored group is a set of copies,
one per workspace, sharing `Group.mirrorId`** - not one group drawn in several places. Each copy
is an ordinary group with identifiers of its own, so its place among the columns and its size
(per device, keyed by its id) belong to its workspace, and everything else that walks a
workspace's groups - the popup, the right-click menu, Favorites - sees it without knowing.

- **One function keeps them alike**: `reconcileMirrors`, run in `AppStateRepository.save()`
  against the last published state. The copy whose content changed is followed (the open
  workspace's when several did); a set that already agrees is untouched, so a second pass
  changes nothing. Items are paired by address / subgroup name, then by order, so an edit
  reaches the other copies as updates under their own identifiers, not as delete-and-create.
  Kept alike: the group's name and description, subgroups (name, description, colour, tab
  catching, `defaultCollapsed`), links (title, address, favorite), and their order. Not
  `collapsed` - that is how a workspace is being looked at, saved quietly anyway.
- **Pulled data is never reconciled**: it is stored by `saveProfileData` and adopted, never
  through `save()`, so the rule that nothing is transformed on the way in holds.
- **Ticking it** asks first when other workspaces hold a group of the same name (case and spaces
  aside): their content is merged in (the #228 merge) and each becomes its workspace's copy,
  keeping its place. Every other workspace gets a copy at the end, and so does a workspace
  added later (`addWorkspace`). Limits are checked on the whole result, every workspace.
- **Unticking keeps every copy**, only stops keeping them alike. **Deleting removes one copy**,
  this workspace's. A mirrored group cannot be moved or copied to another workspace (greyed out).
- **A mirrored group wears the accent colour** on its head line and resize corner
  (`cls-group-mirrored`); unmirrored, the text colour again.
- `mirrorId` rides on every group upsert, `null` included, like `favorite` on links. Known gap:
  a link added to one copy reaches the others without the per-workspace link limit being asked.

### Favorites (#183; `viewModel/favorites.ts`, `ui/partials/favoriteControls.ts`)

A link can be marked a favorite. **Off by default** (`enableFavorites`, a profile setting in
Settings → Functions, beside drag and drop and hide tips). While off, nothing of it shows, and
links keep their marks for when it is turned back on.

- **The mark is the link's own** (`Link.favorite`, only `true` stored), synchronised. It is
  threaded through the usual five places, the backend (`link.favorite`) and the migration
  (V19) included. **Every link upsert carries it**, as `false` when the link is not a
  favorite: the backend reads an absent value as false, so a rename sent without it would
  unfavorite the link everywhere. `enableFavorites` rides on the profile upsert like `hideTips`.
- **The circle at the end of every link** (`favoriteToggle`): empty with a rim (white on dark,
  grey on light), golden when marked, slightly recoloured and scaled under the pointer. It is
  always built, and the stylesheet shows it only under `data-favorites="on"` on the root
  (`followFavoritesSwitch`), so switching the setting redraws nothing. A click on it never
  opens the link, and nor does a near miss: the circle sits in a slot wider than itself
  (`cls-favorite-slot`, the row's full height) that swallows clicks, since the rest of the row
  opens the link and a hurried click beside the circle used to leave the page.
- **Other ways to mark a link**: the link's context menu ("Add to favorites" / "Remove from
  favorites"), and the "Favorite" checkbox of every dialog that makes a link (`favoriteField`,
  read each time the dialog is built; the bookmarking form too).
- **Closed tabs, history, open tabs and search suggestions have the circle too**
  (`addressFavoriteToggle`). A favorite has to be a link first: when the open workspace keeps
  a link under that address (trailing slash aside), that link is marked. Otherwise the
  save-as-link form opens with "Favorite" ticked. A link suggestion marks the link itself.
- **The side panel's fourth card, Favorites** (`favoritesCard.ts`, `FavoritesViewModel`):
  the open workspace's favorites in the order the page draws them (`favoritesOfWorkspace`). A
  link dragged onto it becomes a favorite and stays in its group. Its switcher button is
  hidden while favorites are off, and a remembered Favorites card then shows Closed instead.
- **The toolbar popup lists them under its form** (`popupFavorites.ts`), and under the
  "nothing to bookmark" notice too. A row opens in a new tab and closes the popup.

### The strip at the bottom of the new tab page is not ours

Chrome 138 added a **footer to the new tab page** which names the extension that overrode it,
next to a "Customize Chrome" button; Brave inherits it and says "Personalize Brave". It is
browser UI drawn below the page's web contents - it has its own scrollbar, which is what makes
it look like a second document - and no manifest key or API removes it from the extension's
side. A user hides it by right-clicking it ("Hide footer on New Tab page") or through Customize
Chrome; a fleet does it with the `NTPFooterExtensionAttributionEnabled` policy.

It appears only on the new tab page, never in the bookmarking window. Anything that looks like
it there is the tab behind that window. Do not go looking for it in this codebase.

### Recently closed tabs (`repository/ClosedTabsRepository.ts`, `worker/module/closedTabsRecorder.ts`)

A rail down the left-hand edge of the new tab page, always present, showing the favicons of
what was closed - and widening into the full list when the pointer reaches it. No click is
needed to look, which is the point: the question it answers is asked in passing.

**It is a column of the page's grid** (`html > body` in main.css), not something laid over the
page. Widening narrows the link columns instead of covering them - a floating panel is one you
cannot drag a link underneath, and one anchored to the top of the window covers the header's
own buttons.

**It has three cards, one shown at a time**: the browsing history (see below), the tabs open in this browser
(`viewModel/openTabsViewModel.ts`) and the recently closed ones, chosen with a switcher under
the head and remembered per device (`sidePanelCard`, closed by default). Which list, notice and
Clear button show is the stylesheet's, keyed off `data-card` on the panel, so the folded rail
shows the chosen card's favicons alone. **The open tabs are this browser's only and are never
stored or synchronised** - read from `chrome.tabs` on load and again, debounced, on every tab
event; other devices' open tabs were considered and dropped as too much for what they show.
Listed as the tab strip has them, window by window, this window first, with a heading per
window only when there is more than one. A click switches to the tab, the "x" closes it.

**Opening is decided from the pointer's position, not by `:hover`.** Hover gives up the moment
the pointer crosses onto the scrollbar or the gap beside it, which is exactly where somebody
reaching for the list is about to be. The rule is: at or left of the panel's right edge, *and*
between its top and bottom. It cannot flap, because the edge moves with the panel - closing
puts the edge to the left of the pointer, which is not a reason to open again. The vertical
half is not decoration: the rail is a grid column starting below the header, so "far enough
left" alone is also true of the header's buttons in that corner. (The panel stood on the right
until it was moved; the numbers in its pointer tests still count from the far side -
`mirrored` in `closedTabsPanel.test.ts`.)

**Opening waits; closing does not.** The pointer has to rest in that zone before the panel
widens, because a pointer on its way to the header's corner crosses the rail. How long is a device preference (`closedTabsOpenDelay`, 0-1500 ms, 300 by default, a slider
in "UI and behavior"), read each time the pointer arrives so a change needs no reload.
Leaving the page counts as a position too (a `mouseout` with no `relatedTarget`, clamped into
the viewport): in a maximised window the screen's last pixels are the window frame, and a
pointer flung at that edge sent its last mousemove from beside the rail and never reached it. The wait is started once and not restarted by movement within
the rail - a pointer that has stopped sends no more events, so the timer finishes the job.

**Opening never moves the list** (#137). What stands above it - the head's title and buttons,
the card switcher, the search field - and the headings in it (a window's name, a history day)
are laid out while folded too, only `visibility: hidden`,
under the same per-card rules as open; the mark is centred over that space, reaching down to
the switcher or the search field by anchor positioning (`--closed-tabs-held`). Hidden with `display`,
they pushed the list down as the panel widened, and the row the pointer was reaching for slid
away from under it (`test/ui/styles/sidePanelHead.test.ts`).

**Closing can be made to take a click, and that outranks the pointer** (`closeSidePanelOnClick`,
a device preference, off by default; Settings → UI and behavior). On, the panel the pointer
opened is pinned: it stays open when the pointer moves off, until its "x" is pressed, something
outside it is clicked, or a row is opened - opening one is the end of the errand, while deleting
or saving one is working through the list and leaves it alone. Read each time the panel opens.
There used to be a button in the header that pinned it; the setting replaced it.

**"Keep open" outranks both** (#98): a checkbox in the panel's head, and the same setting in
Settings → UI and behavior (`keepSidePanelOpen`, a device preference - it is a matter of screen
width). **On by default** (#178), read as on unless storage says `false`, so only unticking it
turns it off; the screenshot scenes stage it off unless a scene asks. Ticked, the panel is open on every new tab and nothing folds it - not the pointer, a
click elsewhere or opening a row. Its own "x" still closes it, and that unticks it.
Unticked from inside the panel, it is handed back to the pointer where it stands. Settings
draws it as an ordinary checkbox: `SettingsViewModel` routes a `DeviceToggleKey` to the
device preferences instead of the profile, so it is never pushed.

- **`chrome.tabs.onRemoved` does not say what was closed** - it carries a tab id, and the tab
  is already gone from the API. So the worker keeps a mirror of the open tabs in
  `chrome.storage.session` (updated on every `onUpdated`) and reads the closure out of it.
  Session storage, not memory: MV3 stops the worker after thirty seconds, and a mirror held in
  memory would forget every tab open longer than that - which is all the interesting ones.
- **They live under a key of their own** (`closed_tabs_<profileId>`), never inside `AppState`.
  The worker writes them, and a worker that had to read-modify-write the whole profile record
  would put back a copy that predates whatever the page saved a moment ago. A key the worker
  owns alone can lose a closed tab at worst; the other arrangement can lose a link.
- **Capped at 500 per profile** (the fair use limit, `FAIR_USE_LIMITS.CLOSED_TAB_HISTORY`; it was 50), deduplicated by address - the same page closed twice is one
  entry moved to the top. Both matter because every entry is pushed to the account: an
  uncapped list would be a browsing history in somebody else's database, growing for ever.
- The page hears about the worker's writes through `chrome.storage.onChanged`, which is what
  makes the panel fill as tabs are closed in other windows.
- A row is marked as already kept by comparing addresses the way `linkTabGroupCatcher` does,
  and names the device that closed it only when that was not this one.
- **The whole row reopens the tab**, not only its text. Folded, the rail draws nothing but the
  favicons, so a row that answered only to its text was a column of icons that did nothing.
  The text stays a button for the keyboard; the "+" and "x" are excluded.
- **A row opens in this tab; its last button, "⇉", opens a new one** - closed tabs and history
  alike (`utils/pageOpener.ts`, injected into both view models). This tab, because that is
  what a link on the page does. Last, chosen while the panel stood on the right and widened
  leftwards, leaving the pointer at a row's right-hand end; on the left it leaves it on the favicon. Open tabs rows only switch to the tab.
- Saving one as a link reuses `BookmarkForm` in a dialog rather than asking the same question
  a second way.
- **Only synchronised with an account that keeps them.** A snapshot naming no `closedTabs`
  collection at all is not an account with none - it is a backend that has never heard of
  them, and `MappedSnapshot.closedTabsSupported` is the difference. It matters far beyond this
  feature: an operation naming a record kind the server has no vocabulary for cannot be refused
  one at a time, it fails to deserialise and takes the whole request with it. A device sending
  them to an older account had *every* push rejected - links and groups included - and retried
  for ever; with a second browser connected, each rejected push still drew a change
  notification and the two spent the day answering each other. Told nothing about closed tabs,
  a pull also leaves this device's own list alone rather than writing the nothing it was told
  over it.
- **Synchronised, and the first thing that reaches the change set from outside `ProfileData`.**
  `SyncBaseline` and `MappedSnapshot` carry a `closedTabsByProfileId` beside the data, and
  `ChangeSetBuilder.build()` takes it as a fourth argument. A profile being dropped emits no
  closed-tab deletions - the account cascades them, exactly as it does that profile's links.
- **First contact joins the two lists rather than letting one win.** Both are logs of things
  that really happened on machines that have never met, so neither can be discarded; the same
  address closed on both survives once, at the later time. Everywhere else the account wins,
  and that difference is the difference between data and a log.
- **What is pulled is stored exactly as the account holds it.** Nothing is trimmed on the way
  in - not a cap, not a duplicate address, not a clock that reads wrong - because anything this
  device drops is a difference the next change set reports, and reports again on every
  synchronisation, while every report draws a change notification that sets the other connected
  device reporting too. The list is kept in bounds where it is written to (`recordClosedTab`)
  and made readable where it is drawn (`ClosedTabsViewModel.readable`).
- **Titles are cut to 200 characters and over-long addresses are never recorded.** `@Size` is
  validated over the whole push, so one long title is not a rejected row but a 400 for the
  entire batch - and Chrome page titles pass 200 characters daily.
- `closedAt` crosses the wire as an ISO instant, never as epoch milliseconds: the backend reads
  a bare number as epoch *seconds*, which files a tab in the year 58664, silently.
- Nothing schedules a push when a tab closes. Closed tabs ride along with the next
  synchronisation something else causes - which on a new tab page is immediate anyway - so
  closing tabs does not make every other signed-in device re-fetch the account.
- **Recording is a profile setting, `recordClosedTabs`, on by default** (Settings → Sync & privacy).
  Off, the worker records nothing and empties its mirror of open tabs - read from storage on
  every event - and the panel stays, showing a centred notice with a way to Settings → Sync & privacy.
  Turning it off asks first and deletes the list (`SettingsViewModel.toggle`). Another device
  may still push a tab recorded before it heard; the pull stores it as the account holds it,
  and `SyncCoordinator.emptyClosedTabsNotRecorded` deletes it as a write before the next
  change set, so the deletion is pushed and the two settle (`syncSettles.test.ts`).

### Browsing history (`repository/VisitsRepository.ts`, `worker/module/historyRecorder.ts`)

The third card of the side panel (`ui/partials/historyCard.ts`): the pages visited, grouped by
day. **Built on the closed tabs' rules throughout** - a log under a key of its own
(`visits_<profileId>`) that the worker writes and the page reads, a rolling cap from the plan
(`browsingHistory`: 50 free, 1000 premium), stored exactly as the account holds it, joined at
first contact (`mergeVisits`), sent only to an account whose snapshot names a `visits`
collection (`visitsSupported` - the same whole-batch hazard), and emptied as a write before a
push when the profile does not record it (`emptyHistoryNotRecorded`).

- **Off by default** (`recordBrowsingHistory`, Settings → Sync & privacy) - unlike closed tabs, this is
  new behaviour, and nothing about where somebody has been leaves the browser until they ask.
  Off, nothing is recorded, not even locally; the card shows a centred notice with a way to
  Settings → Sync & privacy; turning it off asks first and deletes the history here and on the account.
- **One entry per page per local day.** The same address again that day moves the entry (same
  id, so the account gets an update, not a row more); tomorrow it is a new one. Reloads and
  in-page navigation would otherwise spend the free plan's fifty in minutes.
- **Recorded once a page has finished loading** (`status === "complete"`) and refreshed by later
  reports from that tab - the title arriving, a favicon, an in-page address change. A visit
  refreshed within a minute with nothing changed is not written again. Writes are queued: a
  burst of navigations reaches the worker at once.
- **Each day folds under its heading** (#93): the newest open, earlier days folded, and a day
  folded or opened by hand stays so across redraws while the page is open - keyed by its local
  date (`VisitDayDTO.key`), never its label, which turns from "Today" to "Yesterday" at
  midnight. Not stored: it is not worth a preference.
- **One search field serves the closed tabs and the history** (#92), under the card switcher,
  shown only on those two cards and only while the panel is open. It keeps what was typed when
  the card changes - not found among the closed tabs, the next place to look is the history.
  Every word has to match the title or the address, in any order, ignoring case and accents
  (`utils/textSearch.ts`); the view models filter (`setQuery`), and while a search is typed
  every history day is open. Open tabs are not searched.
- **No `history` permission.** Chrome's own history is never read; nothing from before
  recording was turned on is collected, and incognito is not seen.

### Usage statistics and the ad slot (`backend/stats/`, `ui/partials/adsBar.ts`)

- **New tabs are counted anonymously, in daily totals** - a number per local date, never a user,
  an installation id or an address - and sent to `POST /api/v1/stats/new-tabs` with no
  credentials. It has to be disclosed in the store listing and the privacy policy.
- **Counted in the service worker** (`usageStatsWorker`), behind a queue. Two new tab pages
  counting for themselves would each read, add one and write back, losing a count, and could
  both send the same counts.
- **Stored until reported**, by the day they happened. A browser closed early loses nothing: the
  next session's first tab sends it. MV3 has no dependable "browser is closing" moment, so
  nothing tries to use one.
- **The server sets the interval** (`nextReportAfterSeconds`); 15 minutes is the default for a
  device that has not heard it yet. A failed report waits out the interval like a success does,
  or an offline browser would retry on every tab.
- **The ad slot is an iframe of `tabilinks.app/slot/workspace-footer.html`**, so what it shows
  changes without a release and no remote code runs in the extension. It stays hidden until
  the page posts `tabilinks-ad-slot-ready` from the website's origin - `load` also fires for the
  browser's own offline error page.
- **The slot page is told this page's look** (#180): `?theme=light|dark` - the theme in force,
  "follow the system" resolved - and `?accent=` (six hex digits, `ACCENT_SWATCHES`) beside
  `?lang=`, so it draws in the same colours (`followSlotLook`). A change reloads it, hidden until
  it says it has drawn again; nothing reloads when nothing changed.
- **The slot is only as wide as the banner** (728px plus its lining, `--ads-slot-width` in
  `_adsBar.css`; #202), centred, and narrower only when the window is. Fixed rather than fitted
  to its content, so it holds its place before the page in it has drawn.
- **A premium account has no slot at all** - no frame, no reserved space.
  `AccountStandingRepository` reads `premium` from `GET /api/v1/users/me`; the server decides,
  the extension never derives it. It is remembered per account and published before the page
  draws, so no ad flashes on a premium user's tab, and asked again only after 30 minutes or
  after "Upgrade to premium" was clicked. Offline keeps the last answer; signed out, or another
  account, is not premium until asked.
- **Premium is re-checked on a timer and is not trusted while the check looks blocked**
  (`AccountStandingRepository`). The standing lives in `chrome.storage.local`, where the console
  can write `premium: true`; with synchronisation off nothing else would ever correct it. So an
  open page polls every 5 minutes and asks when the answer is 30 minutes old - or dated in the
  future, which no real answer is. A browser that is plainly offline keeps premium however long
  it is away. When the account does not answer and premium is unconfirmed for a day,
  `ReachabilityProbe` asks (no-cors, nothing sent) whether the API host or the website answer -
  if they do, the standing endpoint is being blocked and premium is read as free; if only the
  rest of the internet does (gstatic, 1.1.1.1), it gets a week, since that is also what our
  outage looks like. Nothing is removed by it - only growth is refused - and the next real
  answer restores it. A modified, unpacked build defeats all of this; that is accepted.

### The search bar searches the profile first (`ui/partials/searchBar.ts`, `viewModel/searchSuggestions.ts`)

Typing pauses for `SUGGEST_DELAY` (250 ms) and a list opens under the bar (#85): the loaded
profile's links - every workspace, never another profile's - then this browser's open tabs, the
closed tabs and the browsing history, and "search the web" last, always. Ranking and the order
of kinds are `gatherSuggestions`, pure: an address is offered once, as the first kind that has
it; a title starting with the query beats one only containing its words, which beats a match
on the address or on where a link is kept ("Work › Music" finds the Music group's links). At
most `MAX_SUGGESTIONS` (8) before the web. The first entry is highlighted and is what Enter
opens; Enter pressed before the pause searches there and then, so it never opens the answer
to a shorter query. A link, a closed tab or a visit replaces this page, as a link clicked on it
does; an open tab is switched to; the web is searched with the chosen engine. The list is
translucent with a backdrop blur.

**The bar keeps between 16em and 48em** (#198; `div.search-bar-wrapper`), and drops to a line
of its own in the workspace head rather than going narrower. The head is fitted to the window
beside the folded rail, and beside the open panel whenever the panel is open - kept open
(`closed-tabs--kept-open`) or opened by the pointer (`closed-tabs--open`), so the bar squeezes
as the panel widens: fitted beside the rail, it ran up to 300px past the window's edge
(`test/ui/styles/searchBarLimits.test.ts`).

### Tips on the workspace background (`ui/tips/`)

A card at the bottom of the workspace plane, drawn by `TipsBar` into the `<workspace-plane>`
element itself. Inside the scrolling area rather than in the page footer, which is pinned: the
tips belong to the columns screen and move with it, and a line of advice that is always on
screen stops reading as advice and starts reading as furniture. `margin-top: auto` in a plane
that stretches to the height of the scrolling area is what puts it at the foot of the empty
space when there is little to show, and below the columns when there is a lot.

- The tips are **JSON, not code** (`ui/tips/tips.json`), one entry per tip with a sentence per
  language, so adding one is adding an entry and a translator can be handed a file. It is
  imported rather than fetched, so a malformed entry is a build error rather than an empty
  strip on somebody's new tab page. Which language is read comes from `i18n`, not from the
  browser: a reader who chose English on a Slovak browser would otherwise have the whole
  interface in English and the tip at the bottom of it in Slovak.
- An optional `button` on a tip, per language, renames that button for a tip whose link does
  something rather than explains - the Ctrl+D tip opens `chrome://extensions/shortcuts`.
- An optional `url` on a tip draws a "tell me more" button, and is **per language like the
  sentence is**: the tutorial it points at is a page on the website, and that page has a
  language of its own. It falls back to English when a language has no tutorial yet, because
  an untranslated write-up still beats no button. A path is resolved against the website
  (`buildWebsiteUrl`), so the tutorials can move without every tip being rewritten; anything
  with a scheme is taken as it stands.
- A tip is chosen **at random on every page load**, and the arrows step through the rest. The
  position is deliberately not stored: remembering it would mean the same tip every morning,
  and it would make pressing an arrow a write to the profile and so a push to the account.
- **Dismissing is a profile setting** (`hideTips`), not a device one, so it follows the user
  and Settings is the way back - which is what the confirmation says. It is named for hiding
  rather than for showing because a new setting defaults to off, and off has to mean the
  behaviour a profile had before the setting existed.
- **"I know" dismisses one tip**, for good and on every device: its `id` goes into the
  profile's `dismissedTips`, and the view model steps over it. A tip's `id` is therefore a
  stored, synchronised identifier - never rename one, and keep it within `MAX_TIP_ID_LENGTH`.
  The list is pruned (unknown ids, `MAX_DISMISSED_TIPS`) only where "I know" writes it; a pull
  stores it exactly as the account holds it. There is no way back from Settings yet.
- **While a link or a group is being dragged the same bar is the trash.** Turning red under something
  that was already there is what says "this is dangerous now", and a colour cannot transition
  between two elements - so it is one bar with two faces, both built at render, and the
  stylesheet shows one. Which one is keyed off `data-dnd-kind` on the root element, so nothing
  here listens for a drag. It takes a link, not confirmed - exactly as the delete button on a
  link is not - and a group (#231), confirmed first in the group menu's own words, since a
  group carries its subgroups and links. A subgroup is refused.
- **The bar is drawn for the trash even when tips are hidden**, which is why `hidden` sits on
  the tip face and not on the bar. Keyed on the tip being there, the trash would quietly not
  exist for everyone who has ever pressed "hide tips".
- It is `position: sticky` for as long as the link is in the air. `main` is the scroll
  container and the bar sits under the columns, so with more links than fit down the screen
  the trash would be below the fold - and a bin you have to go and find while carrying
  something is a bin nobody uses.

### Dragging (`ui/dragAndDrop/dragAndDrop.ts`)

HTML5 drag and drop, not pointer arithmetic: the browser already knows how to carry something
under the cursor, draw it while it travels, and tell when a drag was abandoned.

- **Everything is registered, and the setting is read when the drag begins.** Attaching and
  removing listeners as `enableDragAndDrop` changes would mean every component hearing about
  the change and finding its own elements again; refusing a `dragstart` is one comparison in
  one place, and turning the setting on takes effect without anything being rebuilt.
- What is dragged is *named* - `dataTransfer` carries a kind and an identifier - because the
  data a drag carries cannot be read during `dragover`, where every "may this be dropped here"
  decision has to be made. The module keeps the answer.
- **The innermost thing claims the drag, and the innermost target claims the hover.** A link
  sits inside a group and both can be dragged; `dragstart` bubbles, so without
  `stopPropagation` the group's handler ran after the link's and overwrote what was being
  carried - every link drag became a group drag. `dragover` on a reorder target stops for the
  same reason: otherwise a link, its subgroup and its group all light up at once.
- A drop onto a thing means "where this one is": its group, its subgroup, and its place. That
  is how a link crosses into a subgroup or another group without any of it being said
  separately. A drop onto a container - a subgroup's heading, a group's body - means "in here,
  at the end". **The innermost container claims the drop**, or a link dropped on a subgroup's
  heading reaches the group behind it and the outer handler, running last, wins. The heads -
  `link-group-head`, `link-subgroup-head` - are targets in their own right as well: a drop
  there does bubble out to the group or subgroup, but the head is what somebody aims at when
  they mean "this one", and a target that is the thing being aimed at can highlight itself and
  cannot be broken by anything inside it stopping an event on its way out.
- **Nothing inside a draggable element may drag itself.** An anchor drags a URL and an image
  drags a picture, both by default, and one inside a draggable element takes the gesture over -
  a link could only be picked up by the strip its own name and icon did not cover.
  `makeDraggable` clears it on what is there, and elements drawn later say so where they are
  created. The text is `user-select: none` for the same class of reason: a press on selectable
  text starts a selection instead of a drag.
- **The "it goes here" line is a positioned pseudo-element, not an inset shadow.** An inset
  shadow is painted with the element's own background, which is to say underneath everything
  inside it - and what is inside a link is a favicon and a title sitting exactly where the line
  belongs. It straddles the boundary rather than sitting inside the element, because what it
  marks is the seam between two things and not the edge of one.
- **A drop needs `dragenter` and `dragover` both cancelled.** Chrome forgives a missing
  `dragenter` until the drag enters a child the target did not know about, where the
  uncancelled default decides and the drop is refused over that child alone.
- **While a drag is in flight, the insides of a target stop being hit-testable**
  (`html.dnd-active` puts `pointer-events: none` on the children of the heads and of a link).
  This is the answer to "it drops here but not two pixels over": a heading, a description, a
  favicon are all things the pointer can land on, so crossing onto one fires `dragleave` on the
  target beneath and `dragenter` on something that is not a target at all. Out of the pointer's
  way, a head is one target from edge to edge. Only during a drag - the rest of the time those
  are things people click.
- **Space between things is made with `gap` or padding, not with margins on the children** -
  in the heads at least, where things are dropped. A margin belongs to no element: hit-testing
  in that strip finds whatever is behind it, and where a child's margin collapses out of a
  padding-less parent the strip is outside that parent altogether, so there is nothing under
  the cursor for a drop to bubble out of. A gap is inside the box that declares it, so every
  pixel between a heading and its description belongs to the head.
- **A closed tab, or an open one, can be dragged out of the panel and dropped as a new link**
  (drag kind `panelTab`). It is the one payload that is not already somewhere, so it carries its address and title rather than only
  an identifier: what it makes on the other side is a new link, and nothing in the workspace
  can look a closed tab up - nor should have to reach into the panel to do it. The tab stays in
  the panel afterwards and is marked as kept; it is a record of something that happened, and it
  happened whether or not the page has since been saved.
- **The grab cursor goes only where a click does nothing else.** A link opens and a subgroup's
  heading folds when clicked, so both keep the pointer although they can be dragged, and so does
  a closed tab's row; only a group's heading is grabbed. A cursor that says "grab" over a
  link reads as "this does not open" (`test/ui/styles/dragCursor.test.ts`).
- **Links, subgroups and groups can all be dragged.** A subgroup shares its sequence with the
  group's root-level links, so it can be dropped beside one of them; its own links travel with
  it, because a link names the group it is in as well as the subgroup, and one left behind
  would claim a group that no longer holds its subgroup and be drawn by neither.
- **A group's bottom-right corner resizes it** (#173; `ui/partials/groupResize.ts`), width and
  height - always drawn, faint until pointed at - with pointer events rather than HTML5 drag: the group itself is draggable, so it is
  made undraggable while the corner is held, or the browser would carry the column off. Sizes
  are in em, so the size slider still scales them, and **per device** (`GroupSizeRepository`,
  key `group_sizes`, read before the page draws) - a width chosen on a desktop would squeeze a
  laptop. A resized group loses the automatic 25em cap and scrolls its body when it is shorter
  than its links; a group never resized keeps the automatic width. Double-clicking the corner,
  or "Reset size" in the group menu (greyed out until there is a size), goes back to automatic.
- Which half of the element decides before or after: **vertically for a link, horizontally for
  a group**, because groups are columns.
- **The index a drop names counts the sequence as the user sees it**, which still contains the
  thing being dragged. `moveLinkTo` and `moveGroupTo` take one off when the item is moving
  down its own sequence - without that, dropping a link one place to the right moves it two.
  Both renumber from zero rather than nudging, because stored positions are not guaranteed to
  be a clean 0..n-1.

### Languages (`src/i18n/`)

Every sentence the interface says is JSON, one folder per language and one file per screen:
`locales/en/group.json`, `locales/sk/group.json`. The file's name is the first segment of
every key it holds, so `t("subgroup.menu.addLink")` says where its wording lives. What several
screens say in the same words goes to the file named after the thing rather than into each of
them - `common` for the buttons every dialog has, `dialogs` for the input dialog and its
validation, `errors` for the account, `dates` for anything about time.

- **Imported, not fetched**, like the tips already were. A malformed file is a build error
  rather than an empty page, both languages are in the bundle, and - the reason that matters -
  `t()` answers synchronously. Rendering here is not asynchronous; a translator that had to be
  awaited would mean either a page drawn in keys and corrected afterwards, or every render
  turning into a promise.
- **The language is settled before anything is drawn**, in `applyLocale()` beside
  `applyScale()`, from the device preferences both entry points already await. Every string is
  read once, as its element is built.
- **Plurals go through `Intl.PluralRules`**, never `count === 1`: that comparison is an English
  rule wearing the clothes of a universal one. English needs "an hour ago" where it would
  otherwise say "1 hours ago", and Slovak wants a different word for two, three and four than
  for five. A plural entry is an object carrying `other` and whichever other categories the
  language uses, and `other` is what tells it apart from a branch of the tree.
- **A missing key returns the key**, visible and greppable. It costs one ugly label, never the
  screen it was on, and `test/i18n/catalogue.test.ts` is what notices a gap before a reader
  does - including a translation that drops a `{placeholder}` or invents one.
- **Language and date format are device preferences**, beside the size slider and for the same
  reason (`DevicePreferencesRepository`). A language looks at first like something that follows
  the person; it does not - one person's two browsers are routinely set to two languages. The
  practical half agrees: `ProfileSettings` is booleans on the profile record, and a string there
  would be a backend column, a snapshot field and a merge rule for a choice the account has no
  opinion about.
- **The date format is a separate question from the language**, which is why there are two
  settings. The language picks the words; the format picks the order the parts of a date go in.
  "Local custom" - the default - takes that order from the browser's own region, which is also
  why `currentLocaleTag()` keeps the browser's full tag when its base is the language being
  spoken and drops it when the user has chosen something else.
- **Changing the language reloads the page.** It is the only honest way to redraw an interface
  whose every string was read while it was being built. The settings dialog leaves a note in
  session storage and `main.ts` opens it again, so setting a language and then a date format is
  one journey through the menu.
- **`InputDialog` fields declare the key their value reaches the callback under.** It used to
  be the label, camel-cased - fine with one wording per field, a bug with two: a Slovak dialog
  would hand `addWorkspace` a `nazovPracovnehoPriestoru`. The camel-cased fallback is kept for
  callers with nothing to translate, which is what the tests are.
- **The service worker translates its two right-click entries too**, which costs it a read of
  the device preferences (it inherits nothing) and a rebuild when they change - Chrome keeps a
  context menu entry until it is told otherwise.
- **`public/_locales/` is a second, separate mechanism and that is correct.** It translates
  what our runtime cannot reach: the extension's name and description, the toolbar tooltip, and
  the keyboard shortcut's description on chrome://extensions/shortcuts. Those follow the
  *browser's* language rather than this setting, because that is the only thing Chrome will
  read them by.
- **The automatic device label is deliberately not translated** (`sync/DeviceName.ts`). It is
  an identifier: stored on the account, shown on devices reading in another language, and
  compared as a string against what the worker stamped. Translating it would rename a device
  whenever its owner changed language and make "was this closed elsewhere" answer yes on the
  device it happened on.

### Limits and slots (`entity/PlanLimits.ts`, `sync/SyncSlots.ts`)

The owner's design is `new-tab-links-frontend/.claude/assignments/account-limits-handling.md`.

- **One table of numbers** (`PlanLimits.ts`): free 1 profile, 2 workspaces per profile, 25
  closed tabs, 5 installations; premium (Fair Use) 50 / 50 / 500 / 100; every plan 25 groups per
  workspace, 25 subgroups per group, 500 links per workspace. Names are the backend's `limit`
  values. **The compiled numbers are only the signed-out default** - the account sends its
  effective limits (`GET /users/me/plan-limits`, `planLimits` on the snapshot), published as
  `planLimits$`; the worker reads them from storage (`readStoredPlanLimits`).
  **No compiled number is a ceiling** (#209): the website's admin sets the Fair Use values for
  everybody and raises them per user, so an account can keep more than `PREMIUM_PLAN_LIMITS`
  says. What the panel draws follows `planLimits$`, never below the compiled premium length
  (`closedTabsDrawnAtMost`, `visitsDrawnAtMost`), and wording quotes the account's number.
- **Only growth is refused, nothing is ever deleted, hidden or locked.** Every adding door checks
  (`AppStateRepository.refused` / `roomForLinks`, `ProfileRepository.createProfile`, imports whole).
  A refusal's `kind` decides the notice: `FREE_PLAN` offers the upgrade (or, signed out, log in /
  create an account); `FAIR_USE` links to `/fair-use`. The closed tabs history rolls - a list
  longer than the cap loses one entry per new one, never all at once.
- **Slots decide what synchronises, on this side** (`decideSyncScope`): the account's first N by
  its `createdAt`, ties broken by id as lower-case text (the backend's uuid order; every row of
  one push shares a timestamp), hold slots, what this device brings takes what is left; example data and a
  workspace over a Fair Use cap never synchronise; never half a workspace. Before a push the
  account's lists (`GET /profiles`, `GET /environments`) are read; a 409 re-reads them and
  pushes once more without what lost - no loop.
- **Push and pull are confined to the scope** (`ScopedSync.ts`). The baseline keeps out-of-scope
  items at their last synchronised state. **The pull deletes a local profile or workspace only
  when the baseline says the account held it** (deleted elsewhere) or the server remapped it;
  anything else absent from the snapshot is local only and stays. Records *inside* a
  synchronised workspace are still replaced by the account's copy.
- **Name matching only at first contact** - at sign-in, and in steady state only for what is
  local only for lack of a slot or over a cap (`adoptNameMatches`), so renaming such an item to
  the account's name merges it. Something new that fits a free slot syncs as a new item even
  when it shares a name - it is never swallowed into the existing one. A merge that would
  go over a Fair Use cap keeps that workspace apart, local only (`CappedMerge.ts`, `heldApart$`).
- **Example data** (`ExampleData.ts`): a fingerprint on each example workspace, cleared for good
  by the first save that changes it; never synchronised; removed at sign-in if untouched.
- Deleting here is sent for anything the account accepts a deletion of: any of its profiles, and
  any workspace under a slot-holding profile, slot or not (edits to slot-less ones are refused).
- A refresh answered 409 `DEVICES` (premium ended, installation beyond the free number) ends the
  session with the device-limit dialog and the body's `manageUrl` (`SessionRepository.revoked$`).
- After each cycle the installation reports its inventory (names and counts only) when it changed.

### Dialog constraints (`ui/partials/fieldValidation.ts`)

Every creation and rename goes through `InputDialog`, and each of its fields may declare
constraints - `{ type, required, maxLength, key }` - beside the bare type it used to take. The
dialog will not submit a form that breaks them: the confirming button is disabled, the offending
field is named under itself, and Enter refuses too (a disabled button does not stop a keypress).

**The limits are the backend's, and they are enforced here for a specific reason.** `@Size` is
validated over the whole push request, so one over-long name does not come back as one rejected
operation - it fails the entire batch with a 400, nothing is applied, and it then sits in local
state stopping every other change from reaching the account until somebody finds it. The
numbers live in `SyncContracts` beside the rest of the wire contract: `MAX_NAME_LENGTH` 120,
`MAX_DESCRIPTION_LENGTH` 500, `MAX_TITLE_LENGTH` 200, `MAX_URL_LENGTH` 2048.

A URL field also refuses `javascript:`, `data:`, `vbscript:` and `blob:`. A link is drawn as an
anchor on the new tab page, which is an extension page, so a `javascript:` href clicked there
runs with that page behind it. Any other scheme is allowed, `file:` and `mailto:` included, and
a host is demanded only of http(s).

**What only a server can refuse goes through the dialog's submit check** (`InputDialog`'s fourth
argument, a `SubmitCheck` resolving to a message or null; #82). While it runs the dialog is busy -
no second submit, no Cancel, no Escape. Refused, it stays open with the message under the fields
and everything typed still there, except passwords, which are cleared and focused. The dialog knows
only that an answer can be refused, never what is being checked: the sign-in dialogs pass
`SyncAccountViewModel.logIn` / `connectWithCode`, which return the failure instead of announcing
it, and run `finishSignIn` (device name, or the devices-limit way out) once the dialog has closed.

The view models still refuse invalid input, but only as backstops for callers that are not a
dialog: they log and return rather than telling the user, because the dialog is what tells the
user now.

**No `alert()`, `confirm()` or `prompt()`.** The browser draws those in its own style and
titles them with the extension's address. `ui/partials/confirmations.ts` has the page's own:
`showNotice` for telling, `confirmDestructiveAction` for a yes/no (a dangerous `OptionsMenu`
item goes through it, named by the item's own title), `confirmByTypingPhrase` for the
irreversible, and `InputDialog` for asking for a value. `test/ui/partials/optionsMenu.test.ts`
fails if the menu reaches for `confirm()` again.

### Data Model (`AppStateEntity.ts`)

```
Profile (registry in ProfileRepository, data stored per profile)
└── AppState / ProfileData
    ├── environments: Record<string, Environment>   ← "workspaces"
    ├── groups: Record<string, Group>               ← belong to an Environment
    ├── subgroups: Record<string, Subgroup>         ← belong to a Group, collapsible
    └── links: Record<string, Link>                 ← belong to Group, optionally Subgroup
```

**Not every setting is the profile's.** `DevicePreferencesRepository` holds the ones that
belong to the browser in front of you - the size the interface is drawn at, so far - under a
key of their own, never synchronised and never on the profile record. A 27-inch desktop and a
13-inch laptop want different answers to "how big", and one dictating the other is worse than
neither knowing; it is the same reasoning that keeps the open workspace per-device. The size is
a root font size, because everything here is sized in em, and it is applied before the page
draws anything so that a resized interface does not jump a size once storage answers.

**The theme is one of them too** (`theme`: follow the system, always light, always dark; #88).
Every colour in `__variables.css` is a `light-dark(light, dark)` pair and the root's
`color-scheme` picks one: `light dark` by default, so following the system needs no script, and
`data-theme` on `<html>` (`followTheme`, applied before drawing and on every change from any
page) narrows it. A new colour goes into `__variables.css` as a pair - one written out in a
component stylesheet is a colour only one theme gets.

**The user's own background picture - any account, not only premium - is a fixed layer of its own** (`html.has-custom-background::before`,
z-index -2, fed `--page-background-image` by `pageBackground.ts`), never the root's background
with `background-attachment: fixed`. Chrome cannot composite a fixed background: the picture
behind every hover was repainted, at low quality while the transition ran and full quality when
it ended - a flash at the end of every hover, in either style. **The variable carries a `blob:`
address, never the data URL**: Chromium silently drops a custom property of about 2 MB or more,
and a 4K picture is a 2-4 MB data URL, so large backgrounds were stored and never drawn.
`test/ui/partials/pageBackground.test.ts`.

**The background is chosen from a library** (#127; Settings → Background, a section of tiles).
Sixteen built-in pictures - eight themes, a photo and a drawing each, from Unsplash under its
licence, numbered and never named - plus the user's own, each removable. **The thumbnail ships,
the picture does not**: the 384x216 thumbnails are in `public/backgrounds/NN.webp`, the 3840x2160
pictures on the website under the same name (`buildWebsiteUrl`), downloaded once when chosen.
**Only the picture in use lives in `chrome.storage.local`** (`BACKGROUND_IMAGE_KEY`, so a new tab
draws it at once); the library is IndexedDB (`BackgroundUploadStore`), loaded when Settings
opens. **The manifest asks for `unlimitedStorage`**: a 4K picture is a 2-4 MB data URL,
and `chrome.storage.local`'s 10 MB was shared with the links, the logs and the profiles - with a
full profile the larger pictures could not be stored (Chrome shows no warning for this
permission). A failure says which it was (`BackgroundOutcome`): not downloaded, no room, or not a
picture - they once shared one message, which blamed the connection for a full storage. Removing a built-in picture hides it on this device. A picture in use from before the
library becomes its first upload. **A fresh install starts on picture 02** (#175): the worker's
`onInstalled` (`install` only) stores `background_default_pending` before opening the first tab,
and the page (`applyInstallDefault`, not awaited) downloads it; a failed download retries on the
next tab, and any choice - "none" included - clears the request, re-read after the download.
Updates and older installs are left alone: they cannot tell "chose none" from "never chose". Uploads are kept at 3840px as WebP.

**The page-wide button hover weighs nothing extra**: `button:hover:where(:not(:disabled))`.
A bare `:not(:disabled)` adds a class's worth and beat components' own hovers (`.x:hover`),
painting those buttons grey (`test/ui/styles/buttonHover.test.ts`).

**Text colour may be animated** with the background, and is (`__transitions.css`). It was
forbidden for a while, while the hover flicker was being hunted: a colour transition redraws the
text every frame, and Chrome draws text one way while it keeps being repainted and another once it
settles. The flicker's real causes turned out to be elsewhere - the fixed background picture and
the always-composited overlay - but if text flickers at the end of a hover again, a colour
transition is the first thing to switch off.

**The accent colour is a third** (`accentColor`, device preference, amber by default - the
identity colour since #211, blue before, and a stored blue stays blue; #200):
seven colours chosen as swatches in Settings → UI and behavior, marked as `data-accent` on the
root by `followTheme`. `__variables.css` redefines `--color-theme-accent-background`, its hover
and **its own text colours** under `:root[data-accent="…"]` - amber is light and takes dark
text, every other takes light - and the active buttons' text reads those. None is red, green or
grey, which mean delete, add and inactive here. `test/ui/styles/accentColors.test.ts` measures
every one: 4.5:1 against its text at rest, 3:1 under the pointer, in both themes, and the
swatches (`ACCENT_SWATCHES`) agree with the stylesheet. A new accent is a block there, an id in
`ACCENT_COLORS`, a swatch and a name in both languages.

**Flat or aero is a second, independent choice** (`themeStyle`, device preference, **aero by
default**, flat the opt-out; #107), marked as `data-theme-style` on the root by `followTheme`. **The knobs are at the
top of `__variables.css`** - `--aero-opacity-light`/`-dark` (panels, groups, a hovered
subgroup), `--aero-menu-opacity-light`/`-dark` (menus, search suggestions, dialogs) and
`--aero-blur`. **One knob per scheme, never `light-dark()` around a percentage**: that function
takes colours only, and the invalid value would silently strip every aero surface of its
background. `_aero.css` pairs the finished `color-mix()` colours in `light-dark()` instead, so
they follow the same `color-scheme` switch as every other colour. (A fourth,
`--aero-border-opacity` for the frames, is commented out for now along with the frame rule in
`_aero.css`.) Every aero rule is in `_aero.css` and takes its amounts from those variables
only. **Its selectors start with `:root[data-theme-style="aero"]`, never `html[...]`**: both
pages import it, so Vite makes it a shared chunk that the page links *before* its own
stylesheet - order cannot be relied on, so the aero rules have to outweigh the components'
own selectors rather than follow them. `html[...]` did not, and that is what kept the groups
solid at first. **What holds menus - the header, the groups - is blurred from a
`::before` at z-index -1, never on itself**: `backdrop-filter` makes an element a stacking
context, and a menu inside one could rise no higher than it - under the next column. **Hover may change a tint, never whether something is
blurred**: a blur layer that exists only under the pointer is built and dropped by Chrome on
every hover and flickers - a hovered subgroup is tinted over its group's blur instead.
`test/ui/styles/aeroStyle.test.ts` pins all of that, that flat blurs nothing, and that no
amount is written into the rules. **No rule is written for one theme**: there used to be an
`html.dark` prefix on most of them, a "themed" class older than the light theme, which only
added weight; it is gone, and a colour that differs between themes is a `light-dark()` pair in
`__variables.css`.

A profile also carries **settings** (`entity/ProfileSettings.ts`): what that profile is set to
do, as opposed to what it holds. They live on the profile record rather than in a store of
their own, which is what lets them synchronise with no new entity kind, no snapshot collection
and no merge rules - a settings change is simply a difference in the profile upsert the change
set already sends, and `profiles$` firing is what schedules it. The price, paid knowingly: two
profiles are two sets of preferences. Every setting is a boolean defaulting to off - except
`dismissedTips`, a list defaulting to empty, which `ToggleableSetting` leaves out of the
settings dialog - and is read through `settingsOf()`, never straight off the profile: a
profile stored before a setting existed says nothing about it, and so does an account whose backend does not know it yet, and
both have to read as the default rather than as `undefined` - the two compare differently, and
the difference would be pushed.

**`enableDragAndDrop` and `recordClosedTabs` are the exceptions: they default to on.**
`enableDragAndDrop` was added off, while the dragging did not exist; now dragging is how the page is used and off is the opt-out. Renaming
it to a "disable" setting would have kept the rule at the price of a backend column. What the
flip costs: a profile that never said anything reads as on, while one ever pulled from an
account has the account's value written out and keeps it. A snapshot that omits the field is
mapped to `DEFAULT_PROFILE_SETTINGS`, never to a literal `false`. `recordClosedTabs` defaults
to on for the same reason - recording is what every profile did before it existed - and the
backend reads an absent value as "keep what is stored" (on for a new profile) rather than as
`false`, unlike every other flag there, so an extension too old to send it cannot stop
recording. A new setting still defaults to off.

The backend mirrors this exactly, profiles included. **A new field on an entity has to be
threaded through five places** or it is silently lost: the entity here, `SyncContracts`
(both `SyncOperation` and the snapshot DTO), `ChangeSetBuilder` (or it is never pushed),
`SyncSnapshotMapper` (or every pull wipes it), and the backend itself. A field deliberately
left out of `ChangeSetBuilder` stays device-local and cannot by itself cause a push - the
comparison is on the operation that would be sent, not on the stored record.

All entities use string UUIDs as keys. Links have a `position` field for ordering.

**Root-level links and subgroups of a group share one `position` sequence.** A link that is
not in a subgroup is ordered against that group's subgroups, not only against its sibling
links - which is how the group view model renders them. Anything that inserts into or reorders
that sequence has to count both kinds; counting only links is what let a link step through a
subgroup and land on its position. Links inside a subgroup are their own sequence.
Reordering renumbers the whole scope from index 0 rather than adding one to a position,
because stored data is not guaranteed to be a clean `0..n-1`: subgroups were once created at
position 0 whatever the group already held.
**"Sort links" in a group's menu reorders once** (#184; `AppStateRepository.sortLinksInGroup`,
`repository/linkSorting.ts`): newest or oldest first by `createdAt`, or by name A-Z / Z-A
(title, else address; case, accents and numbers read as a person would). It renumbers
positions and nothing more - no mode is stored, so it synchronises as any drag does and a link
added later goes to the end. Subgroups keep their slots among the group's own links; each
subgroup's links are sorted too.

### UI Component Hierarchy

```
<workspace-plane>         (WorkspaceComponent)
  <link-group>            (GroupComponent)
    <link-container>      (LinkComponent, direct links)
    <link-subgroup>       (SubgroupComponent)
      <link-container>    (LinkComponent, links in subgroup)
```

### Key Constants

Defined in `src/constants.ts`: custom element tag names, action classes and plain class names. The elements themselves are registered in `src/main.ts`, which is the entry point and nothing else.

## Tech Stack

- **TypeScript** 5.9.3 (strict mode), targeting ES2020
- **Vite** 7.3.1 — three entry points: `src/main.ts` (new tab page), `src/bookmark.ts`
  (the bookmarking popup) and `src/backend/worker/background.ts` (service worker)
- **Web Components** — no UI framework; components use native `customElements.define`
- **CSS** — plain CSS with variables in `src/ui/styles/__variables.css`; each component has its own stylesheet
- **`fast-deep-equal`** — sole runtime dependency, used by `ObservableValue`

## Development Rules

### General
- Do not introduce new dependencies unless necessary
- Follow existing project structure
- Keep Chrome Extension Manifest V3 compatibility
- Update this file if new recurring rules or context emerge

### Scope
- Prefer small, incremental changes over large refactors
- Modify only files relevant to the task
- Ask before making significant architectural changes
- For complex tasks, propose step-by-step approach first

### Code Style
- Use TypeScript only (no plain JavaScript)
- Ensure full typing where reasonable
- Prioritize readability and maintainability over brevity
- Avoid overly long functions/classes → split into smaller units when needed
- Use descriptive names (no vague variables like `a`, `b`)
- Add comments/JSDoc for non-obvious logic

### Decision Making
- Follow existing patterns in the codebase
- Prefer simple solutions over complex ones
- Avoid over-engineering

### Output
- Show only relevant code changes (diffs or snippets)
- Do not repeat unchanged code
- Clearly indicate where changes apply

### Workflow
- After completing each set of changes, run `npm run build` to build the extension so I can test it in the browser.

## Agents & Hooks

- **`backend-sync` agent** (`.claude/agents/backend-sync.md`) — for the planned sync backend:
  impact analysis of backend/data-model changes on the extension, and implementing them here.
  Invoke it for anything touching sync, the storage contract, or work that must stay in step
  with the backend repository.
- **`screenshot-maker` agent** (`.claude/agents/screenshot-maker.md`, reachable from other
  repos through `~/.claude/agents/screenshot-maker.md`) — renders screenshots with Playwright,
  writes new scenes, and when the website asks, copies the newest pictures into its
  `public/images/` for its `image-maintainer` to convert. Its map is `screenshots/CATALOGUE.md`.
- **Sibling repositories**, each reached through a **user-level** agent in `~/.claude/agents/`,
  because a project-scoped agent is invisible from another checkout. Each points at that repo's
  own agent file, resolves its own checkout, and never edits this one.

  | Send it to | Agent | Local path |
  |---|---|---|
  | the backend (Spring Boot) | **`backend-developer`** | `/home/kovo/IdeaProjects/new-tab-links-backend` |
  | the website (Angular) | **`frontend-developer`** | `/home/kovo/IdeaProjects/new-tab-links-frontend` |
  | the cluster (GitOps) | **`devops-engineer`** | `/home/kovo/IdeaProjects/kovostack-infra-gitops` |

  This extension has one too — **`extension-developer`** — which is how the other three reach it;
  it points at `backend-sync.md` above and covers the whole repo, not only sync work. The backend
  remote is `git@github.com:Kovospace/new-tab-links-backend.git`.
- **Sibling access is this session's, not the agent's.** A subagent runs inside the session that
  starts it and inherits its permissions; its agent file says where to look, the permissions
  decide whether it may. The gitignored `.claude/settings.local.json` lists all three checkouts
  under `permissions.additionalDirectories`. It is local and so not in a fresh clone: without it
  every read outside this repo is refused (`blockReadsOutsideWorkingDirectories`) and the
  sibling agents cannot see their own repos. Directories are fixed when a session starts - a new
  file takes effect on the next session, or through `/add-dir` in this one.
- **The backend and the website can be changed from here; the cluster cannot.** Only
  `kovostack-infra-gitops` keeps a deny rule (`Edit(//home/kovo/IdeaProjects/kovostack-infra-gitops/**)`),
  because a merge there is a deploy. The backend and frontend used to be denied too, which only
  meant a change spanning two repos had to be written up here and pasted into a second session.
  A deny rule stops Claude's file tools, not a shell command, so it is never to be worked around.
- **Working in a sibling from here, its own rules have to be read by hand.** This session loaded
  this repo's CLAUDE.md, skills and hooks - not the sibling's. Before changing one: read its
  CLAUDE.md, read any skill it names as required (`<repo>/.claude/skills/<name>/SKILL.md`; they
  are not registered here), and follow its git rules, since its `PreToolUse` hooks do not fire
  (`$CLAUDE_PROJECT_DIR` is this repo). The backend, for one, commits only when asked, builds
  with `JAVA_HOME=$HOME/.jdks/openjdk-26.0.2 ./mvnw`, and requires `java-code-standards` and
  `authentication` before security work. Branch it off its own `main`, and keep the branch name
  in step with this repo's when the change spans both.
- **mirrord does not apply here.** The other two repos use it to run a local process inside the
  cluster; this extension runs inside Chrome, which mirrord cannot reach. To develop against real
  data, run the backend under mirrord (`new-tab-links-backend/.mirrord/README.md`) and point this
  extension at `http://localhost:8080`, adding that origin to the manifest's host permissions —
  or call the public API directly, since the deployed backend already allows
  `chrome-extension://*` as a CORS origin.
- **The board's last columns follow the release** (GitHub Project #3). An extension card goes
  to **Merged** when its PR merges, **Deployed** when the version holding it is uploaded for
  store review, **Done** only when that version passed review. A website card goes Merged →
  Done once the site is deployed (Deployed is not used there). The board's "item closed → Done"
  automation fires when a PR's `Closes #N` closes the issue, so after merging an extension PR
  set its card back to Merged by hand. Details in the `release` skill, section 6.
- **Releasing a version** — the `release` skill (`.claude/skills/release/SKILL.md`): what shipped,
  version and zip, the store listing and a `store/release-<version>-store-update.md` tutorial, the
  website's changelog, tips and claims, then asking what else to do.
- **Branch policy** — pushes go to `feature/**` or `bugfix/**` branches only, named to match the
  corresponding backend-repo branch; `main`/`master` are reached through PRs only. A `PreToolUse`
  hook (`.claude/hooks/block-push-to-main.sh`, wired in `.claude/settings.json`) denies any
  `git push` whose destination is `main` or `master`.
