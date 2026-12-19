import json

from anvil import *
from anvil.js import window

from ._anvil_designer import GalleryTemplate
from ... import pb, state


class Gallery(GalleryTemplate):
    """My photos: this device's album (IndexedDB, newest first, the latest 200). Open one to share, save or delete it."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.title_label, 1)
        self.grid.add_event_handler("x-open", self._open)
        self._load()

    def _load(self):
        items = pb.album()
        self.grid.items = items
        n = len(items)
        self.count_label.text = state.plural(n, "shot") + " on this device" if n else ""
        self.empty_box.visible = n == 0
        self.grid.visible = self.foot.visible = self.zip_button.visible = n > 0

    def _open(self, id, **event_args):
        shot = pb.load(id)
        if not shot:
            state.toast("That photo couldn't be opened. It may have been deleted.", "error")
            self._load()
            return
        from ...Dialogs.ShotView import ShotView
        if alert(ShotView(shot=shot), buttons=[], role="app-dialog", large=True) == "deleted":
            self._load()

    @handle("zip_button", "click")
    def zip_button_click(self, **event_args):
        self.zip_button.enabled = False
        self.zip_button.text = "Packing..."
        try:
            n = window.PB.saveAlbumZip("photobooth-photos.zip")
        finally:
            self.zip_button.enabled = True
            self.zip_button.text = "Download all"
        if n:
            state.toast("%s packed into one zip" % state.plural(n, "shot"), "ok")

    @handle("clear_button", "click")
    def clear_button_click(self, **event_args):
        if confirm("Every photo, GIF and clip in My photos on this device is deleted. Copies you shared or posted stay where they are.",
                   title="Delete all from this device?", buttons=[("Cancel", False), ("Delete all", True)], role="app-dialog"):
            window.PB.store.clear()
            state.toast("My photos is empty now", "ok")
            self._load()
