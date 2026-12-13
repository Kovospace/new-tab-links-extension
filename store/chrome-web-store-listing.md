# Chrome Web Store listing — Tabilinks

Everything to paste into the Developer Dashboard (https://chrome.google.com/webstore/devconsole),
tab by tab. English is the default listing; Slovak is added under "Add localized listing".

---

## 0. Before uploading: name and summary come from the manifest

The store does **not** let you type the title and the summary. It reads them from
`public/_locales/<lang>/messages.json` (`extensionName`, `extensionDescription`). They are set to
the following; change them there, not in the dashboard. `extensionShortName` ("Tabilinks") is
the manifest's `short_name`, used where the full name does not fit - the right-click menu's
entry is "Tabilinks" (Flash save, Add bookmark…, Save to group), or "Tabilinks: Flash save" alone.

| Key | Limit | en | sk |
|---|---|---|---|
| `extensionName` | 75 chars (about 45 are visible) | `Tabilinks: grouped links & history on new tab` | `Tabilinks: linky v skupinách na novej karte` |
| `extensionDescription` | 132 chars | `Your links on every new tab: sorted into groups created inside spaces, synced across all your devices.` | `Vaše záložky a história na každej novej karte: v skupinách a plochách, synchronizované naprieč Vašimi zariadeniami.` |

---

## 1. Store listing tab

**Category:** Productivity → Workflow & Planning
**Language:** English (then add Slovak)

### Detailed description — English

```
A new tab that finally does something useful.

Tabilinks replaces the empty new tab page with your own links, organised into a logical hierarchical structure of Spaces, their Groups and optional Subgroups, all within switchable Profiles.

As a bonus, the history of visited pages, recently closed tabs and the list of currently open tabs - all accessible without a single click, in the side panel on the left. Your favorite links sit there too, and in the toolbar popup.

Of course, everything mentioned can be backed up and synchronised across all your browsers and devices.

Saving is quick and offers multiple ways, choose the one that suits you the most: 
  - Fastest, literally one click: right-click any page or link and "Flash save" keeps it at once, or press Alt+Shift+F (or custom set shortcut). Sort it later.
  - Fast, two to three clicks: insert it into the right group using the context menu and keep the order from the beginning, no sorting later
  - Traditional: click the extension icon on the browser toolbar to display the save form, where you can edit the name, space, group and other details

Make it feel like home: light or dark, flat or see-through glass, your own accent colour, with one of sixteen backgrounds or a picture of your own. And the search bar looks through your saved links, open and closed tabs and history before it offers the web.

WHO IT IS FOR

• People with many bookmarks who want order rather than another wall of speed-dial tiles
• People who work in more than one browser or on more than one computer
• People who want to save a page in two clicks and find it again in one
• People who value privacy and want to decide what is tracked and what is not
• People looking for a bookmarks solution that is simple, fast and not bloated with unnecessary widgets and over-engineered functions and configurations

WHY TABILINKS

• A real hierarchy:
  - profiles meant for roles (work, home)
  - spaces for topics
  - groups and subgroups for categories of links within that topic
  - one group can be shown on every space - search engines, AI chat, mail - the same links everywhere, its own place and size in each space
  - copy a group to another space, duplicate a link, drop a link or a whole group on the trash
• Save in one click, find in one:
  - right-click any page or link → Tabilinks › Flash save, Add bookmark or Save to group
  - Alt+Shift+F flash-saves the page you are on, and a brief "saved" on the page tells you it worked
  - collecting a lot? Fast link grabbing mode, one tick in the menu, leaves Flash save alone on right-click
  - mark favorites with a circle and reach them from the side panel and the toolbar popup
  - bring in your browser's bookmarks: folders become groups
• Compatibility:
  - works in every Chromium browser and syncs between them - Chrome, Brave, Edge and others - with a free account
• Privacy:
  - works fully without any account too: nothing reaches our servers until you sign in
  - you choose what to track and sync
• Fairness:
  - the free version is complete - premium mainly lifts limits and removes a small banner
  - 95% of users should never reach the free limits
  - no hidden traps forcing you to give in and buy premium
• Yours to shape:
  - light and dark theme, each flat or glass (Aero) - light, dark or as the system, one click away in the top bar
  - seven accent colours instead of the usual corporate blue
  - resize any group column by its corner, sort a group's links by date or name
  - sixteen built-in backgrounds or your own picture - in the free version too
• One search for everything:
  - your links, open tabs, closed tabs and history first, the web search last
• Only useful functions:
  - no widgets, notes, to-do lists, clocks, weather or other fluff that is everywhere
• Independent developer:
  - who is aware of what evil corporations do - but from this garage your data is not going anywhere

WHAT PROBLEMS IT SOLVES, WHY TABILINKS IS UNIQUE

• Unused or useless space on the new tab page of most browsers
• Bookmarks in most browsers:
  - take long to save and even longer to find
  - are even harder to organise
  - Tabilinks inverts this logic and makes saving fast and reaching even faster
• Most extensions like this are some kind of "Opera Speed Dial" tiles
• Some good extensions with a hierarchy and syncing are pricey and bloated with fluff like to-do lists, notes, clocks, weather, ...
• Includes the functionality of a simple tab group manager too:
  - put links inside a subgroup and they are always caught into that subgroup's tab group
• Batch link opening:
  - open all links of a subgroup at once

FREE AND PREMIUM

FREE VERSION:
- UNLIMITED* number of links
- 1 profile
- 2 spaces
- 5 synced installations
- memory for the last 25 closed tabs
- memory for the last 50 history entries
- a small banner at the bottom

PREMIUM VERSION:
- practically UNLIMITED*
- no banner at the bottom

*UNLIMITED under the fair use policy (https://tabilinks.app/fair-use)
- generous limits: we expect 99.99% of users never to reach them
- if you somehow do, write to us and explain your use case so we can make it work for you

PRIVACY

Without an account your links never leave your browser; only an anonymous daily count of opened new tabs is sent. Open tabs are never stored or sent. Closed tabs are recorded by default and browsing history only when you turn it on - both can be switched off in Settings → Sync & privacy, which also deletes them. Pictures you upload as a background stay in your browser; a built-in one is downloaded from tabilinks.app when you choose it. Importing your browser's bookmarks reads them in the browser, only when you ask - the permission is requested at that moment. With an account, your links, closed tabs and (if on) history are stored to sync them - unless you untick "Synchronise this browser" when signing in or in the menu, which keeps everything on this browser while premium still applies. Full policy: https://tabilinks.app/privacy

OTHER

How Tabilinks compares with other new tab extensions: https://tabilinks.app/compare
Website: https://tabilinks.app

CHANGELOG

Most important changes, full list may be available on webpage or GitHub

v0.6.0
- Changes:
  - "+" on a group opens a small menu - add a link or a subgroup
  - Checkboxes, sliders and headings in Settings follow your tint color
  - Actions that add something are green in the menus
  - "Fast link grabbing mode" can be switched right from the menu, not only in Settings
- Features:
  - Show a group on all spaces - the same links everywhere, its own place and size in each space
  - Copy a group to another space - merged with a group of the same name, or replacing it
  - Duplicate a link from its right-click menu
  - Drop a whole group on the trash, after a confirmation
  - "Tabilinks - saved" message on the page after a quick save
- Fixes:
  - Search bar running past the edge of the window when the side panel opened
  - "Add space" in the space menu opened the form for a new group - it now says "Add group"
  - Flash save sometimes named its group in the browser's language instead of the chosen one

v0.5.0
- Changes:
  - Panel with history, closed/open tabs moves to the left
  - UI Visuals, smoother more pleasant UI
  - Ads banner placement
  - Default tint color - amber
  - Skip unnecessary first run screen, make "first steps" intuitive
- Features:
  - Favorites - choose favorites from your groups, search, closed tabs or history - displayed as new category on the left panel where history and open/closed tabs are, also displayed on the extension popup 
  - Tint color change - added user option to choose
  - Resizable group columns - bottom right corner can be dragged, size is remembered and not changed until user resets it 
  - Linkgrabber mode - for users grabbing tons of links in one session to sort them later
- Fixes:
  - Device name conflict pop-up disappeared in some cases

v0.4.2
- UI Fixes:
  - Introduce the maximum width limit for group columns
  - Wrap columns to the new line, push them when opening right history/recent tabs panel
  - Fixed popups / modal dialogs closing on text pulling or selection and release outside input fields
  - Margins & look of top search panel

v0.4.1
- Added "Theme switch" button to the top panel upon user's request
- Fixed group or subgroup menus going out of visible screen in some cases
- More UI fixes for smaller screens / sized windows

v0.4.0
- More compact UI, Added aero transparent theme variants.
- Search widget now searches in your links, closed tabs and history before offering web search.
- Free user now have ability to set up wallpaper.
- Added foldable date separators into history, search field widget.
- Implemented algorithm for better icons placement & theirs clarity.

v0.3.0
- Added light theme, theme switched by the system or explicitly set by the user.
- Fixed the position of Ad banner.

v0.2.0
- Right foldable panel now has 3 tabs:
  - Closed tabs history.
  - Added support for visited pages history.
  - Added "currently opened tabs".

v0.1.0
- Initial release
```

### Detailed description — Slovak

```
Nová karta, ktorá konečne k niečomu je.

Tabilinks nahradí prázdnu novú kartu vašimi vlastnými odkazmi, usporiadanými do logickej hierarchickej štruktúry: plochy, v nich skupiny a voliteľné podskupiny, a to všetko v rámci prepínateľných profilov.

Ako bonus história navštívených stránok, nedávno zatvorené karty a zoznam práve otvorených kariet - všetko dostupné bez jediného kliknutia, v bočnom paneli vľavo. Sú tam aj vaše obľúbené odkazy - a tiež v okne ikony na lište.

Samozrejme, všetko spomenuté sa dá zálohovať a synchronizovať naprieč všetkými vašimi prehliadačmi a zariadeniami.

Ukladanie je rýchle a máte na výber viac spôsobov - vyberte si ten, ktorý vám vyhovuje najviac:
  - Najrýchlejšie, doslova jedným kliknutím: kliknite pravým tlačidlom na stránku alebo odkaz a „Rýchle uloženie“ ho hneď uloží, alebo stlačte Alt+Shift+F (či vlastnú skratku). Roztriedite neskôr.
  - Rýchlo, dvoma až tromi kliknutiami: cez ponuku pravého tlačidla ho vložíte rovno do správnej skupiny a poriadok máte od začiatku, bez neskoršieho triedenia
  - Tradične: kliknutím na ikonu rozšírenia na lište prehliadača otvoríte formulár, kde upravíte názov, plochu, skupinu a ďalšie údaje

Aby ste sa tu cítili ako doma: svetlý alebo tmavý vzhľad, plochý alebo priehľadné sklo, vlastná farba zvýraznenia, s jedným zo šestnástich pozadí alebo vlastným obrázkom. A vyhľadávacie pole najprv prehľadá vaše uložené odkazy, otvorené a zatvorené karty a históriu, až potom ponúkne web.

PRE KOHO JE

• Pre ľudí s množstvom záložiek, ktorí chcú poriadok, nie ďalšiu stenu dlaždíc rýchlej voľby
• Pre ľudí, ktorí pracujú vo viacerých prehliadačoch alebo na viacerých počítačoch
• Pre ľudí, ktorí chcú stránku uložiť na dva kliky a nájsť ju na jeden
• Pre ľudí, ktorým záleží na súkromí a chcú sami rozhodnúť, čo sa bude zaznamenávať a čo nie
• Pre ľudí, ktorí hľadajú jednoduché a rýchle riešenie záložiek, nezahltené zbytočnými widgetmi a prekomplikovanými funkciami a nastaveniami

PREČO TABILINKS

• Skutočná hierarchia:
  - profily pre role (práca, domov)
  - plochy pre témy
  - skupiny a podskupiny pre kategórie odkazov v rámci témy
  - jednu skupinu môžete zobraziť na každej ploche - vyhľadávače, AI chat, poštu - všade rovnaké odkazy, na každej ploche vlastné miesto a veľkosť
  - skupinu skopírujete na inú plochu, odkaz zduplikujete, odkaz aj celú skupinu pustíte do koša
• Uložíte jedným klikom, nájdete jedným klikom:
  - pravým tlačidlom na stránku alebo odkaz → Tabilinks › Rýchle uloženie, Pridať záložku alebo Uložiť do skupiny
  - Alt+Shift+F rýchlo uloží stránku, na ktorej ste, a krátky nápis na nej vám povie, že je uložená
  - zbierate toho veľa? Režim rýchleho zbierania odkazov, jedno zaškrtnutie v ponuke, nechá na pravom tlačidle len Rýchle uloženie
  - obľúbené označíte krúžkom a máte ich v bočnom paneli aj v okne ikony na lište
  - prinesiete si záložky z prehliadača: priečinky sa stanú skupinami
• Kompatibilita:
  - funguje vo všetkých prehliadačoch na Chromiu a s bezplatným účtom sa medzi nimi synchronizuje - Chrome, Brave, Edge a ďalšie
• Súkromie:
  - funguje úplne aj bez účtu: kým sa neprihlásite, na naše servery sa nič nedostane
  - sami si vyberiete, čo sa bude zaznamenávať a synchronizovať
• Férovosť:
  - bezplatná verzia je kompletná - premium hlavne zvyšuje limity a odstraňuje malý banner
  - 95 % používateľov by na limity bezplatnej verzie nemalo nikdy naraziť
  - žiadne skryté pasce, ktoré by vás nútili vzdať sa a kúpiť premium
• Prispôsobíte si ho:
  - svetlý a tmavý vzhľad, každý plochý alebo sklenený (Aero) - svetlý, tmavý alebo podľa systému, jedným klikom v hornej lište
  - sedem farieb zvýraznenia namiesto obvyklej korporátnej modrej
  - stĺpec skupiny zväčšíte ťahaním za roh, odkazy skupiny zoradíte podľa dátumu alebo názvu
  - šestnásť vstavaných pozadí alebo vlastný obrázok - aj v bezplatnej verzii
• Jedno vyhľadávanie na všetko:
  - najprv vaše odkazy, otvorené a zatvorené karty a história, vyhľadávanie na webe nakoniec
• Len užitočné funkcie:
  - žiadne widgety, poznámky, zoznamy úloh, hodiny, počasie ani iná vata, ktorá je všade
• Nezávislý vývojár:
  - ktorý vie, čo robia zlé korporácie - ale z tejto garáže vaše dáta nikam nejdú

ČO RIEŠI A PREČO JE TABILINKS JEDINEČNÝ

• Nevyužité alebo zbytočné miesto na novej karte väčšiny prehliadačov
• Záložky vo väčšine prehliadačov:
  - uložiť ich trvá dlho a nájsť ešte dlhšie
  - usporiadať ich je ešte ťažšie
  - Tabilinks túto logiku obracia: ukladanie je rýchle a otvorenie ešte rýchlejšie
• Väčšina podobných rozšírení sú len nejaké dlaždice v štýle „Opera Speed Dial“
• Niektoré dobré rozšírenia s hierarchiou a synchronizáciou sú drahé a preplnené vatou ako zoznamy úloh, poznámky, hodiny, počasie...
• Obsahuje aj funkcie jednoduchého správcu skupín kariet:
  - vložte odkazy do podskupiny a tá ich vždy zachytí do svojej skupiny kariet
• Hromadné otváranie odkazov:
  - otvorte všetky odkazy podskupiny naraz

ZADARMO A PREMIUM

BEZPLATNÁ VERZIA:
- NEOBMEDZENÝ* počet odkazov
- 1 profil
- 2 plochy
- 5 synchronizovaných inštalácií
- pamäť na posledných 25 zatvorených kariet
- pamäť na posledných 50 záznamov histórie
- malý banner v spodnej časti

PREMIUM VERZIA:
- prakticky všetko NEOBMEDZENÉ*
- bez bannera v spodnej časti

*NEOBMEDZENÉ v rámci zásad primeraného používania (https://tabilinks.app/sk/fair-use)
- štedré limity: očakávame, že 99,99 % používateľov na ne nikdy nenarazí
- ak ich predsa dosiahnete, napíšte nám a vysvetlite svoj prípad, aby sme to pre vás vyriešili

SÚKROMIE

Bez účtu vaše odkazy nikdy neopustia prehliadač; posiela sa len anonymný denný počet otvorených nových kariet. Otvorené karty sa nikdy neukladajú ani neodosielajú. Zatvorené karty sa zaznamenávajú predvolene, história prehliadania len keď ju zapnete - oboje sa dá vypnúť v Nastaveniach → Synchronizácia a súkromie, čím sa aj vymaže. Obrázky, ktoré si nahráte ako pozadie, zostávajú vo vašom prehliadači; vstavaný sa stiahne z tabilinks.app, keď si ho vyberiete. Import záložiek z prehliadača ich číta v prehliadači, len keď o to požiadate - povolenie sa vypýta práve vtedy. S účtom sa vaše odkazy, zatvorené karty a (ak je zapnutá) história ukladajú, aby sa dali synchronizovať - pokiaľ pri prihlásení alebo v menu nezrušíte „Synchronizovať tento prehliadač“; vtedy všetko zostane v tomto prehliadači a premium aj tak platí. Celé zásady: https://tabilinks.app/sk/privacy

ĎALŠIE

Porovnanie Tabilinks s inými rozšíreniami novej karty: https://tabilinks.app/sk/compare
Web: https://tabilinks.app/sk

ZMENY VO VERZIÁCH

Najdôležitejšie zmeny; úplný zoznam nájdete na webe alebo na GitHube

v0.6.0
- Zmeny:
  - „+“ na skupine otvorí malú ponuku - pridať odkaz alebo podskupinu
  - Zaškrtávacie políčka, posuvníky a nadpisy v Nastaveniach majú vašu farbu zvýraznenia
  - Akcie, ktoré niečo pridávajú, sú v ponukách zelené
  - „Režim rýchleho zbierania odkazov“ prepnete rovno v ponuke, nielen v Nastaveniach
- Novinky:
  - Skupina na všetkých plochách - všade rovnaké odkazy, na každej ploche vlastné miesto a veľkosť
  - Skopírovanie skupiny na inú plochu - zlúčenie so skupinou s rovnakým názvom alebo jej nahradenie
  - Duplikovanie odkazu z ponuky pravého tlačidla
  - Celú skupinu pustíte do koša, po potvrdení
  - Nápis „Tabilinks - uložené“ na stránke po rýchlom uložení
- Opravy:
  - Vyhľadávací riadok pretekal cez okraj okna, keď sa otvoril bočný panel
  - „Pridať plochu“ v ponuke plochy otváralo formulár novej skupiny - teraz sa volá „Pridať skupinu“
  - Rýchle uloženie niekedy pomenovalo svoju skupinu v jazyku prehliadača namiesto zvoleného

v0.5.0
- Zmeny:
  - Panel s históriou, zatvorenými a otvorenými kartami sa presunul doľava
  - Vzhľad: plynulejšie a príjemnejšie rozhranie
  - Umiestnenie reklamného pruhu
  - Predvolená farba zvýraznenia - jantárová
  - Bez zbytočnej úvodnej obrazovky, prvé kroky sú intuitívne
- Novinky:
  - Obľúbené - vyberiete ich zo skupín, vyhľadávania, zatvorených kariet alebo histórie; zobrazia sa ako nová karta v ľavom paneli aj v okne ikony na lište
  - Farba zvýraznenia - vyberiete si vlastnú
  - Stĺpce skupín s meniteľnou veľkosťou - potiahnite pravý dolný roh; veľkosť sa pamätá, kým ju neobnovíte
  - Režim zbierania odkazov - pre tých, ktorí naraz uložia množstvo odkazov a roztriedia ich neskôr
- Opravy:
  - Okno o konflikte názvu zariadenia v niektorých prípadoch zmizlo

v0.4.2
- Opravy rozhrania:
  - Obmedzenie najväčšej šírky stĺpcov skupín
  - Stĺpce sa zalomia do nového riadka a posunú sa, keď sa otvorí panel histórie a nedávnych kariet vpravo
  - Okná sa už nezatvárajú, keď pri označovaní textu pustíte tlačidlo myši mimo poľa
  - Okraje a vzhľad horného panela s vyhľadávaním

v0.4.1
- Tlačidlo na prepnutie témy v hornom paneli, na želanie používateľa
- Ponuky skupín a podskupín už v niektorých prípadoch nevychádzajú mimo obrazovky
- Ďalšie opravy pre menšie obrazovky a okná

v0.4.0
- Kompaktnejšie rozhranie, pribudol priehľadný štýl témy Aero
- Vyhľadávanie najprv prehľadá vaše odkazy, zatvorené karty a históriu, až potom ponúkne web
- Vlastné pozadie si môžu nastaviť aj používatelia bezplatnej verzie
- História má skladacie oddeľovače podľa dátumu a vyhľadávacie pole
- Lepšie umiestnenie a čiteľnosť ikon

v0.3.0
- Svetlá téma, podľa systému alebo podľa vašej voľby
- Opravené umiestnenie reklamného pruhu

v0.2.0
- Skladací panel vpravo má 3 karty:
  - História zatvorených kariet
  - História navštívených stránok
  - Práve otvorené karty

v0.1.0
- Prvé vydanie
```

### Graphics

| Asset | Size | Status |
|---|---|---|
| Store icon | 128×128 PNG | have it: `store/materials/store-icon/icon-128.png` (96×96 logo with the 16px transparent margin the store asks for; source `public/icons/logo-512.png`) |
| Screenshots | 1280×800 (or 640×400), 1–5 | rendered (`npm run screenshots`, see `screenshots/CATALOGUE.md`) into `screenshots/versions/<version>/store/<lang>/`; the five uploaded are copied to `store/materials/screenshots/<lang>/1-5.png` (24-bit, no alpha) |
| Small promo tile | 440×280 | have it: `store/materials/promo/small-promo-tile.png`, Slovak `small-promo-tile-sk.png` (sources: the `.html` beside them) |
| Marquee promo tile | 1400×560 | optional - skipped for the first release; only used if Google features the extension |

Screenshots, in this order (the first one is what most people see). Rendered from the example
data with Playwright, in both languages; the scenes are `screenshots/store.shots.ts`:
1. `1-home` - the example space, light, glass (Aero), background 3
2. `2-recently-closed` - the side panel open on Recently closed, a row from the work computer hovered
3. `3-search` - "music": saved links, a history entry and "search the web"
4. `4-subgroup-menu` - dark, glass, background 12: a subgroup's menu
5. `5-link-context-menu` - dark, flat, background 12: a link's right-click menu

A sixth is rendered, `6-settings-background` (Settings → Background, the library of pictures);
the store takes five, so it is left out - swap it in for one of the above if wanted.

Small promo tile, black and amber like the website: the logo, the "Tabilinks" wordmark and "Your bookmarks, grouped, on every new tab".

### Links
- Official URL / homepage: `https://tabilinks.app`
- Support URL: `https://tabilinks.app` (or a support e-mail address)

---

## 2. Privacy tab

### Single purpose
```
Tabilinks replaces the new tab page with the user's own links, organised into profiles, spaces, groups and subgroups, together with the user's open tabs, recently closed tabs and - when the user turns it on - recently visited pages, and helps open and save them as browser tabs.
```

### Permission justifications

| Permission | Justification to paste |
|---|---|
| `storage` | `Stores the user's spaces, groups, links and settings locally in the browser, and the sign-in session when the user has an account.` |
| `tabs` | `Reads the address and title of tabs to: save the current tab as a link; show the tabs open in this browser in a panel on the new tab page, where they can be switched to, closed or saved as links, and offer them as suggestions in the search bar (this list is never stored or sent anywhere); keep the "recently closed tabs" list (address and title of a tab when it closes; on by default); keep the browsing history list (address, title and time of pages visited; off by default, only when the user turns it on); and move a tab opened from a saved link into that link's tab group. Closed tabs and browsing history are synced to the user's account only when signed in, and both can be turned off in Settings → Sync & privacy, which also deletes them.` |
| `tabGroups` | `Opens a subgroup of links as a Chrome tab group with its name and colour, finds that group again to add newly opened links to it, and repaints it when the user changes the colour.` |
| `contextMenus` | `Adds a "Tabilinks" entry to the right-click menu of a page or a link, with three actions: "Flash save" saves the page or the link at once into a "Flash save" group of the user's open space; "Add bookmark…" opens the extension's bookmarking popup with it filled in; "Save to group" lists the groups and subgroups of the open space, and choosing one saves it there. A setting, also a checkbox in the new tab page's menu, can reduce the menu to the single "Tabilinks: Flash save" entry.` |
| `bookmarks` (optional) | `Optional, requested only when the user clicks "Import bookmarks from the browser" on an empty space. The browser's bookmark tree is read once, in the browser, to offer its folders as groups; the chosen ones are saved as the user's links. Nothing is read without that click, and the bookmarks themselves are never sent anywhere - only the links the user chose to import, which are synchronised like any other link when signed in.` |
| `favicon` | `Shows each saved link with its website icon, using Chrome's own favicon cache.` |
| `search` | `The search bar on the new tab page can send the query to the browser's default search engine through chrome.search.` |
| `scripting` | `Shows a short message, "Tabilinks - saved", on the page for one second after the user saves that page or a link on it from the right-click menu or with the keyboard shortcut. It runs only at that moment, in that tab, and only draws the message: it reads nothing from the page and changes nothing else in it.` |
| `unlimitedStorage` | `Keeps the background pictures the user chooses or uploads (up to 3840 px, a few megabytes each) in the browser, beside their links. Without it the browser's 10 MB storage quota is shared with the links, closed tabs and history, and a full profile could not store a single large picture. Nothing in this storage is sent anywhere; uploaded pictures are never synchronised.` |
| Host permission `<all_urls>` | `Saved links can point to any website. When Chrome has no cached icon for a link, the extension downloads that page's HTML and its icon file to display the icon next to the link. No page content is stored or sent anywhere; only the icon image is kept locally. The same access is used to reach the extension's own sync server (api.tabilinks.app), and to show the one-second "Tabilinks - saved" message on the page the user has just saved from.` |

### Remote code
**No, I am not using remote code.**
(The ad banner is a cross-origin `<iframe>` of tabilinks.app shown in the page; no remotely loaded script runs in the extension.)

### Data usage — tick these
- [x] **Personally identifiable information** — e-mail address and username, only when the user creates or signs in to an account
- [x] **Authentication information** — the password at sign-in and the session tokens
- [x] **Web history** — recently closed tabs (on by default) and, if the user turns it on, visited pages (address, title, time, device name) are synced to the account when signed in; both can be turned off in Settings → Sync & privacy
- [ ] Health, Financial and payment (payments happen on the website, never in the extension), Personal communications, Location, User activity, Website content — **no**

Then tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

### Privacy policy URL
`https://tabilinks.app/privacy`

---

## 3. Distribution tab
- Payments: **Free of charge** (premium is sold on the website, not through the store)
- Visibility: **Unlisted** for the first release, to try a real store install; switch to **Public** afterwards
- Regions: all

## 4. Test instructions tab (for the reviewer)
```
The extension works without an account. Opening a new tab after installing shows a space called "My space", headed "Welcome to Tabilinks!", with six tiles: "Create first group", "Import bookmarks from the browser" (asks for the optional bookmarks permission, then lets you tick which folders become groups), "Log in / set up sync", "Import links from a backup file", "Load example groups and links" (the quickest way to see everything below) and "Cancel".

New in this version (load the example groups first, then add a second space with "+ Add space" in the header):
- A group's menu (three dots on the group) → "Show on all spaces": every space gets a copy of the group. Add or rename a link in it, switch to the other space - the copy there has changed too. Drag the group to another column, or resize it by its corner, in one space - the other space keeps its own place and size. The line under the group's name and its resize corner turn the accent colour. If the other space already had a group of the same name, a dialog offers "OK, merge them". Unticking keeps every copy; "Delete group" deletes only the copy in the open space.
- A group's menu → "Copy to other space": choose a space and press "Copy". Copy it there a second time: a dialog offers "Merge links and subgroups", "Replace it" or "Cancel".
- Right-click a link → "Duplicate link": a copy appears right below it.
- Drag a group onto the red bar at the bottom of the page ("Drop it here to destroy it"): a confirmation asks before the group is deleted. A link dropped there is deleted at once, as before.
- On any ordinary web page, right-click → "Tabilinks" → "Flash save" (or press Alt+Shift+F): "Tabilinks - saved" appears at the top right of the page for one second, and the toolbar icon shows a tick. This is the only use of the "scripting" permission.
- The menu at the top right of the new tab page → "Fast link grabbing mode": while ticked, the browser's right-click menu offers the single entry "Tabilinks: Flash save". Untick it to get the full menu back.

Since the previous version: favorites (Settings → "Functions" → "Favorites"), the right-click "Tabilinks" menu with "Flash save" (Alt+Shift+F), seven accent colours (Settings → "UI and behavior"), and resizing a group by its bottom-right corner with "Sort links" in its menu.

Appearance: Settings → "UI and behavior" sets the theme (light/dark) and the theme style (flat/Aero); Settings → "Background" chooses one of sixteen pictures or uploads one. Built-in pictures are downloaded from https://tabilinks.app/backgrounds/ when chosen; a fresh install starts on one of them.

Search: type in the search bar at the top - saved links, open tabs, closed tabs and history are suggested first, the web search last.

The side panel on the left is open by default ("Keep open" in its head). Its cards: Open (tabs open in this browser), Closed (recently closed tabs), History and, with favorites on, Favorites. Browsing history is off by default: turn it on in Settings → "Sync & privacy", then visit a few pages and open a new tab. Turning either recording off there asks for confirmation and deletes what was recorded.

To test synchronisation, use "Log in / set up sync" (on the tile, or in the menu) with this test account:
  username: <reviewer account>
  password: <password>
Choose "I have a username and password". Sign in on a second Chrome profile with the same account to see links, closed tabs and history appear there. The sign-in form has a "Synchronise this browser" checkbox (ticked by default); unticked, the browser is signed in but nothing is synchronised.

The note at the bottom is our own premium offer, loaded from https://tabilinks.app/slot/workspace-footer.html.
```
Create a dedicated reviewer account for this, and do not reuse your own.
