from anvil import *

from ._anvil_designer import WallThumbTemplate
from ... import state


class WallThumb(WallThumbTemplate):
    """A small picture in the live wall's ribbon. item = a shot dict (+ "on" for the one on the big screen).
    A click raises x-show(key) so the wall shows that one now."""

    def __init__(self, **properties):
        super().__init__(**properties)
        s = self.item
        video = s["kind"] == "video"
        state.set_attr(self.pic, "src", "_/theme/clip-tile.svg" if video else s["url"])
        self.dom_nodes["clip"].hidden = not video
        self.btn.classes["on"] = bool(s.get("on"))
        state.set_attr(self.btn, "aria-label", "Show " + (s.get("caption") or "this photo"))
        state.set_attr(self.btn, "data-key", s["key"])

    def btn_click(self, event):
        self.parent.raise_event("x-show", key=self.item["key"])
