"""The bridge to the photobooth engine (theme/assets/pb-*.js, window.PB). Pages call these instead of touching JS.

    pb.menu()                        {formats, effects, categories, sounds}: the engine's menus as Python lists
    pb.result(rid)                   a finished shot as a dict {id, kind, mime, url, w, h, format, effect, name, posted}
    pb.share(rid, title)             the phone's share sheet: "shared" | "cancelled" | "unsupported" | "failed"
    pb.save(rid)                     download the file
    pb.post(rid, code, caption)      upload to a party wall (code) or as a 7-day phone link (code ""): the server's shot dict
    pb.album() / pb.load(id) / pb.forget(id)    this device's album (IndexedDB)
    pb.load_url(url, name)           a posted photo into memory, so Share / Save work on it
"""
import json

import anvil.js
import anvil.server
from anvil.js import window

from . import state

_menu: dict = {}


def js_json(value):
    """A JS value -> real Python data (lists and dicts), through JSON."""
    return json.loads(window.JSON.stringify(value))


def menu():
    if not _menu:
        _menu["formats"] = js_json(window.PB.FORMATS)
        _menu["effects"] = js_json(window.PB.EFFECTS)
        _menu["categories"] = js_json(window.PB.CATEGORIES)
        _menu["sounds"] = js_json(window.PB.CLIP_SOUNDS)
    return _menu


def effect_name(effect_id):
    for e in menu()["effects"]:
        if e["id"] == effect_id:
            return e["name"]
    return "No effect"


def format_name(format_id):
    for f in menu()["formats"]:
        if f["id"] == format_id:
            return f["name"]
    return "Photo"


def result(rid):
    text = window.PB.result(rid)
    return json.loads(text) if text else None


def share(rid, title="Photobooth"):
    return str(window.PB.share(rid, title))


def save(rid):
    return bool(window.PB.save(rid))


def post(rid, code, caption=""):
    """Upload a shot. Returns the server's shot dict, or None after showing why it failed."""
    blob = window.PB.blobOf(rid)
    if not blob:
        state.toast("That photo is no longer here. Take a new one.", "error")
        return None
    media = anvil.js.to_media(blob)
    r = state.call("post_shot", code or "", media, caption or "")
    if r is None:
        return None
    shot = r["shot"]
    window.PB.markPosted(rid, shot["key"])
    return shot


def album():
    return json.loads(window.PB.store.list())


def load(album_id):
    text = window.PB.load(album_id)
    return json.loads(text) if text else None


def forget(album_id):
    window.PB.forget(album_id)


def load_url(url, name):
    text = window.PB.loadUrl(url, name)
    return json.loads(text) if text else None


def theme_label(theme):
    return {"classic": "Classic white", "wedding": "Wedding", "office": "Office party", "birthday": "Birthday",
            "holiday": "Holiday"}.get(theme, "Classic white")


THEMES = ["classic", "wedding", "office", "birthday", "holiday"]
