"""Draw the demo pictures (cartoon booth shots for the HELLO wall and the landing hero) and the small illustrations.

    python -I tools/make_demo_art.py

Writes theme/assets/demo-1.svg ... demo-8.svg (600 x 800, like a portrait booth shot), empty-album.svg,
party-cover.svg and clip-tile.svg. Plain, strict SVG (no fonts, no scripts), so they work as <img> anywhere.
"""
import math
import pathlib
import random

OUT = pathlib.Path(__file__).resolve().parent.parent / "theme" / "assets"
W, H = 600, 800
SKIN = ["#F6D7BD", "#EBB98F", "#C98A5B", "#A0663E", "#6E4227"]
HAIR = ["#2B1D14", "#5A3A22", "#C8893E", "#1B1B2F", "#8C2F1B", "#E9D3A3"]
SHIRT = ["#E8432F", "#2FBF8F", "#3D6BE8", "#FFC83D", "#1B1B2F", "#F28CB1", "#7A5AF8"]
INK = "#1B1B2F"


def svg(body, w=W, h=H, title=""):
    t = "<title>%s</title>" % title if title else ""
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">%s%s</svg>\n'
            % (w, h, w, h, t, "".join(body)))


def heart(x, y, s, fill):
    return ('<path d="M%.1f %.1f c%.1f %.1f %.1f %.1f %.1f %.1f c%.1f %.1f %.1f %.1f %.1f %.1f z" fill="%s"/>'
            % (x, y + s * .3, -s * .1, -s * .55, -s * .95, -s * .45, -s * .5, s * .35,
               s * .45, s * .35, s * .7, s * .45, s * .5, -s * .35, fill)) + \
        ('<path d="M%.1f %.1f c%.1f %.1f %.1f %.1f %.1f %.1f c%.1f %.1f %.1f %.1f %.1f %.1f z" fill="%s"/>'
         % (x, y + s * .3, s * .1, -s * .55, s * .95, -s * .45, s * .5, s * .35,
            -s * .45, s * .35, -s * .7, s * .45, -s * .5, -s * .35, fill))


def star(x, y, r, fill, points=5):
    pts = []
    for i in range(points * 2):
        a = math.pi * i / points - math.pi / 2
        rr = r if i % 2 == 0 else r * .45
        pts.append("%.1f,%.1f" % (x + rr * math.cos(a), y + rr * math.sin(a)))
    return '<polygon points="%s" fill="%s"/>' % (" ".join(pts), fill)


