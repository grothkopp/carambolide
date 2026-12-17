"""Has an image model repaint a rendered map photographically and lays the result into the game.

python3 malen.py schneiden|malen|fuegen|legen <scratch dir> <course>-<format> [...]

The desert's look (Stefan, 7 December 2026, "L2": mid-afternoon, a warm sun about 40 degrees high from the upper
left) goes the same way: the render's notes name its light (`licht`), and with it the brief the model gets and the
ground the pieces are evened on, sunlit sand instead of snow.

The jungle's look (Stefan, 7 December 2026, "E2": high noon, strong colours, a flowering and overgrown floor) too,
with the light `dschungel` in the render's notes.

The city's look (Stefan, 7 December 2026, "N8": a night of steady rain under sodium lamps) too. A render without a
light in its notes is a night. The model sees little in a night render, so each piece goes to it a second time,
brightened (`hell.png`), only to show what stands in the dark.

The ice world's look (Stefan, 6 December 2026, "C1": a clear cold day, low golden sun, road of bare black-blue ice,
turquoise sea ice) is a repainting of the Blender render: `szene.py` renders the map as the layout (`STIL=b`, 4 px
per unit: at 3 the map looked soft beside the sprites), and Codex's image model paints over it. The model paints 1536 x 864 px at a time, so the map goes to it in
overlapping pieces:

`schneiden` cuts `<id>.png` into `<id>/s-<n>.png` and writes `<id>/plan.json`.
`malen [workers]` has Codex paint every piece that has no `<id>/m-<n>.png` yet, each with its layout piece and the
look to reach (`stil.png` in the scratch dir, or the path in STIL_BILD) as input; a piece that fails stays missing.
`fuegen` evens each painted piece's light on the snow, or the sand, to one tone, so no piece ends at a brighter or warmer edge
(a night's pieces to what most of them paint for the layout's light there), and
blends the pieces in their overlaps into `<id>-gemalt.png`; a missing piece is the layout itself.
`legen` cuts the painted map into the game's tiles, cuts the yard's models out of it again with the render's mask
(`-maske.png`) and writes the notes: `assets/studie/<course>-nacht-<format>-<n>.webp`, `-vorn.webp`, `.json`.
`blatt` (with `eis` for the course) repaints what lies on the water in the sprite sheet of the ice yards
(`figuren.py eis tag`: `eis-tag.png`, `eis.json`), the floe that ferries the car and the icebreaker's bow in its 16
headings, eight to a painting so they stay one ship, and writes `eis-tag-gemalt.png`: flat low-poly ice and steel
looked wrong on a painted map. Outline, shadow and alpha stay the render's.
`busch` (with `dschungel`) repaints the jungle's four bushes the thicket is heaped from (`figuren.py busch dschungel`:
`busch-dschungel.png`) in the jungle's look, all four in one painting on the map's olive, and writes
`busch-dschungel-gemalt.png`: the plain rendered lumps looked like green soap on the painted map. Outline and shadow
stay the render's.

Needs python3 with numpy and Pillow, the `codex` CLI signed in, and cwebp.
"""
import json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HIER = os.path.dirname(os.path.abspath(__file__))
STUDIE = os.path.join(HIER, "..", "..", "assets", "studie")
# Every painting runs as an ephemeral Codex session, which writes no session files (Stefan, 17 December 2026).
MALER = ["codex", "exec", "--ephemeral", "--skip-git-repo-check"]
BREIT, HOCH = 1536, 864  # what the image model paints
SAUM = 96  # px over which two pieces blend, in the middle of their overlap
KANTE = 32  # px along a piece's edge that are not used: the model often smears its outermost rows
SCHNEE = np.array([0.56, 0.615, 0.70], dtype=np.float32)  # sunlit snow, the one tone every piece is evened to
SAND = np.array([0.80, 0.59, 0.42], dtype=np.float32)  # sunlit desert sand, likewise
WALD = np.array([0.43, 0.42, 0.17], dtype=np.float32)  # the jungle's sunlit floor at noon, as the chosen cut-out paints it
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


