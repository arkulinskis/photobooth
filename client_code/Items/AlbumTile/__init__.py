from anvil import *

from ._anvil_designer import AlbumTileTemplate
from ... import pb, state

KIND = {"photo": "", "gif": "GIF", "video": "Clip"}


class AlbumTile(AlbumTileTemplate):
    """One shot in My photos (this device's album). item = {id, created, kind, format, effect, thumb, posted}.
    A click raises x-open(id) on the RepeatingPanel."""

    def __init__(self, **properties):
        super().__init__(**properties)
        it = self.item
        state.set_attr(self.thumb, "src", it.get("thumb") or "_/theme/icon.svg")
        kind = KIND.get(it.get("kind"), "")
        what = pb.format_name(it.get("format")) + (" with " + pb.effect_name(it.get("effect")) if it.get("effect") not in (None, "", "none") else "")
        self.dom_nodes["kind"].textContent = kind
        self.dom_nodes["kind"].hidden = not kind
        self.dom_nodes["posted"].hidden = not it.get("posted")
        state.set_attr(self.tile, "aria-label", "Open: " + what)
        state.set_attr(self.tile, "data-key", it["id"])

    def tile_click(self, event):
        self.parent.raise_event("x-open", id=self.item["id"])
