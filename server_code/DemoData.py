"""Demo content, so the app never looks empty: one sample party ("Ines & Theo's wedding", code HELLO) whose live wall
(#wall/HELLO) shows illustrated booth shots (theme/assets/demo-*.svg, made by tools/make_demo_art.py). Loaded the first
time anyone opens a wall or joins a party (ensure_loaded), removed or reloaded from Admin -> Demo data. Removing it is
remembered: it doesn't come back.

Demo users have is_demo=True and @example.com emails; they can't sign in (no password). Every demo row is flagged
is_demo=True, so remove() deletes exactly what load() added.
"""
import datetime as dt

from anvil.tables import app_tables

from . import common as C

DEMO_CODE = "HELLO"
DEMO_USERS = [("Ines Ozola", "ines.demo@example.com")]
# (asset, kind, caption, minutes ago)
DEMO_SHOTS = [
    ("demo-1.svg", "photo", "Bunny squad", 4),
    ("demo-2.svg", "photo", "Santa came early", 9),
    ("demo-3.svg", "photo", "Royalty", 15),
    ("demo-4.svg", "photo", "Moon dance", 22),
    ("demo-5.svg", "photo", "Heart eyes", 31),
    ("demo-6.svg", "photo", "Reindeer games", 38),
    ("demo-7.svg", "photo", "Flower power", 46),
    ("demo-8.svg", "photo", "Cool table", 55),
]
DEMO_TABLES = ["shots", "parties"]  # children before parents


def state():
    return C.get_setting("demo", "never")  # "never" | "loaded" | "removed"


def ensure_loaded():
    """Call from the public callables that show parties: loads the demo once, unless an admin removed it."""
    if state() == "never":
        load()


def load():
    remove(remember=False)
    users = []
    for name, email in DEMO_USERS:
        u = app_tables.users.get(email=email) or app_tables.users.add_row(email=email, enabled=False)
        u.update(display_name=name, is_demo=True, signed_up=C.now() - dt.timedelta(days=30))
        users.append(u)
    p = app_tables.parties.add_row(owner=users[0], name="Ines & Theo's wedding", code=DEMO_CODE, theme="wedding",
                                   approve=False, open=False, created=C.now() - dt.timedelta(hours=3), is_demo=True)
    for i, (asset, kind, caption, mins) in enumerate(DEMO_SHOTS):
        app_tables.shots.add_row(key="demo-%d" % (i + 1), party=p, media=None, demo_asset=asset, kind=kind, mime="image/svg+xml",
                                 width=600, height=740, size=0, caption=caption, status="live",
                                 created=C.now() - dt.timedelta(minutes=mins), expires=None, session="", is_demo=True)
    C.set_setting("demo", "loaded")
    return counts()


def remove(remember=True):
    for name in DEMO_TABLES:
        for r in getattr(app_tables, name).search(is_demo=True):
            r.delete()
    for u in app_tables.users.search(is_demo=True):
        u.delete()
    if remember:
        C.set_setting("demo", "removed")
    return counts()


def counts():
    out = {"users": len(app_tables.users.search(is_demo=True))}
    for name in DEMO_TABLES:
        out[name] = len(getattr(app_tables, name).search(is_demo=True))
    return out
