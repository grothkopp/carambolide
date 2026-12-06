"""Has an image model repaint a rendered map photographically and lays the result into the game.

python3 malen.py schneiden|malen|fuegen|legen <scratch dir> <course>-<format> [...]

The ice world's look (Stefan, 6 December 2026, "C1": a clear cold day, low golden sun, road of bare black-blue ice,
turquoise sea ice) is a repainting of the Blender render: `szene.py` renders the map as the layout (`STIL=b`, 4 px
per unit: at 3 the map looked soft beside the sprites), and Codex's image model paints over it. The model paints 1536 x 864 px at a time, so the map goes to it in
overlapping pieces:

`schneiden` cuts `<id>.png` into `<id>/s-<n>.png` and writes `<id>/plan.json`.
`malen [workers]` has Codex paint every piece that has no `<id>/m-<n>.png` yet, each with its layout piece and the
look to reach (`stil.png` in the scratch dir, or the path in STIL_BILD) as input; a piece that fails stays missing.
`fuegen` evens each painted piece's light on the snow to one tone, so no piece ends at a brighter or warmer edge, and
blends the pieces in their overlaps into `<id>-gemalt.png`; a missing piece is the layout itself.
`legen` cuts the painted map into the game's tiles, cuts the yard's models out of it again with the render's mask
(`-maske.png`) and writes the notes: `assets/studie/<course>-nacht-<format>-<n>.webp`, `-vorn.webp`, `.json`.
`blatt` (with `eis` for the course) repaints what lies on the water in the sprite sheet of the ice yards
(`figuren.py eis tag`: `eis-tag.png`, `eis.json`), the floe that ferries the car and the icebreaker's bow in its 16
headings, eight to a painting so they stay one ship, and writes `eis-tag-gemalt.png`: flat low-poly ice and steel
looked wrong on a painted map. Outline, shadow and alpha stay the render's.

Needs python3 with numpy and Pillow, the `codex` CLI signed in, and cwebp.
"""
import json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HIER = os.path.dirname(os.path.abspath(__file__))
STUDIE = os.path.join(HIER, "..", "..", "assets", "studie")
BREIT, HOCH = 1536, 864  # what the image model paints
SAUM = 96  # px over which two pieces blend, in the middle of their overlap
KANTE = 32  # px along a piece's edge that are not used: the model often smears its outermost rows
SCHNEE = np.array([0.56, 0.615, 0.70], dtype=np.float32)  # sunlit snow, the one tone every piece is evened to
SCHRITT, RAND = 2040, 4  # a tile's step and how far it reaches into the next

AUFTRAG = """Generate one image with your image generation tool and save it in this folder as gemalt.png (16:9, at least 1536 x 864). Write no other files.

Input images:
- render.png: a 3D render of one tile of a large top-down game map in an ice world, made from simple low-poly models and lit by a low sun. This is the layout to keep.
- stil.png: another part of the same map, already repainted. This is the look to reach: its materials, colours, light, detail and realism. It is not the layout: copy nothing of its composition. The car in stil.png is not part of the map.

Task: repaint render.png photographically, as detailed and real as stil.png, so that both could be cut from one aerial photograph. Keep the layout of render.png exactly: every object, road and river and their edges at the same position, size, shape and orientation, pixel for pixel as far as you can; snow drifts where the render has them; shadows where the render has them, in the same direction and of the same length. The camera stays top-down, tilted about 39 degrees. Add no objects and remove none: no vehicles, no people, no animals, no footprints, no extra huts, poles, rocks or ice blocks. Where the render shows only snow, paint only snow. The picture is one tile that will be joined to its neighbours: light and colour stay even from edge to edge, with no vignette, glow, lens flare, haze or brighter corner, and the picture runs to its edges without a frame.

What the things in render.png are:
- light grey-blue ground: deep snow with wind crust and drifts;
- the wide dark blue band: a road of bare polished black-blue ice, mirror-like, with thin lines of blown snow across it, between low banks of ploughed snow;
- pale turquoise blocks: ice floes, thick slabs of clear deep-turquoise sea ice, almost glass, cracked inside, with snow on top;
- red boxes with white roofs: small red wooden huts and plank halls with snowy roofs;
- an orange-red blade with a striped edge: a snow-plough blade lying on the ground;
- thin dark poles: bare steel masts that carry nothing (add no flag, sock or sign to them);
- rows of posts and rails: wooden fences, snow fences and steel guard rails;
- the narrow dark winding band with turquoise edges: a river of open black-green water between rims of turquoise ice, the water itself clear of drifting ice;
- yellow corner marks with a P: a parking stencil painted on the ice in yellow, keep it exactly as it is;
- brown planks: wooden decks and jetties;
- anything else: paint it as the real thing it most plainly is, in weathered painted steel or wood, with snow on it.

Light: a clear, bitterly cold day with a low golden winter sun, the same everywhere on the map. Long soft blue shadows exactly where render.png has them, snow that sparkles, warm highlights on the sunward edges of drifts.

When the file is saved, reply with its file name only.
"""


