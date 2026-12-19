import json
import random

import anvil.js
import anvil.server
from anvil import *
from anvil.js import window

from ._anvil_designer import BoothTemplate
from ... import pb, router, state

TIMERS = [3, 5, 10]
KIOSK_MS = 25000  # party booth: back to the camera on its own after a shot nobody touches
SHUTTER = {"photo": "Take photo", "strip": "Take 4 photos", "boomerang": "Make a boomerang", "gif": "Make a GIF",
           "clone": "Clone me", "timewarp": "Start the time warp", "ghost": "Start the ghost trail",
           "stopmo": "Add a frame", "clip": "Record 5 seconds"}
CARDS = [
    "Everyone does their best surprised face", "Recreate a famous painting", "Pretend it's the year 1920",
    "Strike a superhero landing", "Everyone points at the shortest person", "Slow-motion high five",
    "Act out your favourite film in one pose", "Look like a band on an album cover", "Group hug, but dramatic",
    "Everybody yawns at the same time", "Pretend you just won the lottery", "Look like you're in a shampoo advert",
    "Make the tallest human tower you safely can", "Everyone copies the person on the left", "Show us your dance move",
    "Pretend the floor is lava", "Pose like statues in a museum", "The world's most serious team photo",
    "Pretend you're on a rollercoaster", "Make a heart with your hands", "Everyone looks at something off camera",
    "Pretend it's very windy", "Fake laugh until it turns into a real one", "Wedding-album classic, then chaos",
    "Show your inner superhero", "Pretend you're tiny and the camera is a giant", "Everyone does a different animal",
    "Look like a 90s school photo", "Pretend you're a weather presenter", "Everyone gives a thumbs up, except one",
    "Your best spy pose", "Pose like you're at the top of a mountain", "Pretend you're in a silent film",
    "Do the robot", "Pretend you just heard the best gossip", "Everyone salutes the camera",
    "Turn into a boy band (any gender welcome)", "Pretend you're riding a horse", "Look as if it's a magazine cover",
    "Pull a face, then switch faces with your neighbour",
]