def person(cx, cy, r, skin, hair, shirt, prop="", mood="smile", tilt=0):
    """A cartoon guest: head centre (cx, cy), head radius r. prop = what the booth put on them."""
    o = ['<g transform="rotate(%d %d %d)">' % (tilt, cx, cy)]
    # body
    o.append('<path d="M%.1f %.1f q%.1f %.1f %.1f 0 v%.1f h%.1f z" fill="%s"/>'
             % (cx - r * 1.7, cy + r * 2.6, r * 1.7, -r * 1.9, r * 3.4, r * 2, -r * 3.4, shirt))
    o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="%s"/>' % (cx - r * .32, cy + r * .7, r * .64, r * .7, r * .2, skin))
    # hair behind
    o.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="%s"/>' % (cx, cy - r * .05, r * 1.08, r * 1.1, hair))
    # face
    o.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (cx, cy + r * .08, r * .95, skin))
    o.append('<path d="M%.1f %.1f q%.1f %.1f %.1f %.1f q%.1f %.1f %.1f %.1f z" fill="%s"/>'
             % (cx - r * .98, cy - r * .1, r * .3, -r * 1.05, r * 1.1, -r * .98, r * .7, r * .05, r * .86, r * .78, hair))
    o.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (cx - r * .97, cy + r * .2, r * .17, skin))
    o.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (cx + r * .97, cy + r * .2, r * .17, skin))
    ey = cy + r * .12
    if prop == "shades":
        o.append('<path d="M%.1f %.1f h%.1f" stroke="%s" stroke-width="%.1f"/>' % (cx - r * .8, ey - r * .05, r * 1.6, INK, r * .07))
        for sx in (-1, 1):
            o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="%s"/>' % (cx + sx * r * .42 - r * .3, ey - r * .2, r * .6, r * .38, r * .14, INK))
            o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="#ffffff" opacity=".35"/>' % (cx + sx * r * .42 - r * .2, ey - r * .14, r * .16, r * .08, r * .04))
    elif prop == "hearts":
        for sx in (-1, 1):
            o.append(heart(cx + sx * r * .4, ey - r * .22, r * .5, "#E8432F"))
        o.append('<path d="M%.1f %.1f h%.1f" stroke="#E8432F" stroke-width="%.1f"/>' % (cx - r * .15, ey - r * .02, r * .3, r * .06))
    else:
        for sx in (-1, 1):
            if mood == "wink" and sx == 1:
                o.append('<path d="M%.1f %.1f q%.1f %.1f %.1f 0" stroke="%s" stroke-width="%.1f" fill="none" stroke-linecap="round"/>'
                         % (cx + r * .25, ey, r * .17, -r * .14, r * .34, INK, r * .07))
            else:
                o.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (cx + sx * r * .38, ey, r * .1, INK))
                o.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#ffffff"/>' % (cx + sx * r * .38 + r * .035, ey - r * .035, r * .035))
    o.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#F28CB1" opacity=".45"/>' % (cx - r * .58, cy + r * .42, r * .16, r * .1))
    o.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#F28CB1" opacity=".45"/>' % (cx + r * .58, cy + r * .42, r * .16, r * .1))
    my = cy + r * .5
    if mood == "open":
        o.append('<path d="M%.1f %.1f q%.1f %.1f %.1f 0 z" fill="#8C2F1B"/>' % (cx - r * .28, my, r * .28, r * .42, r * .56))
    else:
        o.append('<path d="M%.1f %.1f q%.1f %.1f %.1f 0" stroke="%s" stroke-width="%.1f" fill="none" stroke-linecap="round"/>'
                 % (cx - r * .3, my, r * .3, r * .3, r * .6, INK, r * .07))
    o.append(hat(prop, cx, cy - r * .92, r))
    o.append('</g>')
    return "".join(o)


