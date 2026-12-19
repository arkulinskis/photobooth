"""Shots that leave the device: posted to a party's wall, or parked for 7 days so someone can scan a QR code and get
the picture on their own phone. Everything else stays in the browser (the album is IndexedDB, see pb-gif.js).

Public callables (guests have no account): party_public, post_shot, remove_my_shot, get_shot, wall_feed.
GET /_/api/shot/<key> serves the file (byte ranges for video, so iPhones play it).
"""
import datetime as dt
import hashlib
import secrets
import typing

import anvil
import anvil.server
from anvil.tables import app_tables
import anvil.tables as tables
import anvil.tables.query as q

from . import common as C
from . import DemoData

KINDS = {"image/jpeg": "photo", "image/png": "photo", "image/gif": "gif", "video/webm": "video", "video/mp4": "video"}
MAX_BYTES = 12 * 1024 * 1024
PHONE_DAYS = 7          # a "get it on your phone" link lives this long
PARTY_DAYS = 90         # a party and its photos are tidied away this long after it was made
PARTY_MAX = 3000        # photos per party
THEMES = ["classic", "wedding", "office", "birthday", "holiday"]
CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L: easy to read off a screen


def session_tag():
    """A random tag for this browser session, so a guest can take back their own post (no account needed)."""
    sess = typing.cast(dict, anvil.server.session)
    tag = sess.get("pb_tag")
    if not tag:
        tag = secrets.token_hex(12)
        sess["pb_tag"] = tag
    return hashlib.sha256(tag.encode()).hexdigest()[:24]


def shot_url(r):
    if r["demo_asset"]:
        return "_/theme/" + r["demo_asset"]
    return "_/api/shot/" + r["key"]


def shot_dict(r, me_tag=None):
    return {"key": r["key"], "url": shot_url(r), "kind": r["kind"] or "photo", "mime": r["mime"] or "",
            "caption": r["caption"] or "", "status": r["status"] or "live", "created": C.iso(r["created"]),
            "w": r["width"] or 0, "h": r["height"] or 0, "demo": bool(r["is_demo"]),
            "mine": bool(me_tag and r["session"] == me_tag)}


def party_by_code(code):
    code = C.text(code, 12).upper()
    if not code:
        return None
    return app_tables.parties.get(code=code)


def party_public_dict(p):
    return {"name": p["name"], "code": p["code"], "theme": p["theme"] or "classic", "approve": bool(p["approve"]),
            "open": p["open"] is not False, "demo": bool(p["is_demo"])}


def tidy(limit=60):
    """Delete expired phone links and parties older than PARTY_DAYS (never demo rows). Cheap: called on posts."""
    now = C.now()
    n = 0
    for r in app_tables.shots.search(expires=q.less_than(now)):
        r.delete()
        n += 1
        if n >= limit:
            return
    old = now - dt.timedelta(days=PARTY_DAYS)
    for p in app_tables.parties.search(created=q.less_than(old), is_demo=False):
        for r in app_tables.shots.search(party=p):
            r.delete()
        p.delete()


@anvil.server.callable
def party_public(code):
    """What a guest's booth needs to know about the party they joined (name, frame theme, open or closed)."""
    DemoData.ensure_loaded()
    p = party_by_code(code)
    if p is None:
        return C.fail("There's no party with the code %s. Check the code on the screen and try again." % C.text(code, 12).upper())
    return C.ok(party=party_public_dict(p))


@anvil.server.callable
def post_shot(code, media, caption=""):
    """A guest posts a shot to a party wall (code), or parks it for a phone link (code empty).
    Returns {key, url, status, expires}."""
    if media is None or not hasattr(media, "content_type"):
        return C.fail("No picture came through. Please try again.")
    mime = (media.content_type or "").split(";")[0].strip().lower()
    kind = KINDS.get(mime)
    if kind is None:
        return C.fail("That file type can't be posted.")
    data = media.get_bytes()
    if not data:
        return C.fail("The picture was empty. Please try again.")
    if len(data) > MAX_BYTES:
        return C.fail("That one is too big to post (over 12 MB). Try a shorter clip.")
    if C.rate_limited("post_shot", 60, 3600):
        return C.fail("That's a lot of posts in one hour. Take a breather and try again soon.")
    party = None
    if C.text(code, 12):
        party = party_by_code(code)
        if party is None:
            return C.fail("This party no longer exists.")
        if party["open"] is False:
            return C.fail("The host has closed this party's wall, so new photos can't be posted.")
        if len(app_tables.shots.search(party=party)) >= PARTY_MAX:
            return C.fail("This party's wall is full.")
    tidy()
    now = C.now()
    status = "pending" if party is not None and party["approve"] else "live"
    w, h = media_size(media)
    r = app_tables.shots.add_row(
        key=secrets.token_urlsafe(16), party=party, media=anvil.BlobMedia(mime, data, name="shot"), kind=kind, mime=mime,
        width=w, height=h, size=len(data), caption=C.text(caption, 40), status=status, created=now,
        expires=None if party is not None else now + dt.timedelta(days=PHONE_DAYS), session=session_tag(), is_demo=False)
    out = shot_dict(r, session_tag())
    out["expires"] = C.iso(r["expires"])
    return C.ok(shot=out)


