"""What moves on a painted map (Stefan, 7 December 2026: light behind single windows going off and on, a gust
that shifts sand beside the road, so the painted maps do not look dead). The city's parts are cut from the map
itself.

python3 leben.py fenster <layout>.json <gemalt>.png <assets/studie/<bahn>-nacht-<format>>

python3 leben.py wahl <layout>.json

python3 leben.py lampe <layout>.json <layout>.png <aus>.png <gemalt>.png <prefix> <lamp> <x,y,w,h>

python3 leben.py sand <layout>.png <assets/studie/<bahn>-nacht-<format>>

python3 leben.py schleier <assets/studie/sandwind>

`fenster`: every window the painting shows lit gets a picture of itself dark, which the game fades in over the map
(`stadtleben.ts`). The windows lie where `szene.py` builds them (`haus`, whose random stream is repeated here), a
dark one is the painting's own nearest dark window of the same house, so the patch is painted like the map. Writes
`<prefix>-leben.webp`, a grid of patches, and `leben` into the picture's notes: the patch size in px, the grid's
columns and each window's top-left corner in world units, in the grid's order.
`wahl`: prints the lamp that flickers and the window around it to render with that lamp dark, as
`<lamp> <x,y,w,h>`: of the street lamps the one whose light falls least on the road (Stefan: one that does not
light too much of the road), and of several such the one nearest the middle of the course.
`lampe`: one street lamp flickers. Writes `<prefix>-lampe.webp`, the painted map around it as it is without that
lamp, and `leben.lampe` into the notes: where the piece lies and which of the picture's `lichter` it is.
`sand`: where on a desert map a gust can blow streamers of sand east (`sandwind.ts`): the west end of every strip of
LAUF by HOCH_SAND units that the layout shows as open sunlit sand, clear of road, yard, rock, plants and their
shadows, on a grid inside the map's rim. Writes them as `sand` into the notes.
`schleier`: the streamers' sheet, `sandwind.webp`: ARTEN bundles of thin pale lines along the wind, drawn from
noise, FELD px each in SPALTEN_SAND columns.
"""
import json, math, os, random, subprocess, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
M, STAUCH, UEBER, SPALTEN = 1 / 7.3, 0.78, 160, 28
HOCH = math.sin(math.acos(STAUCH))
# The sand's streamers: a strip's length and height in units, the grid its west ends lie on, and their sheet.
LAUF, HOCH_SAND, RASTER, RAND = 110, 16, (44, 12), 100  # RAND: the map's rim the camera hardly shows
FELD, ARTEN, SPALTEN_SAND = (320, 96), 6, 2
STAUB = (255, 235, 194)


def fenster(kurs):
    """Each window of `haus` in `szene.py`: house, world x of its middle, world y of its top and bottom on the
    picture, and whether the render lights it."""
    for nr, b in enumerate(kurs["bauten"]):
        x, y, w, d = b["x"], b["y"], b["w"], b["d"]
        hoch = b["h"] * M / HOCH
        z = random.Random(b["seed"])
        for _ in range(z.randint(2, 5)):  # the roof's boxes
            z.choice((0, 1, 2))
            for _ in range(5):
                z.uniform(0, 1)
        if z.random() < 0.5:  # its pipe
            z.uniform(0, 1)
        cols, rows = max(2, int((w - 10) / 8)), max(2, int((b["h"] - 10) / 9))
        vorn = y + d / 2
        unten = 2.5 if b["stil"] % 3 == 0 and w > 44 else 0.0
        for row in range(rows):
            fz = unten + (row + 0.5) * (hoch - unten) / rows
            for c in range(cols):
                an = z.random() >= 0.55
                fx = x - w / 2 + 5 + (c + 0.5) * (w - 10) / cols
                yield nr, fx, vorn - (fz + 0.62) * HOCH / M, vorn - (fz - 0.62) * HOCH / M, an


