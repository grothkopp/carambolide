"""Night study: renders the game's moving models as sprite sheets, lit for the night street.

blender -b -P figuren.py -- <assets dir> <out dir> [wagen|teile|roller|stadt|stadttiere|eis|wind|schneemann|schnee|blech|wueste] [tag|nachmittag]

Every sheet comes twice: `dunkel` in the cold light of the sky alone, `hell` with a sodium lamp overhead. The game
lays the lit one over the dark one, the more the nearer a lamp stands. The camera is the street render's:
orthographic, 38.7 degrees off the vertical. All frames of a sheet stand side by side in one scene and render at
once, so the light is a sun: it falls the same on each of them. A frame holds a model's shadow on the ground too.

`wagen`: the car in 64 headings, 256 px frames, once per damage level 0 to 6 (dented as the comic shader dents
it), in white paint, with `lack` as a third sheet that shows only the bodywork: the game tints the paint with it.
`teile`: everything else in one atlas, laid out in `teile.json`.
`roller`: the city's row of breakables (`reihenbild-stadt.ts`), e-scooters the game has no model of, built here, in
the layout of its sheet: four frames of 20 by 24 units, the ground point at (10, 20); a standing scooter, a fallen
one, a wheel and a handlebar in the air. One sheet, the lamp at half strength: the row is one texture for all.
`stadttiere`: the city's roadside animals in the frames of the game's own sheet (`kleintierbild.ts`: taube0, taube1,
taubenflug0, taubenflug1, fleder0, fleder1, zeitung0, 16 units at 6 px), built here: on a painted map the drawn ones
looked flat (Stefan, 7 December 2026). One sheet like the scooters, `kleintiere-nacht`.
`schneemann`: the ice world's row of breakables, built here like the scooters, by day only (with `tag`).
`wuestentiere`: the desert's roadside animals for a painted map in the frames of the game's own sheet
(`kleintierbild.ts`: echse0, echse1, geier0, geier1, ballen0, 16 units at 6 px), with `nachmittag` only: the game's
lizard, a vulture built here with its wings spread and raised, and a tumbleweed of dry twigs (Stefan, 7 December
2026: render the lizards, birds and rolling brush too). No shadow on the ground, which the game draws itself.
`reihe`: the row of breakables of the jungle (with `dschungel`: young palms) or the desert (with `nachmittag`: ribbed
column cacti), built here like the snowmen, in the layout of the game's drawn row (`reihenbild.ts`): the whole
plant, what is left of it, and two pieces in the air, as `reihe-<light>` (Stefan, 7 December 2026: the drawn palms
on the jungle's road looked ugly, and the desert's cacti should be rendered too).
`stadt`: what moves through the city yards (`stadthof.ts`), which the game has no models of either, built here: the
delivery vans in their four paints, heading south, the boxcar and the flatcar, heading along the track, and the
building pit's bridge, lowered and raised. One frame each, their ground point the middle of what they stand on;
laid out in `stadt.json` like `teile.json`.
`eis`: what moves in the ice world's yards, from the game's models: the floe that ferries the car, and the icebreaker's
bow at 16 headings through the arc it swings (`bogen` in `eis.json`: where the arc starts and how wide it is).
`wind`: the windsocks' cloth alone, whose pole stands in the map: 24 frames of one slow sway in the wind, all blowing
the same way (`windsack.ts`), laid out in `wind.json`.
`blech`: what the car loses as it is dented (`blechteile.ts`: hub cap, door, exhaust, tailgate, 16 headings each,
lying flat) and the tow gate (`bergetor.ts`: one sliding leaf and one post), built here, laid out in `blech.json`.
Door and tailgate are in white paint, and the frames `<name>-lack` on the same sheet show their bodywork alone, so
the game can tint them like the car.
By night it also writes `blech-nacht`, the mean of the dark and the lit sheet: the game shows gate and parts from
one sheet.
`dschungel`: what moves in the jungle's yards, from the game's models, laid out in `dschungel.json`: the ferry's
deck (`pendelsteg.ts`), the logjam's log through the arc it swings as it drifts off (`bogen`), and the winch's
bridge as it sinks about its hinge (`kipp`), rendered as high over the ground as the game lifts it (`z`), so `ab`
puts its frame's ground point under the hinge.
`busch`: the jungle's four bushes the thicket across the road is heaped from (`busch-dschungel`, frames as the
ice world's mounds, `dickicht.ts`): lumps of leaves in three greens with a few flowers, by day only.
`wueste`: what moves in the desert's yards, from the game's models, laid out in `wueste.json`: the bus that holds the
loading yard's deck up, through the arc it slips (`bogen`), that deck and the tipper's skip as they pitch about
their hinges (`kipp`: the pitch of the first frame and how far the frames go on from it), the gravel the skip sheds
and the chock that holds it. The deck is a part of the yard's floor: `ab` says where its frame's ground point lies
from that model's origin, for either height of the field.

A fourth argument renders the sheets for a day instead, one sheet without lamps: `tag` for the ice world's low
winter sun, `nachmittag` for the desert's afternoon sun (`szene.py`, LICHT=nachmittag), `dschungel` for the jungle's
noon (`szene.py` on a jungle course, LICHT=mittag), as `<name>-<light>`.
"""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True  # no __pycache__ beside the game's files
import spielmesh

args = sys.argv[sys.argv.index("--") + 1:]
ASSETS, AUS = args[0], args[1]
NUR = args[2] if len(args) > 2 else ""
# A day renders the sheets once more, as `<name>-<light>`, without lamps, under the sun of the painted maps
# (`malen.py`); the car's paint masks stay the night's, which show the same bodywork. Per day: the sky's colour and
# strength, the sun's colour, strength, size in degrees and the way its light travels (x east, y up the screen, z
# up; each a little higher than the map's, so a shadow stays inside its frame), the exposure, and the colour a
# shadow has on the map's ground, blue on snow and brown on sand.
LICHT = args[3] if len(args) > 3 else ""
TAG = LICHT in ("tag", "nachmittag", "dschungel")
SONNE = {
    "tag": ((0.5, 0.66, 0.9, 1), 0.6, (1.0, 0.91, 0.78), 3.0, 5, (0.95, 0.45, -0.8), 0.0, (0.03, 0.07, 0.2), 0.85),
    "nachmittag": ((0.38, 0.56, 0.95, 1), 0.75, (1.0, 0.9, 0.72), 4.6, 2, (0.75, -0.38, -0.75), -0.6, (0.19, 0.17, 0.18), 1.0),
    # The jungle's maps are exposed 0.75 brighter than the desert's, for the dark forest (`szene.py`).
    "dschungel": ((0.42, 0.6, 0.95, 1), 0.9, (1.0, 0.97, 0.9), 5.2, 1, (0.26, -0.2, -1.1), -0.3, (0.04, 0.08, 0.03), 0.85),
}.get(LICHT)
M, STAUCH = 1 / 7.3, 0.78
PHI = math.acos(STAUCH)
DICHTE = 16 / 3  # px per world unit: a 48-unit car frame is 256 px
MODELLE = spielmesh.bibliotheken(ASSETS)

# name, headings, frame in world units, the size the game mostly draws it at, where its ground point sits in the frame
TEILE = [
    ("blech-heil", 32, 24, 7.3, 0.5),
    ("blech-krumm", 32, 24, 7.3, 0.5),
    *[(n, 8, 18, 8, 0.68) for n in ("oilDrum", "blueDrum", "ochreDrum", "roadTyre", "yardCone", "slatBox")],
    *[(n, 8, 18, 8, 0.6) for n in ("oilDrumFold", "blueDrumFold", "ochreDrumFold", "oilLid", "tyreStrip", "coneFoot", "coneTip", "looseSlat")],
    *[(n, 16, 18, 6, 0.6) for n in ("door", "sheet", "hub", "pipe", "sign")],
    ("pigeon", 8, 18, 14, 0.6),
    ("tow", 1, 72, 5.25, 0.6),
    ("dust", 1, 12, 2, 0.5),
]


def szene(breit, hoch, dichte=DICHTE):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    welt = bpy.data.worlds.new("nacht")
    welt.use_nodes = True
    hg = welt.node_tree.nodes["Background"]
    hg.inputs[0].default_value = (0.03, 0.09, 0.14, 1)
    hg.inputs[1].default_value = 1.5
    if TAG:  # the clear blue sky, which fills the shadows
        hg.inputs[0].default_value, hg.inputs[1].default_value = SONNE[:2]
    s.world = welt
    # The lamp overhead, a little towards the viewer's left, and a faint cold light from the other side.
    lichter = []
    for name, farbe, kraft, richtung, winkel in (
        ("lampe", (1.0, 0.55, 0.19), 5.5, (0.42, 0.34, -1.0), 14),
        ("himmel", (0.3, 0.6, 1.0), 0.35, (-0.6, -0.5, -1.0), 30),
    ):
        licht = bpy.data.lights.new(name, "SUN")
        licht.color, licht.energy, licht.angle = farbe, kraft, math.radians(winkel)
        o = bpy.data.objects.new(name, licht)
        o.rotation_euler = Vector(richtung).to_track_quat("-Z", "Y").to_euler()
        s.collection.objects.link(o)
        lichter.append(o)
    bpy.ops.mesh.primitive_plane_add(size=400)
    bpy.context.object.is_shadow_catcher = True
    cam = bpy.data.cameras.new("kamera")
    cam.type = "ORTHO"
    cam.ortho_scale = max(breit, hoch) / dichte * M
    cam.clip_end = 1000
    blick = Vector((0, math.sin(PHI), -math.cos(PHI)))
    ko = bpy.data.objects.new("kamera", cam)
    ko.location = -blick * 200
    ko.rotation_euler = (PHI, 0, 0)
    s.collection.objects.link(ko)
    s.camera = ko
    s.render.resolution_x, s.render.resolution_y = breit, hoch
    s.render.film_transparent = True
    s.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        s.cycles.device = "GPU"
    except Exception as e:
        print("GPU:", e)
    s.cycles.samples = 64
    s.cycles.use_denoising = True
    s.view_settings.view_transform = "AgX"
    try:
        s.view_settings.look = "AgX - Medium High Contrast"
    except Exception as e:
        print("look:", e)
    s.view_settings.exposure = 0.9
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    return s, lichter[0], hg


def ort(px, py, breit, hoch, dichte=DICHTE):
    """The ground point that shows at pixel (px, py) of a sheet, counted from its top left."""
    return Vector(((px - breit / 2) / dichte * M, -(py - hoch / 2) / dichte * M / STAUCH, 0))


def auslaufen(pfad, felder):
    """Fades each frame's shadow out towards the frame's edge: the sky's soft shadow reaches further than a frame
    does and would end there as a square. `felder` are (x, y, size) from the sheet's top left; the model itself,
    which is opaque, stays. By day the shadow takes the colour it has on the painted maps' ground."""
    bild = bpy.data.images.load(pfad)
    breit, hoch = bild.size
    px = np.array(bild.pixels[:], dtype=np.float32).reshape(hoch, breit, 4)
    for x, y, feld, *lang in felder:
        fh = lang[0] if lang else feld  # a frame that is not square names its height too
        kante = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (0.12 * n), 0, 1)
        w = np.minimum.outer(kante(fh), kante(feld))
        w = w * w * (3 - 2 * w)
        a = px[hoch - y - fh:hoch - y, x:x + feld, 3]  # rows count from the bottom
        a[...] = np.where(a < 0.98, a * w, a)
    if TAG:
        schatten = (px[..., 3] < 0.9) & (px[..., :3].max(axis=2) < 0.06)
        px[schatten, :3] = SONNE[7]
        px[schatten, 3] *= SONNE[8]
    bild.alpha_mode = "STRAIGHT"
    bild.pixels[:] = px.ravel()
    bild.filepath_raw = pfad
    bild.file_format = "PNG"
    bild.save()
    bpy.data.images.remove(bild)