def hat(prop, x, top, r):
    """Props sit on the head top (x, top)."""
    if prop == "bunny":
        o = ""
        for sx in (-1, 1):
            g = '<g transform="rotate(%d %.1f %.1f)">' % (sx * 14, x + sx * r * .45, top)
            g += '<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#ffffff" stroke="%s" stroke-width="3"/>' % (x + sx * r * .45, top - r * .85, r * .3, r * .95, INK)
            g += '<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#F7B6CB"/>' % (x + sx * r * .45, top - r * .8, r * .14, r * .7)
            o += g + "</g>"
        return o
    if prop == "santa":
        return ('<path d="M%.1f %.1f q%.1f %.1f %.1f %.1f q%.1f %.1f %.1f %.1f z" fill="#E8432F"/>'
                % (x - r * .95, top + r * .2, r * .5, -r * 1.6, r * 1.9, -r * 1.25, -r * .15, r * .5, -r * .02, r * 1.25)
                + '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="#ffffff"/>' % (x - r * 1.02, top + r * .02, r * 2.04, r * .36, r * .18)
                + '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#ffffff"/>' % (x + r * .95, top - r * 1.05, r * .22))
    if prop == "crown":
        pts = [(-.8, .25), (-.8, -.55), (-.45, -.15), (0, -.8), (.45, -.15), (.8, -.55), (.8, .25)]
        p = " ".join("%.1f,%.1f" % (x + a * r, top + b * r) for a, b in pts)
        return ('<polygon points="%s" fill="#FFC83D" stroke="%s" stroke-width="3" stroke-linejoin="round"/>' % (p, INK)
                + "".join('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (x + a * r, top + .05 * r, r * .09, c)
                          for a, c in ((-.45, "#E8432F"), (0, "#2FBF8F"), (.45, "#3D6BE8"))))
    if prop == "tiara":
        return ('<path d="M%.1f %.1f q%.1f %.1f %.1f 0" stroke="#D9DDE8" stroke-width="%.1f" fill="none"/>' % (x - r * .7, top + r * .2, r * .7, -r * .7, r * 1.4, r * .1)
                + star(x, top - r * .25, r * .22, "#BFE7FF") + star(x - r * .4, top - r * .05, r * .12, "#F7B6CB") + star(x + r * .4, top - r * .05, r * .12, "#F7B6CB"))
    if prop == "antlers":
        o = ""
        for sx in (-1, 1):
            bx = x + sx * r * .5
            o += ('<path d="M%.1f %.1f l%.1f %.1f M%.1f %.1f l%.1f %.1f M%.1f %.1f l%.1f %.1f" stroke="#8B5A2B" stroke-width="%.1f" stroke-linecap="round" fill="none"/>'
                  % (bx, top + r * .15, sx * r * .35, -r * 1.1, bx + sx * r * .17, top - r * .4, sx * r * .45, -r * .2, bx + sx * r * .28, top - r * .75, -sx * r * .3, -r * .35, r * .14))
        return o
    if prop == "flowers":
        o = ""
        cols = ["#F28CB1", "#FFC83D", "#ffffff", "#E8432F", "#F7B6CB", "#FFC83D", "#F28CB1"]
        for i, c in enumerate(cols):
            a = math.pi * (1.1 + .8 * i / (len(cols) - 1))
            fx, fy = x + math.cos(a) * r * .95, top + r * .75 + math.sin(a) * r * .75
            o += '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (fx, fy, r * .2, c)
            o += '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#E89A2F"/>' % (fx, fy, r * .07)
        o += "".join('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#2FBF8F"/>' % (x + d * r * .6, top + r * .05, r * .14, r * .07) for d in (-1, 0, 1))
        return o
    if prop == "partyhat":
        return ('<polygon points="%.1f,%.1f %.1f,%.1f %.1f,%.1f" fill="#3D6BE8" stroke="%s" stroke-width="3" stroke-linejoin="round"/>'
                % (x - r * .5, top + r * .2, x + r * .5, top + r * .2, x + r * .1, top - r * 1.1, INK)
                + '<path d="M%.1f %.1f l%.1f %.1f M%.1f %.1f l%.1f %.1f" stroke="#FFC83D" stroke-width="%.1f"/>'
                % (x - r * .3, top - r * .1, r * .55, -r * .12, x - r * .12, top - r * .5, r * .37, -r * .1, r * .12)
                + '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#FFC83D"/>' % (x + r * .1, top - r * 1.12, r * .16))
    return ""


def confetti(rnd, n, colours, area=(0, 0, W, H)):
    o = []
    for _ in range(n):
        x, y = rnd.uniform(area[0], area[2]), rnd.uniform(area[1], area[3])
        c = rnd.choice(colours)
        if rnd.random() < .5:
            o.append('<rect x="%.1f" y="%.1f" width="10" height="5" rx="2" fill="%s" transform="rotate(%d %.1f %.1f)"/>' % (x, y, c, rnd.randint(0, 180), x, y))
        else:
            o.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (x, y, rnd.uniform(3, 6), c))
    return "".join(o)


def snow(rnd, n):
    return "".join('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#ffffff" opacity="%.2f"/>'
                   % (rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(2, 6), rnd.uniform(.5, .95)) for _ in range(n))


def floor(colour):
    return '<path d="M0 %d q%d -40 %d 0 v%d h-%d z" fill="%s"/>' % (H - 120, W / 2, W, 120, W, colour)


