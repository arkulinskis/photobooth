import anvil.server
from anvil import *

from ._anvil_designer import ShotTemplate
from ... import pb, state


class Shot(ShotTemplate):
    """#p/<key>: one photo someone sent to their phone from a booth (a QR code). Share or save it from here."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.key = args[0] if args else ""
        self.rid = ""
        self.vid.visible = False
        state.heading(self.title_label, 1)
        r = anvil.server.call("get_shot", self.key)
        if not r.get("ok"):
            self.card.visible = False
            state.heading(self.gone_text, 1)
            self.gone_text.text = r.get("error") or "This photo link doesn't work."
            return
        self.gone_box.visible = False
        s = r["shot"]
        self.shot = s
        video = s["kind"] == "video"
        self.pic.visible = not video
        self.vid.visible = video
        state.set_attr(self.vid if video else self.pic, "src", s["url"])
        self.caption.text = s.get("caption") or s.get("party") or "Photobooth"
        self.title_label.text = {"video": "Here's your clip", "gif": "Here's your GIF"}.get(s["kind"], "Here's your photo")
        if s.get("expires"):
            self.expiry.text = "This link stops working on %s. Save it before then." % state.short_date(s["expires"])

    def _ready(self):
        if not self.rid:
            ext = {"video": "mp4" if "mp4" in self.shot["mime"] else "webm", "gif": "gif"}.get(self.shot["kind"], "jpg")
            loaded = pb.load_url(self.shot["url"], "photobooth." + ext)
            if not loaded:
                state.toast("The photo didn't download. Check your connection and try again.", "error")
                return ""
            self.rid = loaded["id"]
        return self.rid

    @handle("share_button", "click")
    def share_button_click(self, **event_args):
        rid = self._ready()
        if rid:
            r = pb.share(rid, "My Photobooth shot")
            if r in ("unsupported", "failed"):
                state.toast("This browser can't share files. Press Save instead.", "error")

    @handle("save_button", "click")
    def save_button_click(self, **event_args):
        rid = self._ready()
        if rid and pb.save(rid):
            state.toast("Saved", "ok")
