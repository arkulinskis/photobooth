"""Server tests against the strict mock of Anvil (tools/testing/mock).

    python tools/testing/test_server.py          -> prints ALL OK, or the first failure

call(name, ...) runs a server function the way the browser does: by name, with require_user enforced,
and the reply must be JSON (a datetime or a row in a reply fails here, like it would break the page).
Add tests for every new server function: the happy path, bad input, and someone who isn't allowed.
"""
import datetime as dt
import importlib
import json
import os
import pathlib
import shutil
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
_tmp = pathlib.Path(tempfile.mkdtemp())
shutil.copytree(PROJECT / "server_code", _tmp / "app")
(_tmp / "app" / "__init__.py").write_text("")
os.environ["ANVIL_APP_YAML"] = str(PROJECT / "anvil.yaml")  # the mock's tables follow the app's own schema
sys.path[:0] = [str(HERE / "mock"), str(_tmp)]
import anvil.server  # noqa: E402
import anvil.users  # noqa: E402
import anvil.secrets  # noqa: E402
anvil.secrets.SECRETS["admin_emails"] = "admin@example.com"  # the App Secret, faked
from anvil.tables import app_tables as T  # noqa: E402

M = {p.stem: importlib.import_module("app." + p.stem) for p in sorted((PROJECT / "server_code").glob("*.py"))}
now = dt.datetime.now(dt.timezone.utc)


def call(name, *args):
    r = anvil.server.call(name, *args)
    json.dumps(r)  # strict: must be JSON-able
    return r


def as_user(row):
    anvil.users.CURRENT[0] = row
    anvil.server.session.use(row.get_id() if row is not None else None)


def denied(name, *args):
    try:
        call(name, *args)
    except anvil.server.PermissionDenied:
        return True
    return False


def ok(r, msg=""):
    assert isinstance(r, dict) and r.get("ok"), (msg, r)
    return r


def bad(r, msg=""):
    assert isinstance(r, dict) and r.get("ok") is False and r.get("error"), (msg, r)
    return r


def person(email, name=None, **kw):
    return T.users.add_row(email=email, enabled=True, signed_up=now, display_name=name, **kw)


# ---------------------------------------------------------------------------------- accounts
admin = person("admin@example.com", "The Admin")
ana = person("ana@example.com", "Ana")
bob = person("bob@example.com")

as_user(None)
assert call("get_me") is None
assert denied("update_profile", "X")
as_user(admin)
assert call("get_me")["is_admin"] is True, "ADMIN_EMAILS become admins on first sign-in"
as_user(ana)
me = call("get_me")
assert me["name"] == "Ana" and me["is_admin"] is False
assert ana["last_seen"] is not None
as_user(bob)
assert call("get_me")["name"] == "Bob", "a name comes from the email when none is set"
bad(call("update_profile", " x "))
assert ok(call("update_profile", "  Bob   Stone "))["me"]["name"] == "Bob Stone"

# ---------------------------------------------------------------------------------- feedback
as_user(None)
bad(call("submit_feedback", "bug", "hi"))
ok(call("submit_feedback", "bug", "The button is broken", "guest@example.com", {"page": "#home", "evil": "x" * 9999}))
fb = T.feedback.search()[0]
assert fb["name"] == "Guest" and fb["email"] == "guest@example.com" and "evil" not in fb["context"] and fb["status"] == "new"
for i in range(4):
    ok(call("submit_feedback", "idea", "Idea number %d" % i))
bad(call("submit_feedback", "idea", "One too many this hour"), "rate limit")
as_user(ana)
ok(call("submit_feedback", "nonsense-kind", "Signed-in feedback"))
assert T.feedback.get(message="Signed-in feedback")["kind"] == "other"
assert denied("list_feedback")
as_user(admin)
lst = call("list_feedback")
assert lst["counts"]["new"] == 6 and len(lst["items"]) == 6
fid = lst["items"][0]["id"]
ok(call("set_feedback_status", fid, "done", "Fixed it"))
assert call("list_feedback", "done")["items"][0]["note"] == "Fixed it"
bad(call("set_feedback_status", fid, "weird"))
bad(call("set_feedback_status", "nope", "done"))
ok(call("delete_feedback", fid))
assert len(call("list_feedback")["items"]) == 5

# ---------------------------------------------------------------------------------- admin
as_user(ana)
for fn, args in [("admin_overview", ()), ("list_users", ()), ("set_admin", (bob.get_id(), True)), ("demo_load", ()), ("demo_remove", ())]:
    assert denied(fn, *args), fn
as_user(admin)
ov = call("admin_overview")
assert ov["users"] == 3 and ov["admins"] == 1 and ov["feedback_new"] == 5 and ov["parties"] == 0
assert len(call("list_users")["users"]) == 3 and len(call("list_users", "bob")["users"]) == 1
ok(call("set_admin", bob.get_id(), True))
assert bob["is_admin"] is True
bad(call("set_admin", admin.get_id(), False), "can't remove your own admin")
ok(call("set_enabled", bob.get_id(), False))
assert bob["enabled"] is False
bad(call("set_enabled", admin.get_id(), False))
ok(call("set_enabled", bob.get_id(), True))
ok(call("set_admin", bob.get_id(), False))
assert bob["is_admin"] is False