def verdeckt(kurs, nr, fx, oben, unten):
    """A house further to the front whose picture covers the window."""
    vorn = kurs["bauten"][nr]["y"] + kurs["bauten"][nr]["d"] / 2
    for i, b in enumerate(kurs["bauten"]):
        if i == nr or b["y"] + b["d"] / 2 <= vorn:
            continue
        if abs(fx - b["x"]) < b["w"] / 2 + 2 and b["y"] - b["d"] / 2 - b["h"] < unten and oben < b["y"] + b["d"] / 2:
            return True
    return False


def fensterblatt(layout, gemalt, prefix):
    kurs, notiz = json.load(open(layout)), json.load(open(prefix + ".json"))
    dichte = notiz["karte"].get("dichte", 4)
    x0, y0 = kurs["rect"]["x"] - UEBER, kurs["rect"]["y"] - UEBER
    a = np.asarray(Image.open(gemalt).convert("RGB")).astype(np.float32) / 255
    breit = round(4 * dichte) + 2  # whole pixels, also where the notes give the density as 4.0
    hoch = math.ceil(1.24 * HOCH / M * dichte) + 2
    alle = []
    for nr, fx, oben, unten, an in fenster(kurs):
        if verdeckt(kurs, nr, fx, oben, unten):
            continue
        px, py = round((fx - 2 - x0) * dichte) - 1, round((oben - y0) * dichte) - 1
        if px < 0 or py < 0 or py + hoch > a.shape[0] or px + breit > a.shape[1]:
            continue
        hell = float(a[py + 4:py + hoch - 4, px + 4:px + breit - 4].mean())
        alle.append((nr, px, py, an, hell))
    dunkel = [f for f in alle if not f[3] and f[4] < 0.12]
    stuecke, orte, ohne = [], [], 0
    for nr, px, py, an, hell in alle:
        if hell < 0.25:
            continue
        # The nearest dark window of the same house, else of any house; else the window itself, darkened and cooled.
        wahl = sorted(dunkel, key=lambda f: (f[0] != nr, abs(f[1] - px) + abs(f[2] - py)))[:1]
        if wahl and (wahl[0][0] == nr or abs(wahl[0][1] - px) + abs(wahl[0][2] - py) < 600):
            st = a[wahl[0][2]:wahl[0][2] + hoch, wahl[0][1]:wahl[0][1] + breit]
        else:
            ohne += 1
            st = a[py:py + hoch, px:px + breit]
            st = st.mean(axis=2, keepdims=True) ** 1.3 * 0.2 * np.array([0.6, 0.8, 1.0], np.float32)
        deckt = np.ones((hoch, breit), np.float32)
        deckt[0, :] = deckt[-1, :] = deckt[:, 0] = deckt[:, -1] = 0.5
        stuecke.append(np.dstack([st, deckt]))
        orte.append([round(px / dichte + x0, 2), round(py / dichte + y0, 2)])
    blatt = np.zeros((math.ceil(len(stuecke) / SPALTEN) * hoch, SPALTEN * breit, 4), np.float32)
    for i, st in enumerate(stuecke):
        blatt[i // SPALTEN * hoch:(i // SPALTEN + 1) * hoch, i % SPALTEN * breit:(i % SPALTEN + 1) * breit] = st
    Image.fromarray((blatt * 255 + 0.5).astype(np.uint8), "RGBA").save(prefix + "-leben.png")
    subprocess.run(["cwebp", "-quiet", "-q", "90", "-alpha_q", "100", "-m", "6", prefix + "-leben.png", "-o", prefix + "-leben.webp"], check=True)
    os.remove(prefix + "-leben.png")
    notiz.setdefault("leben", {}).update({"feld": [breit, hoch], "spalten": SPALTEN, "fenster": orte})
    json.dump(notiz, open(prefix + ".json", "w"))
    print(prefix, len(alle), "windows seen,", len(orte), "lit,", ohne, "without a dark neighbour")


def weich(a, radius):
    """A box blur, twice, along both axes."""
    for _ in range(2):
        for achse in (0, 1):
            c = np.cumsum(np.pad(a, [(radius + 1, radius) if i == achse else (0, 0) for i in range(a.ndim)], mode="edge"), axis=achse)
            a = (np.take(c, range(2 * radius + 1, c.shape[achse]), axis=achse) - np.take(c, range(0, c.shape[achse] - 2 * radius - 1), axis=achse)) / (2 * radius + 1)
    return a


def lampenbild(layout, render, aus, gemalt, prefix, nr, fenster):
    """`aus` is the window `fenster` (x,y,w,h in world units) of the layout rendered with lamp `nr` dark
    (`LAMPE_AUS=<nr>`), `render` the whole layout with it lit. What the lamp's light does to the render, pixel by
    pixel, is taken out of the painting: the painted window without that lamp, opaque where the lamp reaches."""
    kurs, notiz = json.load(open(layout)), json.load(open(prefix + ".json"))
    dichte = notiz["karte"].get("dichte", 4)
    x, y, w, h = (float(v) for v in fenster.split(","))
    px, py = round((x - kurs["rect"]["x"] + UEBER) * dichte), round((y - kurs["rect"]["y"] + UEBER) * dichte)
    dunkel = np.asarray(Image.open(aus).convert("RGB")).astype(np.float32) / 255
    hoch, breit = dunkel.shape[:2]
    feld = (px, py, px + breit, py + hoch)
    hell = np.asarray(Image.open(render).convert("RGB").crop(feld)).astype(np.float32) / 255
    bild = np.asarray(Image.open(gemalt).convert("RGB").crop(feld)).astype(np.float32) / 255
    anteil = np.clip(weich(dunkel + 0.004, 2) / weich(hell + 0.004, 2), 0, 1)
    weg = 1 - anteil.mean(axis=2)  # how much of the light there is this lamp's
    deckt = np.clip((weg - 0.04) / 0.12, 0, 1)
    rand = np.minimum.outer(np.minimum(np.arange(hoch), np.arange(hoch)[::-1]), np.minimum(np.arange(breit), np.arange(breit)[::-1]))
    deckt = weich(deckt * np.clip(rand / 32, 0, 1), 3)
    Image.fromarray((np.dstack([bild * anteil, deckt]) * 255 + 0.5).astype(np.uint8), "RGBA").save(prefix + "-lampe.png")
    subprocess.run(["cwebp", "-quiet", "-q", "88", "-alpha_q", "100", "-m", "6", prefix + "-lampe.png", "-o", prefix + "-lampe.webp"], check=True)
    os.remove(prefix + "-lampe.png")
    notiz.setdefault("leben", {})["lampe"] = {"x": px / dichte + kurs["rect"]["x"] - UEBER, "y": py / dichte + kurs["rect"]["y"] - UEBER, "licht": int(nr)}
    json.dump(notiz, open(prefix + ".json", "w"))
    print(prefix, "lamp", nr, "covers", round(float((deckt > 0.5).mean()), 3), "of its window")


def wahl(layout):
    kurs = json.load(open(layout))
    P = [(p["x"], p["y"]) for p in kurs["bahn"]["punkte"]]
    hof = [(p["x"], p["y"]) for p in kurs["hofweg"]["punkte"]]
    halb = kurs["bahn"]["breite"] / 2

    def lage(q, linie):
        """How far the point lies from the line, and how far along it, 0 to 1."""
        seg = [math.dist(a, b) for a, b in zip(linie, linie[1:])]
        best, s = (1e9, 0.0), 0.0
        for (a, b), l in zip(zip(linie, linie[1:]), seg):
            dx, dy = b[0] - a[0], b[1] - a[1]
            t = max(0, min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (l * l or 1)))
            best = min(best, (math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy), (s + t * l) / sum(seg)))
            s += l
        return best

    def strasse(lampe):
        """The share of a circle of 70 units around the lamp that is road, in steps of 0.05."""
        feld = [(lampe["x"] + x, lampe["y"] + y) for x in range(-70, 71, 7) for y in range(-70, 71, 7) if x * x + y * y <= 4900]
        return round(sum(lage(q, P)[0] < halb or lage(q, hof)[0] < halb for q in feld) / len(feld) * 20) / 20

    ort = lambda i: (kurs["lampen"][i]["x"], kurs["lampen"][i]["y"])
    nr = min(
        (i for i in range(len(kurs["lampen"])) if lage(ort(i), P)[0] < 70),
        key=lambda i: (strasse(kurs["lampen"][i]), abs(lage(ort(i), P)[1] - 0.5)),
    )
    print(nr, f'{round(ort(nr)[0]) - 110},{round(ort(nr)[1]) - 125},220,220')