def demo(i, rnd):
    b = []
    if i == 1:  # Bunny squad
        b += ['<rect width="600" height="800" fill="#FDE4DF"/>', confetti(rnd, 70, ["#E8432F", "#FFC83D", "#2FBF8F", "#3D6BE8"])]
        b += [person(150, 430, 70, SKIN[1], HAIR[0], SHIRT[1], "bunny", tilt=-6), person(450, 440, 68, SKIN[3], HAIR[3], SHIRT[3], "bunny", "wink", 5),
              person(300, 400, 80, SKIN[0], HAIR[2], SHIRT[0], "bunny", "open")]
    elif i == 2:  # Santa came early
        b += ['<rect width="600" height="800" fill="#17624B"/>', snow(rnd, 90), floor("#ffffff")]
        b += [person(205, 420, 82, SKIN[2], HAIR[1], SHIRT[0], "santa", tilt=-4), person(400, 440, 78, SKIN[0], HAIR[5], SHIRT[4], "santa", "open", 6)]
    elif i == 3:  # Royalty
        b += ['<rect width="600" height="800" fill="#FFE9A8"/>']
        b += [star(rnd.uniform(30, 570), rnd.uniform(30, 770), rnd.uniform(8, 18), "#ffffff") for _ in range(22)]
        b += [person(200, 430, 80, SKIN[4], HAIR[3], SHIRT[6], "crown"), person(405, 445, 76, SKIN[1], HAIR[4], SHIRT[5], "tiara", "wink")]
    elif i == 4:  # Moon dance
        b += ['<rect width="600" height="800" fill="#141833"/>']
        b += ['<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#ffffff" opacity="%.2f"/>' % (rnd.uniform(0, W), rnd.uniform(0, 500), rnd.uniform(1, 3), rnd.uniform(.4, 1)) for _ in range(80)]
        b += ['<circle cx="470" cy="140" r="56" fill="#3D6BE8"/><path d="M430 120 q20 -20 40 0 q10 20 30 10 q-10 40 -50 30 z" fill="#2FBF8F"/>',
              '<path d="M0 640 q150 -60 300 -10 t300 -20 V800 H0 z" fill="#C9CBD6"/>',
              '<ellipse cx="140" cy="700" rx="40" ry="12" fill="#A9ACBB"/><ellipse cx="470" cy="720" rx="56" ry="15" fill="#A9ACBB"/>']
        b += [person(215, 430, 74, SKIN[3], HAIR[0], SHIRT[3], "partyhat", "open", -10), person(395, 420, 74, SKIN[0], HAIR[2], SHIRT[1], "", "smile", 9)]
    elif i == 5:  # Heart eyes
        b += ['<rect width="600" height="800" fill="#FFD6E3"/>']
        b += [heart(rnd.uniform(40, 560), rnd.uniform(40, 760), rnd.uniform(18, 40), rnd.choice(["#E8432F", "#F28CB1", "#ffffff"])) for _ in range(18)]
        b += [person(300, 420, 100, SKIN[2], HAIR[1], SHIRT[0], "hearts", "open")]
    elif i == 6:  # Reindeer games
        b += ['<rect width="600" height="800" fill="#DCEBFA"/>', snow(rnd, 60), floor("#ffffff")]
        for (x, y, r, s, h, c, m, t) in ((130, 440, 62, SKIN[0], HAIR[3], SHIRT[0], "smile", -5), (300, 410, 70, SKIN[4], HAIR[0], SHIRT[1], "open", 0),
                                          (470, 445, 62, SKIN[1], HAIR[2], SHIRT[3], "wink", 6)):
            b.append(person(x, y, r, s, h, c, "antlers", m, t))
            b.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#E8432F"/>' % (x, y + r * .33, r * .16))
    elif i == 7:  # Flower power
        b += ['<rect width="600" height="800" fill="#CFF2E3"/>']
        for _ in range(16):
            x, y = rnd.uniform(30, 570), rnd.uniform(30, 770)
            b.append("".join('<circle cx="%.1f" cy="%.1f" r="9" fill="#ffffff"/>' % (x + 11 * math.cos(k * 1.256), y + 11 * math.sin(k * 1.256)) for k in range(5)))
            b.append('<circle cx="%.1f" cy="%.1f" r="7" fill="#FFC83D"/>' % (x, y))
        b += [person(200, 430, 78, SKIN[1], HAIR[5], SHIRT[5], "flowers", "smile", -5), person(405, 440, 76, SKIN[3], HAIR[0], SHIRT[1], "flowers", "open", 5)]
    else:  # Cool table
        b += ['<rect width="600" height="800" fill="#2A2D4A"/>']
        for (x, c) in ((70, "#E8432F"), (530, "#FFC83D"), (110, "#2FBF8F"), (500, "#3D6BE8")):
            y = rnd.uniform(90, 200)
            b.append('<ellipse cx="%.1f" cy="%.1f" rx="38" ry="46" fill="%s"/><path d="M%.1f %.1f q-10 60 6 130" stroke="#ffffff" stroke-width="2" fill="none" opacity=".6"/>' % (x, y, c, x, y + 46))
        b += [confetti(rnd, 40, ["#FFC83D", "#E8432F", "#2FBF8F", "#ffffff"], (0, 0, W, 300))]
        for (x, y, r, s, h, c, t) in ((110, 470, 56, SKIN[2], HAIR[0], SHIRT[3], -6), (240, 440, 60, SKIN[0], HAIR[4], SHIRT[0], 3),
                                       (365, 450, 60, SKIN[4], HAIR[3], SHIRT[1], -3), (495, 470, 56, SKIN[1], HAIR[5], SHIRT[6], 7)):
            b.append(person(x, y, r, s, h, c, "shades", "smile", t))
        b.append('<rect x="0" y="640" width="600" height="160" fill="#8B5A2B"/><rect x="0" y="640" width="600" height="14" fill="#A8703A"/>')
    return svg(b)


