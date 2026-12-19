import json

import anvil.server
from anvil import *
from anvil.js import window

from ._anvil_designer import RoomTemplate
from ... import pb, router, state

FILTERS = ["all", "pending", "live", "hidden"]
EMPTY = {"all": "No photos yet", "pending": "Nothing waiting for you", "live": "Nothing on the wall yet",
         "hidden": "No hidden photos"}


class Room(RoomTemplate):
    """One party for its host (#room/<id>): the invite QR and link, settings (name, frame, approve-first, open wall),
    every photo with Show / Hide / Delete, Download all, and Delete the party."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        self.party_id = args[0] if args else ""
        self.party: dict = {}
        self.shots: list = []
        self.theme = "classic"
        self.filter = "all"
        self.grid.add_event_handler("x-changed", self._load)
        self.theme_panel.add_event_handler("x-pick", self._pick_theme)
        state.heading(self.title_label, 1)
        state.set_attr(self.theme_panel, "role", "group")
        state.set_attr(self.theme_panel, "aria-labelledby", "rm-theme-label")
        self._load()

    def _load(self, **event_args):
        r = anvil.server.call("get_room", self.party_id)
        if not r.get("ok"):
            state.toast(r.get("error") or "That party couldn't be opened.", "error")
            router.go("home")
            return
        first = not self.party
        self.party = r["party"]
        self.shots = r["shots"]
        p = self.party
        self.title_label.text = p["name"]
        c = p.get("counts") or {}
        self.sub_label.text = "Code %s · %d on the wall · %d waiting · %d hidden%s" % (
            p["code"], c.get("live", 0), c.get("pending", 0), c.get("hidden", 0), "" if p["open"] else " · wall closed")
        join = router.link("join", p["code"])
        self.qr.text = join
        self.code_label.text = p["code"]
        self.dom_nodes["join_link"].textContent = join
        self.dom_nodes["join_link"].setAttribute("href", join)
        state.set_attr(self.booth_link, "href", router.href("join", p["code"]))
        state.set_attr(self.wall_link, "href", router.href("wall", p["code"]))
        state.set_attr(self.wall_link, "aria-label", "Open the live wall (opens a new tab)")
        self.dom_nodes["print_name"].textContent = p["name"]
        self.dom_nodes["print_code"].textContent = "or go to %s and enter %s" % (window.location.host, p["code"])
        window.PB.qr(self.dom_nodes["print_qr"], join, "")
        if first:
            self.name_box.text = p["name"]
            self.theme = p["theme"]
            self.approve_box.checked = p["approve"]
            self.open_box.checked = p["open"]
            self._themes()
            if c.get("pending"):
                self.filter = "pending"
        self._show()

    def _show(self):
        shots = self.shots if self.filter == "all" else [s for s in self.shots if s["status"] == self.filter]
        self.grid.items = shots
        self.grid.visible = bool(shots)
        self.empty_box.visible = not shots
        self.empty_text.text = EMPTY[self.filter]
        for f, el in zip(FILTERS, [self.f_all, self.f_pending, self.f_live, self.f_hidden]):
            el.classes["on"] = f == self.filter
        self.zip_button.visible = bool([s for s in self.shots if s["status"] != "hidden"])

    def filter_click(self, event):
        self.filter = event.currentTarget.getAttribute("data-f")
        self._show()

    # ---- settings
    def _themes(self):
        key = state.focus_key()
        self.theme_panel.items = [{"id": t, "label": pb.theme_label(t), "on": t == self.theme, "group": "theme"} for t in pb.THEMES]
        state.refocus(self.theme_panel, key)

    def _pick_theme(self, id, group, **event_args):
        self.theme = id
        self._themes()

    @handle("save_button", "click")
    def save_button_click(self, **event_args):
        self.settings_msg.visible = False
        r = anvil.server.call("update_party", self.party_id, self.name_box.text or "", self.theme,
                              bool(self.approve_box.checked), bool(self.open_box.checked))
        if not r.get("ok"):
            self.settings_msg.text = r.get("error") or "Those settings didn't save."
            self.settings_msg.visible = True
            return
        state.toast("Settings saved", "ok")
        self._load()

    # ---- invite
    @handle("copy_button", "click")
    def copy_button_click(self, **event_args):
        try:
            window.navigator.clipboard.writeText(router.link("join", self.party["code"]))
            state.toast("Link copied", "ok")
        except Exception:
            state.toast("Couldn't copy here. Select the link and copy it by hand.", "error")

    @handle("print_button", "click")
    def print_button_click(self, **event_args):
        window.print()

    # ---- photos
    @handle("zip_button", "click")
    def zip_button_click(self, **event_args):
        files = []
        for i, s in enumerate(reversed(self.shots)):
            if s["status"] == "hidden":
                continue
            ext = {"video": "mp4" if "mp4" in s["mime"] else "webm", "gif": "gif"}.get(s["kind"], "svg" if "svg" in s["mime"] else "jpg")
            files.append({"url": s["url"], "name": "photo-%03d.%s" % (i + 1, ext)})
        self.zip_button.enabled = False
        self.zip_button.text = "Packing..."
        try:
            n = window.PB.saveZip(json.dumps(files), "".join([ch if ch.isalnum() else "-" for ch in self.party["name"]]).strip("-").lower() + ".zip")
        finally:
            self.zip_button.enabled = True
            self.zip_button.text = "Download all"
        if n:
            state.toast("%s packed into one zip" % state.plural(n, "file"), "ok")
        else:
            state.toast("The photos didn't download. Check your connection and try again.", "error")

    @handle("delete_button", "click")
    def delete_button_click(self, **event_args):
        if confirm("Every photo on this party's wall is deleted for good, and the code stops working.",
                   title="Delete %s?" % self.party["name"], buttons=[("Cancel", False), ("Delete the party", True)], role="app-dialog"):
            if state.call("delete_party", self.party_id) is not None:
                state.toast("Party deleted", "ok")
                router.go("home")