WUESTE = """Generate one image with your image generation tool and save it in this folder as gemalt.png (16:9, at least 1536 x 864). Write no other files.

Input images:
- render.png: a 3D render of one tile of a large top-down game map in a desert, made from simple flat-coloured low-poly models and lit by an afternoon sun. This is the layout to keep.
- stil.png: another part of the same map, already repainted. This is the look to reach: its materials, colours, light, detail and realism. It is not the layout: copy nothing of its composition. The car and the bus in stil.png are not part of this tile.

Task: repaint render.png photographically, as detailed and real as stil.png, so that both could be cut from one aerial photograph. Keep the layout of render.png exactly: every object, road and track and their edges at the same position, size, shape and orientation, pixel for pixel as far as you can; shadows where the render has them, in the same direction and of the same length. The camera stays top-down, tilted about 39 degrees, with no perspective. Add no objects and remove none: no vehicles, no people, no animals, no footprints, no tyre tracks on the sand, no extra rocks, plants, poles, signs or buildings. Where the render shows only sand, paint only sand. The picture is one tile that will be joined to its neighbours: light and colour stay even from edge to edge, with no vignette, glow, lens flare, haze or brighter corner, and the picture runs to its edges without a frame.

What the things in render.png are:
- pale ground: warm ochre desert sand with fine wind ripples where the render has them, a little gravel and a few small stones;
- the wide dark grey band with a dashed line: an old asphalt road, sun-bleached and cracked, with tar patches and sand blown over its edges; keep its dashes;
- a wide orange-brown band with darker ruts: an unpaved dirt road of packed red earth with two worn wheel ruts;
- narrow orange bands that curve beside it: old dirt tracks, almost blown over;
- large banded rock masses with flat tops: table mountains (mesas) of layered red sandstone, their cliffs falling to scree;
- orange and red faceted lumps: red sandstone boulders with strata and cracks;
- green columns with arms: saguaro cacti; blue-green rosettes: agaves; dark twiggy tufts: dry thorn bushes;
- flat pale grey patches in the sand: dry clay pans, cracked;
- small boards on two posts with a number: distance boards, keep the number exactly;
- a row of small coloured cars standing on their noses: old car wrecks half buried in the sand;
- brown bands of upright planks: fences of old railway sleepers stood on end; red and white bands: walls of painted tyres; grey-brown bands of stones: dry stone walls; thin tall ribbed bands: sheets of corrugated iron on posts; thin lines of posts with wires: wire fences; grey-blue rails on posts: steel guard rails;
- a box with a ribbed roof and a sign: a tow yard's shed of teal corrugated iron, its sign reads BERGUNG;
- a red and yellow frame with a jib: a small yard crane; a long vehicle with rows of seats: an old bus without its side panels;
- a lattice tower with a fan: a wind pump; a thin bare pole: a steel mast that carries nothing (add no flag, sock or sign to it);
- a long sloping frame on legs: a quarry conveyor belt; a lorry chassis without a body: a tipper lorry whose skip is off;
- a round dark hollow with terraced sides: a pit dug into the ground, a funnel of loose dark sand or a quarry cut, keep its rings; a pale whirl in it: a dust devil;
- a raised grey slab with yellow edge stripes: a concrete loading dock with a ditch in front of it;
- a pale flat plate with yellow cross bars lying in the road, with a narrow block in yellow and black stripes at its west end: the landing plate of a jump ramp, flat steel on the road, and the steel trestle the ramp is hinged on; keep both exactly, paint them as worn steel with hazard paint, and paint no ramp, bus or wall on or beside them;
- yellow corner marks with a P, or a dark plate with them: a parking bay stencilled in yellow, keep it exactly as it is;
- anything else: paint it as the real thing it most plainly is, weathered: rust, faded paint, dust, dry grey wood.

Light: mid-afternoon in the desert, the same everywhere on the map: a warm sun from the upper left, about 40 degrees high. Clear, medium-long shadows fall to the lower right exactly where render.png has them; the ripples in the sand catch the light.

When the file is saved, reply with its file name only.
"""