class Booth(BoothTemplate):
    """The booth: the live camera with effects, chips for the shot format and the effect, one big shutter and,
    after a shot, Share / Save / Again (and Post to the wall when it's a party booth, #join/<code>).
    The camera and the engine stop when the page is left (router calls leave())."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.code = (args[0] if args else "").strip().upper()
        self.party = {}
        self.s: dict = {"format": "photo", "effect": "none", "cam": "off", "busy": False, "timer": 3, "sound": True,
                        "smileSnap": False, "stopmo": 0, "ml": "off", "clipSound": "tada"}
        self.cat = "hats"
        self.rid = ""
        self.posted_key = ""
        self.kiosk_t = 0
        self._shown = False
        self.waits = True
        m = pb.menu()
        self.sounds = m["sounds"]
        self.cat_panel.add_event_handler("x-pick", self._pick)
        self.effect_panel.add_event_handler("x-pick", self._pick)
        self.format_panel.add_event_handler("x-pick", self._pick)
        self.tray.visible = False
        self.card_box.visible = False
        self.result_box.visible = False
        self.result_vid.visible = False
        self.nocam_box.visible = False
        self._key = anvil.js.report_exceptions(self._keydown)
        self._kiosk_fire = anvil.js.report_exceptions(self._kiosk_back)
        for el, name in [(self.cat_panel, "Effect groups"), (self.effect_panel, "Effects"), (self.format_panel, "Shot type")]:
            state.set_attr(el, "role", "group")
            state.set_attr(el, "aria-label", name)
        state.set_control_attr(self.effects_button, "aria-expanded", "false")
        state.set_control_attr(self.effects_button, "aria-controls", "bt-tray")
        state.live(self.status_label)
        if self.code:
            self._load_party()
        else:
            state.set_attr(self.close_link, "href", router.href(router.home_page()))
        self._chips()

    # ---- party booth (#join/CODE)
    def _load_party(self):
        r = anvil.server.call("party_public", self.code)
        state.set_attr(self.close_link, "href", "#landing")
        if not r.get("ok"):
            self.party_pill.text = "No party with code " + self.code
            self.party_pill.visible = True
            state.toast(r.get("error") or "That party code didn't work.", "error")
            self.code = ""
            return
        self.party = r["party"]
        p = self.party
        self.party_pill.text = p["name"] + ("" if p["open"] else " · wall closed")
        self.party_pill.visible = True

    def _do(self, name, *args):
        """Call the engine, if it is running."""
        api = self.stage.api
        if api is None:
            return None
        return getattr(api, name)(*args)

    # ---- start and stop
    @handle("", "show")
    def form_show(self, **event_args):
        if self._shown:
            return
        self._shown = True
        p = self.party
        self.stage.mount(p.get("name", ""), p.get("theme", "classic"), "photobooth.arvifun.com" if p else "")
        window.document.addEventListener("keydown", self._key)
        self._camera()
        window.UI_READY = True

    def leave(self):
        window.document.removeEventListener("keydown", self._key)
        self._kiosk_stop()
        self.stage.unmount()

    @handle("", "hide")
    def form_hide(self, **event_args):
        self.leave()

    def _camera(self):
        api = self.stage.api
        if api is not None:
            api.start()

    # ---- the engine tells us what's happening
    @handle("stage", "x_state")
    def stage_x_state(self, data, **event_args):
        old = self.s
        self.s = data
        if old.get("format") != data["format"] or old.get("effect") != data["effect"]:
            self._chips()
        self._controls()

    @handle("stage", "x_effect")
    def stage_x_effect(self, effect, **event_args):
        e = self._effect(effect)
        if e and e.get("cat") and e["cat"] != self.cat:
            self.cat = e["cat"]
        self._chips()

    def _effect(self, eid):
        for e in pb.menu()["effects"]:
            if e["id"] == eid:
                return e
        return None

    def _controls(self):
        s = self.s
        cam = s["cam"]
        live = cam in ("on", "photo")
        self.nocam_box.visible = not live
        if cam == "starting":
            self.nocam_title.text, self.nocam_text.text = "Starting the camera", "If your browser asks, choose Allow."
        elif cam == "denied":
            self.nocam_title.text = "The camera is blocked"
            self.nocam_text.text = "Click the camera icon in the address bar, choose Allow, then press the button below. Or use a photo."
        elif cam == "none":
            self.nocam_title.text = "No camera here"
            self.nocam_text.text = "This device has no camera we can use. You can still play with a photo."
        else:
            self.nocam_title.text, self.nocam_text.text = "Let's turn the camera on", "Your browser will ask first. The camera picture stays on this device."
        self.camera_button.visible = cam != "none"
        busy = bool(s["busy"])
        fmt = s["format"]
        self.shoot_button.text = "Cancel" if busy else SHUTTER.get(fmt, "Take photo")
        self.shoot_button.role = ["bt-shutter", "busy"] if busy else ["bt-shutter", "fmt-" + fmt]
        self.shoot_button.enabled = live
        n = s.get("stopmo", 0)
        self.done_button.visible = fmt == "stopmo" and not busy
        self.done_button.text = "Done (%d)" % n if n else "Done"
        self.done_button.enabled = n >= 2
        self.sound_pick.visible = fmt == "clip" and not busy
        self.sound_pick.text = "Sound: " + self._sound_name(s.get("clipSound", "tada"))
        for b in (self.flip_button, self.dice_button, self.timer_button, self.effects_button):
            b.enabled = not busy
        self.timer_button.text = "%ds" % s.get("timer", 3)
        self._toggle(self.sound_button, s.get("sound"), "Sound on", "Sound off")
        self._toggle(self.smile_button, s.get("smileSnap"), "Smile to snap: on", "Smile to snap: off")
        ml = s.get("ml")
        msg = ""
        if ml == "loading":
            msg = "Getting the face tracker ready..."
        elif ml == "failed":
            msg = "This effect can't run on this device. Try a mirror or a style."
        elif ml == "ready" and live and not busy and not s.get("faces") and "face" in (self._effect(s["effect"]) or {}).get("need", ""):
            msg = "Looking for a face: step into the light"
        self.status_label.text = msg
        self.status_label.visible = bool(msg)

    def _toggle(self, btn, on, on_text, off_text):
        btn.text = on_text if on else off_text
        state.set_control_attr(btn, "aria-pressed", "true" if on else "false")
        roles = [r for r in btn.role if r != "on"] if isinstance(btn.role, list) else ["bt-tool"]
        btn.role = roles + ["on"] if on else roles

    def _sound_name(self, sid):
        for s in self.sounds:
            if s["id"] == sid:
                return s["name"]
        return "Ta-da"

    # ---- chips: categories, effects, formats
    def _chips(self):
        key = state.focus_key()
        m = pb.menu()
        eff = self.s.get("effect", "none")
        fmt = self.s.get("format", "photo")
        self.format_panel.items = [{"id": f["id"], "label": f["name"], "on": f["id"] == fmt, "group": "format", "tip": f["hint"]}
                                   for f in m["formats"]]
        self.cat_panel.items = [{"id": c["id"], "label": c["name"], "on": c["id"] == self.cat, "group": "cat"} for c in m["categories"]]
        effects = [{"id": "none", "label": "No effect", "on": eff == "none", "group": "effect"}]
        effects += [{"id": e["id"], "label": e["name"], "on": e["id"] == eff, "group": "effect", "tip": e.get("tip", "")}
                    for e in m["effects"] if e.get("cat") == self.cat]
        self.effect_panel.items = effects
        if key:
            for panel in (self.format_panel, self.cat_panel, self.effect_panel):
                state.refocus(panel, key)

    def _pick(self, id, group, **event_args):
        api = self.stage.api
        if api is None:
            return
        self._kiosk_stop()
        if group == "format":
            api.setFormat(id)
        elif group == "cat":
            self.cat = id
            self._chips()
        elif group == "effect":
            api.setEffect(id)

    # ---- buttons
    @handle("shoot_button", "click")
    def shoot_button_click(self, **event_args):
        api = self.stage.api
        if api is None:
            return
        if self.s.get("busy"):
            api.cancel()
            return
        self.tray.visible = False
        self.card_box.visible = False
        state.set_control_attr(self.effects_button, "aria-expanded", "false")
        api.shoot()

    @handle("done_button", "click")
    def done_button_click(self, **event_args):
        if self.stage.api is not None:
            self.stage.api.done()

    @handle("sound_pick", "click")
    def sound_pick_click(self, **event_args):
        ids = [s["id"] for s in self.sounds]
        cur = self.s.get("clipSound", "tada")
        nxt = ids[(ids.index(cur) + 1) % len(ids)] if cur in ids else ids[0]
        self._do("setClipSound", nxt)

    @handle("effects_button", "click")
    def effects_button_click(self, **event_args):
        self.tray.visible = not self.tray.visible
        state.set_control_attr(self.effects_button, "aria-expanded", "true" if self.tray.visible else "false")

    @handle("timer_button", "click")
    def timer_button_click(self, **event_args):
        t = self.s.get("timer", 3)
        self._do("setTimer", TIMERS[(TIMERS.index(t) + 1) % len(TIMERS)] if t in TIMERS else 3)

    @handle("sound_button", "click")
    def sound_button_click(self, **event_args):
        self._do("setSound", not self.s.get("sound"))

    @handle("smile_button", "click")
    def smile_button_click(self, **event_args):
        self._do("setSmileSnap", not self.s.get("smileSnap"))

    @handle("flip_button", "click")
    def flip_button_click(self, **event_args):
        self._do("flip")

    @handle("dice_button", "click")
    def dice_button_click(self, **event_args):
        text = self._do("surprise")
        if not text:
            return
        picked = json.loads(text)
        e = self._effect(picked["effect"])
        if e and e.get("cat"):
            self.cat = e["cat"]
        self._chips()

    @handle("card_button", "click")
    def card_button_click(self, **event_args):
        self.card_text.text = random.choice(CARDS)
        self.card_box.visible = True

    @handle("card_next", "click")
    def card_next_click(self, **event_args):
        old = self.card_text.text
        while self.card_text.text == old:
            self.card_text.text = random.choice(CARDS)

    @handle("card_close", "click")
    def card_close_click(self, **event_args):
        self.card_box.visible = False

    @handle("camera_button", "click")
    def camera_button_click(self, **event_args):
        self._camera()

    @handle("photo_button", "click")
    def photo_button_click(self, **event_args):
        anvil.js.get_dom_node(self.file_input).click()

    def file_change(self, event):
        input_el = event.target
        r = self._do("useInput", input_el)
        if r == "bad":
            state.toast("That file isn't a picture we can open.", "error")

    # ---- keyboard: Space shoots, arrows change the effect, Esc closes what's open
    def _keydown(self, event):
        key = getattr(event, "key", None)
        tag = (getattr(event.target, "tagName", "") or "").lower()
        if tag in ("input", "textarea", "select", "button", "a"):
            if key != "Escape":
                return
        api = self.stage.api
        if api is None:
            return
        if key == "Escape":
            if self.result_box.visible:
                self._again()
            elif self.tray.visible or self.card_box.visible:
                self.tray.visible = self.card_box.visible = False
            else:
                return
        elif self.result_box.visible:
            return
        elif key in (" ", "Enter"):
            self.shoot_button_click()
        elif key == "ArrowRight":
            api.next(1)
        elif key == "ArrowLeft":
            api.next(-1)
        else:
            return
        event.preventDefault()

    # ---- the finished shot
    @handle("stage", "x_result")
    def stage_x_result(self, data, **event_args):
        self.rid = data["id"]
        self.posted_key = ""
        video = data["kind"] == "video"
        self.result_img.visible = not video
        self.result_vid.visible = video
        state.set_attr(self.result_vid if video else self.result_img, "src", data["url"])
        what = pb.format_name(data.get("format"))
        if data.get("effect") not in (None, "", "none"):
            what += " with " + pb.effect_name(data["effect"])
        state.set_attr(self.result_img, "alt", what)
        p = self.party
        can_post = bool(p) and bool(p.get("open"))
        self.post_button.visible = can_post
        self.post_button.enabled = True
        self.post_button.text = "Post to the party wall"
        self.unpost_button.visible = False
        if p and not p.get("open"):
            self.result_note.text = "The host has closed the wall, but you can still share or save it."
        elif can_post:
            self.result_note.text = "Kept on this device. Post it so it shows on the big screen."
        else:
            self.result_note.text = "Kept in My photos on this device only."
        self.result_box.visible = True
        self._kiosk_start()
        state.focus(self.post_button if can_post else self.share_button)

    def _again(self):
        self._kiosk_stop()
        self.result_box.visible = False
        getattr(anvil.js.get_dom_node(self.result_vid), "pause")()
        state.focus(self.shoot_button)

    @handle("again_button", "click")
    def again_button_click(self, **event_args):
        self._again()

    @handle("share_button", "click")
    def share_button_click(self, **event_args):
        self._kiosk_stop()
        r = pb.share(self.rid, "My Photobooth shot")
        if r == "unsupported":
            self.phone_button_click()
        elif r == "failed":
            state.toast("Sharing didn't work here. Try Save, or get it on your phone.", "error")

    @handle("save_button", "click")
    def save_button_click(self, **event_args):
        self._kiosk_stop()
        if pb.save(self.rid):
            state.toast("Saved to your downloads", "ok")

    @handle("phone_button", "click")
    def phone_button_click(self, **event_args):
        self._kiosk_stop()
        self.phone_button.enabled = False
        try:
            shot = pb.post(self.rid, "", "")
        finally:
            self.phone_button.enabled = True
        if shot:
            from ...Dialogs.PhoneLink import PhoneLink
            alert(PhoneLink(shot=shot), buttons=[], role="app-dialog")

    @handle("post_button", "click")
    def post_button_click(self, **event_args):
        self._kiosk_stop()
        self.post_button.enabled = False
        self.post_button.text = "Posting..."
        shot = pb.post(self.rid, self.code, "")
        if not shot:
            self.post_button.enabled = True
            self.post_button.text = "Post to the party wall"
            return
        self.posted_key = shot["key"]
        if shot.get("status") == "pending":
            self.post_button.text = "Sent to the host"
            self.result_note.text = "The host shows photos on the wall after a quick look."
        else:
            self.post_button.text = "On the wall!"
            self.result_note.text = "Look up: it's on the big screen."
        self.unpost_button.visible = True
        self._kiosk_start()

    @handle("unpost_button", "click")
    def unpost_button_click(self, **event_args):
        if self.posted_key and state.call("remove_my_shot", self.posted_key) is not None:
            self.posted_key = ""
            self.unpost_button.visible = False
            self.post_button.enabled = True
            self.post_button.text = "Post to the party wall"
            self.result_note.text = "Taken back. It's only on this device now."
            state.toast("Removed from the wall", "ok")

    # ---- kiosk: a party booth goes back to the camera by itself
    def _kiosk_start(self):
        self._kiosk_stop()
        if self.party:
            self.kiosk_t = window.setTimeout(self._kiosk_fire, KIOSK_MS)

    def _kiosk_stop(self):
        if self.kiosk_t:
            window.clearTimeout(self.kiosk_t)
            self.kiosk_t = 0

    def _kiosk_back(self):
        self.kiosk_t = 0
        if self.result_box.visible:
            self._again()
