from anvil import *

from ._anvil_designer import ShotViewTemplate
from ... import pb, state

KIND = {"photo": "Photo", "gif": "GIF", "video": "Video clip"}


class ShotView(ShotViewTemplate):
    """One shot from My photos: look at it, Share, Save, get it on a phone, or delete it from this device.
    shot = pb.load(...) dict. Closes with "deleted" when it was deleted."""

    def __init__(self, shot, **properties):
        super().__init__(**properties)
        self.shot = shot
        video = shot["kind"] == "video"
        self.pic.visible = not video
        self.vid.visible = video
        state.set_attr(self.vid if video else self.pic, "src", shot["url"])
        what = pb.format_name(shot.get("format"))
        if shot.get("effect") not in (None, "", "none"):
            what += " with " + pb.effect_name(shot["effect"])
        self.title_label.text = what
        state.set_attr(self.pic, "alt", what)
        size = shot.get("size") or 0
        self.meta.text = "%s · %s%s" % (KIND.get(shot["kind"], "Photo"), "%.1f MB" % (size / 1048576.0) if size > 1048576 else "%d KB" % max(1, size // 1024),
                                        " · posted to a party wall" if shot.get("posted") else "")

    @handle("share_button", "click")
    def share_button_click(self, **event_args):
        r = pb.share(self.shot["id"], "My Photobooth " + KIND.get(self.shot["kind"], "photo").lower())
        if r == "unsupported":
            self.phone_button_click()
        elif r == "failed":
            state.toast("Sharing didn't work here. Use Save instead.", "error")

    @handle("save_button", "click")
    def save_button_click(self, **event_args):
        pb.save(self.shot["id"])

    @handle("phone_button", "click")
    def phone_button_click(self, **event_args):
        shot = pb.post(self.shot["id"], "", "")
        if shot:
            from ..PhoneLink import PhoneLink
            alert(PhoneLink(shot=shot), buttons=[], role="app-dialog")

    @handle("delete_button", "click")
    def delete_button_click(self, **event_args):
        if confirm("It's only on this device, so it's gone for good. Copies you shared or posted stay where they are.",
                   title="Delete this photo?", buttons=[("Cancel", False), ("Delete", True)], role="app-dialog"):
            pb.forget(self.shot["id"])
            self.raise_event("x-close-alert", value="deleted")
