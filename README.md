# Photobooth

A free party photobooth that runs in the browser: face-tracked bunny ears and Santa hats, funhouse mirrors, a trip
to the moon, strips, GIFs, boomerangs and short clips. Guests use it on their own phones or on a shared tablet;
hosts get a QR code and a live wall for the TV. Classy enough for weddings and work events. Built on
[Anvil](https://anvil.works) as native Anvil Forms (Python + HTML templates, a layout, custom components,
RepeatingPanels), with the camera engine in JavaScript.

- **App repo:** github.com/arkulinskis/photobooth (branch `master`). Anvil pulls `master`.
- **Live:** https://photobooth.arvifun.com (ArviFun games hub; to be connected in Anvil)

## What it does

**The booth** (`#booth`, full screen, no account)
- One screen: live camera, one big shutter, swipe or tap the shot type, an Effects tray. Space shoots, arrows change
  the effect, Esc closes. Smile to snap (the countdown starts when everyone smiles), 3/5/10 s timer, sounds on/off,
  flip camera, **Surprise me** (random format + effect) and **challenge cards** (40 office-safe pose prompts).
- **Nine shot types:** Photo, Strip (4 poses, captioned), Boomerang (ping-pong GIF), GIF (6-pose flipbook),
  Clone me (3 of you), Time warp (a sweeping line freezes the picture), Ghost trail, Stop-motion (tap per frame,
  onion skin, Done), Mini clip (5 s video with a ta-da, drumroll, applause, boing or party horn).
- **About 70 effects in 8 groups**, all on the device:
  - Hats & ears (face-tracked, MediaPipe): bunny ears (perk up when you raise your eyebrows), Santa hat, reindeer
    antlers with red nose, elf hat, crown, tiara, flower crown, party hat, top hat + monocle, viking, graduation cap, halo...
  - Masks that copy your blinks, smile and mouth: bear, robot, frog.
  - Party tricks: speech bubbles with office-safe one-liners, a crowd cheering behind you, confetti when you smile...
  - Face fun (WebGL warps on the tracked face): big eyes, tiny eyes, bobble head, big nose, alien, long face...
  - Places (selfie segmentation, no green screen): moon, space, under the sea, dinosaurs, beach, party, snow globe, red carpet.
  - Mirrors: tall, wide, hourglass, wavy, swirl, bulge, pinch, fisheye, twin, kaleidoscope, ripple, tiny planet.
  - Styles: comic, pixel, VHS, thermal, sketch, pop art, old film, noir, glow, dreamy, duotone.
  - Frames: magazine cover, employee of the month, breaking news, wanted poster, award.
- After the shot: **Share** (the phone's share sheet), **Save**, **Again**; **Get it on another phone** parks it for
  7 days behind a QR code (for laptop/tablet booths). Every shot is kept in **My photos** on the device (IndexedDB).

**Parties** (hosts need a free account)
- **Start a party:** name, frame (Classic, Wedding, Office party, Birthday, Holiday: the name is printed under every
  photo), approve-first on/off. You get a code and a QR code; print a table card.
- **Guests** open `#join/CODE` (no account): the booth with the party frame and **Post to the party wall** (and
  **Take it back**). A party booth returns to the camera by itself 25 s after each shot (kiosk mode).
- **Live wall** `#wall/CODE` for the TV: one big polaroid at a time, new posts jump the queue, ribbon of thumbnails,
  QR code + code, full screen, pause. Polls every 6 s.
- **Party room** `#room/<id>`: invite QR + link, settings (rename, frame, approve-first, open/close the wall), every
  photo filtered by All / Waiting / On the wall / Hidden with Show / Hide / Delete, **Download all** (zip), delete the party.
- Photo links expire after 7 days, parties after 90 (tidied on use).

**Also:** `#gallery` My photos (open, share, save, delete, Download all as zip, delete all); `#p/<key>` the photo
page a QR code opens; demo party **HELLO** ("Ines & Theo's wedding", 8 cartoon photos) to show the wall; Admin ->
Photos (moderate every posted photo), overview counts, users, demo data; Privacy & Terms; Prepsto "Submit feedback".

## Setting it up in Anvil (once)

1. Anvil editor: **Create app -> Clone from GitHub**, paste `https://github.com/arkulinskis/photobooth`.
2. Check the **Users** service (email + password, Continue with Google, sign-up on).
3. Accept the **Schema Mismatch** alert with **"The schema of the source code is correct"** (tables `parties`, `shots`).
4. **App Secrets**: create `admin_emails` = your email (never written in the code). Run it, sign in with **Continue with
   Google** using that email (it becomes the admin), then **Publish**.
5. Admin status report (users, rows, errors): `/_/api/admin/status` while signed in as an admin.
6. Lifetime access ($34, optional): everything stays free until you add the App Secret `stripe_secret_key`.
   Steps: `APP_MAKER/money/lifetime/STRIPE_SETUP.md`.

## Working on it

See `.claude/skills/photobooth/SKILL.md`. In short:

```
python tools/check.py                    # Anvil's validator, JS syntax, asset hashes, server tests -> ALL CHECKS PASSED
python -I tools/ui_test.py               # the real app in the Anvil App Server (Docker) driven by headless Chrome
                                         # (fake camera + SwiftShader WebGL, so the booth really shoots)
python -I tools/ui_test.py --shots DIR   # + screenshots of every page (desktop/phone, light/dark, guest/member)
python -I tools/make_demo_art.py         # redraw the demo photos and illustrations (theme/assets/*.svg)
git push origin master                   # deploy
```

## Project layout

```
client_code/    startup.py, router.py, state.py, pb.py (bridge to the engine), auth.py, legal.py
                Layouts/Shell; Pages/ Landing, Booth (booth + #join), Gallery, Wall, Shot, Home, Room, Auth, Profile, Admin
                Components/ Stage (the camera engine), QrCode; Items/ Chip, AlbumTile, PartyCard, RoomShot, WallThumb, ...
                Dialogs/ NewParty, ShotView, PhoneLink, ...
server_code/    Shots.py (guests: party_public, post_shot, remove_my_shot, get_shot, wall_feed, /shot/:key endpoint),
                Parties.py (hosts), Admin.py, DemoData.py, common.py, Accounts.py, SchemaCheck.py, ...
theme/assets/   pb-booth.js (engine + formats), pb-fx.js (WebGL warps/styles), pb-props.js (props, masks, scenes, frames),
                pb-ml.js (MediaPipe), pb-gif.js (GIF encoder, zip, IndexedDB album), pb-qrgen.js (qrcode-generator),
                app.css, demo-*.svg, icon.svg
tools/          check.py, assets.py, make_demo_art.py, ui_test.py + ui/, live/drive.mjs, testing/
```

Third-party code: MediaPipe Tasks Vision 0.10.14 (Apache 2.0, from jsDelivr; models from Google storage) and
qrcode-generator 1.4.4 (MIT, bundled).