def plan_fuer(w, h):
    """Where the pieces lie: as few as cover the map, spread evenly so the overlaps are alike."""
    def reihe(lang, stueck):
        mindest = SAUM + 2 * KANTE
        n = max(1, -(-(lang - mindest) // (stueck - mindest)))
        while n > 1 and (n * stueck - lang) / (n - 1) < mindest:
            n += 1
        return [round(i * (lang - stueck) / max(1, n - 1)) for i in range(n)]

    return [{"n": i, "x": x, "y": y} for i, (y, x) in enumerate((y, x) for y in reihe(h, HOCH) for x in reihe(w, BREIT))]


def schneiden(ordner, karte):
    bild = Image.open(karte).convert("RGB")
    os.makedirs(ordner, exist_ok=True)
    plan = {"w": bild.width, "h": bild.height, "stuecke": plan_fuer(*bild.size)}
    for s in plan["stuecke"]:
        bild.crop((s["x"], s["y"], s["x"] + BREIT, s["y"] + HOCH)).save(f"{ordner}/s-{s['n']}.png")
    json.dump(plan, open(f"{ordner}/plan.json", "w"))
    print(karte, bild.size, len(plan["stuecke"]), "pieces")


def male(ordner, n, stil):
    """One piece through Codex, in a folder of its own; twice if the first try leaves no picture."""
    ziel = f"{ordner}/m-{n}.png"
    arbeit = f"{ordner}/lauf-{n}"
    for versuch in range(2):
        shutil.rmtree(arbeit, ignore_errors=True)
        os.makedirs(arbeit)
        shutil.copy(f"{ordner}/s-{n}.png", f"{arbeit}/render.png")
        shutil.copy(stil, f"{arbeit}/stil.png")
        try:
            with open(f"{arbeit}/codex.log", "w") as log:
                subprocess.run(
                    ["codex", "exec", "--skip-git-repo-check", "-C", arbeit, "--approve-for-me", "-i", "render.png", "-i", "stil.png"],
                    input=AUFTRAG, text=True, cwd=arbeit, stdout=log, stderr=subprocess.STDOUT, timeout=1200,
                )
        except subprocess.TimeoutExpired:
            print("timeout", ordner, n, flush=True)
        if os.path.exists(f"{arbeit}/gemalt.png"):
            bild = Image.open(f"{arbeit}/gemalt.png").convert("RGB")
            if abs(bild.width / bild.height - BREIT / HOCH) < 0.02:
                bild.resize((BREIT, HOCH), Image.LANCZOS).save(ziel)
                print("gemalt", ordner, n, bild.size, flush=True)
                return True
            print("falsches Format", ordner, n, bild.size, flush=True)
    print("FEHLT", ordner, n, flush=True)
    return False


WASSER = (18, 48, 58)  # the plain dark water a sprite is shown to the model on
FIGUR = """Generate one image with your image generation tool and save it in this folder as gemalt.png (16:9, at least 1536 x 864). Write no other files.

Input images:
- render.png: {bild}, seen from above at a tilt of about 39 degrees, made from a simple low-poly model and lit by a low sun from the lower left. This is the layout to keep.
- stil.png: a part of the game map this belongs to, already repainted photographically. This is the look to reach: its ice, snow, light, colours, detail and realism. It is not the layout: copy nothing of its composition.

Task: repaint render.png photographically, as detailed and real as stil.png, so that it could be cut from the same aerial photograph. Keep the layout exactly: {halten} {was} Around it paint only the same plain dark water as in render.png, even from edge to edge, without waves, foam, reflections, other ice, vignette or frame.
"""
SCHOLLE = FIGUR.format(
    bild="one flat plate of sea ice (an ice floe) floating on dark water",
    halten="the floe's outline, size, position and its two edges facing the viewer stay where they are, pixel for pixel as far as you can.",
    was="Its top is a flat plate of old sea ice dusted with wind-packed snow, lit warm by the low sun, with fine cracks and a few thin drifts; its sides facing the viewer are clear turquoise ice like the ice blocks in stil.png. The top stays flat and free: a car will stand on it, so add no objects, no ridges and no blocks on it.",
)
BUG = FIGUR.format(
    bild="eight views of the bow half of one small icebreaker, in a grid of four columns and two rows on plain dark water. It is the same ship in every view, turned a little further each time. Each view is cut off at the top, where the rest of the ship would follow. They are",
    halten="every view's outline, size, position and heading stay where they are, pixel for pixel as far as you can, and every view is the same ship with the same details.",
    was="The ship: a dark blue-black riveted steel hull with a little rust and frost along the gunwale, a deck of worn dark steel dusted with snow, two pale wooden rails on the foredeck, an orange wooden cargo crate, a red deckhouse with a row of small windows, a flat roof covered with snow and a short black funnel. Add nothing else: no people, no flags, no ropes, no anchors, no lettering. Keep each view's soft shadow where the render has it.",
)


def einsetzen(blatt, gemalt, feld, zelle):
    """One frame of the sheet (x, y, size) takes its colour from its cell of a painting (x, y, size), where the
    render is opaque. Where the painting shows water there, its outline being a little off, and in the frame's soft
    shadow the render's own colour stays, and so does its alpha."""
    (x, y, f), (zx, zy, z) = feld, zelle
    neu = np.asarray(gemalt.crop((zx, zy, zx + z, zy + z)).resize((f, f), Image.LANCZOS), dtype=np.float32)
    alt = blatt[y:y + f, x:x + f]
    fest = np.clip((alt[..., 3:4] / 255 - 0.9) / 0.1, 0, 1)
    fest = fest * np.clip((np.abs(neu - WASSER).sum(axis=2, keepdims=True) - 30) / 40, 0, 1)
    alt[..., :3] = neu * fest + alt[..., :3] * (1 - fest)


def blatt(ablage, name):
    plan = json.load(open(f"{ablage}/{name}.json"))["teile"]
    roh = Image.open(f"{ablage}/{name}-tag.png").convert("RGBA")
    bild = np.asarray(roh).astype(np.float32)
    stil = os.environ.get("STIL_BILD") or os.path.join(os.path.dirname(ablage), "stil.png")
    felder = lambda p: [(p["x"] + k % p["spalten"] * p["feld"], p["y"] + k // p["spalten"] * p["feld"], p["feld"]) for k in range(p["zahl"])]
    scholle, bug = felder(plan["iceFloe"])[0], felder(plan["breakerBow"])
    gross = round(scholle[2] * 2.5)
    # name, prompt, and each frame with its cell in the painting: the bow's views 384 px wide, four by two
    laeufe = [("scholle", SCHOLLE, [(scholle, ((BREIT - gross) // 2, (HOCH - gross) // 2, gross))])]
    for h in range(0, len(bug), 8):
        laeufe.append((f"bug-{h // 8}", BUG, [(f, (k % 4 * 384, k // 4 * 432 + 24, 384)) for k, f in enumerate(bug[h:h + 8])]))
    for lauf, auftrag, paare in laeufe:
        ziel, arbeit = f"{ablage}/{name}blatt/{lauf}.png", f"{ablage}/{name}blatt/lauf-{lauf}"
        if not os.path.exists(ziel):
            shutil.rmtree(arbeit, ignore_errors=True)
            os.makedirs(arbeit)
            render = Image.new("RGB", (BREIT, HOCH), WASSER)
            for (x, y, f), (zx, zy, z) in paare:
                teil = roh.crop((x, y, x + f, y + f)).resize((z, z), Image.LANCZOS)
                render.paste(teil, (zx, zy), teil)
            render.save(f"{arbeit}/render.png")
            shutil.copy(stil, f"{arbeit}/stil.png")
            with open(f"{arbeit}/codex.log", "w") as log:
                subprocess.run(
                    ["codex", "exec", "--skip-git-repo-check", "-C", arbeit, "--approve-for-me", "-i", "render.png", "-i", "stil.png"],
                    input=auftrag, text=True, cwd=arbeit, stdout=log, stderr=subprocess.STDOUT, timeout=1200,
                )
            if not os.path.exists(f"{arbeit}/gemalt.png"):
                print("FEHLT", lauf, flush=True)
                continue
            Image.open(f"{arbeit}/gemalt.png").convert("RGB").resize((BREIT, HOCH), Image.LANCZOS).save(ziel)
        gemalt = Image.open(ziel).convert("RGB")
        for feld, zelle in paare:
            einsetzen(bild, gemalt, feld, zelle)
    Image.fromarray(bild.astype(np.uint8), "RGBA").save(f"{ablage}/{name}-tag-gemalt.png")
    print(name, "sheet repainted")


def malen(ordner, helfer):
    plan = json.load(open(f"{ordner}/plan.json"))
    stil = os.environ.get("STIL_BILD") or os.path.join(os.path.dirname(ordner), "stil.png")
    offen = [s["n"] for s in plan["stuecke"] if not os.path.exists(f"{ordner}/m-{s['n']}.png")]
    with ThreadPoolExecutor(helfer) as pool:
        fertig = list(pool.map(lambda n: male(ordner, n, stil), offen))
    print(ordner, sum(fertig), "of", len(offen), "painted")


def weich(a, radius):
    """A box blur run three times, which is close to a Gaussian."""
    for achse in (0, 1):
        for _ in range(3):
            c = np.cumsum(np.pad(a, [(radius + 1, radius) if i == achse else (0, 0) for i in range(a.ndim)], mode="edge"), axis=achse)
            a = (np.take(c, range(2 * radius + 1, c.shape[achse]), axis=achse) - np.take(c, range(0, c.shape[achse] - 2 * radius - 1), axis=achse)) / (2 * radius + 1)
    return a


def ebnen(gemalt, layout):
    """Evens a painted piece's light: the model paints each piece with its own exposure and often a warmer or
    brighter side. The tone of the sunlit snow, read through a wide blur, is brought to one tone all over."""
    k = 8
    klein = lambda a: a[: HOCH // k * k, : BREIT // k * k].reshape(HOCH // k, k, BREIT // k, k, -1).mean(axis=(1, 3))
    g, l = klein(gemalt), klein(layout)
    hell_l, hell_g = l.mean(axis=2), g.mean(axis=2)
    schnee = (hell_l > 0.6) & (l.max(axis=2) - l.min(axis=2) < 0.16)
    if schnee.sum() < 200:
        return gemalt
    schnee &= hell_g > 0.8 * np.percentile(hell_g[schnee], 60)
    gewicht = weich(schnee.astype(np.float32)[..., None], 18)
    feld = weich(g * schnee[..., None], 18) / np.maximum(gewicht, 1e-3)
    mittel = g[schnee].mean(axis=0)
    feld = np.where(gewicht > 0.02, feld, mittel)
    faktor = np.clip(SCHNEE / np.maximum(feld, 0.05), 0.7, 1.45).astype(np.float32)
    gross = np.asarray(Image.fromarray((faktor / 1.5 * 255).astype(np.uint8)).resize((BREIT, HOCH), Image.BILINEAR), dtype=np.float32) / 255 * 1.5
    return np.clip(gemalt * gross, 0, 1)


def rampe(lang, davor, danach):
    """A piece's weight along one axis: 1 inside, falling to 0 over SAUM px in the middle of each overlap."""
    w = np.ones(lang, dtype=np.float32)
    i = np.arange(lang, dtype=np.float32)
    for ueber, von_vorn in ((davor, True), (danach, False)):
        if ueber <= 0:
            continue
        saum = min(SAUM, ueber)
        d = i if von_vorn else lang - 1 - i
        w = np.minimum(w, np.clip((d - (ueber - saum) / 2) / saum, 0, 1))
    return w


def fuegen(ordner):
    plan = json.load(open(f"{ordner}/plan.json"))
    w, h, stuecke = plan["w"], plan["h"], plan["stuecke"]
    summe, gewicht = np.zeros((h, w, 3), dtype=np.float32), np.zeros((h, w, 1), dtype=np.float32)
    xs, ys = sorted({s["x"] for s in stuecke}), sorted({s["y"] for s in stuecke})
    fehlt = []
    for s in stuecke:
        layout = np.asarray(Image.open(f"{ordner}/s-{s['n']}.png").convert("RGB"), dtype=np.float32) / 255
        pfad = f"{ordner}/m-{s['n']}.png"
        if os.path.exists(pfad):
            bild = ebnen(np.asarray(Image.open(pfad).convert("RGB"), dtype=np.float32) / 255, layout)
        else:
            bild = layout
            fehlt.append(s["n"])
        ueber = lambda liste, wert, lang, richtung: (
            max(0, liste[liste.index(wert) - 1] + lang - wert) if richtung < 0 and liste.index(wert) > 0
            else max(0, wert + lang - liste[liste.index(wert) + 1]) if richtung > 0 and liste.index(wert) < len(liste) - 1 else 0
        )
        um = [ueber(xs, s["x"], BREIT, -1), ueber(xs, s["x"], BREIT, 1), ueber(ys, s["y"], HOCH, -1), ueber(ys, s["y"], HOCH, 1)]
        # At the map's own rim nothing overlaps: there the smeared rows are the mirrored rows next to them.
        bild = bild.copy()
        if not um[0]:
            bild[:, :KANTE] = bild[:, 2 * KANTE - 1:KANTE - 1:-1]
        if not um[1]:
            bild[:, -KANTE:] = bild[:, -KANTE - 1:-2 * KANTE - 1:-1]
        if not um[2]:
            bild[:KANTE] = bild[2 * KANTE - 1:KANTE - 1:-1]
        if not um[3]:
            bild[-KANTE:] = bild[-KANTE - 1:-2 * KANTE - 1:-1]
        gx, gy = rampe(BREIT, um[0], um[1]), rampe(HOCH, um[2], um[3])
        g = np.maximum(np.outer(gy, gx), 1e-4)[..., None]
        summe[s["y"]:s["y"] + HOCH, s["x"]:s["x"] + BREIT] += bild * g
        gewicht[s["y"]:s["y"] + HOCH, s["x"]:s["x"] + BREIT] += g
    Image.fromarray((np.clip(summe / gewicht, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{ordner}-gemalt.png")
    print(f"{ordner}-gemalt.png", w, h, "missing pieces:", fehlt or "none")


def legen(ablage, kennung):
    """The painted map as the game's tiles, its cut-out pieces and its notes."""
    bahn, form = kennung.rsplit("-", 1)
    ziel = os.path.join(STUDIE, f"{bahn}-nacht-{form}")
    karte = Image.open(f"{ablage}/{kennung}-gemalt.png").convert("RGB")
    maske = Image.open(f"{ablage}/{kennung}-maske.png").convert("L")
    notiz = json.load(open(f"{ablage}/{kennung}-vorn.json"))
    w, h = karte.size
    spalten, zeilen = -(-w // SCHRITT), -(-h // SCHRITT)
    schritt = [-(-w // spalten), -(-h // zeilen)]
    for i in range(spalten * zeilen):
        x, y = (i % spalten) * schritt[0], (i // spalten) * schritt[1]
        kachel = f"{ablage}/{kennung}-kachel.png"
        karte.crop((x, y, min(w, x + schritt[0] + RAND), min(h, y + schritt[1] + RAND))).save(kachel)
        subprocess.run(["cwebp", "-quiet", "-q", "82", "-m", "6", kachel, "-o", f"{ziel}-{i}.webp"], check=True)
    dichte = notiz["karte"]["dichte"]
    blatt = Image.new("RGBA", (2048, max(1, max((v["sy"] + v["h"] for v in notiz["vorn"]), default=1))))
    for v in notiz["vorn"]:
        a, c = round((v["x"] - notiz["karte"]["x"]) * dichte), round((v["y"] - notiz["karte"]["y"]) * dichte)
        kasten = (a, c, a + v["w"], c + v["h"])
        teil = karte.crop(kasten).convert("RGBA")
        teil.putalpha(maske.crop(kasten))
        blatt.paste(teil, (v["sx"], v["sy"]))
    blatt.save(f"{ablage}/{kennung}-vorn-gemalt.png")
    subprocess.run(["cwebp", "-quiet", "-q", "90", "-alpha_q", "100", "-m", "6", f"{ablage}/{kennung}-vorn-gemalt.png", "-o", f"{ziel}-vorn.webp"], check=True)
    notiz["karte"] = {**notiz["karte"], "schritt": schritt, "spalten": spalten, "zeilen": zeilen}
    json.dump(notiz, open(f"{ziel}.json", "w"))
    subprocess.run([os.path.join(HIER, "..", "..", "..", "..", "node_modules", ".bin", "prettier"), "--write", f"{ziel}.json"], check=True, stdout=subprocess.DEVNULL)
    print(kennung, w, h, f"{spalten} x {zeilen} tiles", len(notiz["vorn"]), "pieces")


if __name__ == "__main__":
    befehl, ablage, kennung, *rest = sys.argv[1:]
    ordner = f"{ablage}/{kennung}"
    if befehl == "schneiden":
        schneiden(ordner, f"{ablage}/{kennung}.png")
    elif befehl == "malen":
        malen(ordner, int(rest[0]) if rest else 4)
    elif befehl == "fuegen":
        fuegen(ordner)
    elif befehl == "legen":
        legen(ablage, kennung)
    elif befehl == "blatt":
        blatt(ablage, kennung)
    else:
        raise SystemExit(__doc__)