STADT = """Generate one image with your image generation tool and save it in this folder as gemalt.png (16:9, at least 1536 x 864). Write no other files.

Input images:
- render.png: a 3D render of one tile of a large top-down game map of a city at night, made from simple flat-coloured low-poly models and lit only by its street lamps and windows. This is the layout to keep, and it shows where the light falls.
- hell.png: the same render brightened, only so that you can see what stands in the dark parts. It is no guide to the light.
- stil.png: another part of the same map, already repainted. This is the look to reach: its materials, colours, light, darkness, detail and realism. It is not the layout: copy nothing of its composition.

Task: repaint render.png photographically, as detailed and real as stil.png, so that both could be cut from one aerial photograph taken at night. Keep the layout of render.png exactly: every object, road, track and their edges at the same position, size, shape and orientation, pixel for pixel as far as you can. The camera stays top-down, tilted about 39 degrees, with no perspective. Add no objects and remove none: no people, no animals, no extra vehicles, lamps, poles, signs, trees or buildings. Where the render shows only paving, paint only paving. The picture is one tile that will be joined to its neighbours: a part that is dark in render.png stays as dark and as blue-green as the dark parts of stil.png, right to the edge, and the picture has no vignette, lens flare or frame and no glow, lamp or reflection that render.png does not have.

What the things in render.png are:
- the grid of large squares that covers the ground: a city square paved with large worn concrete slabs, wet, stained with oil and tyre marks, grit in the joints;
- the darker bands with a dashed yellow line: asphalt roads, wet and patched; keep the dashes, a zebra crossing and any painted marks exactly as they are;
- yellow corner marks with a P: a parking bay stencilled in yellow, keep it exactly as it is;
- dark irregular blotches on road and paving: puddles of rain water;
- tall blocks with rows of windows, seen from above and from the front: old tenement houses of brick and plaster with flat tar roofs, roof hatches, vents and pipes. Every window that is lit in render.png stays lit in the same colour, every dark window stays dark; a bright band at a house's foot is a lit shop front;
- small vehicles standing at the foot of the houses: parked cars and delivery vans, some with their lights on; keep each one, add none;
- red buildings with zigzag roofs: small brick workshops with saw-tooth roofs of dark sheet metal, a grey roller door and a window;
- red barrels on legs: old riveted steel water tanks on lattice legs with conical roofs;
- thin dark posts with a small head: street lamps;
- open boxes, green or dark: steel skips for scrap, dented and rusty;
- grey-blue rails on posts: steel guard rails; long pale bands: low concrete barriers and walls; thin lines of posts: chain-link fences; red and white striped bands: barriers of painted concrete blocks; orange or yellow bands: barriers of painted steel;
- two parallel steel rails on sleepers: a railway track in dark ballast, running straight across the paving;
- rows of square blocks in a line, one after the other: the concrete piers of an elevated railway that is not built yet; a flat dark plate with yellow stripes lying on the road: a steel ramp plate; a pale slab beside a track: a concrete loading platform;
- anything else: paint it as the real thing it most plainly is.

Paint everything as the real, used thing: soot, rust, chipped paint, cracked concrete, patched asphalt, all of it wet.

Light: a night of steady rain, the same everywhere on the map. The street lamps are sodium lamps with a deep amber-orange light and a faint halo of rain around each head. Their pools of light lie exactly where render.png has them, as large and as bright as there, and the shadows fan away from the lamps as in render.png. In the pools the asphalt shines like black glass with long orange reflections, the puddles mirror the lamps and carry rain rings, the slabs are dark and reflective, thin streams run along the joints. Away from the lamps the night stays cold and dark: blue-green shadows, with shapes still readable. Where render.png has no lamp, paint no light. The rain shows only on the ground and on the wet surfaces: paint no rain streaks or drops in the air across the picture.

When the file is saved, reply with its file name only.
"""