def rendern(s, lampe, pfad, felder):
    if TAG:
        # One picture by day: the lamp becomes the sun of `szene.py`, and the cold side light goes.
        lampe.data.color, lampe.data.energy, lampe.data.angle = SONNE[2], SONNE[3], math.radians(SONNE[4])
        lampe.rotation_euler = Vector(SONNE[5]).to_track_quat("-Z", "Y").to_euler()
        for o in s.objects:
            if o.type == "LIGHT" and o is not lampe:
                o.hide_render = True
        s.view_settings.exposure = float(os.environ.get("BELICHTUNG", SONNE[6]))
        s.render.filepath = f"{pfad}-{LICHT}.png"
        bpy.ops.render.render(write_still=True)
        auslaufen(s.render.filepath, felder)
        return
    for name, an in (("dunkel", False), ("hell", True)):
        lampe.hide_render = not an
        s.render.filepath = f"{pfad}-{name}.png"
        bpy.ops.render.render(write_still=True)
        auslaufen(s.render.filepath, felder)


def wagen(stufe):
    feld, breit = 256, 2048
    s, lampe, hg = szene(breit, breit)
    stoffe = spielmesh.stoffe()
    me = spielmesh.netz(MODELLE, "car", stufe)
    for m in stoffe:
        me.materials.append(m)
    ecken = MODELLE["car"][0]
    vorn, hinten = max(e[0] for e in ecken) / 128, min(e[0] for e in ecken) / 128
    seite = max(e[1] for e in ecken) / 128 - 0.28
    # Head and tail lights as small lit boxes; a hard-hit car loses one of each.
    lampen = [("vorn", vorn, s_, (1.0, 0.82, 0.55), 26.0) for s_ in (-1, 1) if stufe < 3 or s_ < 0]
    lampen += [("hinten", hinten, s_, (1.0, 0.03, 0.01), 14.0) for s_ in (-1, 1) if stufe < 5 or s_ > 0]
    leuchten = {n: spielmesh.stoff(n, 0.3, farbe=f, leuchtet=k) for n, _, _, f, k in lampen}
    for k in range(64):
        o = bpy.data.objects.new("wagen", me)
        o.location = ort((k % 8 + 0.5) * feld, (k // 8 + 0.5) * feld, breit, breit)
        o.rotation_euler = (0, 0, 2 * math.pi * k / 64)
        s.collection.objects.link(o)
        for name, x, s_, _, _ in lampen:
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, s_ * seite, 0.72))
            b = bpy.context.object
            b.scale = (0.05, 0.3, 0.16)
            b.data.materials.append(leuchten[name])
            b.parent = o
    rendern(s, lampe, f"{AUS}/wagen-{stufe}", [(k % 8 * feld, k // 8 * feld, feld) for k in range(64)])
    if TAG:
        return
    lackmaske(s, hg, f"{AUS}/wagen-{stufe}-lack.png")


def lackmaske(s, hg, pfad):
    """The bodywork alone, white on nothing: every other material turns black and the light goes out. Returns the
    picture's alpha, rows from the bottom."""
    for m in bpy.data.materials:
        n, l = m.node_tree.nodes, m.node_tree.links
        em = n.new("ShaderNodeEmission")
        em.inputs[0].default_value = (1, 1, 1, 1) if m.name == "karosse" else (0, 0, 0, 1)
        l.new(em.outputs[0], next(k for k in n if k.type == "OUTPUT_MATERIAL").inputs[0])
    hg.inputs[1].default_value = 0
    s.cycles.samples, s.cycles.use_denoising = 12, False
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = "Raw", "None", 0
    s.render.film_transparent = False
    for o in s.objects:
        if o.type == "MESH" and o.is_shadow_catcher:
            o.hide_render = True
    s.render.filepath = pfad
    bpy.ops.render.render(write_still=True)
    bild = bpy.data.images.load(pfad)
    breit, hoch = bild.size
    px = np.array(bild.pixels[:], dtype=np.float32).reshape(hoch, breit, 4)
    px[..., 3] = px[..., 0]
    px[..., :3] = 1
    bild.alpha_mode = "STRAIGHT"
    bild.pixels[:] = px.ravel()
    bild.filepath_raw = pfad
    bild.file_format = "PNG"
    bild.save()
    return px[..., 3]


def teile():
    # Shelves, top to bottom: a model's frames fill whole rows, and a short row shares its shelf with the next.
    breit, x, y, zeile, plan = 2048, 0, 0, 0, {}
    for name, zahl, einheiten, mass, fuss in TEILE:
        feld = round(einheiten * DICHTE)
        spalten = min(zahl, breit // feld)
        if x + spalten * feld > breit:
            x, y, zeile = 0, y + zeile, 0
        plan[name] = {"x": x, "y": y, "feld": feld, "zahl": zahl, "spalten": spalten, "mass": mass, "fuss": fuss}
        reihen = math.ceil(zahl / spalten)
        x, zeile = x + spalten * feld, max(zeile, reihen * feld)
    hoch = y + zeile
    if hoch > 2048:
        raise SystemExit(f"atlas {hoch} px high")
    s, lampe, _ = szene(breit, hoch)
    stoffe = spielmesh.stoffe()
    for name, zahl, _, mass, fuss in TEILE:
        if name not in MODELLE:
            raise SystemExit("kein Modell: " + name)
        me = spielmesh.netz(MODELLE, name)
        for m in stoffe:
            me.materials.append(m)
        p = plan[name]
        for k in range(zahl):
            o = bpy.data.objects.new(name, me)
            o.location = ort(p["x"] + (k % p["spalten"] + 0.5) * p["feld"], p["y"] + (k // p["spalten"] + fuss) * p["feld"], breit, hoch)
            # The tow truck only ever stands one way in the yard, facing west.
            o.rotation_euler = (0, 0, math.pi if name == "tow" else 2 * math.pi * k / zahl)
            o.scale = (mass * M,) * 3
            s.collection.objects.link(o)
    felder = [
        (p["x"] + k % p["spalten"] * p["feld"], p["y"] + k // p["spalten"] * p["feld"], p["feld"])
        for p in plan.values()
        for k in range(p["zahl"])
    ]
    rendern(s, lampe, f"{AUS}/teile", felder)
    json.dump({"breit": breit, "hoch": hoch, "dichte": DICHTE, "teile": plan}, open(f"{AUS}/teile.json", "w"), indent=1)
    print("teile", breit, hoch)


def roller():
    d, fb, fh = 12, 20, 24  # px per unit, and a frame in units as `ZELLE` in reihenstift.ts has it
    breit, hoch = 4 * fb * d, fh * d
    s, lampe, _ = szene(breit, hoch, d)
    lampe.data.energy *= 0.5
    stoff = {
        "deck": spielmesh.stoff("deck", 0.35, lack=0.6, farbe=(0.22, 0.5, 0.01)),
        "gummi": spielmesh.stoff("gummi", 0.8, farbe=(0.012, 0.012, 0.014)),
        "stahl": spielmesh.stoff("stahl", 0.3, 0.85, farbe=(0.55, 0.58, 0.62)),
        "griff": spielmesh.stoff("griff", 0.5, farbe=(1.0, 0.27, 0.05)),
        "nabe": spielmesh.stoff("nabe", 0.4, 0.7, farbe=(0.35, 0.37, 0.4)),
    }

    def teil(eltern, art, ort_, mass, drehung=(0, 0, 0), mat="stahl"):
        if art == "rohr":
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=1, depth=1, location=ort_, rotation=drehung)
        else:
            bpy.ops.mesh.primitive_cube_add(size=1, location=ort_, rotation=drehung)
        o = bpy.context.object
        o.scale = mass
        o.data.materials.append(stoff[mat])
        if eltern:
            o.parent = eltern
        bpy.ops.object.shade_smooth()
        return o

    def rad(eltern, x):
        r = teil(eltern, "rohr", (x, 0, 0.14), (0.14, 0.14, 0.06), (math.pi / 2, 0, 0), "gummi")
        teil(r, "rohr", (0, 0, 0), (0.55, 0.55, 1.1), mat="nabe")
        return r

    def lenker(eltern, ort_):
        l = teil(eltern, "rohr", ort_, (0.035, 0.035, 0.5), (math.pi / 2, 0, 0))
        for seite in (-1, 1):
            teil(l, "rohr", (0, 0, seite * 0.4), (1.6, 1.6, 0.24), mat="griff")
        return l

    def roller_(ganz):
        """An e-scooter in metres, nose to +x, standing on its wheels; without its front wheel and handlebar when not
        whole."""
        o = bpy.data.objects.new("roller", None)
        s.collection.objects.link(o)
        teil(o, "kiste", (0, 0, 0.17), (0.84, 0.24, 0.08), mat="deck")
        teil(o, "kiste", (0, 0, 0.125), (0.82, 0.2, 0.03), mat="gummi")
        teil(o, "kiste", (-0.48, 0, 0.29), (0.22, 0.16, 0.03))  # rear mudguard
        rad(o, -0.5)
        neigung = math.radians(14)
        teil(o, "rohr", (0.44 - 0.5 * math.sin(neigung), 0, 0.21 + 0.5), (0.045, 0.045, 1.0), (0, -neigung, 0))
        teil(o, "rohr", (0.5, 0, 0.15), (0.025, 0.025, 0.2), (0, -neigung, 0))
        if ganz:
            rad(o, 0.5)
            lenker(o, (0.44 - math.sin(neigung), 0, 1.21))
        return o

    luft = lambda dz: Vector((0, 0, dz * M / math.sin(PHI)))  # raised so it shows dz units higher on screen
    # The comic's scooter is larger and stouter than life, as the game's props are: at 3 px a unit a true one's tubes
    # vanished.
    gross = (1.35,) * 3
    for k in range(4):
        boden = ort((k + 0.5) * fb * d, 20 * d, breit, hoch, d)
        if k == 0:
            o = roller_(True)
            o.location = boden
            # Turned a little off the side view, so the handlebar shows across the stem; leaning on its stand.
            o.rotation_euler = (math.radians(-7), 0, math.radians(-28))
        elif k == 1:
            o = roller_(False)
            o.location = boden + Vector((0, 0, 0.1))
            # On its side, the stem flat on the ground beside the deck.
            o.rotation_euler = (math.radians(-90), 0, math.radians(-38))
        elif k == 2:
            o = bpy.data.objects.new("rad", None)
            s.collection.objects.link(o)
            r = rad(o, 0)
            r.location = (0, 0, 0)
            # Facing the camera, so a spin in the picture plane reads as a wheel turning.
            o.rotation_euler = (PHI - math.pi / 2, 0, 0)
            o.location = boden + luft(5)
        else:
            o = bpy.data.objects.new("lenker", None)
            s.collection.objects.link(o)
            lenker(o, (0, 0, 0)).rotation_euler = (0, math.pi / 2, 0)
            o.location = boden + luft(5.5)
        o.scale = gross
        if k >= 2:  # parts in the air throw no shadow on the ground
            for c in [o, *o.children_recursive]:
                c.visible_shadow = False
    s.render.filepath = f"{AUS}/roller.png"
    bpy.ops.render.render(write_still=True)
    print("roller", breit, hoch)


def schneemann():
    """The ice world's row of breakables (`eis` in reihenbild-stadt.ts), snowmen the game has no model of, in the
    layout of its sheet like `roller`: a snowman with a bucket for a hat, what is left of one, its head and a ball of
    it in the air. By day only, as `schneemann-tag`."""
    d, fb, fh = 12, 20, 24
    breit, hoch = 4 * fb * d, fh * d
    s, lampe, _ = szene(breit, hoch, d)
    stoff = {
        # Between white and the tone of the painted maps' snow, so the row stands out and still sits in their light.
        "schnee": spielmesh.stoff("schnee", 0.7, farbe=(0.60, 0.69, 0.86)),
        "kohle": spielmesh.stoff("kohle", 0.8, farbe=(0.012, 0.012, 0.014)),
        "ruebe": spielmesh.stoff("ruebe", 0.5, farbe=(0.82, 0.16, 0.02)),
        "eimer": spielmesh.stoff("eimer", 0.45, 0.3, farbe=(0.42, 0.08, 0.04)),
        "ast": spielmesh.stoff("ast", 0.8, farbe=(0.1, 0.05, 0.03)),
    }

    def teil(eltern, art, ort_, mass, drehung=(0, 0, 0), mat="schnee"):
        if art == "kugel":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=ort_, rotation=drehung)
        elif art == "kegel":
            bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=1, radius2=0.72, depth=1, location=ort_, rotation=drehung)
        else:
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=1, depth=1, location=ort_, rotation=drehung)
        o = bpy.context.object
        o.scale = mass if isinstance(mass, tuple) else (mass,) * 3
        o.data.materials.append(stoff[mat])
        o.parent = eltern
        if mat != "eimer":  # the bucket keeps its edges
            bpy.ops.object.shade_smooth()
        return o

    def kopf(eltern, z):
        """The head, its face towards the viewer (-y): coal eyes, a carrot, the bucket a little askew."""
        teil(eltern, "kugel", (0, 0, z), 0.34)
        for seite in (-1, 1):
            teil(eltern, "kugel", (seite * 0.13, -0.3, z + 0.08), 0.045, mat="kohle")
        teil(eltern, "kegel", (0, -0.48, z - 0.02), (0.07, 0.07, 0.34), (math.pi / 2, 0, 0), "ruebe").scale[1] = 0.07
        teil(eltern, "kegel", (0.02, 0.02, z + 0.42), (0.29, 0.29, 0.4), (math.radians(8), math.radians(-10), 0), "eimer")
        teil(eltern, "kegel", (0.0, 0.0, z + 0.25), (0.33, 0.33, 0.05), (math.radians(8), math.radians(-10), 0), "eimer")

    def leer(name):
        o = bpy.data.objects.new(name, None)
        s.collection.objects.link(o)
        return o

    luft = lambda dz: Vector((0, 0, dz * M / math.sin(PHI)))
    figuren = []
    for k in range(4):
        o = leer(f"schneemann{k}")
        figuren.append(o)
        o.location = ort((k + 0.5) * fb * d, 20 * d, breit, hoch, d)
        if k == 0:
            teil(o, "kugel", (0, 0, 0.5), (0.62, 0.62, 0.56))
            teil(o, "kugel", (0, 0, 1.3), 0.46)
            for i in range(3):
                teil(o, "kugel", (0, -0.44, 1.12 + 0.17 * i), 0.04, mat="kohle")
            for seite in (-1, 1):
                teil(o, "rohr", (seite * 0.72, 0, 1.56), (0.025, 0.025, 0.7), (0, seite * math.radians(62), 0), "ast")
            kopf(o, 1.98)
            o.rotation_euler = (0, 0, math.radians(-14))
        elif k == 1:
            teil(o, "kugel", (0, 0, 0.16), (0.7, 0.66, 0.24))
            teil(o, "kugel", (-0.34, -0.2, 0.22), 0.22)
            teil(o, "rohr", (0.3, -0.3, 0.3), (0.025, 0.025, 0.7), (math.radians(80), 0, math.radians(40)), "ast")
        elif k == 2:
            kopf(o, 0)
            o.location += luft(6)
            o.rotation_euler = (0, 0, math.radians(-14))
        else:
            teil(o, "kugel", (0, 0, 0), 0.44)
            o.location += luft(6)
        if k >= 2:  # parts in the air throw no shadow on the ground
            for c in o.children_recursive:
                c.visible_shadow = False
    # Each frame is rendered alone: under the low sun a snowman's shadow reaches into the next frame.
    blatt = np.zeros((hoch, breit, 4), dtype=np.float32)
    for k, o in enumerate(figuren):
        for i, andere in enumerate(figuren):
            for c in andere.children_recursive:
                c.hide_render = i != k
        rendern(s, lampe, f"{AUS}/schneemann{k}", [(k * fb * d, 0, fb * d, fh * d)])
        bild = bpy.data.images.load(f"{AUS}/schneemann{k}-tag.png")
        blatt[:, k * fb * d:(k + 1) * fb * d] = np.array(bild.pixels[:], dtype=np.float32).reshape(hoch, breit, 4)[:, k * fb * d:(k + 1) * fb * d]
        os.remove(f"{AUS}/schneemann{k}-tag.png")
    aus = bpy.data.images.new("schneemann", breit, hoch, alpha=True)
    aus.alpha_mode = "STRAIGHT"
    aus.pixels[:] = blatt.ravel()
    aus.filepath_raw = f"{AUS}/schneemann-tag.png"
    aus.file_format = "PNG"
    aus.save()
    print("schneemann", breit, hoch)


def wuestentiere():
    """The desert's roadside animals (`wuestentiere` in the docstring above), as `kleintiere-nachmittag`."""
    import random
    d, f = 6, 16
    breit, hoch = 5 * f * d, f * d
    s, lampe, _ = szene(breit, hoch, d)
    for o in s.objects:
        if o.type == "MESH" and o.is_shadow_catcher:
            o.hide_render = True
    me = spielmesh.netz(MODELLE, "lizard")
    for m in spielmesh.stoffe():
        me.materials.append(m)
    lang = max(v.co.x for v in me.vertices) - min(v.co.x for v in me.vertices)
    for k in range(2):  # facing east like the drawn one, its body swung one way and the other
        o = bpy.data.objects.new(f"echse{k}", me)
        o.location = ort((k + 0.5) * f * d, 0.55 * f * d, breit, hoch, d)
        o.scale = (12 * M / lang,) * 3
        o.rotation_euler = (0, 0, 0.18 if k else -0.18)
        s.collection.objects.link(o)
    stoff = {
        "feder": spielmesh.stoff("feder", 0.7, farbe=(0.07, 0.045, 0.03)),
        "schwinge": spielmesh.stoff("schwinge", 0.7, farbe=(0.12, 0.08, 0.05)),
        "spitze": spielmesh.stoff("spitze", 0.7, farbe=(0.03, 0.025, 0.02)),
        "kopf": spielmesh.stoff("kopf", 0.6, farbe=(0.55, 0.28, 0.22)),
        "kragen": spielmesh.stoff("kragen", 0.8, farbe=(0.55, 0.5, 0.42)),
        "zweig": spielmesh.stoff("zweig", 0.85, farbe=(0.36, 0.24, 0.12)),
    }

    def leer(name, eltern=None, ort_=(0, 0, 0), drehung=(0, 0, 0)):
        o = bpy.data.objects.new(name, None)
        o.parent, o.location, o.rotation_euler = eltern, ort_, drehung
        s.collection.objects.link(o)
        return o

    def kugel(eltern, ort_, mass, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=ort_)
        o = bpy.context.object
        o.scale, o.parent = mass, eltern
        o.data.materials.append(stoff[mat])
        bpy.ops.object.shade_smooth()

    for k in range(2):  # a vulture from above: broad dark wings, pale ruff, bare reddish head; spread, then raised
        vogel = leer(f"geier{k}", None, ort((k + 2.5) * f * d, 0.5 * f * d, breit, hoch, d), (PHI, 0, 0))
        vogel.scale = (M,) * 3
        kugel(vogel, (0, 0, 0), (2.3, 0.95, 0.8), "feder")
        kugel(vogel, (1.9, 0, 0.25), (0.75, 0.8, 0.6), "kragen")
        kugel(vogel, (2.8, 0, 0.35), (0.5, 0.42, 0.42), "kopf")
        kugel(vogel, (-2.6, 0, 0), (1.0, 0.9, 0.15), "feder")
        for seite in (-1, 1):
            gelenk = leer("gelenk", vogel, (0.2, seite * 0.7, 0.3), (seite * (0.85 if k else 0.08), 0, seite * 0.1))
            kugel(gelenk, (0, seite * 3.0, 0), (1.4, 3.0, 0.13), "schwinge")
            for n in range(4):  # the fingered tip
                kugel(gelenk, (0.9 - n * 0.6, seite * (5.9 + 0.25 * n), 0.02), (0.28, 0.9, 0.1), "spitze")
    # The tumbleweed: rings of thin twig in every direction around one middle.
    wurf = random.Random(7)
    ballen = leer("ballen0", None, ort(4.5 * f * d, 0.55 * f * d, breit, hoch, d) + Vector((0, 0, 4.5 * M)))
    ballen.scale = (M,) * 3
    for n in range(34):
        bpy.ops.mesh.primitive_torus_add(major_radius=3.2 + 1.4 * wurf.random(), minor_radius=0.09, major_segments=40, minor_segments=5,
                                         rotation=(wurf.uniform(0, math.pi), wurf.uniform(0, math.pi), wurf.uniform(0, math.pi)))
        o = bpy.context.object
        o.parent = ballen
        o.data.materials.append(stoff["zweig"])
    rendern(s, lampe, f"{AUS}/kleintiere", [(k * f * d, 0, f * d) for k in range(5)])
    print("wuestentiere")


def reihe():
    """The jungle's or the desert's row of breakables, by its light (`reihe` in the docstring above)."""
    import bmesh, random
    d, fb, fh = 12, 20, 24
    breit, hoch = 4 * fb * d, fh * d
    s, lampe, _ = szene(breit, hoch, d)
    wurf = random.Random(23)
    palme = LICHT == "dschungel"
    stoff = {
        "rinde": spielmesh.stoff("rinde", 0.85, farbe=(0.1, 0.05, 0.018)),
        "narbe": spielmesh.stoff("narbe", 0.8, farbe=(0.42, 0.3, 0.14)),
        "blatt0": spielmesh.stoff("blatt0", 0.6, farbe=(0.035, 0.13, 0.015)),
        "blatt1": spielmesh.stoff("blatt1", 0.6, farbe=(0.07, 0.2, 0.02)),
        "welk": spielmesh.stoff("welk", 0.7, farbe=(0.34, 0.25, 0.07)),
        "kaktus": spielmesh.stoff("kaktus", 0.6, farbe=(0.1, 0.17, 0.04)),
        "fleisch": spielmesh.stoff("fleisch", 0.7, farbe=(0.55, 0.6, 0.3)),
    }

    def koerper(eltern, name, bm, mat, glatt=True):
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(stoff[mat])
        if glatt:
            me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        o = bpy.data.objects.new(name, me)
        o.parent = eltern
        s.collection.objects.link(o)
        return o

    def saeule(eltern, punkte, radien, mat, rippen=0, zacken=0.0):
        """A tube along `punkte` (metres, in the frame's own space), `radien` per point; ribbed like a cactus with
        `rippen`, its top torn with `zacken`, its top closed."""
        bm = bmesh.new()
        n = rippen * 2 if rippen else 10
        ringe = []
        for i, (p, r) in enumerate(zip(punkte, radien)):
            ring = []
            for k in range(n):
                a = 2 * math.pi * k / n
                rr = r * (0.84 if rippen and k % 2 else 1)
                z = p[2] + (wurf.uniform(-zacken, zacken) if i == len(punkte) - 1 else 0)
                ring.append(bm.verts.new((p[0] + math.cos(a) * rr, p[1] + math.sin(a) * rr, z)))
            ringe.append(ring)
        for a, b in zip(ringe, ringe[1:]):
            for k in range(n):
                bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
        oben = bm.verts.new(punkte[-1][:2] + (punkte[-1][2] + (0 if zacken else radien[-1] * 0.6),))
        for k in range(n):
            bm.faces.new((ringe[-1][k], ringe[-1][(k + 1) % n], oben))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return koerper(eltern, "saeule", bm, mat)

    def wedel(eltern, fuss, richtung, lang, hebt, haengt, mat):
        """A palm frond: a midrib rising from `fuss` along `richtung` (an angle about z) and arching down, with
        narrow leaflets either side that grow shorter towards the tip and droop."""
        bm = bmesh.new()
        ux, uy = math.cos(richtung), math.sin(richtung)
        schritte = 16
        for i in range(1, schritte + 1):
            t = i / schritte
            p = Vector((fuss[0] + ux * lang * t, fuss[1] + uy * lang * t, fuss[2] + hebt * math.sin(math.pi * t * 0.75) - haengt * t * t))
            blatt = lang * 0.36 * (1 - 0.75 * t) * (0.9 + 0.2 * wurf.random())
            for seite in (-1, 1):
                q = Vector((-uy * seite, ux * seite, 0))
                spitze = p + q * blatt + Vector((ux, uy, 0)) * blatt * 0.45 + Vector((0, 0, -blatt * 0.45))
                breit_ = Vector((ux, uy, 0)) * lang * 0.022
                bm.faces.new((bm.verts.new(p - breit_), bm.verts.new(p + breit_), bm.verts.new(spitze)))
        return koerper(eltern, "wedel", bm, mat, glatt=False)

    def leer(name):
        o = bpy.data.objects.new(name, None)
        s.collection.objects.link(o)
        return o

    luft = lambda dz: Vector((0, 0, dz * M / math.sin(PHI)))
    hoehe = lambda einheiten: einheiten * M / math.sin(PHI)  # metres that rise that many units up the screen
    figuren = []
    for k in range(4):
        o = leer(f"reihe{k}")
        figuren.append(o)
        o.location = ort((k + 0.5) * fb * d, 20 * d, breit, hoch, d)
        if palme:
            h = hoehe(9.5)
            if k == 0:  # a young palm, its trunk leaning a little, seven fronds
                punkte = [(0.03 * t * t, 0.0, h * t) for t in (0, 0.25, 0.5, 0.75, 1)]
                saeule(o, punkte, [0.13, 0.11, 0.1, 0.09, 0.085], "rinde")
                for i in range(7):
                    wedel(o, (0.03, 0, h), i * 2 * math.pi / 7 + 0.3, 0.95 + 0.15 * wurf.random(), 0.3, 0.65, f"blatt{i % 2}")
                o.rotation_euler = (0, 0, math.radians(-10))
            elif k == 1:  # snapped at knee height, splintered, one frond hanging from it
                saeule(o, [(0, 0, 0), (0, 0, 0.4), (0.02, 0, 0.62)], [0.13, 0.11, 0.105], "rinde", zacken=0.09)
                saeule(o, [(0.01, 0, 0.55), (0.02, 0, 0.66)], [0.08, 0.05], "narbe", zacken=0.05)
                wedel(o, (0.05, 0, 0.12), -0.4, 1.0, 0.1, 0.0, "welk")
            else:  # a frond, and a smaller one, whirling
                wedel(o, (-0.55 if k == 2 else -0.4, 0, 0), 0.25 if k == 2 else -0.2, 1.1 if k == 2 else 0.8, 0.12, 0.1, f"blatt{k % 2}")
                o.location += luft(5)
        else:
            h = hoehe(13)
            if k == 0:  # a column cactus with two arms
                saeule(o, [(0, 0, z) for z in (0, h * 0.3, h * 0.65, h)], [0.17, 0.18, 0.17, 0.15], "kaktus", rippen=10)
                for seite, z0, lang_, hoch_ in ((-1, 0.36, 0.32, 0.55), (1, 0.52, 0.28, 0.42)):
                    x0 = seite * 0.15
                    saeule(o, [(x0, 0, h * z0), (x0 + seite * lang_ * 0.7, 0, h * z0 + 0.02), (x0 + seite * lang_, 0, h * z0 + 0.15), (x0 + seite * lang_, 0, h * (z0 + hoch_))], [0.1, 0.1, 0.1, 0.09], "kaktus", rippen=8)
                o.rotation_euler = (0, 0, math.radians(20))
            elif k == 1:  # the stump, its torn top showing the pale flesh
                saeule(o, [(0, 0, 0), (0, 0, 0.3), (0, 0, 0.45)], [0.17, 0.18, 0.175], "kaktus", rippen=10, zacken=0.05)
                saeule(o, [(0, 0, 0.4), (0, 0, 0.46)], [0.15, 0.13], "fleisch", zacken=0.03)
            elif k == 2:  # an arm, still bent
                saeule(o, [(-0.35, 0, 0), (0.1, 0, 0.0), (0.25, 0, 0.12), (0.25, 0, 0.6)], [0.1] * 4, "kaktus", rippen=8, zacken=0.03)
                o.location += luft(5)
                o.rotation_euler = (0, math.radians(25), 0)
            else:  # a piece of the column, tumbling
                saeule(o, [(-0.25, 0, 0), (0.25, 0, 0.05)], [0.14, 0.14], "kaktus", rippen=10, zacken=0.04)
                o.location += luft(4)
        if k >= 2:  # parts in the air throw no shadow on the ground
            for c in o.children_recursive:
                c.visible_shadow = False
    # Each frame is rendered alone, so no shadow reaches into the next one.
    blatt = np.zeros((hoch, breit, 4), dtype=np.float32)
    for k, o in enumerate(figuren):
        for i, andere in enumerate(figuren):
            for c in andere.children_recursive:
                c.hide_render = i != k
        rendern(s, lampe, f"{AUS}/reihe{k}", [(k * fb * d, 0, fb * d, fh * d)])
        bild = bpy.data.images.load(f"{AUS}/reihe{k}-{LICHT}.png")
        blatt[:, k * fb * d:(k + 1) * fb * d] = np.array(bild.pixels[:], dtype=np.float32).reshape(hoch, breit, 4)[:, k * fb * d:(k + 1) * fb * d]
        os.remove(f"{AUS}/reihe{k}-{LICHT}.png")
    aus = bpy.data.images.new("reihe", breit, hoch, alpha=True)
    aus.alpha_mode = "STRAIGHT"
    aus.pixels[:] = blatt.ravel()
    aus.filepath_raw = f"{AUS}/reihe-{LICHT}.png"
    aus.file_format = "PNG"
    aus.save()
    print("reihe", LICHT, breit, hoch)


def schnee():
    """What the ice world's painted sprites take from Blender by day: four snow mounds the drift across the road is
    heaped from (`huegel-tag`, frames of 24 units at 8 px, `dickicht.ts`), and the roadside hare and gull in the frames
    of the game's own sheet (`kleintiere-tag`: hase0, hase1, moewe0, moewe1, 16 units at 6 px, `nachtton.ts`). The
    animals throw no shadow on the ground, which the game draws itself; the gull, which the game turns by its
    heading, shows its back to the camera."""
    d, f = 8, 24
    breit, hoch = 4 * f * d, f * d
    s, lampe, _ = szene(breit, hoch, d)
    # The heap in the tone of the painted maps' snow (`SCHNEE` in malen.py), a little brighter so it reads as loose.
    weiss = spielmesh.stoff("wehe", 0.75, farbe=(0.40, 0.51, 0.74))
    for k in range(4):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1, location=ort((k + 0.4) * f * d, 0.62 * f * d, breit, hoch, d))
        o = bpy.context.object
        r = 6 * M
        o.scale = (r, r * (0.82 + 0.06 * k), r * (0.5 + 0.05 * (k % 2)))
        o.rotation_euler = (0, 0, 1.3 * k)
        for groesse, kraft in ((0.7 + 0.15 * k, 0.3), (0.16, 0.05)):
            tex = bpy.data.textures.new(f"huegel{k}", "CLOUDS")
            tex.noise_scale = groesse
            mod = o.modifiers.new("form", "DISPLACE")
            mod.texture, mod.strength = tex, kraft
        o.data.materials.append(weiss)
        bpy.ops.object.shade_smooth()
    rendern(s, lampe, f"{AUS}/huegel", [(k * f * d, 0, f * d) for k in range(4)])

    d, f = 6, 16
    breit, hoch = 4 * f * d, f * d
    s, lampe, _ = szene(breit, hoch, d)
    for o in s.objects:
        if o.type == "MESH" and o.is_shadow_catcher:
            o.hide_render = True
    me = spielmesh.netz(MODELLE, "hare")
    for m in spielmesh.stoffe():
        me.materials.append(m)
    lang = max(v.co.x for v in me.vertices) - min(v.co.x for v in me.vertices)
    for k in range(2):  # sitting, and stretched out in a leap
        o = bpy.data.objects.new(f"hase{k}", me)
        o.location = ort((k + 0.5) * f * d, 10.5 / 16 * f * d, breit, hoch, d)
        o.scale = (8.5 * M / lang * (1.15 if k else 1),) + (8.5 * M / lang,) * 2
        o.rotation_euler = (0, -0.3 * k, 0)
        s.collection.objects.link(o)
    stoff = {
        "weiss": spielmesh.stoff("gefieder", 0.6, farbe=(0.88, 0.88, 0.9)),
        "grau": spielmesh.stoff("schwinge", 0.6, farbe=(0.42, 0.47, 0.55)),
        "schwarz": spielmesh.stoff("spitze", 0.6, farbe=(0.02, 0.02, 0.025)),
        "gelb": spielmesh.stoff("schnabel", 0.5, farbe=(0.85, 0.42, 0.03)),
    }

    def leer(name, eltern=None, ort_=(0, 0, 0), drehung=(0, 0, 0)):
        o = bpy.data.objects.new(name, None)
        o.parent, o.location, o.rotation_euler = eltern, ort_, drehung
        s.collection.objects.link(o)
        return o

    def kugel(eltern, ort_, mass, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=ort_)
        o = bpy.context.object
        o.scale, o.parent = mass, eltern
        o.data.materials.append(stoff[mat])
        bpy.ops.object.shade_smooth()

    for k in range(2):  # wings spread, and raised in the beat
        vogel = leer(f"moewe{k}", None, ort((k + 2.5) * f * d, 0.5 * f * d, breit, hoch, d), (PHI, 0, 0))
        vogel.scale = (M,) * 3  # its parts are in world units
        kugel(vogel, (0, 0, 0), (2.6, 0.85, 0.75), "weiss")
        kugel(vogel, (2.5, 0, 0.25), (0.7, 0.7, 0.7), "weiss")
        kugel(vogel, (-3.0, 0, 0), (1.1, 0.8, 0.15), "weiss")
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.26, depth=1.1, location=(3.5, 0, 0.2), rotation=(0, math.pi / 2, 0))
        bpy.context.object.parent = vogel
        bpy.context.object.data.materials.append(stoff["gelb"])
        for seite in (-1, 1):
            gelenk = leer("gelenk", vogel, (0.3, seite * 0.6, 0.3), (seite * (0.9 if k else 0.12), 0, seite * 0.2))
            kugel(gelenk, (0, seite * 2.6, 0), (1.15, 2.6, 0.12), "grau")
            kugel(gelenk, (-0.1, seite * 5.0, 0.02), (0.72, 0.9, 0.13), "schwarz")
    rendern(s, lampe, f"{AUS}/kleintiere", [(k * f * d, 0, f * d) for k in range(4)])
    print("schnee")


def stadttiere():
    """The city's roadside animals for a painted night map: a pigeon standing and pecking, seen from its right side
    as the game draws it (and mirrors it), a pigeon and a bat in flight, wings spread and raised, their backs to the
    camera and heading +x, since the game turns them by their heading, and a sheet of newspaper the wind rolls. None
    throws a shadow on the ground, which the game draws itself."""
    d, f = 6, 16
    namen = ["taube0", "taube1", "taubenflug0", "taubenflug1", "fleder0", "fleder1", "zeitung0"]
    breit, hoch = len(namen) * f * d, f * d
    s, lampe, _ = szene(breit, hoch, d)
    lampe.data.energy *= 0.5
    for o in s.objects:
        if o.type == "MESH" and o.is_shadow_catcher:
            o.hide_render = True
    stoff = {
        # Dark for what they are: under the lamp of this sheet a mid grey came out white.
        "grau": spielmesh.stoff("gefieder", 0.7, farbe=(0.1, 0.12, 0.17)),
        "dunkel": spielmesh.stoff("schwinge", 0.7, farbe=(0.022, 0.026, 0.04)),
        "hals": spielmesh.stoff("hals", 0.35, 0.5, farbe=(0.02, 0.16, 0.11)),
        "horn": spielmesh.stoff("schnabel", 0.5, farbe=(0.22, 0.12, 0.05)),
        "fuss": spielmesh.stoff("fuss", 0.6, farbe=(0.3, 0.05, 0.04)),
        "auge": spielmesh.stoff("auge", 0.3, farbe=(0.8, 0.25, 0.01)),
        "fell": spielmesh.stoff("fell", 0.9, farbe=(0.012, 0.01, 0.015)),
        "haut": spielmesh.stoff("flughaut", 0.7, farbe=(0.03, 0.022, 0.04)),
    }

    def leer(name, eltern=None, ort_=(0, 0, 0), drehung=(0, 0, 0)):
        o = bpy.data.objects.new(name, None)
        o.parent, o.location, o.rotation_euler = eltern, ort_, drehung
        s.collection.objects.link(o)
        return o

    def kugel(eltern, ort_, mass, mat, drehung=(0, 0, 0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=ort_, rotation=drehung)
        o = bpy.context.object
        o.scale, o.parent = mass, eltern
        o.data.materials.append(stoff[mat])
        bpy.ops.object.shade_smooth()

    def kegel(eltern, ort_, mass, mat, drehung):
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=1, depth=1, location=ort_, rotation=drehung)
        o = bpy.context.object
        o.scale, o.parent = mass, eltern
        o.data.materials.append(stoff[mat])

    platz = lambda k, x, y: ort((k + x / f) * f * d, y / f * f * d, breit, hoch, d)
    # Everything below is in the frame's units, the figures larger than life as the game draws them.
    for k in range(2):  # standing, and pecking: the body tipped forward, the head at the ground
        t = leer(namen[k], None, platz(k, 7.6, 12.6))
        t.scale = (M,) * 3
        r = leer("rumpf", t, (0, 0, 2.5), (0, 0.5 if k else -0.22, 0))
        kugel(r, (0, 0, 0), (2.7, 1.6, 1.6), "grau")
        kugel(r, (-3.2, 0, 0.1), (1.8, 0.9, 0.28), "dunkel")
        for seite in (-1, 1):  # a folded wing with the two dark bars of a street pigeon
            kugel(r, (-0.5, seite * 1.4, 0.35), (2.3, 0.45, 1.15), "grau")
            for x in (-1.0, -2.0):
                kugel(r, (x, seite * 1.6, 0.25), (0.28, 0.4, 0.95), "dunkel", (0, 0.5, 0))
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.13, depth=1.5, location=(0.2, seite * 0.6, 0.75))
            bpy.context.object.parent = t
            bpy.context.object.data.materials.append(stoff["fuss"])
        kopf = (3.2, 0, 1.3) if k else (2.4, 0, 5.2)
        kugel(t, (2.4, 0, 2.3) if k else (1.9, 0, 3.9), (1.15, 1.05, 1.3), "hals")
        kugel(t, kopf, (1.05, 0.95, 0.95), "grau")
        kegel(t, (kopf[0] + (0.7 if k else 1.1), 0, kopf[2] - (0.8 if k else 0.1)), (0.3, 0.3, 1.0), "horn", (0, math.radians(150 if k else 95), 0))
        for seite in (-1, 1):
            kugel(t, (kopf[0] + 0.45, seite * 0.8, kopf[2] + 0.2), (0.2, 0.2, 0.2), "auge")
    for k in range(4):  # in flight: pigeon and bat, wings spread, and raised in the beat
        vogel = leer(namen[2 + k], None, platz(2 + k, 8, 8), (PHI, 0, 0))
        vogel.scale = (M,) * 3
        hoch_ = k % 2
        if k < 2:
            kugel(vogel, (0, 0, 0), (2.7, 1.1, 0.9), "grau")
            kugel(vogel, (2.6, 0, 0.2), (0.85, 0.8, 0.8), "hals")
            kugel(vogel, (-3.3, 0, 0), (1.5, 1.0, 0.15), "dunkel")
            kegel(vogel, (3.6, 0, 0.2), (0.25, 0.25, 0.8), "horn", (0, math.pi / 2, 0))
            for seite in (-1, 1):
                gelenk = leer("gelenk", vogel, (0.4, seite * 0.7, 0.3), (seite * (0.9 if hoch_ else 0.12), 0, seite * 0.25))
                kugel(gelenk, (0, seite * 2.5, 0), (1.5, 2.6, 0.13), "grau")
                kugel(gelenk, (-0.5, seite * 4.6, 0.02), (1.0, 1.6, 0.14), "dunkel")
            continue
        kugel(vogel, (0, 0, 0), (1.7, 0.85, 0.7), "fell")
        kugel(vogel, (1.7, 0, 0.15), (0.7, 0.65, 0.6), "fell")
        for seite in (-1, 1):
            kegel(vogel, (1.9, seite * 0.45, 0.75), (0.3, 0.2, 0.9), "fell", (0, 0.3, 0))
            gelenk = leer("gelenk", vogel, (0.2, seite * 0.5, 0.2), (seite * (0.95 if hoch_ else 0.1), 0, 0))
            # A wing's membrane: the arm in front, three fingers, and the skin scalloped between their tips.
            rand_ = [(1.0, 0.0), (2.0, 3.0), (0.4, 6.3), (-0.9, 4.9), (-0.5, 4.0), (-1.9, 3.1), (-1.2, 2.2), (-2.3, 1.0), (-1.3, 0.0)]
            me = bpy.data.meshes.new("flughaut")
            me.from_pydata([(x, seite * y, 0) for x, y in rand_], [], [list(range(len(rand_)))[::seite]])
            o = bpy.data.objects.new("flughaut", me)
            o.parent = gelenk
            o.modifiers.new("dick", "SOLIDIFY").thickness = 0.12
            me.materials.append(stoff["haut"])
            s.collection.objects.link(o)
    # The newspaper: a crumpled sheet with columns of print, tipped so it reads as tumbling.
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=28, y_subdivisions=20, size=1, location=platz(6, 8, 8), rotation=(PHI + 0.35, 0.25, 0.2))
    blatt = bpy.context.object
    blatt.scale = (8.2 * M, 5.6 * M, M)
    for groesse, kraft in ((0.6, 1.1), (0.2, 0.2)):
        tex = bpy.data.textures.new("knitter", "CLOUDS")
        tex.noise_scale = groesse
        mod = blatt.modifiers.new("knitter", "DISPLACE")
        mod.texture, mod.strength = tex, kraft
    papier = spielmesh.stoff("papier", 0.75, farbe=(0.3, 0.29, 0.25))
    n, l = papier.node_tree.nodes, papier.node_tree.links
    welle, rampe_ = n.new("ShaderNodeTexWave"), n.new("ShaderNodeValToRGB")
    welle.bands_direction, welle.inputs["Scale"].default_value, welle.inputs["Distortion"].default_value = "Y", 3.2, 0.6
    rampe_.color_ramp.interpolation = "CONSTANT"
    rampe_.color_ramp.elements[0].color = (0.3, 0.29, 0.25, 1)
    rampe_.color_ramp.elements[1].position, rampe_.color_ramp.elements[1].color = 0.7, (0.03, 0.03, 0.04, 1)
    l.new(n.new("ShaderNodeTexCoord").outputs["UV"], welle.inputs["Vector"])
    l.new(welle.outputs["Fac"], rampe_.inputs["Fac"])
    l.new(rampe_.outputs["Color"], next(k for k in n if k.type == "BSDF_PRINCIPLED").inputs["Base Color"])
    blatt.data.materials.append(papier)
    bpy.ops.object.shade_smooth()
    s.render.filepath = f"{AUS}/kleintiere-nacht.png"
    bpy.ops.render.render(write_still=True)
    print("stadttiere", breit, hoch)