def media_size(media):
    """Width and height from the file's own header (JPEG, PNG, GIF), 0 when unknown (video)."""
    b = bytes(media.get_bytes() or bytes())
    try:
        if b[:6] in (b"GIF87a", b"GIF89a"):
            return b[6] | (b[7] << 8), b[8] | (b[9] << 8)
        if b[:8] == b"\x89PNG\r\n\x1a\n":
            return int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big")
        if b[:2] == b"\xff\xd8":
            i = 2
            while i < len(b) - 9:
                if b[i] != 0xFF:
                    i += 1
                    continue
                marker = b[i + 1]
                if marker in (0xC0, 0xC1, 0xC2):
                    return int.from_bytes(b[i + 7:i + 9], "big"), int.from_bytes(b[i + 5:i + 7], "big")
                i += 2 + int.from_bytes(b[i + 2:i + 4], "big")
    except (IndexError, ValueError):
        pass
    return 0, 0


@anvil.server.callable
def remove_my_shot(key):
    """A guest takes back a post they made in this browser session."""
    r = app_tables.shots.get(key=C.text(key, 40))
    if r is None:
        return C.ok()
    if r["session"] != session_tag():
        return C.fail("Only the person who posted it (or the host) can remove it.")
    r.delete()
    return C.ok()


@anvil.server.callable
def get_shot(key):
    """The single-shot page (#p/<key>): the picture someone sent to their phone."""
    r = app_tables.shots.get(key=C.text(key, 40))
    if r is None or (r["expires"] is not None and r["expires"] < C.now()):
        return C.fail("This photo link has expired or was removed.")
    if r["status"] == "hidden":
        return C.fail("The host removed this photo from the party.")
    out = shot_dict(r)
    out["expires"] = C.iso(r["expires"])
    out["party"] = r["party"]["name"] if r["party"] is not None else ""
    return C.ok(shot=out)


@anvil.server.callable
def wall_feed(code):
    """The live wall: the party and its newest 120 visible shots. Polled every few seconds (no spinner)."""
    DemoData.ensure_loaded()
    p = party_by_code(code)
    if p is None:
        return C.fail("There's no party with that code.")
    rows = app_tables.shots.search(tables.order_by("created", ascending=False), party=p, status="live")
    shots = [shot_dict(r) for r in rows[:120]]
    return C.ok(party=party_public_dict(p), shots=shots, total=len(rows))


def _range(media, mime):
    """Serve a file, honouring byte ranges (Safari won't play a video without them)."""
    data = media.get_bytes()
    n = len(data)
    rng = anvil.server.request.headers.get("range") or ""
    headers = {"Content-Type": mime, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600"}
    if rng.startswith("bytes="):
        try:
            a, _, b2 = rng[6:].partition("-")
            start = int(a) if a else max(0, n - int(b2))
            end = int(b2) if (a and b2) else n - 1
            end = min(end, n - 1)
            if start > end:
                raise ValueError
            headers["Content-Range"] = "bytes %d-%d/%d" % (start, end, n)
            return anvil.server.HttpResponse(206, anvil.BlobMedia(mime, data[start:end + 1]), headers)
        except ValueError:
            return anvil.server.HttpResponse(416, "", {"Content-Range": "bytes */%d" % n})
    return anvil.server.HttpResponse(200, anvil.BlobMedia(mime, data), headers)


@anvil.server.http_endpoint("/shot/:key")
def serve_shot(key, **kw):
    r = app_tables.shots.get(key=C.text(key, 40))
    if r is None or r["media"] is None or (r["expires"] is not None and r["expires"] < C.now()):
        return anvil.server.HttpResponse(404, "Not found")
    return _range(r["media"], r["mime"] or r["media"].content_type)