DSCHUNGEL = """Generate one image with your image generation tool and save it in this folder as gemalt.png (16:9, at least 1536 x 864). Write no other files.

Input images:
- render.png: a 3D render of one tile of a large top-down game map in a rainforest, made from simple flat-coloured low-poly models and lit by a noon sun. This is the layout to keep.
- stil.png: another part of the same map, already repainted. This is the look to reach: its materials, colours, light, detail, lush flowering growth and realism. It is not the layout: copy nothing of its composition.

Task: repaint render.png photographically, as detailed and real as stil.png, so that both could be cut from one aerial photograph. Keep the layout of render.png exactly: every object, track, river and their edges at the same position, size, shape and orientation, pixel for pixel as far as you can; every tree crown keeps its outline and size; shadows where the render has them, in the same direction and of the same length. The camera stays top-down, tilted about 39 degrees, with no perspective. Add no objects and remove none: no people, no animals, no vehicles, no boats, no extra trees, palms, huts, rocks, poles or signs. The dirt tracks stay open to the sky and clear from edge to edge: nothing grows on them or hangs over them beyond what the render shows. The picture is one tile that will be joined to its neighbours: light and colour stay even from edge to edge, with no vignette, glow, lens flare, haze, fog or brighter corner, and the picture runs to its edges without a frame.

What the things in render.png are:
- the green ground: untouched, overgrown rainforest floor that the camp was cut into only recently, no lawn anywhere: low ferns, broad-leaved herbs, seedlings and creepers, ankle to knee high, leaf litter between them, and flowers in it: bromeliads, small blossoms and bright fallen petals; it stays low enough that every object and every shadow of render.png stays fully visible;
- the wide red-brown band with two darker ruts: an unpaved track of red laterite earth, packed and dry, with two worn wheel ruts and small stones, creepers reaching a hand's breadth in from its edges; a narrower red-brown band is a side track of the same earth;
- the lumpy green domes: the crowns of broad-leaved rainforest trees seen from above, dense and many-layered; some crowns carry blossom, clusters of orange, red or violet flowers, and lianas hang between neighbours; each stands on its own trunk;
- the green stars of fronds on a leaning trunk: palms; small brown stumps with spreading feet: stumps of felled trees with buttress roots; a huge arch of brown roots: the aerial roots of a giant fig grown into an arch over the track;
- stacks of brown cylinders: felled timber stacked in piles; a hut with a ribbed blue-green roof: an open timber shed of weathered wood on posts with a corrugated iron roof; a tall frame of timber with a drum: an old logging winch tower;
- long thin brown bars along the track: felled trunks under moss laid as kerbs; rows of thin yellow-green posts: palisades of bamboo; grey-green blocky bands: dry stone walls and hewn stones under moss; thin rails on posts: fences of rough planks; a blue rail with yellow ends on posts: a steel guard rail;
- the green-brown band with a dark edge: a slow jungle river, opaque green-brown water with paler silt streaks along its flow, its banks muddy with reeds and roots; nothing floats on it; planks across it or along it: rough timber bridges and landing stages;
- yellow corner marks with a P on the track: a parking bay stencilled in yellow, keep it exactly as it is;
- anything else: paint it as the real thing it most plainly is, weathered and damp: moss, lichen, rust, grey wood.

Light: high noon near the equator, the same everywhere on the map: a white sun almost straight overhead, short hard-edged shadows right beside every object exactly where render.png has them, strong contrast, the track bright red, the crowns saturated and glossy.

When the file is saved, reply with its file name only.
"""

# By the light a render's notes name: the brief its pieces are painted to, the tone their sunlit ground is evened to,
# and where the layout shows that ground (the ice world's snow is bright and grey, the desert's sand bright and warm
# but paler than its red rock). A night has no such ground.
WELTEN = {
    "nacht": (STADT, None, None),
    "tag": (AUFTRAG, SCHNEE, lambda l: (l.mean(axis=2) > 0.6) & (l.max(axis=2) - l.min(axis=2) < 0.16)),
    "nachmittag": (WUESTE, SAND, lambda l: (l.mean(axis=2) > 0.5) & (l[..., 1] > 0.78 * l[..., 0]) & (l[..., 0] - l[..., 2] > 0.1)),
    # The layout's sunlit floor is one even green; the river beside it is nearly as green and counts in places.
    "dschungel": (DSCHUNGEL, WALD, lambda l: (np.abs(l - np.array([0.325, 0.42, 0.262], dtype=np.float32)) < 0.06).all(axis=2)),
}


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
    licht = json.load(open(karte[:-4] + "-vorn.json")).get("licht", "nacht")
    plan = {"w": bild.width, "h": bild.height, "licht": licht, "stuecke": plan_fuer(*bild.size)}
    for s in plan["stuecke"]:
        bild.crop((s["x"], s["y"], s["x"] + BREIT, s["y"] + HOCH)).save(f"{ordner}/s-{s['n']}.png")
    json.dump(plan, open(f"{ordner}/plan.json", "w"))
    print(karte, bild.size, len(plan["stuecke"]), "pieces")


