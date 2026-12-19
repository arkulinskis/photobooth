"""Hosts and their parties: make a party (a code guests type or scan), see and moderate its photos, change it,
delete it. Every callable needs a signed-in host and only touches that host's parties (admins: any party)."""
import secrets

import anvil.server
from anvil.tables import app_tables
import anvil.tables as tables

from . import common as C
from . import Shots

MAX_PARTIES = 40


def _code():
    for _ in range(40):
        code = "".join(secrets.choice(Shots.CODE_CHARS) for _ in range(5))
        if app_tables.parties.get(code=code) is None:
            return code
    raise RuntimeError("Could not find a free party code")


def _party(p, with_counts=True):
    d = {"id": p.get_id(), "name": p["name"], "code": p["code"], "theme": p["theme"] or "classic",
         "approve": bool(p["approve"]), "open": p["open"] is not False, "created": C.iso(p["created"]), "demo": bool(p["is_demo"])}
    if with_counts:
        rows = app_tables.shots.search(tables.order_by("created", ascending=False), party=p)
        counts = {"live": 0, "pending": 0, "hidden": 0}
        for r in rows:
            counts[r["status"] or "live"] = counts.get(r["status"] or "live", 0) + 1
        d["counts"] = counts
        d["total"] = len(rows)
        d["cover"] = Shots.shot_url(rows[0]) if len(rows) and (rows[0]["kind"] or "photo") != "video" else ""
    return d


def _mine(party_id):
    """The party, if the caller may manage it; else None."""
    me = C.require_user()
    p = C.row_by_id(app_tables.parties, party_id)
    if p is None or (p["owner"] != me and not C.is_admin(me)):
        return None
    return p


def _clean_theme(theme):
    return theme if theme in Shots.THEMES else "classic"


@anvil.server.callable(require_user=True)
def my_parties():
    me = C.require_user()
    Shots.tidy()
    rows = app_tables.parties.search(tables.order_by("created", ascending=False), owner=me)
    return {"parties": [_party(p) for p in rows], "themes": Shots.THEMES}


@anvil.server.callable(require_user=True)
def create_party(name, theme="classic", approve=False):
    me = C.require_user()
    name = C.text(name, 60)
    if len(name) < 2:
        return C.fail("Give the party a name (at least 2 characters). Guests see it on every photo.")
    if len(app_tables.parties.search(owner=me)) >= MAX_PARTIES:
        return C.fail("You have %d parties already. Delete an old one to make room." % MAX_PARTIES)
    if C.rate_limited("create_party", 15, 3600):
        return C.fail("That's a lot of new parties in one hour. Please try again later.")
    p = app_tables.parties.add_row(owner=me, name=name, code=_code(), theme=_clean_theme(theme), approve=bool(approve),
                                   open=True, created=C.now(), is_demo=False)
    return C.ok(party=_party(p))


@anvil.server.callable(require_user=True)
def get_room(party_id):
    """The host's control room: the party and all of its photos, newest first (pending ones too)."""
    p = _mine(party_id)
    if p is None:
        return C.fail("That party doesn't exist or isn't yours.")
    rows = app_tables.shots.search(tables.order_by("created", ascending=False), party=p)
    return C.ok(party=_party(p), shots=[Shots.shot_dict(r) for r in rows[:600]], themes=Shots.THEMES)


@anvil.server.callable(require_user=True)
def update_party(party_id, name, theme, approve, is_open):
    p = _mine(party_id)
    if p is None:
        return C.fail("That party doesn't exist or isn't yours.")
    name = C.text(name, 60)
    if len(name) < 2:
        return C.fail("Give the party a name (at least 2 characters).")
    p.update(name=name, theme=_clean_theme(theme), approve=bool(approve), open=bool(is_open))
    return C.ok(party=_party(p))


@anvil.server.callable(require_user=True)
def set_shot_status(key, status):
    """Approve (live) or hide a guest's photo. Only the party's host (or an admin)."""
    if status not in ("live", "hidden"):
        return C.fail("Unknown status.")
    me = C.require_user()
    r = app_tables.shots.get(key=C.text(key, 40))
    if r is None:
        return C.fail("That photo was already deleted.")
    p = r["party"]
    if p is None or (p["owner"] != me and not C.is_admin(me)):
        return C.fail("Only the host can change that photo.")
    r["status"] = status
    return C.ok(shot=Shots.shot_dict(r))


@anvil.server.callable(require_user=True)
def delete_shot(key):
    me = C.require_user()
    r = app_tables.shots.get(key=C.text(key, 40))
    if r is None:
        return C.ok()
    p = r["party"]
    if not C.is_admin(me) and (p is None or p["owner"] != me):
        return C.fail("Only the host can delete that photo.")
    r.delete()
    return C.ok()


@anvil.server.callable(require_user=True)
def delete_party(party_id):
    p = _mine(party_id)
    if p is None:
        return C.fail("That party doesn't exist or isn't yours.")
    n = 0
    for r in app_tables.shots.search(party=p):
        r.delete()
        n += 1
    p.delete()
    return C.ok(deleted=n)