# ---------------------------------------------------------------------------------- demo data: the HELLO wall
as_user(None)
wall = ok(call("wall_feed", "hello"))
assert M["DemoData"].state() == "loaded" and wall["party"]["code"] == "HELLO" and len(wall["shots"]) == len(M["DemoData"].DEMO_SHOTS), "demo loads on first visit"
assert wall["shots"][0]["url"].startswith("_/theme/demo-") and wall["shots"][0]["demo"] is True
assert all(not s_["mine"] for s_ in wall["shots"])
bad(call("wall_feed", "NOPE9"))
bad(call("party_public", "zzzzz"))
pub = ok(call("party_public", " hello "))["party"]
assert pub["name"] and pub["open"] is False, "the demo party is closed: strangers can't post to it"

import anvil  # noqa: E402
JPEG = bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffc0001108012c019003012200021101031101ffd9")  # 400x300 header
GIF = b"GIF89a" + bytes([0x40, 0x01, 0xf0, 0x00]) + b"\x00" * 20
bad(call("post_shot", "HELLO", anvil.BlobMedia("image/jpeg", JPEG)), "closed party")
bad(call("post_shot", "", None))
bad(call("post_shot", "", anvil.BlobMedia("text/html", b"<script>")), "only pictures and videos")
bad(call("post_shot", "", anvil.BlobMedia("image/jpeg", b"")))
bad(call("post_shot", "", anvil.BlobMedia("video/mp4", b"x" * (12 * 1024 * 1024 + 1))), "too big")

# a phone link (no party): kept 7 days, visible on #p/<key>, removable by the same browser session only
as_user(None)
anvil.server.session.use("guest-a")
ph = ok(call("post_shot", "", anvil.BlobMedia("image/jpeg", JPEG), "  Me!  "))["shot"]
assert ph["status"] == "live" and ph["expires"] and ph["mine"] and ph["caption"] == "Me!" and (ph["w"], ph["h"]) == (400, 300), ph
assert ph["url"] == "_/api/shot/" + ph["key"]
got = ok(call("get_shot", ph["key"]))["shot"]
assert got["party"] == "" and got["kind"] == "photo"
res = anvil.server.ENDPOINTS["/shot/:key"](ph["key"])
assert res.status == 200 and res.body.get_bytes() == JPEG and res.headers["Content-Type"] == "image/jpeg"
anvil.server.request.headers = {"range": "bytes=0-3"}
res = anvil.server.ENDPOINTS["/shot/:key"](ph["key"])
assert res.status == 206 and res.body.get_bytes() == JPEG[:4] and res.headers["Content-Range"] == "bytes 0-3/%d" % len(JPEG)
anvil.server.request.headers = {}
assert anvil.server.ENDPOINTS["/shot/:key"]("nope").status == 404
anvil.server.session.use("guest-b")
bad(call("remove_my_shot", ph["key"]), "someone else's post")
anvil.server.session.use("guest-a")
ok(call("remove_my_shot", ph["key"]))
bad(call("get_shot", ph["key"]))
# expired phone links disappear
old = ok(call("post_shot", "", anvil.BlobMedia("image/gif", GIF)))["shot"]
assert old["kind"] == "gif" and (old["w"], old["h"]) == (320, 240)
T.shots.get(key=old["key"])["expires"] = now - dt.timedelta(days=1)
bad(call("get_shot", old["key"]))
assert anvil.server.ENDPOINTS["/shot/:key"](old["key"]).status == 404

# ---------------------------------------------------------------------------------- hosts and their parties
as_user(None)
for fn, args in [("my_parties", ()), ("create_party", ("X",)), ("get_room", ("x",)), ("update_party", ("x", "y", "classic", False, True)),
                 ("set_shot_status", ("k", "live")), ("delete_shot", ("k",)), ("delete_party", ("x",)), ("admin_shots", ())]:
    assert denied(fn, *args), fn
as_user(ana)
bad(call("create_party", " "))
party = ok(call("create_party", "Ana's 30th", "birthday", False))["party"]
assert len(party["code"]) == 5 and party["theme"] == "birthday" and party["open"] and party["total"] == 0
assert set(party["code"]) <= set(M["Shots"].CODE_CHARS)
odd = ok(call("create_party", "Odd theme", "neon"))["party"]
assert odd["theme"] == "classic", "unknown themes fall back to classic"
assert sorted(p_["name"] for p_ in call("my_parties")["parties"]) == ["Ana's 30th", "Odd theme"]
as_user(bob)
assert call("my_parties")["parties"] == [], "hosts only see their own parties"
bad(call("get_room", party["id"]))
bad(call("update_party", party["id"], "Mine now", "classic", False, True))
bad(call("delete_party", party["id"]))

