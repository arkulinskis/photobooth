---
name: photobooth
description: Context, workflow and recipes for Photobooth (folder photobooth), the user's Anvil app built as native Anvil Forms (Python + HTML templates, a layout, custom components, RepeatingPanels). A free party photobooth in the browser (face-tracked props, 9 shot types, party walls with QR codes). Load this before any feature request, bug fix, restyle, content change or deploy for this app.
---

# Photobooth: working on the app

**What it is:** a party photobooth in the browser for guests (no account) and hosts (free account). Core loop: open
the booth -> pick a shot type + effect -> shoot -> Share / Save / Again (or Post to the party wall). Hosts start a
party, put out the QR code, show the live wall on a TV, approve/hide photos, download them all. Areas: Booth
(`#booth`, `#join/CODE`), My photos (`#gallery`, on-device IndexedDB), Wall (`#wall/CODE`), photo link (`#p/key`),
Parties (`#home`, `#room/id`), Admin -> Photos. On the ArviFun games hub.

**Where it lives:**
- Folder `C:\Users\arkvi\Documents\CLAUDE\photobooth\` = the git clone of **github.com/arkulinskis/photobooth**, branch `master`.
  "git" layout: the folder *is* the Anvil app. Anvil pulls master; pushing is the deploy. Live: https://photobooth.arvifun.com (custom domain still to connect).
- Made from `C:\Users\arkvi\Documents\CLAUDE\APP_MAKER\template-forms` (native Anvil Forms, Nov 2026). Anvil's own agent
  skills describe the same model: `client-forms`, `data-models`, `server-code`, `client-modules`, `anvil-yaml`
  (github.com/anvil-works/anvil-agent-references; see APP_MAKER/ANVIL_NOTES.md, "Native Anvil Forms").
- **README.md** lists every feature. Keep it up to date.

**What the user wants:** "wacky fun, sharing, lots of types of photos or motions", a **dead simple** UI (one
screen, one shutter), party themed but **safe for corporate and wedding events** (no risky effects or quotes),
wacky ML ideas (bunny ears, Christmas hats). Design "Paper Party": white paper #FFFFFF / surface #F3F6FF / ink
#1B1B2F, tomato #E8432F (text #D2361F; dark mode #FF6A55), sunshine #FFC83D, mint #2FBF8F; Fredoka headings,
Nunito body; 24px radius, chunky pill buttons, white polaroids at small tilts. Dark #121420 / #1C1F30. The booth
and the wall are dark "rooms" in both modes. Hero: polaroids drop into a pile (`pb-drop`). Claude assumes
details and builds; Claude deploys. Mobile-first: every page must fit 390 px. Light and dark.

## Workflow for any change

1. `git pull --ff-only` (Anvil commits "Edited ..." when the user changes something in the IDE; read those commits).
2. Edit: a page's template and Python side by side (`client_code/Pages/X/form_template.html` + `__init__.py`).
3. `python tools/check.py` (no -I) -> **ALL CHECKS PASSED**: Anvil's validator (`anvil validate`, type-checks every
   template and Python file against Anvil's API), JS syntax, asset hashes (`tools/assets.py`), server tests.
   Needs the Anvil CLI once: `npm install -g @anvil-works/anvil-cli`.
4. `python -I tools/ui_test.py` (Docker Desktop running) -> **ALL UI TESTS PASSED**: the folder runs as-is in the
   open-source Anvil App Server (container `photobooth-dev`) and headless Chrome walks tools/ui/flow.js, phone.js
   (true 390 px, no sideways scroll), admin.js and a11y.js (axe-core WCAG 2.2 AA on every page, light + dark, plus
   keyboard checks). Client edits show on reload; server edits need `--restart`. `--only a11y.js` runs one script.
   `--shots DIR` = screenshots of every page, desktop + phone, light + dark, guest + member: Read them.
5. Commit only your files as arkulinskis with the Co-Authored-By line; `git push origin master`.
   New tables/columns: tell the user to accept the **Schema Mismatch** alert ("The schema of the source code is correct").

## Architecture

```
anvil.yaml                 db_schema parties + shots; head_html: Fredoka/Nunito, Prepsto rmqfvtv, theme assets incl. pb-*.js
client_code/
  startup.py / session_guard.py / auth.py / legal.py   (template)
  router.py                PAGES; FULL = booth, join, wall (no header/footer/tab bar: Shell adds .no-chrome + html.pb-full);
                           NAV = Booth, My photos, Parties (for everyone); link(name, *args) = full URL for QR codes;
                           show() calls the old page's leave() (stops camera, timers, polling)
  pb.py                    the bridge to window.PB: menu(), result/share/save/post (upload via to_media), album/load/forget
  Layouts/Shell            header (guests: Sign in + Open the booth), footer, phone tab bar
  Pages/Landing            polaroid-pile hero (demo-*.svg), 9 formats, face tricks, party wall, safe-for-events, FAQ
  Pages/Booth              #booth and #join/CODE: Stage + chips + shutter + result panel; party pill, kiosk 25 s,
                           keyboard, challenge cards; engine calls through self._do(name, *args)
  Pages/Gallery            My photos (AlbumTile grid, ShotView dialog, Download all, Delete all)
  Pages/Wall               live wall: polls wall_feed every 6 s (call_s), slides every 6.5 s, new posts jump the queue
  Pages/Shot               #p/key: the photo a QR code opens (get_shot; Share/Save via pb.load_url)
  Pages/Home               the host's parties (PartyCard) + NewParty dialog
  Pages/Room               one party: QR/link/print card, settings, RoomShot grid with filter, zip, delete
  Pages/Admin              + Photos tab (admin_shots, RoomShot), parties/photos counts
  Components/Stage         custom component around PB.booth(host, opts, hooks): events x_state, x_result, x_effect
  Components/QrCode        PB.qr(svg) for text + label
  Items/                   Chip (x-pick id/group), AlbumTile (x-open), PartyCard, RoomShot (x-changed), WallThumb (x-show)
  Dialogs/                 NewParty, ShotView, PhoneLink (+ template dialogs)
