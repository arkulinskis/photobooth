import anvil.server
from anvil import *

from ._anvil_designer import NewPartyTemplate
from ... import pb, state


class NewParty(NewPartyTemplate):
    """Start a party: name, photo frame, approve-first. Closes with the new party dict (or None)."""

    def __init__(self, **properties):
        super().__init__(**properties)
        self.theme = "classic"
        self.theme_panel.add_event_handler("x-pick", self._pick)
        self._themes()
        state.set_control_attr(self.name_box, "aria-label", "Party name")
        state.set_attr(self.theme_panel, "role", "group")
        state.set_attr(self.theme_panel, "aria-labelledby", "np-theme-label")

    def _themes(self):
        key = state.focus_key()
        self.theme_panel.items = [{"id": t, "label": pb.theme_label(t), "on": t == self.theme, "group": "theme"} for t in pb.THEMES]
        state.refocus(self.theme_panel, key)

    def _pick(self, id, group, **event_args):
        self.theme = id
        self._themes()

    @handle("name_box", "pressed_enter")
    def name_box_pressed_enter(self, **event_args):
        self.create_button_click()

    @handle("cancel_button", "click")
    def cancel_button_click(self, **event_args):
        self.raise_event("x-close-alert", value=None)

    @handle("create_button", "click")
    def create_button_click(self, **event_args):
        name = (self.name_box.text or "").strip()
        if len(name) < 2:
            self.message.text = "Give the party a name: guests see it on every photo."
            self.message.visible = True
            state.focus(self.name_box)
            return
        self.create_button.enabled = False
        try:
            r = anvil.server.call("create_party", name, self.theme, bool(self.approve_box.checked))
        finally:
            self.create_button.enabled = True
        if not r.get("ok"):
            self.message.text = r.get("error") or "That didn't work."
            self.message.visible = True
            return
        self.raise_event("x-close-alert", value=r["party"])
