from anvil import *

from ._anvil_designer import HomeTemplate
from ... import router, state


class Home(HomeTemplate):
    """The signed-in home: the host's parties (cards with code, counts and the waiting photos), and Start a party."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        state.heading(self.title_label, 1)
        self._load()

    def _load(self):
        r = state.call("my_parties")
        items = (r or {}).get("parties") or []
        self.parties.items = items
        self.parties.visible = bool(items)
        self.empty_box.visible = not items and r is not None
        self.new_button.visible = bool(items)
        waiting = sum([(p.get("counts") or {}).get("pending", 0) for p in items])
        self.sub_label.text = (state.plural(len(items), "party", "parties") + (" · %d photos waiting for you" % waiting if waiting else "")) if items else ""

    def _new(self):
        from ...Dialogs.NewParty import NewParty
        party = alert(NewParty(), buttons=[], role="app-dialog")
        if party:
            state.toast("Party started. Code: " + party["code"], "ok")
            router.go("room", party["id"])

    @handle("new_button", "click")
    def new_button_click(self, **event_args):
        self._new()

    @handle("empty_new", "click")
    def empty_new_click(self, **event_args):
        self._new()