server_code/
  Shots.py                 public: party_public, post_shot (rate 60/h, 12 MB, approve -> pending, no code = 7-day phone
                           link), remove_my_shot (session tag), get_shot, wall_feed; tidy(); http endpoint /shot/:key
                           with byte ranges (Safari video); demo rows serve _/theme/<demo_asset>
  Parties.py               hosts (owner or admin): my_parties, create_party, get_room, update_party, set_shot_status,
                           delete_shot, delete_party
  DemoData.py              demo party HELLO (closed wall) with demo-1..8.svg
theme/assets/
  pb-booth.js              PB.FORMATS / CATEGORIES / EFFECTS / SWIPE, sounds (Web Audio), RESULTS, share/save/zip, QR,
                           frame THEMES, PB.booth() pipeline raw -> mlc -> base/person -> fx -> out -> view, FLOWS per format
  pb-fx.js                 WebGL 1 shaders: mirrors, face warps (uFace/uEye uniforms), styles
  pb-props.js              canvas props on face-local coords (head top origin, face width 100), masks, scenes, frames
  pb-ml.js                 MediaPipe Tasks Vision 0.10.14 (jsDelivr + Google model storage), lazy, GPU then CPU
  pb-gif.js                GIF encoder (median cut + Bayer + LZW), stored zip, IndexedDB album (PB.store, 200 max)
tools/make_demo_art.py     draws demo-1..8.svg, empty-album.svg, party-cover.svg, clip-tile.svg
```

## How things are done here

- **Page** = `client_code/Pages/X/` with `<anvil-form layout="Photobooth.Layouts.Shell"><anvil-block slot="content">`
  and `class X(XTemplate)` taking `args=()` (the URL parts after `#x/`). Register it in router.py: `PAGES`, `_form`,
  and `NAV` if it belongs in the menu (max 4). Add its address to tools/ui/phone.js and its journey to flow.js.
- **The layout is reused between pages** (open_form keeps the Shell when the layout matches): anything in the Shell
  that depends on the user or the page goes in `Shell.refresh(page)`.
- **Navigation** = plain `<a href="#page">`; in code `router.go("page", arg)`; build links with `router.href`.
- **Static copy** = plain HTML in the template. **Text that changes** = a `Label` (role for the look).
- **Actions** = Anvil `Button` + `@handle("name", "click")`, roles `["btn", "btn-primary", "ic-plus"]`. Button roles
  are aliases of `.ui-btn` in app.css: `btn-primary`, `btn-ghost`, `btn-danger` + `btn-solid`, `btn-sm`, `btn-lg`,
  `btn-icon`, `btn-block`. Icons: role `ic-<name>` on Buttons/Links, `<i class="ic ic-<name>">` in HTML
  (names in app-kit.js `UI.ICONS`; add one there and run tools/build_icons.py).
- **Inputs** = TextBox / TextArea / DropDown / CheckBox (styled by app.css through `.ui input`, `.ui textarea`).
  Read `.text` / `.selected_value` / `.checked`; `pressed_enter` for Enter.