def empty_album():
    b = []
    for (x, y, t, c) in ((40, 40, -8, "#F3F6FF"), (70, 30, 5, "#FFE9A8"), (55, 25, -1, "#ffffff")):
        b.append('<g transform="rotate(%d %d %d)"><rect x="%d" y="%d" width="96" height="112" rx="6" fill="#ffffff" stroke="#D5DAE8" stroke-width="2"/>'
                 '<rect x="%d" y="%d" width="80" height="80" rx="3" fill="%s"/></g>' % (t, x + 48, y + 56, x, y, x + 8, y + 8, c))
    b.append('<circle cx="103" cy="73" r="18" fill="none" stroke="#E8432F" stroke-width="4"/><path d="M89 61 l-8 -10 M117 61 l8 -10" stroke="#E8432F" stroke-width="4" stroke-linecap="round"/>')
    b.append('<circle cx="160" cy="40" r="6" fill="#FFC83D"/><circle cx="30" cy="120" r="5" fill="#2FBF8F"/><rect x="170" y="110" width="12" height="6" rx="2" fill="#E8432F" transform="rotate(30 176 113)"/>')
    return svg(b, 200, 150)


def party_cover():
    b = ['<rect width="220" height="150" fill="#FDE4DF"/>']
    for (x, y, c) in ((40, 50, "#E8432F"), (70, 38, "#FFC83D"), (180, 48, "#2FBF8F")):
        b.append('<ellipse cx="%d" cy="%d" rx="17" ry="21" fill="%s"/><path d="M%d %d q-6 30 4 60" stroke="#1B1B2F" stroke-width="1.5" fill="none" opacity=".5"/>' % (x, y, c, x, y + 21))
    b.append('<g transform="rotate(-6 120 85)"><rect x="82" y="40" width="76" height="90" rx="4" fill="#ffffff" stroke="#D5DAE8" stroke-width="2"/>'
             '<rect x="89" y="47" width="62" height="62" rx="2" fill="#3D6BE8"/><circle cx="120" cy="82" r="14" fill="#F6D7BD"/>'
             '<ellipse cx="111" cy="58" rx="4" ry="11" fill="#ffffff"/><ellipse cx="129" cy="58" rx="4" ry="11" fill="#ffffff"/></g>')
    rnd = random.Random(7)
    b.append(confetti(rnd, 26, ["#E8432F", "#FFC83D", "#2FBF8F", "#3D6BE8"], (0, 0, 220, 150)))
    return svg(b, 220, 150)


def clip_tile():
    return svg(['<rect width="160" height="160" rx="12" fill="#1B1B2F"/><circle cx="80" cy="80" r="34" fill="#E8432F"/>',
                '<path d="M70 62 v36 l30 -18 z" fill="#ffffff"/>'], 160, 160)


def main():
    for i in range(1, 9):
        (OUT / ("demo-%d.svg" % i)).write_bytes(demo(i, random.Random(i * 31)).encode("utf-8"))
    (OUT / "empty-album.svg").write_bytes(empty_album().encode("utf-8"))
    (OUT / "party-cover.svg").write_bytes(party_cover().encode("utf-8"))
    (OUT / "clip-tile.svg").write_bytes(clip_tile().encode("utf-8"))
    print("demo art written to", OUT)


if __name__ == "__main__":
    main()