# guests post to the party; with "approve first" their photos wait for the host
as_user(None)
anvil.server.session.use("guest-c")
assert ok(call("party_public", party["code"].lower()))["party"]["name"] == "Ana's 30th"
s1 = ok(call("post_shot", party["code"], anvil.BlobMedia("image/jpeg", JPEG), "Happy birthday"))["shot"]
assert s1["status"] == "live" and s1["expires"] is None
wall = ok(call("wall_feed", party["code"]))
assert [x["key"] for x in wall["shots"]] == [s1["key"]] and wall["total"] == 1
as_user(ana)
ok(call("update_party", party["id"], "Ana's 30th!", "office", True, True))
as_user(None)
s2 = ok(call("post_shot", party["code"], anvil.BlobMedia("video/webm", b"\x1aE\xdf\xa3 webm")))["shot"]
assert s2["status"] == "pending" and s2["kind"] == "video", "approve-first parties hold new photos back"
assert len(ok(call("wall_feed", party["code"]))["shots"]) == 1, "pending photos stay off the wall"
as_user(bob)
bad(call("set_shot_status", s2["key"], "live"), "only the host approves")
bad(call("delete_shot", s1["key"]), "only the host deletes")
as_user(ana)
room = ok(call("get_room", party["id"]))
assert room["party"]["counts"] == {"live": 1, "pending": 1, "hidden": 0} and len(room["shots"]) == 2 and room["party"]["theme"] == "office"
bad(call("set_shot_status", s2["key"], "banana"))
ok(call("set_shot_status", s2["key"], "live"))
ok(call("set_shot_status", s1["key"], "hidden"))
assert [x["key"] for x in ok(call("wall_feed", party["code"]))["shots"]] == [s2["key"]], "hidden photos leave the wall"
bad(call("get_shot", s1["key"]), "a hidden photo's page says so")
ok(call("delete_shot", s1["key"]))
ok(call("delete_shot", s1["key"]), "deleting twice is fine")
# a closed party takes no more photos
ok(call("update_party", party["id"], "Ana's 30th!", "office", False, False))
as_user(None)
bad(call("post_shot", party["code"], anvil.BlobMedia("image/jpeg", JPEG)))
# admins moderate everything
as_user(admin)
mod = call("admin_shots")
assert [x["key"] for x in mod["shots"]] == [s2["key"]] and mod["shots"][0]["party"] == "Ana's 30th!"
ov = call("admin_overview")
assert ov["parties"] == 2 and ov["shots"] == 1
as_user(ana)
assert ok(call("delete_party", party["id"]))["deleted"] == 1
assert T.shots.get(key=s2["key"]) is None
ok(call("delete_party", odd["id"]))
# old parties are tidied away after PARTY_DAYS
gone = ok(call("create_party", "Long ago"))["party"]
T.parties.get(code=gone["code"])["created"] = now - dt.timedelta(days=M["Shots"].PARTY_DAYS + 1)
assert call("my_parties")["parties"] == []

# demo data: remove / reload
as_user(admin)
ok(call("demo_remove"))
assert M["DemoData"].state() == "removed" and not T.parties.search(is_demo=True) and not T.users.search(is_demo=True)
as_user(None)
bad(call("wall_feed", "HELLO"))
assert M["DemoData"].state() == "removed", "removed demo data doesn't come back by itself"
as_user(admin)
ok(call("demo_load"))
ok(call("demo_load"))
assert len(T.parties.search(is_demo=True)) == 1 and len(T.shots.search(is_demo=True)) == len(M["DemoData"].DEMO_SHOTS), "reloading replaces the demo"

# ---------------------------------------------------------------------------------- Privacy & Terms
if "legal_server" in M:
    as_user(ana)
    st = call("legal_state")
    assert st["signedIn"] and st["accepted_version"] is None
    ok(call("legal_accept", st["version"], "signup"))
    assert ana["legal_source"] == "signup" and call("legal_state")["accepted_version"] == st["version"]

# ---------------------------------------------------------------------------------- schema check (App Board): names only, never data
r = anvil.server.ENDPOINTS["/schema-check"](tables="users, parties,no_such_table")
json.dumps(r)
assert "email" in r["tables"]["users"] and "code" in r["tables"]["parties"] and r["tables"]["no_such_table"] is None, r

# ---------------------------------------------------------------------------------- every callable is covered by a permission check
# A callable that changes data without require_user / a C.require_* check is a security hole. List the public ones here.
PUBLIC = {"log_client_error", "get_me", "session_ping", "submit_feedback", "party_public", "post_shot", "remove_my_shot", "get_shot", "wall_feed", "legal_state", "legal_accept", "lifetime_status", "lifetime_confirm", "subscription_status", "subscription_confirm", "items_status", "items_checkout", "items_confirm"}
for name, (f, need) in sorted(anvil.server.CALLABLES.items()):
    if name in PUBLIC:
        continue
    assert need, "%s is callable by anyone: add require_user=True (or list it in PUBLIC in test_server.py)" % name

print("ALL OK (%d server functions)" % len(anvil.server.CALLABLES))