- **Plain HTML that changes** = `anvil:name="x"`, then `self.x.visible`, `self.x.classes["on"] = ...`,
  `self.x.style[...]`; attributes with `state.set_attr(self.x, "href", ...)`. Native clicks:
  `anvil:on-dom:click="self.x_click"` + `def x_click(self, event)`.
- **Lists** = `RepeatingPanel` + an `Items/` Form; never build repeated HTML strings. Bind fields in the item template
  (`bind:text="self.item['title']"`). Grid/flex CSS goes on the panel's items container: `.anvil-role-<role> > div`.
  Item -> page: `self.parent.raise_event("x-something", ...)` + `panel.add_event_handler("x-something", ...)`.
  Role `contents` lets a panel's items join the surrounding grid.
- **Dialogs** = a Form in `Dialogs/`, `alert(Form(...), buttons=[], role="app-dialog")`; it closes itself with
  `self.raise_event("x-close-alert", value=...)`. Yes/no: `confirm(text, title=..., buttons=[("Cancel", False), ("Delete", True)])`.
- **Toasts** = `state.toast(msg, "ok" | "error")` (Anvil Notification with roles).
- **Server calls** = `state.call("fn", ...)` for normal flows (expected `{"ok": False, "error"}` -> toast, returns None);
  a page that shows a friendly state instead (not found, private) calls `anvil.server.call` and checks `ok` itself.
  Server functions: `@anvil.server.callable(require_user=True)`, `C.require_user()` / `C.require_admin()`, ownership
  checks, return plain dicts (`C.ok(...)` / `C.fail("...")`), never other people's emails. Tables are `client: none`.
- **JavaScript** only for engines Python is too slow for (canvas, SVG drawing, WebGL, audio, maps, PDF): put it in
  `theme/assets/<name>.js`, load it in head_html (then `python tools/assets.py`), wrap it in one Python module
  (`from anvil.js import window`) and/or a `Components/` custom component. Little Hero Books is the worked example.

