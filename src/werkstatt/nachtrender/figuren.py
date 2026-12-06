"""Night study: renders the game's moving models as sprite sheets, lit for the night street.

blender -b -P figuren.py -- <assets dir> <out dir> [wagen|teile|roller|stadt]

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
`stadt`: what moves through the city yards (`stadthof.ts`), which the game has no models of either, built here: the
delivery vans in their four paints, heading south, the boxcar and the flatcar, heading along the track, and the
building pit's bridge, lowered and raised. One frame each, their ground point the middle of what they stand on;
laid out in `stadt.json` like `teile.json`.
`eis`: what moves in the ice world's yards, from the game's models: the floe that ferries the car, and the icebreaker's
bow at 16 headings through the arc it swings (`bogen` in `eis.json`: where the arc starts and how wide it is).
"""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True  # no __pycache__ beside the game's files
import spielmesh

args = sys.argv[sys.argv.index("--") + 1:]
ASSETS, AUS = args[0], args[1]
NUR = args[2] if len(args) > 2 else ""
# `tag` renders the sheets once more for the ice world's overcast day, as `<name>-tag`, without lamps; the car's
# paint masks stay the night's, which show the same bodywork.
TAG = len(args) > 3 and args[3] == "tag"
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
    if TAG:  # the overcast sky of `szene.py` for the ice world
        hg.inputs[0].default_value = (0.7, 0.77, 0.86, 1)
        hg.inputs[1].default_value = 0.55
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
    which is opaque, stays."""
    bild = bpy.data.images.load(pfad)
    breit, hoch = bild.size
    px = np.array(bild.pixels[:], dtype=np.float32).reshape(hoch, breit, 4)
    for x, y, feld in felder:
        r = np.clip(np.minimum(np.arange(feld), np.arange(feld)[::-1]) / (0.12 * feld), 0, 1)
        w = np.minimum.outer(r, r)
        w = w * w * (3 - 2 * w)
        a = px[hoch - y - feld:hoch - y, x:x + feld, 3]  # rows count from the bottom
        a[...] = np.where(a < 0.98, a * w, a)
    bild.alpha_mode = "STRAIGHT"
    bild.pixels[:] = px.ravel()
    bild.filepath_raw = pfad
    bild.file_format = "PNG"
    bild.save()
    bpy.data.images.remove(bild)


def rendern(s, lampe, pfad, felder):
    if TAG:
        # One picture by day: the lamp becomes the veiled sun of `szene.py`, the cold side light goes.
        lampe.data.color, lampe.data.energy, lampe.data.angle = (1.0, 0.96, 0.9), 2.2, math.radians(18)
        lampe.rotation_euler = Vector((0.45, 0.35, -1.0)).to_track_quat("-Z", "Y").to_euler()
        for o in s.objects:
            if o.type == "LIGHT" and o is not lampe:
                o.hide_render = True
        s.view_settings.exposure = -0.6
        s.render.filepath = f"{pfad}-tag.png"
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
    # The bodywork alone, white on nothing: every other material turns black and the light goes out.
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
    pfad = f"{AUS}/wagen-{stufe}-lack.png"
    s.render.filepath = pfad
    bpy.ops.render.render(write_still=True)
    bild = bpy.data.images.load(pfad)
    px = np.array(bild.pixels[:], dtype=np.float32).reshape(breit, breit, 4)
    px[..., 3] = px[..., 0]
    px[..., :3] = 1
    bild.alpha_mode = "STRAIGHT"
    bild.pixels[:] = px.ravel()
    bild.filepath_raw = pfad
    bild.file_format = "PNG"
    bild.save()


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
        koerper, dach = farben[i]
        w, l, h = 17 * u, 31 * u, 2.4
        kiste(o, (0, 0, 0.35 + h / 2), (w, l, h - 0.1), mat(f"van{i}", farbe(koerper), 0.4, lack=0.5))
        kiste(o, (0, 0.18 * l, h + 0.3), (w * 0.86, l * 0.6, 0.06), mat(f"dach{i}", farbe(dach), 0.5))
        # The cab's windscreen at the front, which faces south: world -y.
        kiste(o, (0, -l / 2 - 0.01, 0.35 + h * 0.68), (w * 0.84, 0.04, h * 0.34), glas)
        for sx in (-1, 1):
            kiste(o, (sx * w * 0.32, -l / 2 - 0.02, 0.9), (0.4, 0.05, 0.16), mat("scheinwerfer", (1.0, 0.92, 0.65), 0.3, leuchtet=18.0))
            kiste(o, (sx * w * 0.32, l / 2 + 0.02, 0.9), (0.4, 0.05, 0.14), mat("ruecklicht", (1.0, 0.05, 0.02), 0.3, leuchtet=10.0))
            for sy in (-0.3, 0.3):
                rad(o, (sx * (w / 2 - 0.05), sy * l, 0.42))
        kiste(o, (0, 0, 0.25), (w * 0.9, l * 0.9, 0.2), gummi)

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


def eis():
    bogen = (-1.57, 1.77)  # the bow's heading on Icebreaker and its swing (`pose` in eisbrecher.ts)
    liste = [("iceFloe", 1, 64, 8, 0.5, None), ("breakerBow", 16, 78, 8, 0.5, bogen)]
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
        me = spielmesh.netz(MODELLE, name)
        for m in stoffe:
            me.materials.append(m)
        p = plan[name]
        for k in range(zahl):
            o = bpy.data.objects.new(name, me)
            o.location = ort(p["x"] + (k % p["spalten"] + 0.5) * p["feld"], p["y"] + (k // p["spalten"] + fuss) * p["feld"], breit, hoch)
            o.rotation_euler = (0, 0, arc[0] + arc[1] * k / (zahl - 1) if arc else 0)
            o.scale = (mass * M,) * 3
            s.collection.objects.link(o)
    felder = [(p["x"] + k % p["spalten"] * p["feld"], p["y"] + k // p["spalten"] * p["feld"], p["feld"]) for p in plan.values() for k in range(p["zahl"])]
    rendern(s, lampe, f"{AUS}/eis", felder)
    json.dump({"breit": breit, "hoch": hoch, "dichte": DICHTE, "teile": plan}, open(f"{AUS}/eis.json", "w"), indent=1)
    print("eis", breit, hoch)


if NUR == "eis":
    eis()
    raise SystemExit
if NUR == "roller":
    roller()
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
