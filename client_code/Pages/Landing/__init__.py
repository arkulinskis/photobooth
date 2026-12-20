from anvil import *

from ._anvil_designer import LandingTemplate
from ... import state

# The app's pitch video on the Addanapp YouTube channel (APP_MAKER/youtube/manifest.json), the first frame in the Watch section.
YT_VIDEO = "QtPCmN4bfs4"
# The step-by-step how-to video (APP_MAKER/youtube/watch_both.py), the second frame in the Watch section.
YT_HOWTO = "CVDx7EHNANw"


class Landing(LandingTemplate):
    """#landing, the front page: polaroids dropping into a pile (the hero), the Watch section (two YouTube videos), the nine formats, the face tricks,
    party walls, why it's safe for weddings and work, FAQ. Static copy lives in the template; signed-in hosts get
    their parties instead of the sign-up links."""

    def __init__(self, args=(), **properties):
        super().__init__(**properties)
        if state.me():
            state.set_attr(self.host_link, "href", "#home")
            state.set_attr(self.party_link, "href", "#home")
        self.dom_nodes["yt_cover"].addEventListener("click", self._play)
        self.dom_nodes["yt_cover_howto"].addEventListener("click", self._play_howto)

    def _play(self, event):
        """Swap the video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self.dom_nodes["yt_frame"].innerHTML = (
            '<iframe src="https://www.youtube-nocookie.com/embed/' + YT_VIDEO + '?autoplay=1&rel=0&playsinline=1" '
            'title="Photobooth video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen '
            'referrerpolicy="strict-origin-when-cross-origin"></iframe>')

    def _play_howto(self, event):
        """Swap the how-to video's cover for YouTube's player (privacy-enhanced); nothing loads from YouTube before this click."""
        self.dom_nodes["yt_frame_howto"].innerHTML = (
            '<iframe src="https://www.youtube-nocookie.com/embed/' + YT_HOWTO + '?autoplay=1&rel=0&playsinline=1" '
            'title="Photobooth how-to video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen '
            'referrerpolicy="strict-origin-when-cross-origin"></iframe>')
