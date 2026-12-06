"""Night study: renders the game's car model as a sheet of 64 headings, lit for the night street.

blender -b -P wagen.py -- <bergehof.bin> <out.png> <frame px> <samples> [only this frame]

The camera is the street render's: orthographic, tilted 38.7 degrees from the vertical. Frame k shows the car
heading 2 pi k / 64 on the ground, counter-clockwise from the right, as the game's own sheet does.
"""
import bpy, bmesh, json, math, struct, sys
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
BIN, OUT, FELD, PROBEN = args[0], args[1], int(args[2]), int(args[3])
NUR = int(args[4]) if len(args) > 4 else None
PHI = math.acos(0.78)
SPANNE = 48 / 7.3  # a frame is 48 world units wide

roh = open(BIN, "rb").read()
kopf_lang = struct.unpack("<I", roh[:4])[0]
kopf = json.loads(roh[4:4 + kopf_lang])
v_ab, i_ab, dreiecke, _ = kopf["meshes"]["car"]
ecken_ab = 4 + kopf_lang
index_ab = ecken_ab + kopf["vertices"]
reihenfolge = sorted(s[0] for s in kopf["meshes"].values())
v_ende = next((o for o in reihenfolge if o > v_ab), kopf["vertices"])
ecken = [struct.unpack_from("<hhhbbbBBB", roh, ecken_ab + k) for k in range(v_ab, v_ende, 12)]
index = struct.unpack_from(f"<{dreiecke}H", roh, index_ab + i_ab)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def stoff(name, rauh, metall=0.0, lack=0.0, farbe=None, leuchtet=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    b = n.new("ShaderNodeBsdfPrincipled")
    l.new(b.outputs[0], out.inputs[0])
    if farbe:
        b.inputs["Base Color"].default_value = (*farbe, 1)
    else:
        a = n.new("ShaderNodeVertexColor")
        a.layer_name = "farbe"
        l.new(a.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rauh
    b.inputs["Metallic"].default_value = metall
    b.inputs["Coat Weight"].default_value = lack
    b.inputs["Coat Roughness"].default_value = 0.08
    if leuchtet:
        b.inputs["Emission Color"].default_value = (*farbe, 1)
        b.inputs["Emission Strength"].default_value = leuchtet
    return m


STOFFE = [
    stoff("lack", 0.32, 0.25, 1.0),
    stoff("scheibe", 0.04, 0.0, 0.0, (0.012, 0.016, 0.02)),
    stoff("gummi", 0.75),
    stoff("chrom", 0.22, 1.0),
]


def linear(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def welcher(r, g, b):
    hell = max(r, g, b)
    if r > 120 and b > r + 15 and g > r + 15:
        return 1  # the pale blue of the windows
    if hell < 80:
        return 2  # tyres, underside, dark trim
    if abs(r - g) < 14 and abs(g - b) < 26 and 120 < hell < 215:
        return 3  # greys: bumpers, rack, hub caps
    return 0


bm = bmesh.new()
vs = [bm.verts.new((x / 128, y / 128, z / 128)) for x, y, z, *_ in ecken]
bm.verts.ensure_lookup_table()
schicht = bm.loops.layers.color.new("farbe")
for t in range(0, len(index), 3):
    a, b, c = index[t:t + 3]
    if len({a, b, c}) < 3:
        continue
    try:
        f = bm.faces.new((vs[a], vs[b], vs[c]))
    except ValueError:
        continue
    r, g, bl = ecken[a][6:9]
    f.material_index = welcher(r, g, bl)
    for loop, i in zip(f.loops, (a, b, c)):
        cr, cg, cb = ecken[i][6:9]
        loop[schicht] = (linear(cr), linear(cg), linear(cb), 1)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new("wagen")
bm.to_mesh(me)
bm.free()
for m in STOFFE:
    me.materials.append(m)
wagen = bpy.data.objects.new("wagen", me)
scene.collection.objects.link(wagen)

# Head and tail lights sit on the model as small lit boxes; which end is the nose is checked against the game.
vorn = max(x for x, *_ in ecken) / 128
hinten = min(x for x, *_ in ecken) / 128
breit = max(y for _, y, *_ in ecken) / 128
for name, x, farbe, stark in (("vorn", vorn, (1.0, 0.82, 0.55), 26.0), ("hinten", hinten, (1.0, 0.03, 0.01), 14.0)):
    for seite in (-1, 1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, seite * (breit - 0.28), 0.72))
        o = bpy.context.object
        o.scale = (0.05, 0.3, 0.16)
        o.data.materials.append(stoff(name, 0.3, farbe=farbe, leuchtet=stark))
        o.parent = wagen

# The ground only catches the car's shadow, so the frame stays clear around it.
bpy.ops.mesh.primitive_plane_add(size=40)
boden = bpy.context.object
boden.is_shadow_catcher = True

welt = bpy.data.worlds.new("nacht")
welt.use_nodes = True
hg = welt.node_tree.nodes["Background"]
hg.inputs[0].default_value = (0.03, 0.09, 0.14, 1)
hg.inputs[1].default_value = 1.6
scene.world = welt
# A street lamp somewhere up the road, and a little cold light from the other side.
for ort, farbe, kraft, radius in (((-1.8, 2.6, 7.5), (1.0, 0.5, 0.14), 3200, 0.6), ((5, -6, 5), (0.3, 0.6, 1.0), 500, 1.5)):
    licht = bpy.data.lights.new("licht", "POINT")
    licht.color, licht.energy, licht.shadow_soft_size = farbe, kraft, radius
    o = bpy.data.objects.new("licht", licht)
    o.location = ort
    scene.collection.objects.link(o)

cam = bpy.data.cameras.new("kamera")
cam.type = "ORTHO"
cam.ortho_scale = SPANNE
blick = Vector((0, math.sin(PHI), -math.cos(PHI)))
ko = bpy.data.objects.new("kamera", cam)
ko.location = -blick * 60
ko.rotation_euler = (PHI, 0, 0)
scene.collection.objects.link(ko)
scene.camera = ko
scene.render.resolution_x = scene.render.resolution_y = FELD
scene.render.film_transparent = True
scene.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as e:
    print("GPU:", e)
scene.cycles.samples = PROBEN
scene.cycles.use_denoising = True
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception as e:
    print("look:", e)
scene.view_settings.exposure = 0.9
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"

bilder = range(64) if NUR is None else [NUR]
blatt = np.zeros((8 * FELD, 8 * FELD, 4), dtype=np.float32)
for k in bilder:
    wagen.rotation_euler = (0, 0, 2 * math.pi * k / 64)
    scene.render.filepath = f"{OUT}.{k:02d}.png"
    bpy.ops.render.render(write_still=True)
    if NUR is None:
        b = bpy.data.images.load(scene.render.filepath)
        px = np.array(b.pixels[:], dtype=np.float32).reshape(FELD, FELD, 4)
        zeile, spalte = divmod(k, 8)
        # Image rows run bottom up in Blender; frame 0 is top left in the sheet.
        blatt[(7 - zeile) * FELD:(8 - zeile) * FELD, spalte * FELD:(spalte + 1) * FELD] = px
        bpy.data.images.remove(b)
if NUR is None:
    aus = bpy.data.images.new("blatt", 8 * FELD, 8 * FELD, alpha=True)
    aus.pixels[:] = blatt.ravel()
    aus.filepath_raw = OUT
    aus.file_format = "PNG"
    aus.save()
print("fertig", OUT)