- **Accessibility (WCAG 2.2 AA, the legal bar; 2026-11-04)**: tools/ui/a11y.js runs axe-core on every page (light +
  dark, guest + member) and fails on serious problems; add new pages to its PUBLIC/MEMBER lists. The rules:
  - Text colours reach 4.5:1 on every surface: check new tokens (`--c-faint`, `--c-accent` used as text, status
    colours on their `-soft` fills). Text on good/bad/warn fills is `var(--c-on-status)` (white light, ink dark).
  - Every field has a name: wrap it in `<label class="ui-field"><span>Caption</span>...</label>`, or
    `state.set_control_attr(box, "aria-label", "...")` when the caption isn't a label (set it AFTER `.items` on a
    DropDown: Anvil rebuilds the select). Name/email/phone/password get `autocomplete` (set_control_attr).
  - The page's title Label is a heading: `state.heading(label, 1)` (one per page; Labels render as divs).
  - Toggle buttons say they're on: `.ui-seg` buttons get aria-pressed from the "on" class automatically (app-kit.js);
    elsewhere `state.set_control_attr(btn, "aria-pressed", ...)`. Never `role="tablist"` without real tabs.
  - Messages that appear are read out: roles msg-error/msg-note get role alert/status automatically; other changing
    Labels: `state.live(label)`. Hidden text just for screen readers: Label role `sr`.
  - When a click redraws a RepeatingPanel, keep the keyboard's place: give the item's button a `data-key` and call
    `state.refocus(panel, key)` after the event (PlanPlate's Items/Chip). Buttons have no `.focus()`: `state.focus(btn)`.
  - Images: content images get real alt text (photos: their caption); decorative ones `alt=""`; a Button icon image
    is set to alt="" automatically. Hidden anti-spam fields: `tabindex=-1`, `autocomplete=off`.

- **Design kit (2026-11-05)**: `APP_MAKER/design/README.md` is the bar for every visual change (craft floor, the
  "AI-made" tells, motion rules, worst-case data). app.css carries its CSS between `design-kit:start/end` (easing and
  duration tokens, browser surfaces, text wrapping, press feedback, gentle reduced motion): every transition uses
  `--ease-*` / `--dur-*`, no `ease-in`, no `transition: all`, no eyebrow labels, no gradient text. Checks:
  `python -I APP_MAKER/tools/design_check.py photobooth` (source; check.py prints its summary) and tools/ui/design.js
  (rendered, desktop + phone, inside ui_test.py; add new pages to its PUBLIC/MEMBER). Deliberate exceptions:
  `design-ok: <rule>` comment on the line.

## Recipes

- **New table or column:** `db_schema` in anvil.yaml (same shape as the existing tables, `client: none`), then add it
  to server tests. Deploy, then the Schema Mismatch step. Personal data -> the legal kit (below).
- **New server function:** in a server module + tests in tools/testing/test_server.py (happy path, bad input,
  someone not allowed; public ones in `PUBLIC`).
- **Demo content:** DemoData.py (`is_demo=True`, `DEMO_TABLES`, children first).
- **Restyle:** tokens at the top of app.css (light and dark blocks), fonts in head_html, the spinner in theme.css
  (`python -I APP_MAKER/tools/loaders.py apply photobooth <preset>`), `LEGAL_THEME` in startup.py.
- **Icon:** edit theme/assets/icon.svg, `python -I tools/make_icons.py`, then `python tools/assets.py`.

## Photobooth recipes

- **New effect:** add `E(id, name, cat, kind, need, tip)` to `PB.EFFECTS` in pb-booth.js (kind prop/mask/game/gl/scene/
  crowd/aura/frame; need '' | 'face' | 'seg' | 'seg,face'), then draw it: a prop in `PB.PROPS` (pb-props.js, face-local
  coords), a shader in `PB.FX_SHADERS` (pb-fx.js), a scene in `PB.SCENES`, a frame in `PB.FRAMES`. Add it to `PB.SWIPE`
  if it should be in the swipe order. Keep it event-safe (weddings, offices).
- **New shot format:** `PB.FORMATS` + a `FLOWS[id]` function returning `keep(blob, kind, w, h, format, effect, thumbCv)`;
  shutter text in `SHUTTER` (Pages/Booth); landing list; flow.js.
- **New frame theme:** `THEMES` in pb-booth.js + `Shots.THEMES` (server) + `pb.THEMES`/`theme_label` (client).
- **Demo art:** edit tools/make_demo_art.py, run it, `python tools/assets.py`.

## Gotchas

- The UI tests need Chrome with `--use-angle=swiftshader --enable-unsafe-swiftshader --use-fake-ui-for-media-stream
  --use-fake-device-for-media-stream` (tools/live/drive.mjs). The fake camera makes the booth really shoot in flow.js.
- The booth and wall are `position: fixed` overlays: page scrollWidth can't see their overflow. phone.js checks
  `.bt *, .wl *` rects; full-screen grids need `grid-template-columns: minmax(0, 1fr)` or the chip rows widen them.
- Anvil roles become classes `anvil-role-<role>`: chip rows are `.anvil-role-bt-formats`, not `.bt-formats`.
- Engine API typed None until mounted: call it through `self._do("name", ...)` (Booth) or check `stage.api is not None`.
- Calling `ui_test.drive()` directly skips copying the app into the server: call `ui_test.start()` first.
- `Timer()` made in code never ticks: kiosk, wall polling and slides use `window.setTimeout` + `report_exceptions`.

- The local App Server (1.18) lags hosted Anvil: no `HtmlComponent.attrs` (use state.set_attr), `Notification(role=)`
  raises (state.toast falls back), notifications are `.anvil-alert[data-notify]`, components are wrapped in
  `<anvil-dropzone>` (app.css: `display: contents`). app.css styles both. Test on hosted Anvil too for big changes.
- Anvil's alert() without `large=True` is a 300 px modal: our role `app-dialog` widens it.
- Headless Chrome: Anvil's service worker breaks reused profiles (drive.mjs bypasses it); phone width needs device
  emulation (`MOBILE=390,844`), windows can't go below ~500 px.
- `require_secure_passwords` rejects leaked passwords: tests use random ones.
- Heredocs in the Bash tool mangle quotes: write files with the Write tool.
- A script's `el.focus()` doesn't always match `:focus-visible`, so tests check focus rings through the CSS rules,
  not computed styles. Never put `outline: none` on `input:focus` without `:not([type=checkbox]):not([type=radio])`.
- Never write Anvil's theme-colour token pattern (percent, `color:`, name, percent) in theme.css.

## Privacy & Terms (legal kit)

From `C:/Users/arkvi/Documents/CLAUDE/APP_MAKER/legal-kit`: change `apps/photobooth.json`, then there
`python -I build.py photobooth && python -I install.py photobooth` (writes theme/assets/legal-kit.js,
client_code/legal.py, server_code/legal_server.py and the head_html tag), then `python tools/assets.py` and deploy.
Sign-up keeps the tick box (`legal.consent_field()` in Pages/Auth). Feedback = Prepsto only ("Submit feedback").
- Client and server modules share ONE Python package: a server module can't have the same name as a client
  package or module (server `Items.py` + client `Items/` = "Cannot resolve imported module"). The template's example
  server module is `ExampleItems.py` for that reason.
