from anvil import *

from ._anvil_designer import ChipTemplate
from ... import state


class Chip(ChipTemplate):
    """One choice in a row of chips (shot formats, effect categories, effects, photo filters).
    item = {id, label, on, group}. A click raises x-pick(id, group) on the RepeatingPanel."""

    def __init__(self, **properties):
        super().__init__(**properties)
        on = bool(self.item.get("on"))
        self.chip.role = ["pb-chip", "on"] if on else ["pb-chip"]
        state.set_control_attr(self.chip, "aria-pressed", "true" if on else "false")
        state.set_control_attr(self.chip, "data-key", "%s:%s" % (self.item.get("group", ""), self.item["id"]))
        if self.item.get("tip"):
            self.chip.tooltip = self.item["tip"]

    @handle("chip", "click")
    def chip_click(self, **event_args):
        self.parent.raise_event("x-pick", id=self.item["id"], group=self.item.get("group", ""))
