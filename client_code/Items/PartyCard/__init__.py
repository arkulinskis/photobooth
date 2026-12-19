from anvil import *

from ._anvil_designer import PartyCardTemplate
from ... import pb, router, state


class PartyCard(PartyCardTemplate):
    """One party on the host's home page. item = a party dict from my_parties."""

    def __init__(self, **properties):
        super().__init__(**properties)
        p = self.item
        room = router.href("room", p["id"])
        state.set_attr(self.cover_link, "href", room)
        state.set_attr(self.open_link, "href", room)
        state.set_attr(self.wall_link, "href", router.href("wall", p["code"]))
        state.set_attr(self.open_link, "aria-label", "Manage " + p["name"])
        state.set_attr(self.wall_link, "aria-label", "Live wall for " + p["name"] + " (opens a new tab)")
        state.set_attr(self.cover, "src", p.get("cover") or "_/theme/party-cover.svg")
        self.dom_nodes["code"].textContent = p["code"]
        c = p.get("counts") or {}
        self.meta.text = "Code %s · %s · started %s" % (p["code"], state.plural(p.get("total", 0), "photo"), state.short_date(p["created"]))
        self.theme_badge.text = pb.theme_label(p["theme"])
        self.pending_badge.text = "%d waiting" % c.get("pending", 0)
        self.pending_badge.visible = bool(c.get("pending"))
        self.closed_badge.visible = not p["open"]