def sand(layout, prefix):
    from malen import WELTEN

    notiz = json.load(open(prefix + ".json"))
    l = np.asarray(Image.open(layout).convert("RGB")).astype(np.float32) / 255
    frei = WELTEN["nachmittag"][2](l)
    # Per unit of ground. The ripples' dark sides fail the test as hatching in open sand: a unit counts as sand where
    # most of the 7 units around it pass, which closes the hatching and leaves road, rock and shadow out.
    h, w = frei.shape[0] // 4, frei.shape[1] // 4
    feld = weich(frei[: h * 4, : w * 4].reshape(h, 4, w, 4).mean(axis=(1, 3)), 3) > 0.6
    # Summed, so a strip's share of sand is four look-ups.
    summe = np.pad(feld.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    orte = []
    for y in range(RAND, h - RAND, RASTER[1]):
        # Every other row half a step on, so the spots do not stand in columns.
        for x in range(RAND + (y // RASTER[1] % 2) * RASTER[0] // 2, w - LAUF - RAND, RASTER[0]):
            oben, unten = y - HOCH_SAND // 2, y + HOCH_SAND // 2
            teil = summe[unten, x + LAUF] - summe[oben, x + LAUF] - summe[unten, x] + summe[oben, x]
            if teil / (LAUF * HOCH_SAND) > 0.985:
                orte.append([x + notiz["karte"]["x"], y + notiz["karte"]["y"]])
    notiz["sand"] = orte
    json.dump(notiz, open(prefix + ".json", "w"))
    print(prefix, len(orte), "strips of open sand")


def schleier(prefix):
    z = np.random.default_rng(7)
    w, h = FELD

    def rauschen(zx, zy, okt):
        """Fractal value noise, its coarsest cells zx by zy px."""
        a = np.zeros((h, w), np.float32)
        for o in range(okt):
            g = z.random((max(2, int(h / zy * 2**o) + 2), max(2, int(w / zx * 2**o) + 2)))
            a += np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(np.float32) / 255 / 2**o
        return a / a.max()

    blatt = np.zeros((math.ceil(ARTEN / SPALTEN_SAND) * h, SPALTEN_SAND * w, 4), np.uint8)
    blatt[..., :3] = STAUB
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    for n in range(ARTEN):
        # The ridges of a noise stretched along the wind are thin lines that wander and split; a faint haze between.
        faeden = np.clip((1 - np.abs(2 * rauschen(150, 14, 3) - 1.05) - 0.8) / 0.2, 0, 1) ** 1.2
        dunst = np.clip((rauschen(110, 30, 4) - 0.45) * 2.2, 0, 1)
        mitte = h / 2 + np.sin(x / w * np.pi * (1 + z.random())) * h * 0.2 * (z.random() - 0.5)
        huelle = np.exp(-(((y - mitte) / (h * 0.24)) ** 2)) * np.clip(np.minimum(x / (w * 0.3), (w - x) / (w * 0.4)), 0, 1) ** 1.3
        a = np.clip(faeden * 0.9 + dunst * 0.45, 0, 1) * huelle
        blatt[n // SPALTEN_SAND * h:(n // SPALTEN_SAND + 1) * h, n % SPALTEN_SAND * w:(n % SPALTEN_SAND + 1) * w, 3] = a * 255 + 0.5
    Image.fromarray(blatt, "RGBA").save(prefix + ".png")
    subprocess.run(["cwebp", "-quiet", "-q", "90", "-alpha_q", "100", "-exact", "-m", "6", prefix + ".png", "-o", prefix + ".webp"], check=True)
    os.remove(prefix + ".png")


if __name__ == "__main__":
    {"fenster": fensterblatt, "lampe": lampenbild, "wahl": wahl, "sand": sand, "schleier": schleier}[sys.argv[1]](*sys.argv[2:])