def blech():
    """What the car loses as it is dented and the tow gate, which the game has no models of. Everything is built in
    the picture's own metres (7.3 world units each), so the game draws a frame at one sheet pixel per `DICHTE`."""
    stoff = {}

    def werkstoffe():
        s_ = spielmesh.stoff
        stoff.update({
            "karosse": s_("karosse", 0.32, 0.25, 1.0, farbe=(0.8, 0.8, 0.8)),
            "scheibe": s_("scheibe", 0.04, farbe=(0.012, 0.016, 0.02)),
            "chrom": s_("chrom", 0.22, 0.95, farbe=(0.78, 0.8, 0.83)),
            "gummi": s_("gummi", 0.8, farbe=(0.012, 0.012, 0.014)),
            "rost": s_("rost", 0.75, 0.5, farbe=(0.23, 0.1, 0.05)),
            "topf": s_("topf", 0.55, 0.8, farbe=(0.33, 0.3, 0.29)),
            "schild": s_("schild", 0.4, farbe=(0.85, 0.8, 0.62)),
            "stahl": s_("stahl", 0.5, 0.7, farbe=(0.2, 0.22, 0.24)),
            "beton": s_("beton", 0.9, farbe=(0.36, 0.36, 0.34)),
            "licht": s_("licht", 0.3, farbe=(1.0, 0.35, 0.02)),
            "warn": s_("warn", 0.5, lack=0.3, farbe=(0.9, 0.55, 0.03)),
        })
        # The leaf's top in yellow and black, slanted stripes along its length.
        n, l = stoff["warn"].node_tree.nodes, stoff["warn"].node_tree.links
        wo, quer, band = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeVectorMath"), n.new("ShaderNodeMath")
        quer.operation, band.operation = "DOT_PRODUCT", "PINGPONG"
        quer.inputs[1].default_value, band.inputs[1].default_value = (1.4, 1.4, 0), 0.5
        kante = n.new("ShaderNodeMath")
        kante.operation, kante.inputs[1].default_value = "GREATER_THAN", 0.25
        misch = n.new("ShaderNodeMix")
        misch.data_type = "RGBA"
        misch.inputs["A"].default_value, misch.inputs["B"].default_value = (0.015, 0.015, 0.018, 1), (0.9, 0.55, 0.03, 1)
        l.new(wo.outputs["Object"], quer.inputs[0])
        l.new(quer.outputs["Value"], band.inputs[0])
        l.new(band.outputs[0], kante.inputs[0])
        l.new(kante.outputs[0], misch.inputs["Factor"])
        l.new(misch.outputs["Result"], next(k for k in n if k.type == "BSDF_PRINCIPLED").inputs["Base Color"])

    def teil(eltern, art, ort_, mass, mat, drehung=(0, 0, 0), rund=0.012):
        if art == "rohr":
            bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=1, location=ort_, rotation=drehung)
        elif art == "kugel":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=ort_, rotation=drehung)
        else:
            bpy.ops.mesh.primitive_cube_add(size=1, location=ort_, rotation=drehung)
        o = bpy.context.object
        o.scale, o.parent = mass, eltern
        o.data.materials.append(stoff[mat])
        if art == "kiste" and rund:  # a sheet-metal edge is never sharp
            bpy.ops.object.transform_apply(scale=True)
            fase = o.modifiers.new("fase", "BEVEL")
            fase.width, fase.segments = rund, 3
        bpy.ops.object.shade_smooth()
        return o

    def kappe(o):
        teil(o, "rohr", (0, 0, 0.03), (0.37, 0.37, 0.03), "chrom")
        teil(o, "kugel", (0, 0, 0.04), (0.33, 0.33, 0.06), "chrom")
        teil(o, "kugel", (0, 0, 0.09), (0.11, 0.11, 0.035), "topf")
        for k in range(8):
            w = math.pi * k / 4
            teil(o, "rohr", (0.235 * math.cos(w), 0.235 * math.sin(w), 0.082), (0.04, 0.04, 0.01), "gummi")
        o.rotation_euler[1] = math.radians(5)  # it lies on its rim

    def tuer(o):
        teil(o, "kiste", (0, -0.13, 0.045), (1.32, 0.5, 0.07), "karosse", rund=0.03)
        for x in (-0.63, 0.63):
            teil(o, "kiste", (x, 0.24, 0.04), (0.06, 0.3, 0.05), "karosse")
        teil(o, "kiste", (0, 0.38, 0.04), (1.32, 0.05, 0.05), "karosse")
        teil(o, "kiste", (0, 0.24, 0.03), (1.2, 0.26, 0.015), "scheibe", rund=0)
        teil(o, "kiste", (0.42, 0.02, 0.09), (0.16, 0.035, 0.03), "chrom", rund=0.01)
        teil(o, "kiste", (0, -0.2, 0.085), (1.3, 0.035, 0.012), "gummi", rund=0.004)
        teil(o, "kiste", (0, -0.36, 0.085), (1.3, 0.025, 0.012), "chrom", rund=0.004)
        o.rotation_euler[0] = math.radians(3)

    def rohr(o):
        teil(o, "rohr", (0.1, 0, 0.06), (0.04, 0.04, 1.5), "rost", (0, math.pi / 2, 0))
        teil(o, "rohr", (-0.28, 0, 0.11), (0.11, 0.15, 0.5), "topf", (0, math.pi / 2, 0))
        teil(o, "rohr", (0.82, 0, 0.06), (0.05, 0.05, 0.14), "chrom", (0, math.pi / 2, 0))
        teil(o, "rohr", (-0.72, 0.08, 0.06), (0.04, 0.04, 0.28), "rost", (0, math.pi / 2, math.radians(-38)))
        teil(o, "kiste", (0.4, 0, 0.11), (0.05, 0.12, 0.012), "rost", rund=0)

    def klappe(o):
        teil(o, "kiste", (0, -0.25, 0.05), (1.52, 0.44, 0.08), "karosse", rund=0.035)
        for x in (-0.72, 0.72):
            teil(o, "kiste", (x, 0.2, 0.045), (0.08, 0.5, 0.06), "karosse")
        teil(o, "kiste", (0, 0.44, 0.045), (1.52, 0.07, 0.06), "karosse")
        teil(o, "kiste", (0, 0.2, 0.035), (1.38, 0.44, 0.015), "scheibe", rund=0)
        teil(o, "kiste", (0, -0.3, 0.095), (0.4, 0.11, 0.012), "schild", rund=0.004)
        teil(o, "kiste", (0, -0.14, 0.1), (0.3, 0.035, 0.03), "chrom", rund=0.01)
        teil(o, "kiste", (0.2, 0.12, 0.06), (0.03, 0.34, 0.015), "gummi", (0, 0, math.radians(35)), rund=0)
        o.rotation_euler[0] = math.radians(-3)

    def fluegel(o):
        """One sliding leaf, as long as the fence is open for (`TORHALBE` in kursrand.ts), running north."""
        lang = 36 * M / STAUCH  # the picture foreshortens the ground's north
        teil(o, "kiste", (0, 0, 0.4), (0.34, lang, 0.62), "stahl", rund=0.02)
        teil(o, "kiste", (0, 0, 0.73), (0.5, lang, 0.06), "stahl", rund=0.02)
        teil(o, "kiste", (0, 0, 0.77), (0.4, lang - 0.1, 0.04), "warn", rund=0.01)
        for y in (-0.42, 0.42):
            teil(o, "rohr", (0, y * lang, 0.08), (0.08, 0.08, 0.3), "gummi", (0, math.pi / 2, 0))

    def pfosten(o):
        teil(o, "kiste", (0, 0, 0.1), (0.8, 0.56, 0.2), "beton", rund=0.03)
        teil(o, "kiste", (0, 0, 0.7), (0.62, 0.4, 1.1), "stahl", rund=0.03)
        teil(o, "kiste", (0, 0, 1.28), (0.7, 0.48, 0.08), "beton", rund=0.02)
        teil(o, "kugel", (0, 0, 1.36), (0.1, 0.1, 0.1), "licht")

    # name, headings, frame in world units, where the ground point sits in the frame, what builds it
    liste = [
        ("torfluegel", 1, 48, 0.5, fluegel),
        ("torpfosten", 1, 36, 0.62, pfosten),
        ("blechkappe", 16, 18, 0.5, kappe),
        ("blechtuer", 16, 18, 0.5, tuer),
        ("blechrohr", 16, 18, 0.5, rohr),
        ("blechklappe", 16, 18, 0.5, klappe),
        ("blechtuer-lack", 16, 18, 0.5, None),
        ("blechklappe-lack", 16, 18, 0.5, None),
    ]
    breit, x, y, zeile, plan = 2048, 0, 0, 0, {}
    for name, zahl, einheiten, fuss, _ in liste:
        feld = round(einheiten * DICHTE)
        if x + zahl * feld > breit:
            x, y, zeile = 0, y + zeile, 0
        plan[name] = {"x": x, "y": y, "feld": feld, "zahl": zahl, "spalten": zahl, "mass": 7.3, "fuss": fuss}
        x, zeile = x + zahl * feld, max(zeile, feld)
    hoch = y + zeile
    s, lampe, hg = szene(breit, hoch)
    werkstoffe()  # after the scene, which starts from an empty file
    felder = []
    for name, zahl, _, fuss, baue in liste:
        p = plan[name]
        for k in range(zahl if baue else 0):
            o = bpy.data.objects.new(name, None)
            s.collection.objects.link(o)
            baue(o)
            o.location = ort(p["x"] + (k + 0.5) * p["feld"], p["y"] + fuss * p["feld"], breit, hoch)
            o.rotation_euler[2] = 2 * math.pi * k / zahl
            felder.append((p["x"] + k * p["feld"], p["y"], p["feld"]))
    rendern(s, lampe, f"{AUS}/blech", felder)
    # The bodywork of door and tailgate, each under its own frames' name with `-lack`.
    maske = lackmaske(s, hg, f"{AUS}/blech-lack.png")
    os.remove(f"{AUS}/blech-lack.png")
    blaetter = []
    for licht in (LICHT,) if TAG else ("dunkel", "hell"):
        bild = bpy.data.images.load(f"{AUS}/blech-{licht}.png")
        px = np.array(bild.pixels[:], dtype=np.float32).reshape(hoch, breit, 4)
        for name in ("blechtuer", "blechklappe"):
            von, nach = plan[name], plan[name + "-lack"]
            oben = lambda p: slice(hoch - p["y"] - p["feld"], hoch - p["y"])  # rows count from the bottom
            px[oben(nach), :16 * nach["feld"], :3] = 1
            px[oben(nach), :16 * nach["feld"], 3] = maske[oben(von), :16 * von["feld"]]
        bild.pixels[:] = px.ravel()
        bild.save()
        blaetter.append(px)
    if not TAG:
        # Gate and parts are single sprites, which the game does not mix by the lamps: one sheet for the night,
        # halfway between the dark and the lit one.
        bild.pixels[:] = ((blaetter[0] + blaetter[1]) / 2).ravel()
        bild.filepath_raw = f"{AUS}/blech-nacht.png"
        bild.save()
    json.dump({"breit": breit, "hoch": hoch, "dichte": DICHTE, "teile": plan}, open(f"{AUS}/blech.json", "w"), indent=1)
    print("blech", breit, hoch)


