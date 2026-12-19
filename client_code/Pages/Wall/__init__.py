import anvil.js
import anvil.server
from anvil import *
from anvil.js import window

from ._anvil_designer import WallTemplate
from ... import router, state

POLL_MS = 6000
SLIDE_MS = 6500


class Wall(WallTemplate):
    """The live wall for a party's big screen (#wall/CODE): one big polaroid at a time, the newest posts jump the queue,
    a ribbon of thumbnails, and the QR code guests scan to open the party booth on their phones. No header or footer."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.code = (args[0] if args else "").strip().upper()
        self.party: dict = {}
        self.shots: list = []
        self.seen: dict = {}
        self.queue: list = []
        self.cur = ""
        self.paused = False
        self.poll_t = 0
        self.slide_t = 0
        self.alive = True
        self._poll_fire = anvil.js.report_exceptions(self._poll)
        self._slide_fire = anvil.js.report_exceptions(self._slide)
        self.ribbon.add_event_handler("x-show", self._pick)
        self.big_vid.visible = False
        self.missing_box.visible = False
        self.dom_nodes["site"].textContent = window.location.host
        state.heading(self.party_label, 1)
        state.live(self.count_label)
        r = anvil.server.call("wall_feed", self.code)
        if not r.get("ok"):
            self.wall.visible = False
            self.missing_box.visible = True
            self.missing_text.text = r.get("error") or "This wall couldn't be opened."
            return
        self.party = r["party"]
        self.party_label.text = self.party["name"]
        self.code_label.text = self.code
        self.qr.text = router.link("join", self.code)
        self._take(r, first=True)
        self._slide()
        self.poll_t = window.setTimeout(self._poll_fire, POLL_MS)

    def leave(self):
        self.alive = False
        window.clearTimeout(self.poll_t)
        window.clearTimeout(self.slide_t)

    @handle("", "hide")
    def form_hide(self, **event_args):
        self.leave()

    # ---- data
    def _take(self, r, first=False):
        shots = r["shots"]
        fresh = [s for s in shots if s["key"] not in self.seen]
        for s in shots:
            self.seen[s["key"]] = True
        if not first and fresh:
            self.queue = [s["key"] for s in fresh] + [k for k in self.queue if k not in [f["key"] for f in fresh]]
        keys = [s["key"] for s in shots]
        self.shots = shots
        if self.cur and self.cur not in keys:
            self.cur = ""  # the host hid it
        self.count_label.text = state.plural(r.get("total", len(shots)), "photo") + " so far"
        self.empty_box.visible = not shots
        self.frame.visible = bool(shots)
        self.party = r["party"]
        if not self.party["open"]:
            self.empty_title.text = "This party's wall is closed"

    def _poll(self):
        if not self.alive:
            return
        try:
            r = anvil.server.call_s("wall_feed", self.code)
        except Exception:
            r = None  # a hiccup in the venue's Wi-Fi: keep showing what we have, try again
        if r and r.get("ok") and self.alive:
            fresh = len([s for s in r["shots"] if s["key"] not in self.seen])
            self._take(r)
            if fresh and not self.paused:
                window.clearTimeout(self.slide_t)
                self._slide()
            else:
                self._ribbon()
        if self.alive:
            self.poll_t = window.setTimeout(self._poll_fire, POLL_MS)

    # ---- the slideshow
    def _next_key(self):
        if self.queue:
            return self.queue.pop(0)
        keys = [s["key"] for s in self.shots]
        if not keys:
            return ""
        if self.cur in keys:
            return keys[(keys.index(self.cur) + 1) % len(keys)]
        return keys[0]

    def _slide(self):
        if not self.alive:
            return
        if not self.paused:
            k = self._next_key()
            if k:
                self._show(k)
        self.slide_t = window.setTimeout(self._slide_fire, SLIDE_MS)

    def _show(self, key):
        shot = None
        for s in self.shots:
            if s["key"] == key:
                shot = s
        if shot is None:
            return
        self.cur = key
        video = shot["kind"] == "video"
        self.big_img.visible = not video
        self.big_vid.visible = video
        if video:
            state.set_attr(self.big_vid, "src", shot["url"])
        else:
            state.set_attr(self.big_img, "src", shot["url"])
            state.set_attr(self.big_img, "alt", shot["caption"] or "A guest's photo")
        self.big_caption.text = shot["caption"] or self.party["name"]
        el = anvil.js.get_dom_node(self.frame)
        el.classList.remove("drop")
        getattr(el, "offsetWidth")  # restart the drop-in animation
        el.classList.add("drop")
        el.style.setProperty("--tilt", "%ddeg" % ((sum([ord(c) for c in key]) % 7) - 3))
        self._ribbon()

    def _ribbon(self):
        self.ribbon.items = [dict(s, on=s["key"] == self.cur) for s in self.shots[:24]]

    def _pick(self, key, **event_args):
        window.clearTimeout(self.slide_t)
        self._show(key)
        self.slide_t = window.setTimeout(self._slide_fire, SLIDE_MS * 2)

    # ---- buttons
    @handle("full_button", "click")
    def full_button_click(self, **event_args):
        doc = window.document
        if doc.fullscreenElement:
            doc.exitFullscreen()
            self.full_button.text = "Full screen"
        else:
            go = getattr(doc.documentElement, "requestFullscreen", None)
            if go:
                go()
                self.full_button.text = "Exit full screen"

    @handle("pause_button", "click")
    def pause_button_click(self, **event_args):
        self.paused = not self.paused
        self.pause_button.text = "Play" if self.paused else "Pause"
        self.pause_button.role = ["btn", "btn-sm", "ic-play" if self.paused else "ic-pause"]
