from anvil import *

from ._anvil_designer import RoomShotTemplate
from ... import state

STATUS = {"live": "On the wall", "pending": "Waiting", "hidden": "Hidden"}


class RoomShot(RoomShotTemplate):
    """One guest photo in the host's party room (and in Admin -> Photos). item = a shot dict (+ "party" in admin).
    Show / Hide / Delete call the server, then raise x-changed on the RepeatingPanel so the page reloads its list."""

    def __init__(self, **properties):
        super().__init__(**properties)
        s = self.item
        video = s["kind"] == "video"
        self.pic.visible = not video
        self.vid.visible = video
        state.set_attr(self.pic if not video else self.vid, "src", s["url"])
        label = (s.get("caption") or ("A guest's " + {"gif": "GIF", "video": "clip"}.get(s["kind"], "photo")))
        state.set_attr(self.pic, "alt", label)
        state.set_attr(self.vid, "aria-label", label)
        st = s.get("status") or "live"
        self.dom_nodes["status"].textContent = STATUS.get(st, st)
        self.dom_nodes["status"].className = "rs-status rs-" + st
        bits = [state.ago(s["created"])]
        if s.get("party"):
            bits.insert(0, s["party"])
        if s.get("caption"):
            bits.append(s["caption"])
        self.meta.text = " · ".join(bits)
        has_party = s.get("party") != "Phone link"
        self.approve_button.visible = st != "live" and has_party
        self.hide_button.visible = st == "live" and has_party
        state.set_control_attr(self.delete_button, "aria-label", "Delete this photo")
        if video:
            node = self.vid
            from anvil.js import get_dom_node
            el = get_dom_node(node)
            el.addEventListener("mouseenter", lambda e: getattr(el, "play")())
            el.addEventListener("mouseleave", lambda e: getattr(el, "pause")())

    def _set(self, status):
        if state.call("set_shot_status", self.item["key"], status) is not None:
            self.parent.raise_event("x-changed")

    @handle("approve_button", "click")
    def approve_button_click(self, **event_args):
        self._set("live")

    @handle("hide_button", "click")
    def hide_button_click(self, **event_args):
        self._set("hidden")

    @handle("delete_button", "click")
    def delete_button_click(self, **event_args):
        if confirm("It disappears from the wall and can't be brought back.", title="Delete this photo?",
                   buttons=[("Cancel", False), ("Delete", True)], role="app-dialog"):
            if state.call("delete_shot", self.item["key"]) is not None:
                self.parent.raise_event("x-changed")