def farbe(hexa):
    return tuple(spielmesh.linear(int(hexa[i:i + 2], 16)) for i in (1, 3, 5))


def stadt():
    # name, frame in units, where the ground point sits in the frame
    # What the car drives over, the flatcar and the lowered bridge, has its ground point at its north end, so it
    # sorts under a car that stands on it.
    NORDEN = {"flatcar": 24, "bridge": 20, "bridgeUp": 20}
    liste = [*[(f"van{i}", 48, 0.6) for i in range(4)], ("boxcar", 72, 0.62), ("flatcar", 72, 0.3), ("bridge", 72, 0.3), ("bridgeUp", 72, 0.4)]
    breit, x, y, zeile, plan = 2048, 0, 0, 0, {}
    for name, einheiten, fuss in liste:
        feld = round(einheiten * DICHTE)
        if x + feld > breit:
            x, y, zeile = 0, y + zeile, 0
        plan[name] = {"x": x, "y": y, "feld": feld, "zahl": 1, "spalten": 1, "mass": 1, "fuss": fuss}
        x, zeile = x + feld, max(zeile, feld)
    hoch = y + zeile
    s, lampe, _ = szene(breit, hoch)
    stoff = {}

    def mat(name, f, rauh=0.5, metall=0.0, lack=0.0, leuchtet=0.0):
        if name not in stoff:
            stoff[name] = spielmesh.stoff(name, rauh, metall, lack, farbe=f, leuchtet=leuchtet)
        return stoff[name]

    def kiste(eltern, mitte, mass, m, drehung=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=mitte, rotation=drehung)
        o = bpy.context.object
        o.scale = mass
        o.data.materials.append(m)
        o.parent = eltern
        return o

    def rad(eltern, ort_, r=0.42):
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=r, depth=0.3, location=ort_, rotation=(math.pi / 2, 0, 0))
        o = bpy.context.object
        o.data.materials.append(mat("gummi", (0.012, 0.012, 0.014), 0.8))
        o.parent = eltern

    u = M  # metres per unit: the vans and wagons are as large as the game draws them
    gummi, glas = mat("gummi", (0.012, 0.012, 0.014), 0.8), mat("glas", (0.01, 0.012, 0.016), 0.06)
    farben = [("#e08d3c", "#f5bc64"), ("#2e7d7b", "#62b4ab"), ("#d4c3a3", "#f1e6cf"), ("#b84c3d", "#dc775c")]

    def van(o, i):
        """A box van heading south (world -y): a low cab with a bonnet and a raked windscreen at the front, a taller
        cargo box behind it with ribs and a vent on its roof, bumpers, mirrors and a stripe in the roof's colour,
        its edges rounded so they catch the light (Stefan, 7 December 2026: render the vans that pass by)."""
        koerper, dach = farben[i]
        lack, streifen = mat(f"van{i}", farbe(koerper), 0.4, lack=0.5), mat(f"dach{i}", farbe(dach), 0.45, lack=0.3)
        w, l = 17 * u, 31 * u
        box_l, box_h, cab_h = l * 0.7, 2.7, 1.95
        y_box = l / 2 - box_l / 2  # the box at the back (north, world +y)
        teile = [
            kiste(o, (0, y_box, 0.45 + box_h / 2), (w, box_l, box_h), lack),
            kiste(o, (0, -l / 2 + l * 0.16, 0.45 + cab_h / 2), (w * 0.97, l * 0.32, cab_h), lack),
            kiste(o, (0, -l / 2 + l * 0.05, 0.45 + 0.55), (w * 0.95, l * 0.1, 1.1), lack),
        ]
        for t in teile:
            m = t.modifiers.new("kante", "BEVEL")
            m.width, m.segments = 0.08, 3
        # The raked windscreen over the bonnet, and the side windows of the cab.
        kiste(o, (0, -l / 2 + l * 0.115, 0.45 + 1.45), (w * 0.86, 0.06, 0.95), glas, (math.radians(-28), 0, 0))
        for sx in (-1, 1):
            kiste(o, (sx * (w * 0.485 + 0.01), -l / 2 + l * 0.2, 0.45 + 1.45), (0.04, l * 0.14, 0.7), glas)
            kiste(o, (sx * (w / 2 + 0.25), -l / 2 + l * 0.13, 0.45 + 1.3), (0.5, 0.08, 0.3), mat("spiegel", (0.02, 0.02, 0.025), 0.4))
            kiste(o, (sx * (w / 2 + 0.02), y_box, 0.45 + box_h * 0.55), (0.04, box_l * 0.92, 0.32), streifen)
        # The roof: ribs across the box and a vent, the cab's roof in the stripe's colour.
        for k in range(5):
            kiste(o, (0, y_box - box_l / 2 + (k + 0.5) * box_l / 5, 0.45 + box_h + 0.04), (w * 0.94, 0.12, 0.08), streifen)
        kiste(o, (0, y_box + box_l * 0.15, 0.45 + box_h + 0.16), (w * 0.3, w * 0.3, 0.2), mat("luefter", (0.35, 0.36, 0.38), 0.4, metall=0.6))
        kiste(o, (0, -l / 2 + l * 0.17, 0.45 + cab_h + 0.03), (w * 0.9, l * 0.2, 0.05), streifen)
        # Bumpers and lights; the back doors' seam.
        for y_, mass in ((-l / 2 - 0.06, (w * 0.98, 0.18, 0.3)), (l / 2 + 0.06, (w * 0.98, 0.18, 0.3))):
            kiste(o, (0, y_, 0.55), mass, gummi)
        kiste(o, (0, l / 2 + 0.02, 0.45 + box_h / 2), (0.05, 0.03, box_h * 0.9), gummi)
        for sx in (-1, 1):
            kiste(o, (sx * w * 0.33, -l / 2 - 0.03, 0.95), (0.42, 0.05, 0.22), mat("scheinwerfer", (1.0, 0.92, 0.65), 0.3, leuchtet=18.0))
            kiste(o, (sx * w * 0.38, l / 2 + 0.03, 1.0), (0.3, 0.05, 0.4), mat("ruecklicht", (1.0, 0.05, 0.02), 0.3, leuchtet=10.0))
            for sy in (-0.3, 0.3):
                rad(o, (sx * (w / 2 - 0.05), sy * l, 0.42))
        kiste(o, (0, 0, 0.3), (w * 0.9, l * 0.9, 0.2), gummi)

    def drehgestelle(o, l):
        for sy in (-0.32, 0.32):
            kiste(o, (0, sy * l, 0.45), (1.8, 2.4, 0.5), gummi)
            for sx in (-0.75, 0.75):
                for dy in (-0.7, 0.7):
                    rad(o, (sx, sy * l + dy, 0.45), 0.42)

    def boxcar(o):
        w, l, h = 23 * u, 49 * u, 3.4
        drehgestelle(o, l)
        kiste(o, (0, 0, 0.8 + 0.1), (w, l, 0.2), gummi)
        kiste(o, (0, 0, 1.0 + h / 2), (w, l, h), mat("boxcar", farbe("#b65242"), 0.6))
        kiste(o, (0, 0, 1.0 + h + 0.12), (w * 0.94, l * 0.98, 0.25), mat("boxdach", farbe("#88352d"), 0.6))
        rippe = mat("rippe", farbe("#5c2420"), 0.6)
        for k in range(-6, 7):
            for sx in (-1, 1):
                kiste(o, (sx * (w / 2 + 0.02), k * l / 14, 1.0 + h / 2), (0.05, 0.12, h * 0.96), rippe)

    def flatcar(o):
        w, l = 19 * u, 45 * u
        drehgestelle(o, l)
        kiste(o, (0, 0, 1.05), (w, l, 0.3), mat("planke", farbe("#6e6050"), 0.8))
        fuge = mat("fuge", farbe("#5c4f42"), 0.8)
        for k in range(-2, 3):
            kiste(o, (0, k * 8 * u, 1.21), (w * 0.95, 0.06, 0.02), fuge)
        for sx in (-9 * u + 1.25 * u, 7.75 * u):
            for sy in (-20 * u, 20 * u):
                kiste(o, (sx, sy, 1.25), (2.5 * u, 4 * u, 0.12), mat("gelb", (1.0, 0.62, 0.12), 0.4))

    def bruecke(o, hoch_):
        span, tief = 54 * u, 37 * u
        b = bpy.data.objects.new("platte", None)
        s.collection.objects.link(b)
        b.parent = o
        kiste(b, (span / 2, 0, -0.2), (span, tief, 0.4), mat("bruecke", farbe("#7c8687"), 0.5, 0.4))
        for sy in (-1, 1):
            kiste(b, (span / 2, sy * (tief / 2 - 0.2), 0.02), (span, 0.35, 0.05), mat("gelb", (1.0, 0.62, 0.12), 0.4))
        # Hinged at the pit's west edge: raised, it stands up there at a slant.
        b.location = (-span / 2, 0, 0.4 if hoch_ else 0.0)
        b.rotation_euler = (0, -math.radians(64) if hoch_ else 0, 0)

    bauen = {"boxcar": boxcar, "flatcar": flatcar, "bridge": lambda o: bruecke(o, False), "bridgeUp": lambda o: bruecke(o, True)}
    for name, _, _ in liste:
        p = plan[name]
        o = bpy.data.objects.new(name, None)
        s.collection.objects.link(o)
        o.location = ort(p["x"] + p["feld"] / 2, p["y"] + p["fuss"] * p["feld"], breit, hoch) - Vector((0, NORDEN.get(name, 0) * M / STAUCH, 0))
        van(o, int(name[3])) if name.startswith("van") else bauen[name](o)
    felder = [(p["x"], p["y"], p["feld"]) for p in plan.values()]
    rendern(s, lampe, f"{AUS}/stadt", felder)
    json.dump({"breit": breit, "hoch": hoch, "dichte": DICHTE, "teile": plan}, open(f"{AUS}/stadt.json", "w"), indent=1)
    print("stadt", breit, hoch)


