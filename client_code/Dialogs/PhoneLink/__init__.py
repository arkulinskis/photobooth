from anvil import *
from anvil.js import window

from ._anvil_designer import PhoneLinkTemplate
from ... import router, state


class PhoneLink(PhoneLinkTemplate):
    """A QR code for a photo parked for 7 days (post_shot with no party), so a guest at a laptop or tablet booth can
    take it home on their own phone. shot = the server's shot dict."""

    def __init__(self, shot, **properties):
        super().__init__(**properties)
        self.shot = shot
        url = router.link("p", shot["key"])
        self.url = url
        self.qr.text = url
        self.dom_nodes["link"].textContent = url
        self.dom_nodes["link"].setAttribute("href", url)
        self.expiry.text = "The link works for 7 days, then the photo is deleted for good."

    @handle("copy_button", "click")
    def copy_button_click(self, **event_args):
        try:
            window.navigator.clipboard.writeText(self.url)
            state.toast("Link copied", "ok")
        except Exception:
            state.toast("Couldn't copy here. Select the link and copy it by hand.", "error")

    @handle("remove_button", "click")
    def remove_button_click(self, **event_args):
        if state.call("remove_my_shot", self.shot["key"]) is not None:
            state.toast("Deleted. The link no longer works.", "ok")
            self.raise_event("x-close-alert", value="removed")

    @handle("close_button", "click")
    def close_button_click(self, **event_args):
        self.raise_event("x-close-alert", value=None)
