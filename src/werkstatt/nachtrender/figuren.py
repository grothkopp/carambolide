"""Night study: renders the game's moving models as sprite sheets, lit for the night street.

blender -b -P figuren.py -- <assets dir> <out dir> [wagen|teile]

Every sheet comes twice: `dunkel` in the cold light of the sky alone, `hell` with a sodium lamp overhead. The game
lays the lit one over the dark one, the more the nearer a lamp stands. The camera is the street render's:
orthographic, 38.7 degrees off the vertical. All frames of a sheet stand side by side in one scene and render at
once, so the light is a sun: it falls the same on each of them. A frame holds a model's shadow on the ground too.

`wagen`: the car in 64 headings, 256 px frames, once per damage level 0 to 6 (dented as the comic shader dents
it), in white paint, with `lack` as a third sheet that shows only the bodywork: the game tints the paint with it.
`teile`: everything else in one atlas, laid out in `teile.json`.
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


def szene(breit, hoch):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    welt = bpy.data.worlds.new("nacht")
    welt.use_nodes = True
    hg = welt.node_tree.nodes["Background"]
    hg.inputs[0].default_value = (0.03, 0.09, 0.14, 1)
    hg.inputs[1].default_value = 1.5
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
    cam.ortho_scale = max(breit, hoch) / DICHTE * M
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


def ort(px, py, breit, hoch):
    """The ground point that shows at pixel (px, py) of a sheet, counted from its top left."""
    return Vector(((px - breit / 2) / DICHTE * M, -(py - hoch / 2) / DICHTE * M / STAUCH, 0))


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


if NUR != "wagen":
    teile()
if NUR != "teile":
    for stufe in range(7):
        wagen(stufe)
print("fertig")