WIND = -0.26  # the heading the wind blows every sock to: east, a little towards the viewer


def wehen(me, takt):
    """The windsock's cloth at one moment of its sway, `takt` from 0 to 1: it swings about the pole, more towards
    its tip, a wave runs down it, and the tip hangs and lifts."""
    neu = me.copy()
    phi = 2 * math.pi * takt
    for v in neu.vertices:
        x, y, z = v.co
        t = min(1.0, max(0.0, (x - 0.22) / 2.35))
        dreh = t * (0.24 * math.sin(phi - 2.4 * t) + 0.1 * math.sin(2 * phi - 5 * t + 1.0))
        c, s_ = math.cos(dreh), math.sin(dreh)
        v.co = (x * c - y * s_, x * s_ + y * c, 3.95 + (z - 3.95) * (1 - 0.18 * t) - 0.34 * t * t * (1 + 0.6 * math.sin(phi - 3 * t + 0.6)))
    return neu


def eis(satz):
    bogen = (-1.57, 1.77)  # the bow's heading on Icebreaker and its swing (`pose` in eisbrecher.ts)
    liste = {
        "eis": [("iceFloe", 1, 64, 8, 0.5, None), ("breakerBow", 16, 78, 8, 0.5, bogen), ("hare", 8, 26, 12, 0.6, None)],
        "wind": [("windtuch", 24, 48, 6.5, 0.75, None)],
    }[satz]
    breit, x, y, zeile, plan = 2048, 0, 0, 0, {}
    for name, zahl, einheiten, mass, fuss, arc in liste:
        feld = round(einheiten * DICHTE)
        spalten = min(zahl, breit // feld)
        if x + spalten * feld > breit:
            x, y, zeile = 0, y + zeile, 0
        plan[name] = {"x": x, "y": y, "feld": feld, "zahl": zahl, "spalten": spalten, "mass": mass, "fuss": fuss, **({"bogen": arc} if arc else {})}
        x, zeile = x + spalten * feld, max(zeile, math.ceil(zahl / spalten) * feld)
    hoch = y + zeile
    s, lampe, _ = szene(breit, hoch)
    stoffe = spielmesh.stoffe()
    for name, zahl, _, mass, fuss, arc in liste:
        wind = name == "windtuch"
        me = spielmesh.netz(MODELLE, "windSock", teil=spielmesh.tuch) if wind else spielmesh.netz(MODELLE, name)
        for m in stoffe:
            me.materials.append(m)
        p = plan[name]
        for k in range(zahl):
            o = bpy.data.objects.new(name, wehen(me, k / zahl) if wind else me)
            o.location = ort(p["x"] + (k % p["spalten"] + 0.5) * p["feld"], p["y"] + (k // p["spalten"] + fuss) * p["feld"], breit, hoch)
            o.rotation_euler = (0, 0, WIND if wind else arc[0] + arc[1] * k / (zahl - 1) if arc else 2 * math.pi * k / zahl)
            o.scale = (mass * M,) * 3
            s.collection.objects.link(o)
    felder = [(p["x"] + k % p["spalten"] * p["feld"], p["y"] + k // p["spalten"] * p["feld"], p["feld"]) for p in plan.values() for k in range(p["zahl"])]
    rendern(s, lampe, f"{AUS}/{satz}", felder)
    json.dump({"breit": breit, "hoch": hoch, "dichte": DICHTE, "teile": plan}, open(f"{AUS}/{satz}.json", "w"), indent=1)
    print(satz, breit, hoch)


def wueste():
    bahnen = json.load(open(os.path.join(ASSETS, "..", "bahnen.json")))
    dock, kipper = bahnen["verladeplatz"], bahnen["kippwerk"]
    rampe = dock["ramp"]
    # name, frames, frame in world units, model size, ground point, then how its frames differ: `bogen` or `kipp`
    # with the heading it keeps and its hinge (x, z in world units), as `buskeil.ts` and `sandgrube.ts` pose them.
    liste = [
        ("bus", 8, 80, 9.6, 0.6, {"bogen": [dock["wreck"][2] - 0.98, 0.98]}, None),
        ("tipperBed", 6, 64, 8, 0.66, {"kipp": [0, 0.96]}, (kipper["wreck"][2], 12, 10)),
        ("groundDock180-deck", 6, 64, 6, 0.62, {"kipp": [1.06, -1.06]}, (0, rampe["lip"], rampe["rise"] / 0.74 + 1.38)),
        ("quarryGravel", 1, 24, 7.6, 0.5, {}, None),
        ("chock", 16, 12, 5, 0.6, {}, None),
    ]
    breit, x, y, zeile, plan = 2048, 0, 0, 0, {}
    for name, zahl, einheiten, mass, fuss, art, _ in liste:
        feld = round(einheiten * DICHTE)
        spalten = min(zahl, breit // feld)
        if x + spalten * feld > breit:
            x, y, zeile = 0, y + zeile, 0
        plan[name] = {"x": x, "y": y, "feld": feld, "zahl": zahl, "spalten": spalten, "mass": mass, "fuss": fuss, **art}
        x, zeile = x + spalten * feld, max(zeile, math.ceil(zahl / spalten) * feld)
    hoch = y + zeile
    s, lampe, _ = szene(breit, hoch)
    stoffe = spielmesh.stoffe()
    # The deck lies in the yard's floor, in the middle of the lane between the ramp's foot and its lip.
    mitte = (rampe["foot"] + rampe["lip"]) / 2
    for name, zahl, _, mass, fuss, art, gelenk in liste:
        me = spielmesh.netz(MODELLE, name)
        for m in stoffe:
            me.materials.append(m)
        p = plan[name]
        for k in range(zahl):
            o = bpy.data.objects.new(name, me)
            s.collection.objects.link(o)
            stand = ort(p["x"] + (k % p["spalten"] + 0.5) * p["feld"], p["y"] + (k // p["spalten"] + fuss) * p["feld"], breit, hoch)
            teil = k / max(1, zahl - 1)
            if not gelenk:
                o.location, o.scale = stand, (mass * M,) * 3
                o.rotation_euler = (0, 0, art["bogen"][0] + art["bogen"][1] * teil if art else 2 * math.pi * k / zahl)
                continue
            if "deck" in name:
                stand -= Vector((mitte, -180 * 0.6 / STAUCH, 0)) * M
            winkel, gx, gz = gelenk
            achse = Matrix.Translation(Vector((gx, 0, gz)) * M)
            o.matrix_world = (
                Matrix.Translation(stand) @ Matrix.Rotation(winkel, 4, "Z") @ achse
                @ Matrix.Rotation(art["kipp"][0] + art["kipp"][1] * teil, 4, "Y") @ achse.inverted() @ Matrix.Scale(mass * M, 4)
            )
    for hoehe in (180, 240):
        plan[f"groundDock{hoehe}-deck"] = {**plan["groundDock180-deck"], "ab": [mitte, hoehe * 0.6]}
    felder = [(p["x"] + k % p["spalten"] * p["feld"], p["y"] + k // p["spalten"] * p["feld"], p["feld"]) for p in list(plan.values())[:-1] for k in range(p["zahl"])]
    rendern(s, lampe, f"{AUS}/wueste", felder)
    json.dump({"breit": breit, "hoch": hoch, "dichte": DICHTE, "teile": plan}, open(f"{AUS}/wueste.json", "w"), indent=1)
    print("wueste", breit, hoch)


def busch():
    d, f = 8, 24
    breit, hoch = 4 * f * d, f * d
    s, lampe, _ = szene(breit, hoch, d)
    laub = [spielmesh.stoff(f"laub{i}", 0.55, farbe=c) for i, c in enumerate(((0.05, 0.16, 0.035), (0.1, 0.27, 0.05), (0.2, 0.38, 0.07)))]
    blueten = [spielmesh.stoff(f"bluete{i}", 0.5, farbe=c) for i, c in enumerate(((0.9, 0.35, 0.04), (0.75, 0.06, 0.08), (0.42, 0.18, 0.7)))]
    import random
    wurf = random.Random(17)
    for k in range(4):
        mitte = ort((k + 0.4) * f * d, 0.62 * f * d, breit, hoch, d)
        r = 6 * M
        for n in range(9):
            a, weit = wurf.random() * 2 * math.pi, (0.15 + 0.5 * wurf.random()) * r * (0 if n == 0 else 1)
            gross = r * (0.62 - 0.03 * n + 0.1 * wurf.random())
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1, location=mitte + Vector((math.cos(a) * weit, math.sin(a) * weit * 0.85, gross * 0.5)))
            o = bpy.context.object
            o.scale = (gross, gross * 0.9, gross * 0.62)
            tex = bpy.data.textures.new(f"busch{k}{n}", "VORONOI")
            tex.noise_scale = 0.22
            mod = o.modifiers.new("blaetter", "DISPLACE")
            mod.texture, mod.strength = tex, 0.35 * gross / M * M
            o.data.materials.append(laub[min(2, n // 3) if n % 2 else 2 - min(2, n // 3)])
            bpy.ops.object.shade_smooth()
        for n in range(wurf.randrange(3, 7)):  # a few blossoms on top
            a, weit = wurf.random() * 2 * math.pi, wurf.random() * 0.5 * r
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.06 * r, location=mitte + Vector((math.cos(a) * weit, math.sin(a) * weit * 0.85, 0.62 * r)))
            bpy.context.object.data.materials.append(blueten[wurf.randrange(3)])
    rendern(s, lampe, f"{AUS}/busch", [(k * f * d, 0, f * d) for k in range(4)])


def dschungel():
    # name, frames, frame in world units, model size, ground point, how its frames differ, and for the bridge its
    # hinge's height in world units (`holztransport.ts`: z 2.9, pitch -1.24 when raised, 0 when down).
    liste = [
        ("ferryDeck", 1, 72, 8, 0.5, {}, None),
        ("sperrstamm", 12, 64, 8, 0.6, {"bogen": [0.18, math.pi / 2 - 0.18]}, None),
        ("haengebruecke", 8, 72, 6.3, 0.7, {"kipp": [-1.24, 1.24]}, 2.9),
    ]
    breit, x, y, zeile, plan = 2048, 0, 0, 0, {}
    for name, zahl, einheiten, mass, fuss, art, _ in liste:
        feld = round(einheiten * DICHTE)
        spalten = min(zahl, breit // feld)
        if x + spalten * feld > breit:
            x, y, zeile = 0, y + zeile, 0
        plan[name] = {"x": x, "y": y, "feld": feld, "zahl": zahl, "spalten": spalten, "mass": mass, "fuss": fuss, **art}
        x, zeile = x + spalten * feld, max(zeile, math.ceil(zahl / spalten) * feld)
    hoch = y + zeile
    s, lampe, _ = szene(breit, hoch)
    stoffe = spielmesh.stoffe()
    for name, zahl, _, mass, fuss, art, z in liste:
        me = spielmesh.netz(MODELLE, name)
        for m in stoffe:
            me.materials.append(m)
        p = plan[name]
        # The bridge reaches 7.35 model units east of its hinge: its frame is centred on its middle.
        mitte = 7.35 / 2 * mass if z else 0
        if z:
            p["ab"] = [round(mitte, 2), round(0.74 * z, 3)]
        for k in range(zahl):
            o = bpy.data.objects.new(name, me)
            s.collection.objects.link(o)
            stand = ort(p["x"] + (k % p["spalten"] + 0.5) * p["feld"], p["y"] + (k // p["spalten"] + fuss) * p["feld"], breit, hoch)
            teil = k / max(1, zahl - 1)
            if "kipp" in art:
                # As high as the game draws it: it lifts a model 0.74 units up the screen per unit of z.
                stand += Vector((-mitte * M, 0, z * 0.74 / math.sin(PHI) * M))
                o.matrix_world = Matrix.Translation(stand) @ Matrix.Rotation(art["kipp"][0] + art["kipp"][1] * teil, 4, "Y") @ Matrix.Scale(mass * M, 4)
                continue
            o.location, o.scale = stand, (mass * M,) * 3
            o.rotation_euler = (0, 0, art["bogen"][0] + art["bogen"][1] * teil if "bogen" in art else 0)
    felder = [(p["x"] + k % p["spalten"] * p["feld"], p["y"] + k // p["spalten"] * p["feld"], p["feld"]) for p in plan.values() for k in range(p["zahl"])]
    rendern(s, lampe, f"{AUS}/dschungel", felder)
    json.dump({"breit": breit, "hoch": hoch, "dichte": DICHTE, "teile": plan}, open(f"{AUS}/dschungel.json", "w"), indent=1)
    print("dschungel", breit, hoch)


if NUR in ("eis", "wind"):
    eis(NUR)
    raise SystemExit
if NUR == "wueste":
    wueste()
    raise SystemExit
if NUR == "dschungel":
    dschungel()
    raise SystemExit
if NUR == "busch":
    busch()
    raise SystemExit
if NUR == "roller":
    roller()
    raise SystemExit
if NUR == "stadttiere":
    stadttiere()
    raise SystemExit
if NUR == "schneemann":
    schneemann()
    raise SystemExit
if NUR == "schnee":
    schnee()
    raise SystemExit
if NUR == "reihe":
    reihe()
    raise SystemExit
if NUR == "wuestentiere":
    wuestentiere()
    raise SystemExit
if NUR == "blech":
    blech()
    raise SystemExit
if NUR == "stadt":
    stadt()
    raise SystemExit
if NUR != "wagen":
    teile()
if NUR != "teile":
    for stufe in range(7):
        wagen(stufe)
print("fertig")
