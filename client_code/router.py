"""Page addresses: #name/arg1/arg2 -> a page Form (open_form), with sign-in rules.

Links in templates are plain <a href="#booth">; code calls router.go("room", party_id).

    PAGES[name] = (who may open it, browser-tab title)   who: None = anyone, "guest" = signed out only, "user", "admin"
    NAV = the main menu (header + phone tab bar, everyone): (page, label, icon). At most 4.
    FULL = pages that fill the screen with no header, footer or tab bar (the booth and the live wall).
New page: add it to PAGES, to _form() and (if it belongs in the menu) to NAV.
"""
import anvil
import anvil.js
from anvil.js import window

from . import state

PAGES = {
    "landing": (None, "A photobooth in your browser"),
    "booth": (None, "Booth"),
    "join": (None, "Party booth"),
    "gallery": (None, "My photos"),
    "wall": (None, "Live wall"),
    "p": (None, "A photo for you"),
    "auth": ("guest", "Sign in"),
    "home": ("user", "Your parties"),
    "room": ("user", "Party"),
    "profile": ("user", "Your profile"),
    "admin": ("admin", "Admin"),
}
NAV = [("booth", "Booth", "camera"), ("gallery", "My photos", "image"), ("home", "Parties", "party")]
FULL = ("booth", "join", "wall")
APP_NAME = "Photobooth"
_r: dict = {"after": "", "listening": False, "page": None}


def _form(name):
    """The page's Form class (imported when first needed, so start-up stays quick)."""
    if name == "landing":
        from .Pages.Landing import Landing
        return Landing
    if name in ("booth", "join"):
        from .Pages.Booth import Booth
        return Booth
    if name == "gallery":
        from .Pages.Gallery import Gallery
        return Gallery
    if name == "wall":
        from .Pages.Wall import Wall
        return Wall
    if name == "p":
        from .Pages.Shot import Shot
        return Shot
    if name == "auth":
        from .Pages.Auth import Auth
        return Auth
    if name == "home":
        from .Pages.Home import Home
        return Home
    if name == "room":
        from .Pages.Room import Room
        return Room
    if name == "profile":
        from .Pages.Profile import Profile
        return Profile
    from .Pages.Admin import Admin
    return Admin


def parse(hash_text):
    h = (hash_text or "").lstrip("#").lstrip("!").lstrip("/").split("?")[0]
    parts = [window.decodeURIComponent(p) for p in h.split("/") if p]
    return (parts[0] if parts else ""), parts[1:]


def href(name, *args):
    """'#name/arg1/arg2' with every part URL-encoded (row ids contain brackets and commas)."""
    return "#" + "/".join([name] + [window.encodeURIComponent(str(a)) for a in args if a not in (None, "")])


def link(name, *args):
    """The full address of a page, for QR codes and links people send (join/<code>, wall/<code>, p/<key>)."""
    return window.location.origin + window.location.pathname + href(name, *args)


def home_page():
    return "home" if state.me() else "landing"


def show():
    """Open the page for the current address."""
    name, args = parse(window.location.hash)
    if name not in PAGES:
        name, args = home_page(), []
    who = PAGES[name][0]
    if who == "guest" and state.me():
        name, args = "home", []
    elif who in ("user", "admin") and not state.me():
        _r["after"] = window.location.hash
        name, args = "auth", []
    elif who == "admin" and not state.is_admin():
        state.toast("That page is for admins only.", "error")
        name, args = "home", []
    window.document.title = PAGES[name][1] + " · " + APP_NAME
    window.UI_READY = False
    old = _r["page"]
    if old is not None and hasattr(old, "leave"):
        old.leave()  # stop timers, cameras and polling on the page being left
    page = _form(name)(args=args)
    _r["page"] = page
    anvil.open_form(page)
    shell = getattr(page, "layout", None)
    if shell is not None and hasattr(shell, "refresh"):
        shell.refresh(name)  # Anvil reuses the layout between pages: tell it who is signed in and which page is open
    window.scrollTo(0, 0)
    if not getattr(page, "waits", False):
        window.UI_READY = True  # tests and screenshots wait for this (pages with waits=True set it themselves)


def go(name, *args):
    """Go to a page. Same address again = reload the page."""
    target = href(name, *args)
    if window.location.hash == target:
        show()
    else:
        window.location.hash = target


def replace(name, *args):
    """Change the address without opening anything (a page that switches its own view)."""
    window.history.replaceState(None, "", href(name, *args))


def after_sign_in():
    """Where to go once someone signs in: the page they were heading for, or home."""
    target = _r["after"]
    _r["after"] = ""
    if target and target != window.location.hash:
        window.location.hash = target
    else:
        go("home")


def remember_after(target):
    _r["after"] = target


def _on_hash(event):
    show()


def _on_click(event):
    """Anvil puts a <base href> in the page: a plain <a href="#x"> on an address with a query string would reload the
    whole app. Keep in-app links in the app."""
    a = event.target.closest("a[href^='#']") if getattr(event.target, "closest", None) else None
    if a is None or event.defaultPrevented or event.metaKey or event.ctrlKey or event.shiftKey or a.getAttribute("target"):
        return
    event.preventDefault()
    window.location.hash = a.getAttribute("href")


def start():
    if not _r["listening"]:
        window.addEventListener("hashchange", anvil.js.report_exceptions(_on_hash))
        window.document.addEventListener("click", anvil.js.report_exceptions(_on_click))
        _r["listening"] = True
    show()