def male(ordner, n, stil, licht):
    """One piece through Codex, in a folder of its own; twice if the first try leaves no picture."""
    bilder = ["render.png", "hell.png", "stil.png"] if licht == "nacht" else ["render.png", "stil.png"]
    ziel = f"{ordner}/m-{n}.png"
    arbeit = f"{ordner}/lauf-{n}"
    for versuch in range(2):
        shutil.rmtree(arbeit, ignore_errors=True)
        os.makedirs(arbeit)
        shutil.copy(f"{ordner}/s-{n}.png", f"{arbeit}/render.png")
        shutil.copy(stil, f"{arbeit}/stil.png")
        if licht == "nacht":
            dunkel = np.asarray(Image.open(f"{ordner}/s-{n}.png").convert("RGB"), dtype=np.float32) / 255
            Image.fromarray((np.clip(dunkel ** 0.5 * 1.25, 0, 1) * 255).astype(np.uint8)).save(f"{arbeit}/hell.png")
        try:
            with open(f"{arbeit}/codex.log", "w") as log:
                subprocess.run(
                    [*MALER, "-C", arbeit, "--approve-for-me", *(x for b in bilder for x in ("-i", b))],
                    input=WELTEN[licht][0], text=True, cwd=arbeit, stdout=log, stderr=subprocess.STDOUT, timeout=1200,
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


BUSCH = """Generate one image with your image generation tool and save it in this folder as gemalt.png (16:9, 1536 x 864). Write no other files.

Input images:
- render.png: four simple 3D bushes in a row on a flat olive ground, seen from above at a tilt of about 39 degrees, lit by a noon sun, each with its short shadow to the lower right.
- stil.png: a part of our top-down game map of a rainforest, painted photographically. This is the look to reach: its plants, colours, light, detail and realism.

Task: repaint render.png photographically, as detailed and real as stil.png. Each of the four lumps becomes one dense, low rainforest shrub of broad glossy leaves in the deep and yellow greens of stil.png, with a few small blossoms in orange, red or violet on it, as the shrubs in stil.png have. Keep each shrub exactly where it is, with exactly its outline and size, and keep each shadow where it is, in the same direction and of the same length. The ground between them stays one flat even olive colour, exactly as in render.png, with nothing on it: no grass, no leaves, no texture. Add nothing else.

When the file is saved, reply with its file name only.
"""


def busch(ablage):
    """The four bushes at twice their size in a row across a 16:9 painting; what is opaque in the render takes the
    painting's colour, the rest (the shadows' soft alpha) stays the render's."""
    roh = np.asarray(Image.open(f"{ablage}/busch-dschungel.png").convert("RGBA"), dtype=np.float32) / 255
    hoch, breit = roh.shape[:2]
    oben = (HOCH - 2 * hoch) // 2
    arbeit = f"{ablage}/busch-lauf"
    shutil.rmtree(arbeit, ignore_errors=True)
    os.makedirs(arbeit)
    grund = Image.new("RGBA", (BREIT, HOCH), (81, 82, 30, 255))
    grund.alpha_composite(Image.open(f"{ablage}/busch-dschungel.png").convert("RGBA").resize((2 * breit, 2 * hoch), Image.LANCZOS), (0, oben))
    grund.convert("RGB").save(f"{arbeit}/render.png")
    shutil.copy(os.environ.get("STIL_BILD") or os.path.join(os.path.dirname(ablage), "stil.png"), f"{arbeit}/stil.png")
    with open(f"{arbeit}/codex.log", "w") as log:
        subprocess.run([*MALER, "-C", arbeit, "--approve-for-me", "-i", "render.png", "-i", "stil.png"],
                       input=BUSCH, text=True, cwd=arbeit, stdout=log, stderr=subprocess.STDOUT, timeout=1200)
    gemalt = Image.open(f"{arbeit}/gemalt.png").convert("RGB").resize((BREIT, HOCH), Image.LANCZOS).crop((0, oben, 2 * breit, oben + 2 * hoch))
    farbe = np.asarray(gemalt.resize((breit, hoch), Image.LANCZOS), dtype=np.float32) / 255
    koerper = roh[..., 3] > 0.88
    roh[koerper, :3] = farbe[koerper]
    Image.fromarray((roh * 255 + 0.5).astype(np.uint8)).save(f"{ablage}/busch-dschungel-gemalt.png")
    print("busch", breit, hoch, f"{koerper.mean():.0%} painted")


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
                    [*MALER, "-C", arbeit, "--approve-for-me", "-i", "render.png", "-i", "stil.png"],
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
        fertig = list(pool.map(lambda n: male(ordner, n, stil, plan.get("licht", "tag")), offen))
    print(ordner, sum(fertig), "of", len(offen), "painted")


def weich(a, radius):
    """A box blur run three times, which is close to a Gaussian."""
    for achse in (0, 1):
        for _ in range(3):
            c = np.cumsum(np.pad(a, [(radius + 1, radius) if i == achse else (0, 0) for i in range(a.ndim)], mode="edge"), axis=achse)
            a = (np.take(c, range(2 * radius + 1, c.shape[achse]), axis=achse) - np.take(c, range(0, c.shape[achse] - 2 * radius - 1), axis=achse)) / (2 * radius + 1)
    return a


def klein(a, k=8):
    return a[: HOCH // k * k, : BREIT // k * k].reshape(HOCH // k, k, BREIT // k, k, -1).mean(axis=(1, 3))


def gross(faktor):
    """A field of factors, one per 8 x 8 px, at the size of a piece."""
    return np.asarray(Image.fromarray((faktor / 2 * 255).astype(np.uint8)).resize((BREIT, HOCH), Image.BILINEAR), dtype=np.float32) / 255 * 2


def merkmale(layout):
    """What a night's tone is read from: how bright the layout is there, through a wide blur, and how warm."""
    l = weich(klein(layout), 18)
    hell = np.log(np.maximum(l.mean(axis=2), 0.01))
    warm = (l[..., 0] - l[..., 2]) / np.maximum(l.sum(axis=2), 0.03)
    return np.stack([np.ones_like(hell), hell, hell * hell, warm, warm * hell], axis=2).astype(np.float64)


def nachtmass(ordner, stuecke):
    """A night has no ground of one tone, so its pieces are evened to each other: the colour most of this map's
    pieces paint for a given light in the layout, a lamp's pool, a van's cold headlights or the dark between them.
    Per colour channel, the painted brightness as a smooth function of the layout's, fitted over all pieces."""
    x, y = [], []
    for s in stuecke:
        pfad = f"{ordner}/m-{s['n']}.png"
        if os.path.exists(pfad):
            x.append(merkmale(np.asarray(Image.open(f"{ordner}/s-{s['n']}.png").convert("RGB"), dtype=np.float32) / 255).reshape(-1, 5))
            y.append(np.log(np.maximum(weich(klein(np.asarray(Image.open(pfad).convert("RGB"), dtype=np.float32) / 255), 18), 0.01)).reshape(-1, 3).astype(np.float64))
    return np.linalg.lstsq(np.concatenate(x), np.concatenate(y), rcond=None)[0] if x else None


def ebnen(gemalt, layout, licht, mass=None):
    """Evens a painted piece's light: the model paints each piece with its own exposure and often a warmer or
    brighter side. The tone of the sunlit snow or sand, read through a wide blur, is brought to one tone all over;
    a night's piece is brought to what the map's pieces paint for the layout's light there (`nachtmass`)."""
    _, ton, boden = WELTEN[licht]
    if ton is None:
        if mass is None:
            return gemalt
        soll = np.exp(merkmale(layout) @ mass).astype(np.float32)
        return np.clip(gemalt * gross(np.clip(soll / np.maximum(weich(klein(gemalt), 18), 0.01), 0.6, 1.6)), 0, 1)
    g, l = klein(gemalt), klein(layout)
    hell_g = g.mean(axis=2)
    schnee = boden(l)
    if schnee.sum() < 200:
        return gemalt
    schnee &= hell_g > 0.8 * np.percentile(hell_g[schnee], 60)
    gewicht = weich(schnee.astype(np.float32)[..., None], 18)
    feld = weich(g * schnee[..., None], 18) / np.maximum(gewicht, 1e-3)
    mittel = g[schnee].mean(axis=0)
    feld = np.where(gewicht > 0.02, feld, mittel)
    return np.clip(gemalt * gross(np.clip(ton / np.maximum(feld, 0.05), 0.7, 1.45).astype(np.float32)), 0, 1)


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
    mass = nachtmass(ordner, stuecke) if WELTEN[plan.get("licht", "tag")][1] is None else None
    for s in stuecke:
        layout = np.asarray(Image.open(f"{ordner}/s-{s['n']}.png").convert("RGB"), dtype=np.float32) / 255
        pfad = f"{ordner}/m-{s['n']}.png"
        if os.path.exists(pfad):
            bild = ebnen(np.asarray(Image.open(pfad).convert("RGB"), dtype=np.float32) / 255, layout, plan.get("licht", "tag"), mass)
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
    dichte = notiz["karte"].get("dichte", 4)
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
    elif befehl == "busch":
        busch(ablage)
    else:
        raise SystemExit(__doc__)
