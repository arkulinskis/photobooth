from anvil import *

from ._anvil_designer import LandingTemplate
from ... import state


class Landing(LandingTemplate):
    """#landing, the front page: polaroids dropping into a pile (the hero), the nine formats, the face tricks,
    party walls, why it's safe for weddings and work, FAQ. Static copy lives in the template; signed-in hosts get
    their parties instead of the sign-up links."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        if state.me():
            state.set_attr(self.host_link, "href", "#home")
            state.set_attr(self.party_link, "href", "#home")
