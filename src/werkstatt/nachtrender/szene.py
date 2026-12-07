"""Night study: builds a wet city street from a course's exported data and renders it with Cycles.

blender -b -P szene.py -- <kurs.json> <out.png> <px per unit> <samples>

World units are the game's: x right, y down the screen. The ground is stretched along the view by 1 / 0.78 and the
orthographic camera tilts 38.7 degrees from the vertical, so a ground point lands on its game coordinate and
whatever stands on the ground rises up the screen, as the game's own 2.5D models do.
"""
import bpy, bmesh, json, math, os, random, sys
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True  # no __pycache__ beside the game's files
import spielmesh

args = sys.argv[sys.argv.index("--") + 1:]
kurs = json.load(open(args[0]))
OUT, DICHTE, PROBEN = args[1], float(args[2]), int(args[3])
M = 1 / 7.3  # metres per world unit
STAUCH = 0.78
PHI = math.acos(STAUCH)
HOCH = math.sin(PHI)
ANISO = 0
MODELLE = spielmesh.bibliotheken(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets"))


def P(x, y, z=0.0):
    return Vector((x * M, -y * M / STAUCH, z))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection


# ---------- materials ----------
def neu(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    b = n.new("ShaderNodeBsdfPrincipled")
    m.node_tree.links.new(b.outputs[0], out.inputs[0])
    return m, n, m.node_tree.links, b


def knoten(n, art, **werte):
    k = n.new(art)
    for name, v in werte.items():
        if name in k.inputs:
            k.inputs[name].default_value = v
        else:
            setattr(k, name, v)
    return k


def ort(n, l):
    """Ground position in metres as seen on screen: the stretch along the view taken out."""
    g = n.new("ShaderNodeNewGeometry")
    m = knoten(n, "ShaderNodeVectorMath", operation="MULTIPLY")
    m.inputs[1].default_value = (1, STAUCH, 1)
    l.new(g.outputs["Position"], m.inputs[0])
    return m.outputs[0]


def rampe(n, l, wert, von, bis, a=0.0, b=1.0):
    r = knoten(n, "ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
    r.inputs["From Min"].default_value = von
    r.inputs["From Max"].default_value = bis
    r.inputs["To Min"].default_value = a
    r.inputs["To Max"].default_value = b
    l.new(wert, r.inputs["Value"])
    return r.outputs["Result"]


def rausch(n, l, pos, scale, detail=6.0, rough=0.55):
    k = knoten(n, "ShaderNodeTexNoise", Scale=scale, Detail=detail, Roughness=rough)
    l.new(pos, k.inputs["Vector"])
    return k.outputs[0]


def mal(n, l, a, b, op="MULTIPLY"):
    k = knoten(n, "ShaderNodeMath", operation=op)
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)):
            k.inputs[i].default_value = v
        else:
            l.new(v, k.inputs[i])
    return k.outputs[0]


def mischfarbe(n, l, fac, a, b):
    k = knoten(n, "ShaderNodeMix", data_type="RGBA")
    if isinstance(fac, (int, float)):
        k.inputs[0].default_value = fac
    else:
        l.new(fac, k.inputs[0])
    for i, v in ((6, a), (7, b)):
        if isinstance(v, tuple):
            k.inputs[i].default_value = (*v, 1)
        else:
            l.new(v, k.inputs[i])
    return k.outputs[2]


def nasser_boden(name, hell, dunkel, pfuetze, platten=0.0):
    """Wet ground: puddles lie where a broad noise is high, with rain rings; the rest is damp and rough."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    gross = rausch(n, l, pos, 0.16, 5, 0.6)
    nass = rampe(n, l, gross, pfuetze[0], pfuetze[1])
    feucht = rampe(n, l, gross, pfuetze[0] - 0.14, pfuetze[1])
    fein = rausch(n, l, pos, 9.0, 8, 0.65)
    korn = rausch(n, l, pos, 15.0, 4, 0.7)
    farbe = mischfarbe(n, l, rampe(n, l, fein, 0.3, 0.7), dunkel, hell)
    hoehe = mal(n, l, mal(n, l, korn, 0.05), mal(n, l, fein, 0.04), "ADD")
    if platten:
        z = knoten(n, "ShaderNodeTexBrick", Scale=1 / platten)
        z.inputs["Mortar Size"].default_value = 0.012
        z.inputs["Mortar Smooth"].default_value = 0.3
        z.inputs["Bias"].default_value = 0.0
        z.inputs["Brick Width"].default_value = 1.0
        z.inputs["Row Height"].default_value = 1.0
        z.offset = 0.5
        z.inputs["Color1"].default_value = (0.82, 0.82, 0.82, 1)
        z.inputs["Color2"].default_value = (1.05, 1.05, 1.05, 1)
        z.inputs["Mortar"].default_value = (0.25, 0.25, 0.25, 1)
        l.new(pos, z.inputs["Vector"])
        farbe = mischfarbe(n, l, 1.0, farbe, z.outputs["Color"])
        farbe.node.blend_type = "MULTIPLY"
        hoehe = mal(n, l, hoehe, mal(n, l, z.outputs[1], -0.02), "ADD")
        # Water gathers in the joints.
        nass = mal(n, l, nass, mal(n, l, z.outputs[1], mal(n, l, feucht, 0.8)), "MAXIMUM")
    # Wet ground is darker.
    farbe = mischfarbe(n, l, mal(n, l, feucht, 0.2), farbe, (0.012, 0.012, 0.014))
    l.new(farbe, b.inputs["Base Color"])
    # A film of water lies on all of it: glossy, broken up by the grain.
    rauh = mal(n, l, mal(n, l, fein, 0.2), 0.14, "ADD")
    rauh = mal(n, l, rauh, mal(n, l, mal(n, l, feucht, -0.35), 1.0, "ADD"))
    k = knoten(n, "ShaderNodeMix", data_type="FLOAT")
    l.new(nass, k.inputs[0])
    l.new(rauh, k.inputs[2])
    k.inputs[3].default_value = 0.015
    l.new(k.outputs[0], b.inputs["Roughness"])
    b.inputs["Specular IOR Level"].default_value = 0.7
    # Seen from above, light on a wet street runs towards the viewer as a streak: the gloss is stretched that way.
    b.inputs["Anisotropic"].default_value = 0.8
    b.inputs["Anisotropic Rotation"].default_value = float(ANISO)
    t = n.new("ShaderNodeCombineXYZ")
    t.inputs[0].default_value = 1.0
    l.new(t.outputs[0], b.inputs["Tangent"])
    # Rain rings in the puddles: rings round scattered drops, fading outwards.
    v = knoten(n, "ShaderNodeTexVoronoi", Scale=1.7, feature="F1")
    l.new(pos, v.inputs["Vector"])
    d = v.outputs["Distance"]
    ring = mal(n, l, mal(n, l, mal(n, l, d, 46.0), 0, "SINE"), rampe(n, l, d, 0.05, 0.36, 1.0, 0.0))
    ring = mal(n, l, mal(n, l, ring, 0.004), nass)
    trocken = mal(n, l, mal(n, l, nass, -1.0), 1.0, "ADD")
    hoehe = mal(n, l, mal(n, l, hoehe, trocken), ring, "ADD")
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 1.0
    l.new(hoehe, bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def schnee_stoff(name, hell, dunkel):
    """Snow: its drifts are geometry (`schneefeld`); here the wind ripples and grain as relief, bluer in the hollows,
    and bare blue-green ice where the field's `ufer` marks the water's edge."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    drift = rausch(n, l, pos, 1.6, 4, 0.55)
    korn = rausch(n, l, pos, 26.0, 3, 0.6)
    kruste = rausch(n, l, pos, 6.0, 5, 0.7)
    weiss = mischfarbe(n, l, rampe(n, l, drift, 0.3, 0.75), dunkel, hell)
    ufer = n.new("ShaderNodeAttribute")
    ufer.attribute_name = "ufer"
    rand = rampe(n, l, mal(n, l, ufer.outputs["Fac"], mal(n, l, kruste, 0.35), "ADD"), 0.32, 0.5)
    l.new(mischfarbe(n, l, rand, weiss, (0.3, 0.62, 0.7)), b.inputs["Base Color"])
    k = knoten(n, "ShaderNodeMix", data_type="FLOAT")
    l.new(rand, k.inputs[0])
    k.inputs[2].default_value = 0.72
    k.inputs[3].default_value = 0.12
    l.new(k.outputs[0], b.inputs["Roughness"])
    b.inputs["Subsurface Weight"].default_value = 0.25
    b.inputs["Subsurface Radius"].default_value = (0.3, 0.45, 0.6)
    hoehe = mal(n, l, mal(n, l, mal(n, l, drift, 0.5), mal(n, l, kruste, 0.3), "ADD"), mal(n, l, korn, 0.04), "ADD")
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.85
    bump.inputs["Distance"].default_value = 1.0
    l.new(hoehe, bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def eis_stoff(name, farbe=(0.3, 0.62, 0.7)):
    """Sea ice: light goes a little way into it, its faces are glossy and cracked."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    riss = knoten(n, "ShaderNodeTexVoronoi", Scale=0.9, feature="DISTANCE_TO_EDGE")
    l.new(pos, riss.inputs["Vector"])
    fuge = rampe(n, l, riss.outputs["Distance"], 0.0, 0.035, 1.0, 0.0)
    truebung = rausch(n, l, pos, 2.2, 4, 0.6)
    l.new(mischfarbe(n, l, mal(n, l, mal(n, l, truebung, 0.5), fuge, "MAXIMUM"), farbe, (0.75, 0.9, 0.93)), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.12
    b.inputs["IOR"].default_value = 1.31
    b.inputs["Transmission Weight"].default_value = 0.35
    b.inputs["Subsurface Weight"].default_value = 0.4
    b.inputs["Subsurface Radius"].default_value = (0.2, 0.6, 0.7)
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.5
    l.new(mal(n, l, mal(n, l, fuge, -0.05), mal(n, l, truebung, 0.02), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def schneedecke(m, schwelle=0.55, farbe=(0.84, 0.87, 0.92), deckt=1.0):
    """Lays snow on whatever of a material faces the sky, in patches: a roof, the top of a floe, a rail. With a
    colour of its own and `deckt` below one it is the desert's dust instead."""
    n, l = m.node_tree.nodes, m.node_tree.links
    b = next(k for k in n if k.type == "BSDF_PRINCIPLED")
    geo = n.new("ShaderNodeNewGeometry")
    teil = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["Normal"], teil.inputs[0])
    pos = ort(n, l)
    oben = mal(n, l, teil.outputs["Z"], mal(n, l, rausch(n, l, pos, 1.4, 4, 0.6), 0.35), "ADD")
    liegt = rampe(n, l, oben, schwelle, schwelle + 0.22, 0.0, deckt)
    for name, wert in (("Base Color", farbe), ("Roughness", 0.75), ("Transmission Weight", 0.0), ("Metallic", 0.0)):
        ein = b.inputs[name]
        farbe = name == "Base Color"
        k = knoten(n, "ShaderNodeMix", data_type="RGBA" if farbe else "FLOAT")
        a_, b_, aus = (k.inputs[6], k.inputs[7], k.outputs[2]) if farbe else (k.inputs[2], k.inputs[3], k.outputs[0])
        if ein.is_linked:
            l.new(ein.links[0].from_socket, a_)
        else:
            a_.default_value = ein.default_value
        b_.default_value = (*wert, 1) if farbe else wert
        l.new(liegt, k.inputs[0])
        l.new(aus, ein)
    return m


def eisbahn_stoff(name):
    """A road of ice: dark blue-grey and glossy where it is driven, with scratches and a dusting of blown snow."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    staub = mal(n, l, rampe(n, l, rausch(n, l, pos, 0.22, 6, 0.7), 0.5, 0.85), 0.55)
    kratzer = rausch(n, l, pos, 14.0, 4, 0.7)
    eis = mischfarbe(n, l, rampe(n, l, kratzer, 0.35, 0.7), (0.13, 0.21, 0.29), (0.25, 0.34, 0.43))
    l.new(mischfarbe(n, l, staub, eis, (0.7, 0.75, 0.81)), b.inputs["Base Color"])
    k = knoten(n, "ShaderNodeMix", data_type="FLOAT")
    l.new(staub, k.inputs[0])
    l.new(mal(n, l, mal(n, l, kratzer, 0.25), 0.06, "ADD"), k.inputs[2])
    k.inputs[3].default_value = 0.7
    l.new(k.outputs[0], b.inputs["Roughness"])
    b.inputs["Specular IOR Level"].default_value = 0.6
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.3
    l.new(mal(n, l, mal(n, l, kratzer, 0.05), mal(n, l, staub, 0.08), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


SAND = (0.6, 0.37, 0.2)


def sand_stoff(name, hell, dunkel, nass=False):
    """Desert sand: broad patches of tone, wind ripples in places and grain as relief, and swept gravel where the
    field's `kies` marks a road's shoulder. `nass` is the sand after rain: darker, with a sheen."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    fleck = rausch(n, l, pos, 0.2, 4, 0.5)
    korn = rausch(n, l, pos, 38.0, 3, 0.65)
    # Ripples broad enough to read at four pixels a unit, in patches where the wind has a clear run.
    welle = knoten(n, "ShaderNodeTexWave", Scale=0.8, Distortion=3.2, Detail=2.0)
    welle.inputs["Detail Scale"].default_value = 0.5
    l.new(pos, welle.inputs["Vector"])
    rippel = mal(n, l, welle.outputs["Fac"], rampe(n, l, rausch(n, l, pos, 0.32, 3, 0.5), 0.46, 0.62))
    kies = n.new("ShaderNodeAttribute")
    kies.attribute_name = "kies"
    steine = rampe(n, l, rausch(n, l, pos, 24.0, 2, 0.5), 0.6, 0.66)
    rand = mal(n, l, rampe(n, l, mal(n, l, kies.outputs["Fac"], mal(n, l, fleck, 0.3), "ADD"), 0.3, 0.75), 0.75)
    farbe = mischfarbe(n, l, rampe(n, l, fleck, 0.32, 0.7), dunkel, hell)
    farbe = mischfarbe(n, l, mal(n, l, rippel, 0.16), farbe, tuple(min(1, c * 1.2) for c in hell))
    grau = tuple(c * 0.62 + 0.05 for c in dunkel)
    l.new(mischfarbe(n, l, mal(n, l, mal(n, l, rand, 0.25, "ADD"), mal(n, l, steine, mal(n, l, rand, 0.4, "ADD"))), farbe, grau), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.92
    b.inputs["Specular IOR Level"].default_value = 0.25
    hoehe = mal(n, l, mal(n, l, rippel, 0.07), mal(n, l, korn, 0.012), "ADD")
    hoehe = mal(n, l, hoehe, mal(n, l, steine, 0.04), "ADD")
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.9
    bump.inputs["Distance"].default_value = 1.0
    l.new(hoehe, bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    if nass:
        # Rain stands in the hollows: flat water that mirrors the sky, damp dark sand around it.
        lache = rampe(n, l, rausch(n, l, pos, 0.34, 4, 0.5), 0.6, 0.65)
        l.new(mischfarbe(n, l, lache, b.inputs["Base Color"].links[0].from_socket, (0.05, 0.035, 0.025)), b.inputs["Base Color"])
        l.new(rampe(n, l, lache, 0.0, 1.0, 0.45, 0.03), b.inputs["Roughness"])
        l.new(rampe(n, l, lache, 0.0, 1.0, 0.9, 0.0), bump.inputs["Strength"])
        b.inputs["Specular IOR Level"].default_value = 0.6
    return m


def trockener_asphalt(name):
    """A desert road: asphalt bleached by the sun, cracked, patched darker, with sand blown over it in drifts."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    grob = rausch(n, l, pos, 0.7, 5, 0.6)
    fein = rausch(n, l, pos, 32.0, 3, 0.7)
    zellen = knoten(n, "ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE", Scale=0.42)
    verzug = knoten(n, "ShaderNodeVectorMath", operation="ADD")
    l.new(pos, verzug.inputs[0])
    l.new(n.new("ShaderNodeTexNoise").outputs["Color"], verzug.inputs[1])
    l.new(verzug.outputs[0], zellen.inputs["Vector"])
    riss = mal(n, l, rampe(n, l, zellen.outputs["Distance"], 0.0, 0.03, 1.0, 0.0), rampe(n, l, rausch(n, l, pos, 0.25, 3, 0.5), 0.5, 0.62))
    grau = mischfarbe(n, l, rampe(n, l, grob, 0.3, 0.72), (0.075, 0.066, 0.075), (0.14, 0.125, 0.125))
    grau = mischfarbe(n, l, mal(n, l, riss, 0.85), grau, (0.02, 0.018, 0.02))
    weht = mal(n, l, rampe(n, l, rausch(n, l, pos, 0.3, 6, 0.7), 0.54, 0.8), 0.75)
    l.new(mischfarbe(n, l, weht, grau, SAND), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.82
    b.inputs["Specular IOR Level"].default_value = 0.3
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    bump.inputs["Distance"].default_value = 0.5
    l.new(mal(n, l, mal(n, l, fein, 0.012), mal(n, l, riss, -0.03), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def fels_stoff(name):
    """Sandstone: red strata in bands up its height, broken by noise, paler on top."""
    m, n, l, b = neu(name)
    geo = n.new("ShaderNodeNewGeometry")
    lage = knoten(n, "ShaderNodeMapping")
    lage.inputs["Scale"].default_value = (0.12, 0.12, 2.6)
    l.new(geo.outputs["Position"], lage.inputs[0])
    band = rausch(n, l, lage.outputs[0], 1.0, 4, 0.6)
    bruch = rausch(n, l, geo.outputs["Position"], 2.2, 5, 0.65)
    farbe = mischfarbe(n, l, rampe(n, l, band, 0.3, 0.7), (0.5, 0.16, 0.08), (0.74, 0.33, 0.16))
    teil = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["Normal"], teil.inputs[0])
    l.new(mischfarbe(n, l, rampe(n, l, teil.outputs["Z"], 0.75, 0.95, 0.0, 0.8), farbe, (0.74, 0.44, 0.24)), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 1.0
    l.new(mal(n, l, mal(n, l, band, 0.25), mal(n, l, bruch, 0.2), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def harke_stoff(name):
    """A raked bunker: pale sand in straight furrows along its own x axis."""
    m, n, l, b = neu(name)
    tc = n.new("ShaderNodeTexCoord")
    welle = knoten(n, "ShaderNodeTexWave", Scale=3.2, Distortion=0.25, bands_direction="Y")
    l.new(tc.outputs["Object"], welle.inputs["Vector"])
    l.new(mischfarbe(n, l, welle.outputs["Fac"], (0.62, 0.42, 0.25), (0.78, 0.6, 0.4)), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.95
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 1.0
    l.new(mal(n, l, welle.outputs["Fac"], 0.07), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def spur_stoff(name, farbe=(0.74, 0.78, 0.84)):
    """Tyre ruts: packed snow in tracks along a road, or packed dirt on a desert track, fading at their edges and
    broken along their length. Its faces carry u along the road and v across the track."""
    m, n, l, b = neu(name)
    uv = n.new("ShaderNodeTexCoord")
    teil = n.new("ShaderNodeSeparateXYZ")
    l.new(uv.outputs["UV"], teil.inputs[0])
    quer = mal(n, l, mal(n, l, teil.outputs["Y"], math.pi), 0, "SINE")
    streck = knoten(n, "ShaderNodeMapping")
    streck.inputs["Scale"].default_value = (0.03, 3.0, 1.0)
    l.new(uv.outputs["UV"], streck.inputs[0])
    laengs = rausch(n, l, streck.outputs[0], 1.0, 5, 0.6)
    deck = mal(n, l, mal(n, l, quer, quer), rampe(n, l, laengs, 0.35, 0.65))
    b.inputs["Base Color"].default_value = (*farbe, 1)
    b.inputs["Roughness"].default_value = 0.6
    klar = n.new("ShaderNodeBsdfTransparent")
    mix = n.new("ShaderNodeMixShader")
    l.new(mal(n, l, deck, 0.5), mix.inputs[0])
    l.new(klar.outputs[0], mix.inputs[1])
    l.new(b.outputs[0], mix.inputs[2])
    l.new(mix.outputs[0], next(k for k in n if k.type == "OUTPUT_MATERIAL").inputs[0])
    return m


def fluss_stoff(name):
    """A jungle river: slow green-brown water, glossy, with paler silt drawn out in streaks along its run and dark
    depth between."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    zug = knoten(n, "ShaderNodeMapping")
    zug.inputs["Scale"].default_value = (0.05, 0.45, 1.0)
    l.new(pos, zug.inputs[0])
    schlick = rausch(n, l, zug.outputs[0], 1.0, 5, 0.6)
    l.new(mischfarbe(n, l, rampe(n, l, schlick, 0.35, 0.72), (0.02, 0.05, 0.035), (0.11, 0.12, 0.05)), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.06
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    l.new(mal(n, l, rausch(n, l, pos, 2.2, 3, 0.5), 0.012), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def wald_stoff(name):
    """The jungle's floor: low green growth in patches of tone, darker damp earth between, fallen leaves as specks,
    and trodden earth where the field's `pfad` marks a road's shoulder."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    fleck = rausch(n, l, pos, 0.22, 4, 0.55)
    kraut = rausch(n, l, pos, 3.4, 5, 0.7)
    gruen = mischfarbe(n, l, rampe(n, l, kraut, 0.3, 0.7), (0.035, 0.09, 0.025), (0.12, 0.22, 0.05))
    gruen = mischfarbe(n, l, rampe(n, l, fleck, 0.42, 0.75), (0.05, 0.075, 0.03), gruen)
    laub = knoten(n, "ShaderNodeTexVoronoi", Scale=6.5, feature="F1")
    l.new(pos, laub.inputs["Vector"])
    blatt = mal(n, l, rampe(n, l, laub.outputs["Distance"], 0.12, 0.2, 1.0, 0.0), rampe(n, l, rausch(n, l, pos, 0.5, 3, 0.5), 0.5, 0.62))
    gruen = mischfarbe(n, l, mal(n, l, blatt, 0.7), gruen, (0.3, 0.17, 0.05))
    pfad = n.new("ShaderNodeAttribute")
    pfad.attribute_name = "pfad"
    rand = rampe(n, l, mal(n, l, pfad.outputs["Fac"], mal(n, l, fleck, 0.35), "ADD"), 0.35, 0.8)
    l.new(mischfarbe(n, l, rand, gruen, (0.2, 0.115, 0.055)), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    b.inputs["Specular IOR Level"].default_value = 0.3
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 1.0
    l.new(mal(n, l, mal(n, l, kraut, 0.09), mal(n, l, blatt, 0.03), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def erd_stoff(name, hell, dunkel, nass=False):
    """A jungle track: red-brown earth, damp and darker in patches, with small stones; after rain (`nass`) water
    stands in its hollows."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    fleck = rausch(n, l, pos, 0.45, 5, 0.6)
    korn = rausch(n, l, pos, 30.0, 3, 0.65)
    steine = rampe(n, l, rausch(n, l, pos, 20.0, 2, 0.5), 0.63, 0.68)
    farbe = mischfarbe(n, l, rampe(n, l, fleck, 0.3, 0.7), dunkel, hell)
    l.new(mischfarbe(n, l, mal(n, l, steine, 0.6), farbe, (0.3, 0.27, 0.23)), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.8
    b.inputs["Specular IOR Level"].default_value = 0.35
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.9
    bump.inputs["Distance"].default_value = 1.0
    l.new(mal(n, l, mal(n, l, fleck, 0.05), mal(n, l, mal(n, l, korn, 0.012), mal(n, l, steine, 0.03), "ADD"), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    if nass:
        lache = rampe(n, l, fleck, 0.36, 0.42, 1.0, 0.0)
        l.new(mischfarbe(n, l, lache, b.inputs["Base Color"].links[0].from_socket, (0.06, 0.045, 0.03)), b.inputs["Base Color"])
        l.new(rampe(n, l, lache, 0.0, 1.0, 0.5, 0.03), b.inputs["Roughness"])
        l.new(rampe(n, l, lache, 0.0, 1.0, 0.9, 0.0), bump.inputs["Strength"])
    return m


def laub_stoff(name, dunkel, hell):
    """A tree's crown: leaves as small cells of light and dark green with relief, the top of the crown paler."""
    m, n, l, b = neu(name)
    geo = n.new("ShaderNodeNewGeometry")
    zellen = knoten(n, "ShaderNodeTexVoronoi", Scale=3.4, feature="F1")
    l.new(geo.outputs["Position"], zellen.inputs["Vector"])
    grob = rausch(n, l, geo.outputs["Position"], 0.9, 4, 0.6)
    farbe = mischfarbe(n, l, rampe(n, l, mal(n, l, zellen.outputs["Distance"], grob, "ADD"), 0.5, 1.1), hell, dunkel)
    l.new(farbe, b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.5
    b.inputs["Specular IOR Level"].default_value = 0.4
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 1.0
    l.new(mal(n, l, mal(n, l, zellen.outputs["Distance"], -0.14), mal(n, l, grob, 0.2), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def wasser_stoff(name):
    """Open water, dark green-black and glossy, with a plate of ice here and there: the ice that drifts down it is
    the game's (`treibeis.ts`)."""
    m, n, l, b = neu(name)
    pos = ort(n, l)
    v = knoten(n, "ShaderNodeTexVoronoi", Scale=1.1, feature="DISTANCE_TO_EDGE")
    v.inputs["Randomness"].default_value = 1.0
    l.new(pos, v.inputs["Vector"])
    dicht = rausch(n, l, pos, 0.12, 3, 0.5)
    platte = mal(n, l, rampe(n, l, v.outputs["Distance"], 0.06, 0.1), rampe(n, l, dicht, 0.68, 0.8))
    kruemel = knoten(n, "ShaderNodeTexVoronoi", Scale=3.2, feature="F1")
    l.new(pos, kruemel.inputs["Vector"])
    klein = mal(n, l, rampe(n, l, kruemel.outputs["Distance"], 0.1, 0.16, 1.0, 0.0), rampe(n, l, dicht, 0.26, 0.4, 1.0, 0.0))
    eis = mal(n, l, platte, klein, "MAXIMUM")
    l.new(mischfarbe(n, l, eis, (0.008, 0.035, 0.04), (0.74, 0.86, 0.9)), b.inputs["Base Color"])
    k = knoten(n, "ShaderNodeMix", data_type="FLOAT")
    l.new(eis, k.inputs[0])
    k.inputs[2].default_value = 0.03
    k.inputs[3].default_value = 0.55
    l.new(k.outputs[0], b.inputs["Roughness"])
    bump = knoten(n, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    l.new(mal(n, l, mal(n, l, eis, 0.25), mal(n, l, rausch(n, l, pos, 2.5, 3, 0.5), 0.015), "ADD"), bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


def stoff(name, farbe, rauh=0.5, metall=0.0, leuchtet=0.0, schmutz=0.35):
    m, n, l, b = neu(name)
    if schmutz:
        pos = ort(n, l)
        f = rausch(n, l, pos, 5.0, 6, 0.6)
        dunkel = tuple(c * (1 - schmutz) for c in farbe)
        l.new(mischfarbe(n, l, rampe(n, l, f, 0.35, 0.7), dunkel, farbe), b.inputs["Base Color"])
        l.new(mal(n, l, mal(n, l, f, 0.3), rauh - 0.15, "ADD"), b.inputs["Roughness"])
    else:
        b.inputs["Base Color"].default_value = (*farbe, 1)
        b.inputs["Roughness"].default_value = rauh
    b.inputs["Metallic"].default_value = metall
    if leuchtet:
        b.inputs["Emission Color"].default_value = (*farbe, 1)
        b.inputs["Emission Strength"].default_value = leuchtet
    return m


# After rain (NASS=1): the desert's sand dark and damp, puddles on its road.
NASS = bool(os.environ.get("NASS"))
MAT = {
    "asphalt": nasser_boden("asphalt", (0.05, 0.047, 0.045), (0.022, 0.021, 0.022), (0.5, 0.62)),
    "pflaster": nasser_boden("pflaster", (0.13, 0.12, 0.108), (0.065, 0.06, 0.056), (0.54, 0.66), platten=2.4),
    "beton": stoff("beton", (0.22, 0.21, 0.2), 0.55),
    # The skatepark's light poured concrete and the ramp's sun-dried plank deck.
    "skatebeton": stoff("skatebeton", (0.56, 0.53, 0.48), 0.6, schmutz=0.25),
    "rampenholz": stoff("rampenholz", (0.36, 0.22, 0.11), 0.7, schmutz=0.4),
    # Loading Yard's dock: a pale deck over darker walls, so it reads as a block and not as a plate on the road.
    "dockdeck": stoff("dockdeck", (0.42, 0.41, 0.38), 0.7, schmutz=0.3),
    "dockwand": stoff("dockwand", (0.16, 0.155, 0.15), 0.8, schmutz=0.4),
    # Loading Yard's pit: its sunlit north wall of old concrete and its oily floor.
    "grubenwand": stoff("grubenwand", (0.2, 0.18, 0.15), 0.85, schmutz=0.5),
    "grubenboden": stoff("grubenboden", (0.03, 0.026, 0.022), 0.6, schmutz=0.4),
    "rot": stoff("rot", (0.5, 0.05, 0.03), 0.38, schmutz=0.3),
    "weiss": stoff("weiss", (0.62, 0.6, 0.56), 0.38, schmutz=0.3),
    "stahl": stoff("stahl", (0.5, 0.52, 0.54), 0.4, metall=0.55, schmutz=0.25),
    "dunkelstahl": stoff("dunkelstahl", (0.03, 0.03, 0.035), 0.4, metall=1.0, schmutz=0),
    "gelb": stoff("gelb", (0.75, 0.42, 0.03), 0.4, schmutz=0.25),
    "holz": stoff("holz", (0.16, 0.09, 0.045), 0.6, schmutz=0.45),
    "ziegel": stoff("ziegel", (0.17, 0.06, 0.04), 0.7, schmutz=0.5),
    "wand": stoff("wand", (0.05, 0.047, 0.05), 0.7, schmutz=0.5),
    "wand2": stoff("wand2", (0.085, 0.06, 0.05), 0.7, schmutz=0.5),
    "dach": stoff("dach", (0.05, 0.048, 0.05), 0.6, schmutz=0.6),
    # The passage house: lighter than the blocks, it read as a hole beside the road (Stefan, 6 December 2026). The
    # sky turns any roof cold and dark; this one glows a little, as if the street's light fell on it.
    "hauswand": stoff("hauswand", (0.34, 0.2, 0.14), 0.7, leuchtet=0.03, schmutz=0.4),
    "hausdach": stoff("hausdach", (0.4, 0.26, 0.17), 0.6, leuchtet=0.06, schmutz=0.45),
    "glas": stoff("glas", (0.01, 0.012, 0.015), 0.08, schmutz=0),
    "fenster": stoff("fenster", (1.0, 0.5, 0.14), 0.3, leuchtet=0.3, schmutz=0),
    "fenster2": stoff("fenster2", (1.0, 0.42, 0.1), 0.3, leuchtet=0.13, schmutz=0),
    "fenster3": stoff("fenster3", (1.0, 0.6, 0.25), 0.3, leuchtet=0.55, schmutz=0),
    "fensterkalt": stoff("fensterkalt", (0.3, 0.7, 1.0), 0.3, leuchtet=0.2, schmutz=0),
    "laden": stoff("laden", (1.0, 0.45, 0.1), 0.3, leuchtet=0.9, schmutz=0),
    "birne": stoff("birne", (1.0, 0.5, 0.13), 0.3, leuchtet=30.0, schmutz=0),
    "strich": stoff("strich", (0.55, 0.36, 0.04), 0.45, schmutz=0.3),
    "reflektor": stoff("reflektor", (1.0, 0.45, 0.05), 0.3, leuchtet=1.6, schmutz=0),
    "parkgelb": stoff("parkgelb", (1.0, 0.66, 0.09), 0.45, leuchtet=0.22, schmutz=0.2),
    "neon": stoff("neon", (0.02, 0.7, 1.0), 0.3, leuchtet=22.0, schmutz=0),
    "tor": stoff("tor", (0.008, 0.007, 0.009), 0.9, schmutz=0),
    "schotter": stoff("schotter", (0.06, 0.06, 0.07), 0.9, schmutz=0.5),
    # The ice world, on an overcast day (Stefan, 6 December 2026): crisp snow, a road of packed snow with glossy
    # icy patches, sea ice, open water, red plank walls.
    "schnee": schnee_stoff("schnee", (0.84, 0.87, 0.92), (0.62, 0.7, 0.82)),
    "fahrschnee": eisbahn_stoff("fahrschnee"),
    "meereis": schneedecke(eis_stoff("meereis"), 1.08),
    "spur": spur_stoff("spur"),
    "wasser": wasser_stoff("wasser"),
    "planken": stoff("planken", (0.42, 0.1, 0.06), 0.7, schmutz=0.35),
    "schwelle": stoff("schwelle", (0.05, 0.035, 0.025), 0.8, schmutz=0.4),
    "grube": stoff("grube", (0.012, 0.01, 0.012), 0.95, schmutz=0.3),
    "grubenrand": stoff("grubenrand", (0.08, 0.06, 0.07), 0.9, schmutz=0.4),
    # The desert: sand and a sun-bleached road, red sandstone, cactus green, what a scrapyard fences itself with.
    "sand": sand_stoff("sand", *(((0.42, 0.24, 0.13), (0.3, 0.165, 0.09)) if NASS else ((0.74, 0.49, 0.28), (0.62, 0.385, 0.21))), NASS),
    "trockenasphalt": nasser_boden("regenasphalt", (0.07, 0.065, 0.07), (0.035, 0.033, 0.037), (0.5, 0.62)) if NASS else trockener_asphalt("trockenasphalt"),
    "piste": sand_stoff("piste", (0.8, 0.46, 0.22), (0.64, 0.32, 0.15)),
    "sandspur": spur_stoff("sandspur", (0.36, 0.2, 0.11)),
    "fels": fels_stoff("fels"),
    "harke": harke_stoff("harke"),
    "wuestenstrich": stoff("wuestenstrich", (0.72, 0.66, 0.5), 0.6, schmutz=0.4),
    "kaktus": stoff("kaktus", (0.1, 0.22, 0.09), 0.55, schmutz=0.3),
    "agave": stoff("agave", (0.17, 0.3, 0.24), 0.5, schmutz=0.3),
    "bahnschwelle": stoff("bahnschwelle", (0.2, 0.115, 0.07), 0.85, schmutz=0.5),
    "reifenrot": stoff("reifenrot", (0.5, 0.07, 0.05), 0.7, schmutz=0.4),
    "reifenweiss": stoff("reifenweiss", (0.68, 0.64, 0.56), 0.7, schmutz=0.4),
    "bruchstein": stoff("bruchstein", (0.52, 0.22, 0.13), 0.9, schmutz=0.45),
    "tafel": stoff("tafel", (0.78, 0.7, 0.5), 0.6, schmutz=0.25),
    "schrift": stoff("schrift", (0.04, 0.02, 0.03), 0.6, schmutz=0),
    **{f"blech{i}": stoff(f"blech{i}", f, 0.5, metall=0.35, schmutz=0.5) for i, f in enumerate(((0.33, 0.52, 0.47), (0.6, 0.3, 0.14), (0.75, 0.68, 0.45), (0.42, 0.45, 0.44)))},
    # The jungle: low green growth, a track of red earth, a slow river, crowns in the game's three greens
    # (`KRONEN` in naturwelt.ts), bark, bamboo and stone walls under moss.
    "waldboden": wald_stoff("waldboden"),
    "erdweg": erd_stoff("erdweg", (0.4, 0.22, 0.11), (0.23, 0.12, 0.06), NASS),
    "erdspur": spur_stoff("erdspur", (0.13, 0.065, 0.035)),
    "flusswasser": fluss_stoff("flusswasser"),
    **{f"laub{i}": laub_stoff(f"laub{i}", d, h_) for i, (d, h_) in enumerate((((0.025, 0.08, 0.03), (0.2, 0.36, 0.07)), ((0.02, 0.06, 0.03), (0.13, 0.29, 0.08)), ((0.035, 0.09, 0.025), (0.27, 0.42, 0.07))))},
    "rinde": stoff("rinde", (0.13, 0.085, 0.05), 0.85, schmutz=0.5),
    "bambus": stoff("bambus", (0.45, 0.42, 0.16), 0.45, schmutz=0.3),
    "moosstein": schneedecke(stoff("moosstein", (0.33, 0.35, 0.27), 0.9, schmutz=0.45), 0.7, (0.1, 0.21, 0.05), 0.75),
    "moosholz": schneedecke(stoff("moosholz", (0.2, 0.12, 0.065), 0.8, schmutz=0.45), 0.85, (0.1, 0.21, 0.05), 0.45),
}


# ---------- geometry ----------
def objekt(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    me.materials.append(MAT[mat] if isinstance(mat, str) else mat)
    return o


def flaeche(name, punkte, z, mat):
    bm = bmesh.new()
    vs = [bm.verts.new(P(p["x"], p["y"], z)) for p in punkte]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.z < 0:
        f.normal_flip()
    bmesh.ops.triangulate(bm, faces=[f])
    return objekt(name, bm, mat)


class Kiste:
    """Boxes gathered per material, each along a ground direction."""

    def __init__(self):
        self.bm = {}

    def box(self, mat, mitte, laengs, lang, breit, z0, z1, quer=0.0, fase=0.0):
        """`mitte` and `laengs` in world units on the ground; lang and breit in world units, heights in metres."""
        bm = self.bm.setdefault(mat, bmesh.new())
        ux, uy = laengs
        l = math.hypot(ux, uy) or 1
        ux, uy = ux / l, uy / l
        # Ground directions in Blender space, both of true length: the stretch belongs to the game's map.
        u = Vector((ux * M, -uy * M / STAUCH, 0))
        v = Vector((-uy * M, -ux * M / STAUCH, 0))
        c = P(mitte[0], mitte[1]) + v * quer
        ecken = []
        for z, s in ((z0, 1.0), (z1, 1.0 - fase)):
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                ecken.append(bm.verts.new(c + u * (a * lang / 2) + v * (b * breit / 2 * s) + Vector((0, 0, z))))
        for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            bm.faces.new([ecken[i] for i in q])

    def fertig(self, name):
        for mat, bm in self.bm.items():
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            objekt(f"{name}-{mat}", bm, mat)


# The picture reaches UEBER units past the game's own baked rectangle, so a zoomed-out view stays inside it.
UEBER = 160
r = kurs["rect"]
r = {"x": r["x"] - UEBER, "y": r["y"] - UEBER, "w": r["w"] + 2 * UEBER, "h": r["h"] + 2 * UEBER}
voll = dict(r)
if len(args) > 4:  # a window of the map, for trying things out
    r = dict(zip("xywh", map(float, args[4].split(","))))
bahn = kurs["bahn"]
RAND = 60
grund = [
    {"x": voll["x"] - RAND, "y": voll["y"] - RAND},
    {"x": voll["x"] + voll["w"] + RAND, "y": voll["y"] - RAND},
    {"x": voll["x"] + voll["w"] + RAND, "y": voll["y"] + voll["h"] + RAND},
    {"x": voll["x"] - RAND, "y": voll["y"] + voll["h"] + RAND},
]
EIS = kurs.get("biom") == "eis"
WUESTE = kurs.get("biom") == "wueste"
DSCHUNGEL = kurs.get("biom") == "dschungel"
# Desert and jungle: one road from far outside along the course and through the yard, on a field of heights.
NATUR = WUESTE or DSCHUNGEL
# Their light (LICHT): mittag, nachmittag, abend, morgen, regen or daemmerung, which alone is no day.
LICHT = os.environ.get("LICHT", "nachmittag")
TAG = EIS or (NATUR and LICHT != "daemmerung")
# Ground and road: the city's paving and asphalt, the ice world's snow and packed snow, the desert's sand and
# bleached asphalt.
BEFESTIGT = kurs.get("hofweg", {}).get("befestigt", True)
BODEN, FAHRBAHN = ("schnee", "fahrschnee") if EIS else ("sand", "trockenasphalt" if BEFESTIGT else "piste") if WUESTE else ("waldboden", "erdweg") if DSCHUNGEL else ("pflaster", "asphalt")
STRICH = "wuestenstrich" if WUESTE else "strich"
SPUR = "sandspur" if WUESTE else "erdspur" if DSCHUNGEL else "spur"
# What no snow lies on: the roads. The snow field keeps clear of them and banks up along their edges.
# The desert's road is narrower than its course and one strip from the land outside to the parking bay (below).
FAHRFLAECHEN = [] if NATUR else [bahn["links"] + bahn["rechts"][::-1]]
if not (EIS or NATUR):  # snow, sand and the jungle's floor are fields of heights of their own (`gelaende`)
    flaeche("pflaster", grund, 0.0, BODEN)
if not NATUR:
    flaeche("strasse", bahn["links"] + bahn["rechts"][::-1], 0.012, FAHRBAHN)


def kurvig(punkte, weit=55):
    """A line with its corners rounded the way a car takes them: a curve from up to `weit` before each corner to as
    far after it, at most 0.45 of either leg (Stefan, 7 December 2026: the ice world's ruts turned at hard corners,
    as if every car had bounced)."""
    aus = [punkte[0]]
    for i in range(1, len(punkte) - 1):
        v, p, q = punkte[i - 1], punkte[i], punkte[i + 1]
        lv, lq = math.hypot(v["x"] - p["x"], v["y"] - p["y"]) or 1, math.hypot(q["x"] - p["x"], q["y"] - p["y"]) or 1
        d = min(weit, lq * 0.45, lv * 0.45)
        von = (p["x"] + (v["x"] - p["x"]) * d / lv, p["y"] + (v["y"] - p["y"]) * d / lv)
        bis = (p["x"] + (q["x"] - p["x"]) * d / lq, p["y"] + (q["y"] - p["y"]) * d / lq)
        for k in range(17):
            t = k / 16
            aus.append({"x": (1 - t) ** 2 * von[0] + 2 * t * (1 - t) * p["x"] + t * t * bis[0], "y": (1 - t) ** 2 * von[1] + 2 * t * (1 - t) * p["y"] + t * t * bis[1]})
    aus.append(punkte[-1])
    return aus


def spuren(mitte, z):
    """Tyre ruts along a road's middle line, its corners taken in curves (`kurvig`): two broad tracks of packed
    snow, each a strip with u along the road. On the inside of a tight bend an edge that would run backwards stays put,
    as the road's edges do."""
    mitte = kurvig(mitte)
    for versatz in (-11, 11):
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("spur")
        rand, weg_ = [], 0.0
        for i, p in enumerate(mitte):
            v, q = mitte[max(i - 1, 0)], mitte[min(i + 1, len(mitte) - 1)]
            dx, dy = q["x"] - v["x"], q["y"] - v["y"]
            lang = math.hypot(dx, dy) or 1
            if i:
                weg_ += math.hypot(p["x"] - mitte[i - 1]["x"], p["y"] - mitte[i - 1]["y"])
            ecken = [(p["x"] - dy / lang * (versatz + e), p["y"] + dx / lang * (versatz + e)) for e in (-5.5, 5.5)]
            if rand:
                ecken = [e if (e[0] - a.co.x / M) * dx + (e[1] + a.co.y * STAUCH / M) * dy >= 0 else (a.co.x / M, -a.co.y * STAUCH / M) for e, a in zip(ecken, rand[-1][0])]
            rand.append(([bm.verts.new(P(x, y, z)) for x, y in ecken], weg_))
        for (a, ua), (b, ub) in zip(rand, rand[1:]):
            f = bm.faces.new((a[0], a[1], b[1], b[0]))
            for loop, wert in zip(f.loops, ((ua, 0), (ua, 1), (ub, 1), (ub, 0))):
                loop[uv].uv = wert
            f.normal_update()
            if f.normal.z < 0:
                f.normal_flip()
        objekt("spur", bm, SPUR)


if EIS:
    spuren(bahn["punkte"], 0.0135)
h = kurs["height"]


def weg(name, punkte, breite, z):
    """A road along a line with its corners rounded as `strasse` in fahrbahn.ts rounds them, and dashes down its
    middle like the course's."""
    mitte = [punkte[0]]
    for i in range(1, len(punkte) - 1):
        v, p, q = punkte[i - 1], punkte[i], punkte[i + 1]
        lv, lq = math.hypot(v["x"] - p["x"], v["y"] - p["y"]), math.hypot(q["x"] - p["x"], q["y"] - p["y"])
        d = min(19, lq * 0.3, lv * 0.3)
        von = (p["x"] + (v["x"] - p["x"]) * d / lv, p["y"] + (v["y"] - p["y"]) * d / lv)
        bis = (p["x"] + (q["x"] - p["x"]) * d / lq, p["y"] + (q["y"] - p["y"]) * d / lq)
        for k in range(9):
            t = k / 8
            mitte.append({"x": (1 - t) ** 2 * von[0] + 2 * t * (1 - t) * p["x"] + t * t * bis[0], "y": (1 - t) ** 2 * von[1] + 2 * t * (1 - t) * p["y"] + t * t * bis[1]})
    mitte.append(punkte[-1])
    # Its two edges, offset from the middle. On the inside of a tight bend an offset edge would run backwards and
    # fold the road over itself, which rendered as a dark fan: there the edge stays put and the bend pivots on it.
    bm, raender = bmesh.new(), ([], [])
    for i, p in enumerate(mitte):
        v, q = mitte[max(i - 1, 0)], mitte[min(i + 1, len(mitte) - 1)]
        dx, dy = q["x"] - v["x"], q["y"] - v["y"]
        lang = math.hypot(dx, dy) or 1
        for seite, rand in zip((1, -1), raender):
            punkt = (p["x"] - seite * dy / lang * breite / 2, p["y"] + seite * dx / lang * breite / 2)
            if rand and (punkt[0] - rand[-1][0]) * dx + (punkt[1] - rand[-1][1]) * dy < 0:
                punkt = rand[-1]
            rand.append(punkt)
    for i in range(len(mitte) - 1):
        ecken = []
        for e in (raender[0][i], raender[1][i], raender[1][i + 1], raender[0][i + 1]):
            if e not in ecken:
                ecken.append(e)
        if len(ecken) < 3:
            continue
        f = bm.faces.new([bm.verts.new(P(x, y, z)) for x, y in ecken])
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    objekt(name, bm, FAHRBAHN)
    FAHRFLAECHEN.append([{"x": x, "y": y} for x, y in raender[0] + raender[1][::-1]])
    if EIS:  # the ice world's roads have ruts for markings
        return spuren(mitte, z + 0.0015)
    if NATUR and not BEFESTIGT:  # a dirt track has ruts too
        return spuren(mitte, z + 0.0015)
    striche, rest = Kiste(), 10.0
    for a, b in zip(mitte, mitte[1:]):
        dx, dy = b["x"] - a["x"], b["y"] - a["y"]
        lang = math.hypot(dx, dy)
        while rest < lang:
            if lang - rest > 3:
                striche.box(STRICH, (a["x"] + dx / lang * rest, a["y"] + dy / lang * rest), (dx, dy), min(9, 2 * (lang - rest)), 1.1, z + 0.002, z + 0.005)
            rest += 22
        rest -= lang
    striche.fertig(name + "-linie")


# The road runs on through the yard to the parking bay and out to the east, as the game's own ground has it
# (`anlaufBoden` in anfahrtsbild-gelaende.ts); the yard around it is paved like the land outside.
if NATUR:
    # As `anlaufBoden` leads it: from far outside along the course, through the yard and out to the east.
    hw = kurs["hofweg"]
    ost = [{"x": voll["x"] + voll["w"] + RAND, "y": hw["punkte"][-1]["y"]}]
    if DSCHUNGEL and kurs.get("lauf"):
        # Where a river crosses a jungle yard (the ferry's channel, the winch's), its water lies over the yard's road,
        # as on the ice: the whole road lies under the water, and the course's own part of it once more over the
        # water, as its bridge.
        weg("hofweg", (kurs.get("einfahrt") or [])[:1] + bahn["punkte"][:-2] + hw["punkte"] + ost, hw["breite"], 0.003)
        weg("strasse", (kurs.get("einfahrt") or [])[:1] + bahn["punkte"][:-2], hw["breite"], 0.0125)
    else:
        weg("strasse", (kurs.get("einfahrt") or [])[:1] + bahn["punkte"][:-2] + hw["punkte"] + ost, hw["breite"], 0.0125)
    if DSCHUNGEL and bahn["punkte"][-3]["y"] > h * 0.6 + 40:
        # A course that reaches its jungle yard from the south meets the yard's own road at the tee, and that road
        # runs on west across the whole yard, as its floor model has it (Root Arch's tee stood on the grass).
        boden = spielmesh.netz(MODELLE, kurs["course"]["ground"] + str(h))
        west = min(v.co.x for v in boden.vertices) * 6
        bpy.data.meshes.remove(boden)
        tee = kurs["course"]["start"]
        weg("hofweg", [{"x": west, "y": h * 0.6 + tee[1]}, {"x": tee[0], "y": h * 0.6 + tee[1]}], hw["breite"], 0.0125)
    for z in bahn.get("abzweige") or []:
        weg("abzweig", z["punkte"], hw["breite"] * z["breite"] / bahn["breite"], 0.012)
elif kurs.get("einfahrt") and kurs.get("hofweg"):
    # The road the car came by, behind the tee.
    weg("einfahrt", kurs["einfahrt"][:2], kurs["hofweg"]["breite"], 0.011)
if kurs.get("hofweg") and not NATUR:
    hw = kurs["hofweg"]
    # Under the water, which crosses the yard's road where a channel or a crack runs through the yard; the course's
    # own road lies over the water as its bridge.
    weg("hofweg", hw["punkte"] + [{"x": voll["x"] + voll["w"] + RAND, "y": hw["punkte"][-1]["y"]}], hw["breite"], 0.0125 if not kurs.get("lauf") else 0.003)
if bahn.get("abkuerzung"):
    a = bahn["abkuerzung"]
    dx, dy = a["bis"]["x"] - a["von"]["x"], a["bis"]["y"] - a["von"]["y"]
    lang = math.hypot(dx, dy)
    k = Kiste()
    # In the jungle a little under the trail it leaves and joins: on one height the two rendered as black noise.
    k.box(FAHRBAHN, ((a["von"]["x"] + a["bis"]["x"]) / 2, (a["von"]["y"] + a["bis"]["y"]) / 2), (dx, dy), lang, a["breite"], 0.0, 0.012 if DSCHUNGEL else 0.0125)
    nx_, ny_ = -dy / lang * a["breite"] / 2, dx / lang * a["breite"] / 2
    FAHRFLAECHEN.append([{"x": q["x"] + sx * nx_, "y": q["y"] + sx * ny_} for q, sx in ((a["von"], 1), (a["bis"], 1), (a["bis"], -1), (a["von"], -1))])
    k.fertig("gasse")

# What runs through a city yard beside the course (`stadtkorridor.ts`), as the game paints it: a street with a
# crosswalk, a track with its platform, the depot's sidings, or a building pit under the elevated railway. What
# moves on them (vans, wagons, the pit's bridge) is a sprite of its own (`figuren.py stadt`).
def gleis(k, x0, y0, x1, y1):
    """Ballast, sleepers every 7 units and two rails 14 apart, from (x0, y0) to (x1, y1)."""
    dx, dy = x1 - x0, y1 - y0
    lang = math.hypot(dx, dy)
    mitte = ((x0 + x1) / 2, (y0 + y1) / 2)
    k.box("schotter", mitte, (dx, dy), lang, 33, 0.0, 0.05)
    for t in range(0, int(lang), 7):
        k.box("schwelle", (x0 + dx * t / lang, y0 + dy * t / lang), (dx, dy), 2.5, 24, 0.05, 0.1)
    for quer in (-7, 7):
        # `quer` is in world units: in metres the rails had lain a tenth of a unit apart, as one rail down the middle
        # of the sleepers (Stefan, 7 December 2026, on Wanted).
        k.box("stahl", mitte, (dx, dy), lang, 1.6, 0.1, 0.2, quer=quer)


def korridor(kor, oben, unten, links, rechts):
    k, h_feld = Kiste(), kurs["height"]
    typ, x, base = kor["typ"], kor["x"], kor["base"]
    if typ == "verkehr":
        k.box("asphalt", (x, (oben + unten) / 2), (0, 1), unten - oben, 36, 0.0, 0.013)
        for quer in (-14.8, 14.8):
            k.box("strich", (x + quer, (oben + unten) / 2), (0, 1), unten - oben, 1.3, 0.013, 0.016)
        y = math.floor(oben / 18) * 18
        while y < unten:
            if not base - 32 < y < base + 26:
                k.box("strich", (x, y + 4), (0, 1), 8, 1.6, 0.013, 0.016)
            y += 18
        for y in range(int(base - 22), int(base + 23), 9):
            k.box("weiss", (x, y + 2), (1, 0), 22, 4, 0.013, 0.017)
    elif typ == "zug":
        gleis(k, x, oben, x, unten)
        # The platform beside the track, with its yellow edge.
        k.box("beton", (124, base), (1, 0), 30, 32, 0.0, 0.35)
        k.box("gelb", (135.5, base), (0, 1), 28, 3, 0.35, 0.37)
    elif typ == "depot":
        for ry in (base - 42, base + 24):
            gleis(k, links, ry, rechts, ry)
        for gx in (96, 218):
            k.box("gelb", (gx, base - 55), (1, 0), 4, 4, 0.0, 1.4)
    else:  # baugrube: the pit, and the elevated railway's piers either side
        w, h = kor["w"], kor["h"]
        k.box("grube", (x, base), (1, 0), 2 * w, 2 * h, 0.0, 0.0135)
        k.box("grubenrand", (x, base - h + 6), (1, 0), 2 * w - 6, 7, 0.0135, 0.014)
        for sx in range(int(x - w), int(x + w - 4), 8):
            for sy in (base - h - 1, base + h + 1):
                k.box("gelb", (sx + 2, sy), (1, 0), 4, 2, 0.0, 0.03)
        # Piers outside the yard only: inside it they would stand among the yard's models.
        for px in (x - w - 28, x + w + 28):
            y = math.floor(oben / 28) * 28
            while y < unten:
                if not -20 < y < h_feld + 20:
                    k.box("beton", (px, y), (1, 0), 10, 6, 0.0, 6.0)
                y += 28
    k.fertig("korridor")


if kurs.get("korridor"):
    korridor(kurs["korridor"], voll["y"] - RAND, voll["y"] + voll["h"] + RAND, voll["x"] - RAND, voll["x"] + voll["w"] + RAND)

# The parking bay, the stencil of `PickupZone` in abschlepper.ts: four corners and a P, painted on the yard. It
# glows a little, so the goal reads away from the lamps as well. In a depot it lies on the track's sleepers, under
# its rails, as in the game: on the ground the track's ballast hid it (Stefan, 7 December 2026: no parking bay on
# Wanted).
if kurs.get("course", {}).get("park") and not WUESTE:
    px, py = kurs["course"]["park"][0], h * 0.6 + kurs["course"]["park"][1]
    bucht, z0 = Kiste(), 0.1 if kurs.get("korridor", {}).get("typ") == "depot" else 0.0
    felder = [(-3, -5, 2, 11), (-1, -5, 5, 2), (2, -3, 2, 3), (-1, 0, 5, 2)]
    for x in (-22, 21):
        for y in (-14, 13):
            felder += [(x if x < 0 else x - 8, y, 10, 2), (x, y if y < 0 else y - 5, 2, 7)]
    for x, y, b, t in felder:
        bucht.box("parkgelb", (px + x + b / 2, py + y + t / 2), (1, 0), b, t, z0, z0 + 0.02)
    bucht.fertig("parkbucht")

# Centre line: dashes down the middle of the road, in the city.
striche = Kiste()
pts = bahn["punkte"] if not (EIS or NATUR) else []
for i in range(len(pts) - 1):
    a, b = pts[i], pts[i + 1]
    dx, dy = b["x"] - a["x"], b["y"] - a["y"]
    lang = math.hypot(dx, dy)
    t = 10.0
    while t + 9 < lang - 6:
        m = (a["x"] + dx / lang * (t + 4.5), a["y"] + dy / lang * (t + 4.5))
        striche.box(STRICH, m, (dx, dy), 9, 1.1, 0.013, 0.016)
        t += 22
striche.fertig("mittellinie")

def reifen(bm, mitte, z, gross=1.5, dick=0.62):
    """A tyre lying flat: a torus in world units around `mitte`, its middle `z` metres up."""
    ringe = []
    for i in range(14):
        a = i / 14 * 2 * math.pi
        ringe.append([bm.verts.new(P(*mitte) + Vector((math.cos(a) * (gross + math.cos(b_) * dick) * M, math.sin(a) * (gross + math.cos(b_) * dick) * M, z + math.sin(b_) * dick * M))) for b_ in (k / 7 * 2 * math.pi for k in range(7))])
    for i in range(14):
        for k in range(7):
            bm.faces.new((ringe[i][k], ringe[(i + 1) % 14][k], ringe[(i + 1) % 14][(k + 1) % 7], ringe[i][(k + 1) % 7]))


def walze(bm, mitte, laengs, lang, radius):
    """A trunk lying on the ground along a ground direction, in world units."""
    ux, uy = laengs
    u, v = Vector((ux * M, -uy * M / STAUCH, 0)), Vector((-uy * M, -ux * M / STAUCH, 0))
    c = P(mitte[0], mitte[1])
    enden = [[c + u * (e * lang / 2) + v * (math.cos(a) * radius) + Vector((0, 0, (1 + math.sin(a)) * radius * M)) for a in (i / 8 * 2 * math.pi for i in range(8))] for e in (-1, 1)]
    ringe = [[bm.verts.new(q) for q in ende] for ende in enden]
    for i in range(8):
        bm.faces.new((ringe[0][i], ringe[0][(i + 1) % 8], ringe[1][(i + 1) % 8], ringe[1][i]))
    bm.faces.new(ringe[0])
    bm.faces.new(ringe[1])


# The banks, piece by piece as the game plans them.
banden = Kiste()
for s in kurs["stuecke"]:
    ux, uy = math.cos(s["a"]), math.sin(s["a"])
    lang = s["laenge"]
    mitte = (s["x"] + ux * lang / 2, s["y"] + uy * lang / 2)
    art, nr = s["art"], s["nr"]
    if art == "sperre":
        farbe = "rot" if nr % 2 else "weiss"
        banden.box(farbe, mitte, (ux, uy), lang - 0.5, 4.2, 0.0, 0.32, fase=0.25)
        banden.box(farbe, mitte, (ux, uy), lang - 0.9, 2.6, 0.32, 0.82, fase=0.45)
    elif art == "block" and EIS:
        # Blocks of ice with a cap of snow.
        banden.box("meereis", mitte, (ux, uy), lang - 0.4, 4.6, 0.0, 0.7, fase=0.2)
        banden.box("schnee", mitte, (ux, uy), lang - 0.8, 3.6, 0.7, 0.9, fase=0.5)
    elif DSCHUNGEL and art in ("block", "steinmauer", "stamm", "bambus", "planke"):
        # The jungle's banks, in the sizes `bandenbild` paints them: hewn stone under moss, a dry stone wall, a
        # felled trunk, a palisade of bamboo, a rail of planks on posts.
        wurf = random.Random(nr * 131 + int(s["x"]) * 7 + int(s["y"]))
        if art == "block":
            banden.box("moosstein", mitte, (ux, uy), lang - 0.5, 4.4, 0.0, 0.75, fase=0.3)
        elif art == "steinmauer":
            for i in range(max(1, round(lang / 3.4))):
                teil = lang / max(1, round(lang / 3.4))
                pm = (s["x"] + ux * teil * (i + 0.5), s["y"] + uy * teil * (i + 0.5))
                banden.box("moosstein", pm, (ux, uy), teil - 0.15, 3.0 + wurf.random() * 0.6, 0.0, (2.4 + wurf.random() * 0.9) * M / HOCH, fase=0.3)
        elif art == "stamm":
            walze(banden.bm.setdefault("moosholz", bmesh.new()), mitte, (ux, uy), lang - 0.6, 1.5 + wurf.random() * 0.4)
        elif art == "bambus":
            for i in range(max(2, round(lang / 1.5))):
                e = (i + 0.5) / max(2, round(lang / 1.5))
                banden.box("bambus", (s["x"] + ux * lang * e, s["y"] + uy * lang * e), (ux, uy), 1.0, 1.0, 0.0, (4.2 + wurf.random() * 1.6) * M / HOCH, fase=0.3)
        else:
            for e in (-0.5, 0.5):
                banden.box("rinde", (mitte[0] + ux * lang * e * 0.94, mitte[1] + uy * lang * e * 0.94), (ux, uy), 0.9, 0.9, 0.0, 0.8)
            for z0 in (0.25, 0.55):
                banden.box("holz", mitte, (ux, uy), lang, 0.45, z0, z0 + 0.2)
    elif art == "block":
        banden.box("beton", mitte, (ux, uy), lang - 0.4, 4.6, 0.0, 0.3, fase=0.2)
        banden.box("beton", mitte, (ux, uy), lang - 0.6, 3.0, 0.3, 0.8, fase=0.5)
        if nr % 3 == 0:
            banden.box("gelb", mitte, (ux, uy), 2.2, 3.2, 0.34, 0.74, fase=0.45)
    elif art in ("planke", "kette"):
        for e in (-0.5, 0.5):
            pm = (mitte[0] + ux * lang * e * 0.94, mitte[1] + uy * lang * e * 0.94)
            banden.box("stahl", pm, (ux, uy), 0.7, 0.9, 0.0, 0.72)
        if art == "planke":
            banden.box("stahl", mitte, (ux, uy), lang, 0.5, 0.42, 0.7, quer=0.6)
            banden.box("stahl", mitte, (ux, uy), lang, 0.9, 0.5, 0.62, quer=0.75)
            banden.box("reflektor", mitte, (ux, uy), 0.9, 0.25, 0.5, 0.62, quer=1.25)
        else:
            banden.box("dunkelstahl", mitte, (ux, uy), lang, 0.3, 0.5, 0.56)
    elif art == "sockel":
        banden.box("beton", mitte, (ux, uy), lang, 3.4, 0.0, 0.3, fase=0.15)
    elif art == "bretter":
        banden.box("holz", mitte, (ux, uy), lang - 0.3, 0.6, 0.05, 1.5)
        banden.box("holz", mitte, (ux, uy), 0.9, 0.9, 0.0, 1.6)
    elif art == "ziegel":
        banden.box("ziegel", mitte, (ux, uy), lang, 2.2, 0.0, 1.4)
        banden.box("beton", mitte, (ux, uy), lang, 2.8, 1.4, 1.5)
    elif art == "bauzaun":
        banden.box("stahl", mitte, (ux, uy), lang - 0.6, 0.25, 0.25, 1.7)
        banden.box("beton", mitte, (ux, uy), 3.0, 1.6, 0.0, 0.14)
    elif art == "schneewall":
        banden.box("schnee", mitte, (ux, uy), lang + 1.5, 6.0, 0.0, 0.5, fase=0.45)
        banden.box("schnee", mitte, (ux, uy), lang + 0.5, 3.4, 0.5, 0.95, fase=0.7)
    elif art == "pfaehle":
        for e in (-0.35, 0.0, 0.35):
            banden.box("holz", (mitte[0] + ux * lang * e, mitte[1] + uy * lang * e), (ux, uy), 0.9, 0.9, 0.0, 0.9)
        banden.box("schnee", mitte, (ux, uy), lang, 1.6, 0.0, 0.12, fase=0.6)
    elif art == "windzaun":
        for e in (-0.5, 0.5):
            banden.box("holz", (mitte[0] + ux * lang * e * 0.94, mitte[1] + uy * lang * e * 0.94), (ux, uy), 0.7, 0.7, 0.0, 1.5)
        for z0 in (0.3, 0.7, 1.1):
            banden.box("holz", mitte, (ux, uy), lang, 0.3, z0, z0 + 0.22)
    elif art == "rohr":
        banden.box("stahl", mitte, (ux, uy), lang - 0.2, 1.6, 0.2, 0.5, fase=0.4)
        if EIS:
            banden.box("schnee", mitte, (ux, uy), lang - 0.6, 1.0, 0.5, 0.56, fase=0.5)
    elif art in ("schwellen", "bruchstein", "wellblech", "reifen"):
        # The desert's fences, in the sizes `bandenbild` paints them: sleepers stood on end, rubble stone, sheets of
        # corrugated iron on posts, tyres bolted in two layers.
        wurf = random.Random(nr * 131 + int(s["x"]) * 7 + int(s["y"]))
        schritt = {"schwellen": 2.85, "bruchstein": 3.6, "wellblech": 6.0, "reifen": 2.9}[art]
        for i in range(max(1, round(lang / schritt))):
            teil = lang / max(1, round(lang / schritt))
            pm = (s["x"] + ux * teil * (i + 0.5), s["y"] + uy * teil * (i + 0.5))
            if art == "schwellen":
                banden.box("bahnschwelle", pm, (ux, uy), teil - 0.25, 2.2, 0.0, (3.3 + (wurf.random() - 0.5) * 0.9) * M / HOCH, fase=0.08)
            elif art == "bruchstein":
                banden.box("bruchstein", pm, (ux, uy), teil - 0.1, 3.2, 0.0, (2.0 + wurf.random() * 0.5) * M / HOCH, fase=0.25)
                banden.box("bruchstein", (pm[0] + ux * (wurf.random() - 0.5), pm[1] + uy * (wurf.random() - 0.5)), (ux, uy), teil * 0.6, 2.2, 0.4, (2.7 + wurf.random() * 0.4) * M / HOCH, fase=0.4)
            elif art == "wellblech":
                banden.box(f"blech{wurf.randrange(4)}", pm, (ux, uy), teil - 0.1, 0.4, 0.04, (5.9 + wurf.random() * 0.9) * M / HOCH)
                banden.box("bahnschwelle", (pm[0] - ux * teil / 2, pm[1] - uy * teil / 2), (ux, uy), 0.7, 0.9, 0.0, 6.9 * M / HOCH)
            else:
                for lage in (0, 1):
                    reifen(banden.bm.setdefault(("reifenrot", "reifenweiss")[(i + lage + nr) % 2], bmesh.new()), pm, (lage * 1.25 + 0.62) * M / HOCH)
    elif art == "maschendraht":
        for e in (-0.5, 0.5):
            banden.box("stahl", (mitte[0] + ux * lang * e * 0.96, mitte[1] + uy * lang * e * 0.96), (ux, uy), 0.5, 0.5, 0.0, 1.5)
        for z0 in (0.25, 0.55, 0.85, 1.15, 1.4):
            banden.box("stahl", mitte, (ux, uy), lang, 0.12, z0, z0 + 0.03)
    elif art == "poller":
        banden.box("gelb", mitte, (ux, uy), 0.9, 0.9, 0.0, 0.7)
    else:
        banden.box("beton", mitte, (ux, uy), lang, 3.0, 0.0, 0.5)
banden.fertig("banden")


# Buildings: a body, a parapet round a gravel roof, lit windows on the face towards the viewer.
def haus(k, b, mat, dach="dach"):
    x, y, w, d = b["x"], b["y"], b["w"], b["d"]
    hoch = b["h"] * M / HOCH
    k.box(mat, (x, y), (1, 0), w, d, 0.0, hoch)
    k.box(dach, (x, y), (1, 0), w - 3, d - 3, hoch, hoch + 0.02)
    k.box("beton", (x, y + d / 2 - 0.4), (1, 0), w + 0.5, 1.2, hoch + 0.45, hoch + 0.52)
    for sx, sy, lw, ld in ((0, -d / 2 + 0.8, w, 1.6), (0, d / 2 - 0.8, w, 1.6), (-w / 2 + 0.8, 0, 1.6, d), (w / 2 - 0.8, 0, 1.6, d)):
        k.box(mat, (x + sx, y + sy), (1, 0), lw, ld, hoch, hoch + 0.45)
    z = random.Random(b["seed"])
    for _ in range(z.randint(2, 5)):
        k.box(z.choice(("stahl", "beton", "dunkelstahl")), (x + z.uniform(-0.32, 0.32) * w, y + z.uniform(-0.28, 0.28) * d), (1, 0), z.uniform(3, 9), z.uniform(3, 6), hoch, hoch + z.uniform(0.4, 1.2))
    if z.random() < 0.5:
        # A run of pipe across the roof.
        k.box("stahl", (x, y + z.uniform(-0.2, 0.2) * d), (1, 0), w * 0.7, 0.8, hoch + 0.15, hoch + 0.3)
    cols = max(2, int((w - 10) / 8))
    rows = max(2, int((b["h"] - 10) / 9))
    vorn = y + d / 2
    unten = 2.5 if b["stil"] % 3 == 0 and w > 44 else 0.0
    for row in range(rows):
        fz = unten + (row + 0.5) * (hoch - unten) / rows
        # A ledge under each row of windows, and the windows set into frames.
        k.box("beton", (x, vorn + 0.25), (1, 0), w + 0.6, 0.6, fz - 0.78, fz - 0.68)
        for c in range(cols):
            wahl = z.random()
            fx = x - w / 2 + 5 + (c + 0.5) * (w - 10) / cols
            art = "glas" if wahl < 0.55 else "fenster2" if wahl < 0.7 else "fenster" if wahl < 0.86 else "fenster3" if wahl < 0.93 else "fensterkalt"
            k.box("dunkelstahl", (fx, vorn + 0.12), (1, 0), 4.0, 0.3, fz - 0.62, fz + 0.62)
            k.box(art, (fx - 0.9, vorn + 0.2), (1, 0), 1.5, 0.3, fz - 0.52, fz + 0.52)
            k.box(art, (fx + 0.9, vorn + 0.2), (1, 0), 1.5, 0.3, fz - 0.52, fz + 0.52)
    if unten:
        breit = w * 0.66
        k.box("dunkelstahl", (x, vorn + 0.12), (1, 0), breit + 1.2, 0.3, 0.25, 2.15)
        scheiben = max(2, int(breit / 9))
        for c in range(scheiben):
            k.box("laden", (x - breit / 2 + (c + 0.5) * breit / scheiben, vorn + 0.2), (1, 0), breit / scheiben - 0.9, 0.3, 0.4, 2.0)
        # An awning box over the shop front.
        k.box("wand", (x, vorn + 1.6), (1, 0), breit + 3, 3.0, 2.25, 2.4)
    elif b["seed"] % 2 == 0:
        # A cold neon strip under the eaves: the one light on the street that is not sodium.
        k.box("neon", (x + z.uniform(-0.15, 0.15) * w, vorn + 0.5), (1, 0), w * 0.45, 0.5, 2.7, 3.0)


def im_vieleck(x, y, p):
    drin = False
    for i in range(len(p)):
        a, b = p[i], p[i - 1]
        if (a["y"] > y) != (b["y"] > y) and x < (b["x"] - a["x"]) * (y - a["y"]) / (b["y"] - a["y"]) + a["x"]:
            drin = not drin
    return drin


haeuser = Kiste()
DACH = []
for i, b in enumerate(kurs["bauten"]):
    haus(haeuser, b, "wand" if i % 2 else "wand2")
if bahn.get("abkuerzung", {}).get("haus") and not DSCHUNGEL:  # the jungle's passage runs under trees (below)
    a = bahn["abkuerzung"]
    xs, ys = [p["x"] for p in a["haus"]], [p["y"] for p in a["haus"]]
    # The block a passage runs through, as `stadthaus` in abkuerzung.ts draws it: wall and roof stand together on
    # the footprint, so the roof keeps off the lane behind it, and only the southern gate shows. Built on the whole
    # footprint, its roof reached 40 units over the lane to the north (Stefan, 6 December 2026).
    steig = min(26, (max(ys) - min(ys)) * 0.4)
    korridor = bahn["links"] + bahn["rechts"][::-1]
    links, rechts, oben, unten = min(xs), max(xs), min(ys), max(ys)
    # Its south-west corner stood on the bend's road, so it moves east until that corner is clear, and its roof
    # reaches north until it ends at the road (Stefan, 6 December 2026).
    while im_vieleck(links - 2, unten, korridor) and links < max(xs):
        links, rechts = links + 1, rechts + 1
    while not im_vieleck(links + 1, oben - 1, korridor) and oben > min(ys) - 60:
        oben -= 1
    tief = unten - oben
    if EIS:
        # The ice world's hall, as `durchfahrtbild` draws it: a red plank wall along the south edge, a snowy gable
        # roof over the rest of the footprint.
        wand = min(13, tief * 0.4)
        hoehe = wand * M / HOCH
        haeuser.box("planken", ((links + rechts) / 2, oben + tief / 2), (1, 0), rechts - links, tief - wand, 0.0, hoehe)
        haeuser.box("schnee", ((links + rechts) / 2, oben + tief / 2), (1, 0), rechts - links + 1, tief - wand + 1, hoehe, hoehe + 2.2, fase=0.95)
        steig = wand
    else:
        haus(haeuser, {"x": (links + rechts) / 2, "y": oben + steig + (tief - steig) / 2, "w": rechts - links, "d": tief - steig, "h": steig, "stil": 1, "seed": 4127}, "hauswand", "hausdach")
    vorn = a["von"] if a["von"]["y"] > a["bis"]["y"] else a["bis"]
    tor = (max(links + 3, vorn["x"] - a["breite"] / 2 - 2), min(rechts - 3, vorn["x"] + a["breite"] / 2 + 2))
    haeuser.box("tor", ((tor[0] + tor[1]) / 2, unten + 0.4), (1, 0), tor[1] - tor[0], 0.8, 0.0, steig * 0.8 * M / HOCH)
    # What the house covers on screen, roof included: ice drifting down a river under it hides there (`treibeis.ts`).
    DACH.append([links, round(oben - steig - 10), rechts, unten])
    print("durchfahrthaus", links, rechts, oben, unten)
haeuser.fertig("haeuser")

# Street lamps: a post with an arm and a lantern, and the light itself.
lampen = Kiste()
# LAMPE_AUS=<n>: that lamp is dark, for the picture the game lets it flicker with (`leben.py lampe`).
LAMPE_AUS = int(os.environ.get("LAMPE_AUS", -1))
for i, p in enumerate(kurs["lampen"]):
    x, y = p["x"], p["y"]
    lampen.box("dunkelstahl", (x, y), (1, 0), 1.0, 1.0, 0.0, 4.7)
    lampen.box("dunkelstahl", (x, y), (1, 0), 2.2, 2.2, 0.0, 0.5)
    lampen.box("dunkelstahl", (x, y), (1, 0), 3.4, 2.8, 4.7, 4.84)
    lampen.box("dunkelstahl" if i == LAMPE_AUS else "birne", (x, y), (1, 0), 2.4, 2.0, 4.42, 4.7)
    if i == LAMPE_AUS:
        continue
    licht = bpy.data.lights.new(f"lampe{i}", "POINT")
    licht.color = (1.0, 0.55, 0.19)
    licht.energy = 3400
    licht.shadow_soft_size = 0.3
    o = bpy.data.objects.new(f"lampe{i}", licht)
    o.location = P(x, y, 4.25)
    col.objects.link(o)
lampen.fertig("laternen")



# ---------- the game's own models ----------
netze = {}
VORN = []  # what can stand in front of the car: cut out of the picture again as its own layer
BOEGEN = {"wurzelbogen"}  # what the car drives under
WIND = []  # the windsocks' poles: where each stands and how large its model is


def modell(m, stoffe, vorn=False):
    name = m["mesh"]
    if name not in MODELLE:
        print("kein Modell:", name)
        return
    if (name, id(stoffe)) not in netze:
        # A windsock leaves its cloth to the game, which lets it sway (`windsack.ts`): the picture holds the pole.
        mast = (lambda r, g, b: not spielmesh.tuch(r, g, b)) if name == "windSock" else None
        me = netze[name, id(stoffe)] = spielmesh.netz(MODELLE, name, teil=mast)
        for stoff_ in stoffe:
            me.materials.append(stoff_)
    if name == "windSock":
        WIND.append([round(m["x"], 1), round(m["y"], 1), round(m["size"], 2)])
    o = bpy.data.objects.new(name, netze[name, id(stoffe)])
    o.location = P(m["x"], m["y"])
    o.rotation_euler = (0, 0, m.get("angle") or 0)
    o.scale = (m["size"] * M,) * 3
    col.objects.link(o)
    if vorn:
        VORN.append((o, m))
    return o


SPIEL = spielmesh.stoffe()
BODENSTOFFE = spielmesh.stoffe()
# In the ice world snow lies on every model, and its floes and banks of ice are ice.
EISBLOECKE = SPIEL
if EIS:
    for stoff_ in SPIEL:
        schneedecke(stoff_, 0.6)
    EISBLOECKE = [schneedecke(eis_stoff(f"scholle{i}"), 1.08) for i in range(len(SPIEL))]
if WUESTE:  # dust on whatever faces the sky
    for stoff_ in SPIEL:
        schneedecke(stoff_, 0.8, SAND, 0.3)
STOFFE = lambda mesh: EISBLOECKE if mesh in ("iceFloe", "iceBank") else SPIEL
if WUESTE:
    # A desert yard's floor is the game's own model (`yardFloor` in comic-renderer.ts): its road, parking bay, slabs,
    # dirt track and pit lie a little over the sand, which is flat there; its base of plain sand stays out. Its
    # asphalt takes the road's material, the rest keeps the model's colours, without dust.
    grau, grund_ = {(0x49, 0x42, 0x63), (0x56, 0x55, 0x63), (0x76, 0x70, 0x78)}, {(0xF5, 0xB9, 0x87), (0xE6, 0xA5, 0x6C), (0xD6, 0x95, 0x64), (0xD8, 0x9C, 0x69), (0xF0, 0xB3, 0x7D), (0xCF, 0x90, 0x63), (0xE5, 0xAB, 0x74)}
    # An unpaved yard's own track is the dirt road that leads to it.
    piste_ = set() if BEFESTIGT else {(0xCE, 0x93, 0x67), (0xEC, 0xB8, 0x85), (0xF1, 0xC4, 0x8E), (0xD9, 0xA2, 0x76)}
    # The shoulder under a paved yard's road is swept gravel on the sand, as along the road that leads there.
    rand_ = {(0xDB, 0x95, 0x6C), (0xB3, 0x82, 0x6D)}
    # Loading Yard's dock block (navy with pale blue bars) is where the game's ditch lies: drawn as a block, painted
    # it read as a plate to land on (Stefan, 7 December 2026: what is the obstacle, it should be a pit). It stays out;
    # the pit below takes its place.
    dock_, balken_ = {(0x37, 0x31, 0x48)}, {(0xA7, 0xC7, 0xD0)}
    for teil_, stoffe_, kies_ in (
        (lambda r, g, b: (r, g, b) in grau, [MAT["trockenasphalt"]] * 6, 0),
        (lambda r, g, b: (r, g, b) in piste_, [MAT["piste"]] * 6, 0),
        (lambda r, g, b: (r, g, b) in rand_, [MAT[BODEN]] * 6, 0.55),
        (lambda r, g, b: (r, g, b) not in grau | grund_ | piste_ | rand_ | dock_ | balken_, BODENSTOFFE, 0),
    ):
        me = spielmesh.netz(MODELLE, kurs["course"]["ground"] + str(h), teil=teil_)
        if kies_ == "dock":
            for f in me.polygons:
                f.material_index = 0 if f.normal.z > 0.6 else 1
        elif kies_:
            me.color_attributes.new(name="kies", type="FLOAT_COLOR", domain="POINT").data.foreach_set("color", [kies_] * 4 * len(me.vertices))
        for stoff_ in stoffe_:
            me.materials.append(stoff_)
        o = bpy.data.objects.new("hofboden", me)
        o.location, o.scale = P(0, 0), (6 * M,) * 3
        col.objects.link(o)
if WUESTE and "ramp" in kurs["course"] and kurs["course"]["ground"] == "groundDock":
    # The trestle the jump ramp is hinged on: in the floor model only a wall facing west, which the camera does not
    # see, so the ramp's high end stood on nothing. A steel block as high as the lip, its top and south face in
    # yellow and black hazard stripes.
    ra, yb, bock = kurs["course"]["ramp"], h * 0.6, Kiste()
    oben = (ra["rise"] / 0.74 + 1.38) * M
    for i in range(7):
        y0 = yb - ra["lane"] + i * ra["lane"] * 2 / 7
        bock.box("gelb" if i % 2 == 0 else "dunkelstahl", (ra["lip"] - 2.5, y0 + ra["lane"] / 7), (1, 0), 5, ra["lane"] * 2 / 7, 0.0, oben)
    bock.fertig("schanzenbock")
    # The ditch the ramp jumps (`ramp.lip` to `ramp.far`, `ramp.ditch` either side of the middle line, `verladung.ts`)
    # is a pit in the road. Seen from the south by an orthographic camera a pit shows only its north wall above its
    # floor, so it is laid on the road as it shows: the sunlit north wall from the rim down `tief` units up the screen,
    # below it the oily floor, shaded along the west wall; hazard stripes round the rim, a ladder down the north wall.
    tief, x0, x1 = 12, ra["lip"], ra["far"]
    y0, y1 = yb - ra["ditch"], yb + ra["ditch"]
    grube = Kiste()
    grube.box("grubenwand", ((x0 + x1) / 2, y0 + tief / 2), (1, 0), x1 - x0, tief, 0.0, 0.03)
    grube.box("grubenboden", ((x0 + x1) / 2, (y0 + tief + y1) / 2), (1, 0), x1 - x0, y1 - y0 - tief, 0.0, 0.03)
    grube.box("grube", (x0 + 4, (y0 + tief + y1) / 2), (1, 0), 8, y1 - y0 - tief, 0.0, 0.035)
    for i, x in enumerate(range(int(x0), int(x1), 3)):
        for y in (y0 - 0.9, y1 + 0.9):
            grube.box("gelb" if i % 2 == 0 else "dunkelstahl", (x + 1.5, y), (1, 0), 3, 1.8, 0.0, 0.06)
    for i, y in enumerate(range(int(y0), int(y1), 3)):
        for x in (x0 - 0.9, x1 + 0.9):
            grube.box("gelb" if i % 2 == 0 else "dunkelstahl", (x, y + 1.5), (1, 0), 1.8, 3, 0.0, 0.06)
    lx = x1 - 7
    for seite in (-1.6, 1.6):
        grube.box("stahl", (lx + seite, y0 + tief / 2), (0, 1), tief, 0.6, 0.03, 0.05)
    for k in range(1, 5):
        grube.box("stahl", (lx, y0 + k * tief / 5), (1, 0), 3.8, 0.5, 0.03, 0.05)
    grube.fertig("verladegrube")
for m in kurs.get("kulisse", []):
    # The bus that holds the loading yard's deck up moves, so it is a sprite (`figuren.py wueste`).
    if not (WUESTE and m["mesh"] == "bus" and "ramp" in kurs["course"]):
        modell(m, STOFFE(m["mesh"]), vorn=True)
# The land outside the course, as the game places it (`requisitenbild`): its models in the two headings it draws them
# at, and on the ice the pressure ridges along the north (`eisWelt`).
for q in kurs.get("requisiten", []):
    modell({"mesh": q["mesh"], "x": q["x"], "y": q["y"], "size": 8.5 * q["groesse"], "angle": (-0.26, 0.81)[q["seite"]]}, STOFFE(q["mesh"]))
land = Kiste()


def saeule(bm, x, y, radius, z0, z1, ecken=8, kuppe=0.5):
    """An upright round post in world units on the ground, heights in metres, rounded off at its top."""
    ringe = [[bm.verts.new(P(x, y) + Vector((math.cos(a) * radius * M * s, math.sin(a) * radius * M * s, z))) for a in (i / ecken * 2 * math.pi for i in range(ecken))]
             for z, s in ((z0, 1.0), (z1 - radius * M * kuppe, 1.0), (z1, 0.45))]
    for unten, oben in zip(ringe, ringe[1:]):
        for i in range(ecken):
            bm.faces.new((unten[i], unten[(i + 1) % ecken], oben[(i + 1) % ecken], oben[i]))
    bm.faces.new(ringe[-1])


def tafelberg(bm, d):
    """A table mountain as `tafelberg` in wuestenfels.ts draws it: its foot ring on the ground, its plateau four
    fifths as wide and `hoch` up the screen, with a skirt of scree and its faces broken by noise."""
    from mathutils import noise
    z0, hoch = d["sockel"] * M / HOCH, d["hoch"] * M / HOCH
    ringe = []
    for weit, z in ((1.16, 0.0), (1.0, 0.16), (0.93, 0.55), (0.86, 0.8), (0.8, 1.0)):
        ring = []
        for k in range(len(d["form"]) * 3):
            a, b = d["form"][k // 3], d["form"][(k // 3 + 1) % len(d["form"])]
            f = (k % 3) / 3
            winkel = a["a"] + ((b["a"] - a["a"]) % (2 * math.pi)) * f
            weite = d["r"] * (a["d"] + (b["d"] - a["d"]) * f) * weit
            v = P(d["x"] + math.cos(winkel) * weite, d["y"] + math.sin(winkel) * weite * 0.46, z0 + hoch * z)
            if 0.0 < z < 1.0 or (z == 0.0 and not z0):
                v += noise.noise_vector(v * 0.45) * (0.05 * d["r"] * M) * Vector((1, 1, 0.4))
            ring.append(bm.verts.new(v))
        ringe.append(ring)
    for unten, oben in zip(ringe, ringe[1:]):
        for i in range(len(unten)):
            bm.faces.new((unten[i], unten[(i + 1) % len(unten)], oben[(i + 1) % len(unten)], oben[i]))
    bm.faces.new(ringe[-1])


# The desert's own land (`wuestenWelt`): table mountains, cacti and agaves, raked bunkers, distance boards and the
# driving range's cars stood on their noses, each where the game draws it.
WRACKLACK = [spielmesh.stoffe(f) for f in ((0.5, 0.1, 0.07), (0.1, 0.3, 0.35), (0.6, 0.45, 0.12), (0.45, 0.45, 0.42), (0.2, 0.25, 0.4))] if WUESTE else []
gruen, fels = {"kaktus": bmesh.new(), "agave": bmesh.new()}, bmesh.new()
for d in kurs.get("wuestenland", []):
    x, y = d["x"], d["y"]
    if d["art"] == "tafelberg":
        tafelberg(fels, d)
    elif d["art"] == "kaktus":
        hoch = d["mass"] * M / HOCH
        saeule(gruen["kaktus"], x, y, 2.3, 0.0, hoch)
        for arm in d["arme"]:
            seite, ab = math.copysign(4.4, arm), abs(arm) * hoch
            land.box("kaktus", (x + seite / 2, y), (1, 0), abs(seite), 2.6, ab - 0.16, ab + 0.16, fase=0.3)
            saeule(gruen["kaktus"], x + seite, y, 1.6, ab - 0.16, ab + 0.34 * hoch)
    elif d["art"] == "agave":
        for i in range(d["blaetter"] * 2):
            a, lang = d["dreh"] + i / d["blaetter"] * 2 * math.pi + (i >= d["blaetter"]) * 0.4, d["mass"] * M * (1.0 if i < d["blaetter"] else 0.6)
            aus, quer = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            steil = 0.45 if i < d["blaetter"] else 1.3
            gruen["agave"].faces.new([gruen["agave"].verts.new(P(x, y) + v) for v in (quer * lang * 0.2, aus * lang * 0.5 + Vector((0, 0, lang * steil * 0.3)) + quer * lang * 0.17, aus * lang + Vector((0, 0, lang * steil)), aus * lang * 0.5 + Vector((0, 0, lang * steil * 0.3)) - quer * lang * 0.17, -quer * lang * 0.2)])
    elif d["art"] == "bunker":
        FAHRFLAECHEN.append(d["punkte"])
        o = flaeche("bunker", d["punkte"], 0.012, "harke")
        # Its furrows run along its own x axis: turn the object and its points back, so they lie where they were.
        dreh = d["dreh"] / STAUCH
        mitte = P(x, y)
        for v in o.data.vertices:
            q = v.co - mitte
            v.co = Vector((q.x * math.cos(dreh) + q.y * math.sin(dreh), -q.x * math.sin(dreh) + q.y * math.cos(dreh), q.z))
        o.location, o.rotation_euler = mitte, (0, 0, dreh)
    elif d["art"] == "tafel":
        for e in (-5.4, 5.4):
            land.box("bahnschwelle", (x + e, y), (1, 0), 1.5, 1.0, 0.0, 9 * M / HOCH)
        land.box("tafel", (x, y + 0.4), (1, 0), 16.2, 0.5, 8.4 * M / HOCH, 16.6 * M / HOCH)
        schrift = bpy.data.curves.new("tafel", "FONT")
        schrift.body, schrift.size, schrift.align_x, schrift.align_y = d["text"], 1.35, "CENTER", "CENTER"
        so = bpy.data.objects.new("tafel", schrift)
        so.location, so.rotation_euler = P(x, y + 0.8, 12.5 * M / HOCH), (math.pi / 2, 0, 0)
        schrift.materials.append(MAT["schrift"])
        col.objects.link(so)
    elif d["art"] == "wrack":
        from mathutils import Matrix
        o = modell({"mesh": "car", "x": x, "y": y, "size": 7.3}, WRACKLACK[d["lack"]])
        o.matrix_world = Matrix.Translation(P(x, y, 1.45)) @ Matrix.Rotation(d["neigung"], 4, "Y") @ Matrix.Rotation(-math.pi / 2, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "Y")
for name, bm in gruen.items():
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    objekt(name, bm, name)
bmesh.ops.recalc_face_normals(fels, faces=fels.faces)
objekt("tafelberge", fels, "fels")
for g in kurs.get("grate", []):
    land.box("meereis", (g["x"], g["y"]), (1, 0), g["w"], g["h"], 0.0, 1.4, fase=0.55)
def im_rechteck(vieleck, x0, x1, y0, y1):
    """The part of a polygon inside an upright rectangle (Sutherland-Hodgman)."""
    for achse, grenze, vz in (("x", x0, 1), ("x", x1, -1), ("y", y0, 1), ("y", y1, -1)):
        aus = []
        for i, b in enumerate(vieleck):
            a = vieleck[i - 1]
            da, db = (a[achse] - grenze) * vz, (b[achse] - grenze) * vz
            if (da >= 0) != (db >= 0):
                f = da / (da - db)
                aus.append({"x": a["x"] + (b["x"] - a["x"]) * f, "y": a["y"] + (b["y"] - a["y"]) * f})
            if db >= 0:
                aus.append(b)
        vieleck = aus
    return vieleck


# The jungle's trees, where the game plants them (`dschungelWelt`): a trunk and a crown of lobes, as wide as the
# game draws it. The crown stands low, so that it rises up the screen by about a third of its radius and a tree
# south of the road leaves the road free. The game plants none past its own rectangle; the picture reaches further,
# and there the forest goes on, clear of the roads and the water by the game's own rule (`baumFrei`).
baeume = list(kurs.get("baeume", []))
if DSCHUNGEL and bahn.get("abkuerzung", {}).get("haus"):
    # The few trees a passage runs under, where `baumgruppe` in abkuerzung.ts sets them over its footprint.
    xs, ys = [p["x"] for p in bahn["abkuerzung"]["haus"]], [p["y"] for p in bahn["abkuerzung"]["haus"]]
    rad = (max(ys) - min(ys)) * 0.5
    n = math.ceil((max(xs) - min(xs)) / rad)
    baeume += [{"x": min(xs) + (max(xs) - min(xs)) * (i + 0.5) / n, "y": (min(ys) + max(ys)) / 2 + (-1.5 if i % 2 else 1.5), "r": rad * (0.92 if i % 2 else 1), "farb": i % 3, "seed": 911 + i * 7} for i in range(n)]
if DSCHUNGEL:
    wurf = random.Random(kurs["id"])
    hw, kr = kurs["hofweg"], kurs["rect"]
    linie = (kurs.get("einfahrt") or [])[:1] + bahn["punkte"][:-2] + hw["punkte"] + [{"x": voll["x"] + voll["w"] + RAND, "y": hw["punkte"][-1]["y"]}]

    def zur_strasse(x, y):
        nah = 1e9
        for p, q in zip(linie, linie[1:]):
            dx, dy = q["x"] - p["x"], q["y"] - p["y"]
            t = max(0.0, min(1.0, ((x - p["x"]) * dx + (y - p["y"]) * dy) / (dx * dx + dy * dy or 1)))
            nah = min(nah, math.hypot(x - p["x"] - t * dx, y - p["y"] - t * dy))
        return nah

    ufer = kurs["lauf"]["ufer"] if kurs.get("lauf") else []
    for _ in range(int((voll["w"] + 2 * RAND) * (voll["h"] + 2 * RAND) / 1100)):
        rad = 16 + wurf.random() * 26
        x, y = voll["x"] - RAND + wurf.random() * (voll["w"] + 2 * RAND), voll["y"] - RAND + wurf.random() * (voll["h"] + 2 * RAND)
        if kr["x"] < x + rad and x - rad < kr["x"] + kr["w"] and kr["y"] < y + rad and y - rad < kr["y"] + kr["h"]:
            continue
        if zur_strasse(x, y) < rad + bahn["breite"] * 0.54 or (ufer and im_vieleck(x, y, ufer)):
            continue
        if all(math.hypot(o["x"] - x, o["y"] - y) > (o["r"] + rad) * 0.62 for o in baeume):
            baeume.append({"x": x, "y": y, "r": rad, "farb": wurf.randrange(3), "seed": wurf.randrange(10 ** 9)})
if len(args) > 4:  # a window: only the trees that reach it or throw their shadow into it
    baeume = [b for b in baeume if r["x"] - 130 < b["x"] < r["x"] + r["w"] + 60 and r["y"] - 130 < b["y"] < r["y"] + r["h"] + 90]
# A crown's lobes are one icosphere, copied and bent with numpy: built point by point, a whole map's forest took
# minutes.
_kugel = bmesh.new()
bmesh.ops.create_icosphere(_kugel, subdivisions=3, radius=1.0)
KUGEL = np.array([v.co[:] for v in _kugel.verts])
KUGEL_FLAECHEN = np.array([[v.index for v in f.verts] for f in _kugel.faces])
_kugel.free()
staemme, kronen = bmesh.new(), [([], []) for _ in range(3)]
for b in baeume:
    wurf = random.Random(b["seed"])
    rad = b["r"]
    mitte_z = 0.48 * rad * M
    saeule(staemme, b["x"], b["y"], rad * 0.075, 0.0, mitte_z, 8, 0.0)
    punkte, flaechen = kronen[b["farb"]]
    lappen = [(0.0, 0.0, 0.62, 1.25)] + [((i + wurf.random() * 0.6) / 7 * 2 * math.pi, 0.4 + wurf.random() * 0.16, 0.44 + wurf.random() * 0.1, 0.8 + wurf.random() * 0.35) for i in range(7)]
    fuss = np.array(P(b["x"], b["y"])[:])
    for a, d, gross, hoch_ in lappen:
        ort_ = fuss + (math.cos(a) * d * rad * M, math.sin(a) * d * rad * M, mitte_z * hoch_)
        v = KUGEL * gross * rad * M
        # Lumps, so that no lobe is a ball: each point moves along its own direction by a few noisy steps.
        k = 1 + 0.16 * np.sin(v[:, 0] * 9.1 / (rad * M) + a * 3) * np.sin(v[:, 1] * 7.3 / (rad * M) + d * 11) + 0.1 * np.sin(v[:, 2] * 15.7 / (rad * M) + a)
        flaechen.append(KUGEL_FLAECHEN + sum(len(q) for q in punkte))
        punkte.append(v * k[:, None] * (1, 1, 0.62) + ort_)
if baeume:
    bmesh.ops.recalc_face_normals(staemme, faces=staemme.faces)
    objekt("staemme", staemme, "rinde")
    for i, (punkte, flaechen) in enumerate(kronen):
        if not punkte:
            continue
        me = bpy.data.meshes.new(f"kronen{i}")
        me.from_pydata(np.concatenate(punkte).tolist(), [], np.concatenate(flaechen).tolist())
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
        me.materials.append(MAT[f"laub{i}"])
        col.objects.link(bpy.data.objects.new(f"kronen{i}", me))
if kurs.get("lauf"):
    flaeche("fluss", kurs["lauf"]["ufer"], 0.006, "flusswasser" if DSCHUNGEL else "wasser")
    # Its first crossing is the road itself, which lies over the water. The others are plank decks, as wide as the
    # water under them (`flussbild.ts` clips them the same way), crossed from west to east: planks laid across that
    # way with a gap between them, each as long as the water under it is wide and a little onto the banks, only where
    # the water fills the deck from edge to edge: where a river grazes a road the road goes on. One flat face read as
    # gravel, in the render and in its painting (Stefan, 7 December 2026: ground in Canopy Winch's river).
    bohlen = Kiste()
    for steg in kurs["lauf"]["bruecken"][1:]:
        xs, ys = [q["x"] for q in steg], [q["y"] for q in steg]
        deck = im_rechteck(kurs["lauf"]["ufer"], max(min(xs), voll["x"] - RAND), min(max(xs), voll["x"] + voll["w"] + RAND), min(ys), max(ys))
        if len(deck) < 3:
            continue
        dx, hoehe = [q["x"] for q in deck], max(ys) - min(ys)
        x = min(dx) + 1.0
        while x < max(dx) - 1.0:
            # Where the line across the deck at x enters and leaves it.
            quer = [a["y"] + (b["y"] - a["y"]) * (x - a["x"]) / (b["x"] - a["x"]) for a, b in zip(deck, deck[1:] + deck[:1]) if (a["x"] <= x) != (b["x"] <= x)]
            if quer and max(quer) - min(quer) > 0.8 * hoehe:
                bohlen.box("holz", (x, (min(quer) + max(quer)) / 2), (0, 1), max(quer) - min(quer) + 1.5, 2.0, 0.07, 0.17, fase=0.02)
            x += 2.6
    bohlen.fertig("steg")
# The ice world's yards are all seamless (`yardFloor` in comic-renderer.ts): the game shows the approach's land
# through them, so the land above is their floor, and their own floor models stay out.
if EIS and "ramp" in kurs.get("course", {}):
    # The pressure ridge's ramp: a wedge of ice rising east to its lip at the crack.
    ra, yb = kurs["course"]["ramp"], h * 0.6
    oben = ra["rise"] * M / HOCH
    bm = bmesh.new()
    v = [bm.verts.new(P(x, yb + sy * ra["lane"], z)) for x, z in ((ra["foot"], 0.0), (ra["lip"], 0.0), (ra["lip"], oben)) for sy in (-1, 1)]
    for q in ((0, 1, 5, 4), (2, 3, 5, 4), (0, 2, 4), (1, 3, 5), (0, 1, 3, 2)):
        bm.faces.new([v[i] for i in q])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    objekt("eisrampe", bm, "meereis")
if EIS and kurs.get("course", {}).get("ice"):
    x0, y0, x1, y1 = kurs["course"]["ice"]
    land.box("meereis", ((x0 + x1) / 2, h * 0.6 + (y0 + y1) / 2), (1, 0), x1 - x0, y1 - y0, 0.0, 0.0135)
land.fertig("land")
# Work lights, so the yard does not lie in the dark: one on each hall of its north edge, and a floodlight from the
# viewer's side that reaches the faces the picture shows. The game reads their places from the picture's notes.
LICHTER = [(p["x"], p["y"], 1.0) for p in kurs["lampen"]]
hallen = [k for k in kurs.get("kulisse", []) if k["mesh"] == "brickWorks"]
for i, (x, y, z, kraft, neigung) in enumerate([(m["x"], m["y"] + 30, 4.2, 3200, -28) for m in hallen] + [(160, h + 46, 7.5, 5200, 40)] * bool(hallen)):
    licht = bpy.data.lights.new(f"hoflicht{i}", "SPOT")
    licht.color, licht.energy, licht.shadow_soft_size = (1.0, 0.62, 0.3), kraft, 0.25
    licht.spot_size, licht.spot_blend = math.radians(125), 0.7
    o = bpy.data.objects.new(f"hoflicht{i}", licht)
    o.location = P(x, y, z)
    o.rotation_euler = (math.radians(neigung), 0, 0)
    col.objects.link(o)
    LICHTER.append((x, y + (38 if neigung < 0 else -70), 0.8))
# Parked cars along the kerbs: the game's car in dull paints, where a whole car fits beside the road.
BLECH = [(0.045, 0.07, 0.14), (0.11, 0.04, 0.07), (0.05, 0.11, 0.08), (0.15, 0.13, 0.1)]
PARKSTOFFE = [spielmesh.stoffe(f) for f in BLECH]
strasse = bahn["links"] + bahn["rechts"][::-1]
letzter = None
for p in kurs.get("parker", []):
    x, y = p["x"], p["y"]
    ecken = [(x + dx, y + dy) for dx in (-18, 0, 18) for dy in (-8, 8)]
    if any(im_vieleck(ex, ey, strasse) or (-8 < ex < 328 and -8 < ey < h + 8) for ex, ey in ecken):
        continue
    if letzter and abs(letzter[1] - y) < 1 and abs(letzter[0] - x) < 40:
        continue
    letzter = (x, y)
    modell({"mesh": "car", "x": x, "y": y, "size": 7.3, "angle": math.pi * (p["farbe"] % 2)}, PARKSTOFFE[p["farbe"]])

def rauschfeld(ny, nx, zy, zx, rng):
    """Smooth noise over a grid: random values every (zy, zx) cells, blended between."""
    klein = rng.random((ny // zy + 3, nx // zx + 3))
    ys, xs = np.arange(ny) / zy, np.arange(nx) / zx
    y0, x0 = ys.astype(int), xs.astype(int)
    fy, fx = ys - y0, xs - x0
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None, :]
    oben = klein[y0][:, x0] * (1 - fx) + klein[y0][:, x0 + 1] * fx
    unten = klein[y0 + 1][:, x0] * (1 - fx) + klein[y0 + 1][:, x0 + 1] * fx
    return oben * (1 - fy) + unten * fy


def glatt(a, radius):
    """A soft blur: a box filter three times along each axis."""
    for achse in (0, 1):
        for _ in range(3):
            c = np.cumsum(np.pad(a, [(radius + 1, radius) if i == achse else (0, 0) for i in range(2)], mode="edge"), axis=achse)
            a = (np.take(c, range(2 * radius + 1, c.shape[achse]), axis=achse) - np.take(c, range(0, c.shape[achse] - 2 * radius - 1), axis=achse)) / (2 * radius + 1)
    return a


def gelaende(name, marke, form):
    """A ground as a field of heights, a point every unit, flat where a road or the water lies. `form` gives the
    heights and what the material reads as `marke`, from how near a road or water lies (`m`), how near water
    (`nass`), smooth noise of a grain in units (`feld`) and the points' places."""
    zelle = 0.75 if len(args) > 4 else 1.0
    x0, y0 = r["x"] - 16, r["y"] - 16
    nx, ny = int((r["w"] + 32) / zelle) + 1, int((r["h"] + 32) / zelle) + 1
    gx, gy = np.meshgrid(x0 + np.arange(nx) * zelle, y0 + np.arange(ny) * zelle)

    def innen(vieleck):
        drin = np.zeros(gx.shape, bool)
        for i, a in enumerate(vieleck):
            b = vieleck[i - 1]
            if a["y"] != b["y"]:
                drin ^= ((a["y"] > gy) != (b["y"] > gy)) & (gx < (b["x"] - a["x"]) * (gy - a["y"]) / (b["y"] - a["y"]) + a["x"])
        return drin

    strasse_ = np.zeros(gx.shape, bool)
    for vieleck in FAHRFLAECHEN:
        strasse_ |= innen(vieleck)
    wasser = innen(kurs["lauf"]["ufer"]) & ~strasse_ if kurs.get("lauf") else np.zeros(gx.shape, bool)
    weit = max(2, round(3 / zelle))
    m, nass = glatt((strasse_ | wasser).astype(float), weit), glatt(wasser.astype(float), weit)
    rng = np.random.default_rng(7)
    k = lambda einheiten: max(2, round(einheiten / zelle))
    hoehe, wert = form(m, nass, lambda zy, zx: rauschfeld(ny, nx, k(zy), k(zx), rng), gx, gy)
    ecken = np.stack([gx * M, -gy * M / STAUCH, hoehe], axis=-1).reshape(-1, 3)
    i = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None, :]).ravel()
    me = bpy.data.meshes.new(name)
    me.from_pydata(ecken.tolist(), [], np.stack([i, i + 1, i + nx + 1, i + nx], axis=-1).tolist())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    farbe = me.color_attributes.new(name=marke, type="FLOAT_COLOR", domain="POINT")
    farbe.data.foreach_set("color", np.repeat(wert.ravel(), 4))
    me.materials.append(MAT[BODEN])
    col.objects.link(bpy.data.objects.new(name, me))
    print(name, nx, ny)


def schneefeld(m, nass, feld, gx, gy):
    """The ice world's snow: wind-blown drifts, banked up along the roads' edges as a plough leaves it, and a shelf
    of ice at the water, which the material reads as `ufer`."""
    duene, drift = feld(26, 48), feld(9, 14)  # long across the wind
    hoehe = (1 - m) ** 2 * (0.04 + 0.34 * duene + 0.12 * drift)
    hoehe += 0.24 * np.exp(-(((m - 0.4) / 0.17) ** 2)) * (1 - np.clip(nass * 2.5, 0, 1)) * (0.6 + 0.8 * drift)
    return np.maximum(hoehe, 0.03 * np.exp(-(((nass - 0.5) / 0.2) ** 2))), nass


def sandfeld(m, nass, feld, gx, gy):
    """The desert's sand: long low dunes, flat in the yard, where the floor model lies on it, and a low shoulder of
    swept gravel along the roads, which the material reads as `kies`."""
    duene, drift = feld(60, 95), feld(13, 21)
    hof = np.clip(np.minimum(np.minimum(gx + 40, 360 - gx), np.minimum(gy + 40, h + 40 - gy)) / 30, 0, 1)
    hoehe = (1 - m) ** 2 * (0.02 + 0.3 * duene + 0.08 * drift) + 0.035 * np.exp(-(((m - 0.45) / 0.2) ** 2)) * (0.5 + drift)
    return hoehe * (1 - hof) - 0.008 * hof, m


def waldfeld(m, nass, feld, gx, gy):
    """The jungle's floor: low humps between the roots, flat in the yard, whose floor it is, and falling to the
    water; the material reads how near a road lies as `pfad`."""
    buckel, klein = feld(34, 34), feld(8, 8)
    hof = np.clip(np.minimum(np.minimum(gx + 40, 360 - gx), np.minimum(gy + 40, h + 40 - gy)) / 30, 0, 1)
    hoehe = (1 - m) ** 2 * (0.03 + 0.26 * buckel + 0.08 * klein)
    return hoehe * (1 - hof) * (1 - np.clip(nass * 2, 0, 1)), m


if EIS:
    gelaende("schneefeld", "ufer", schneefeld)
if WUESTE:
    gelaende("sandfeld", "kies", sandfeld)


# ---------- the skatepark ----------
# The desert's skatepark elements (`skatepark.ts`), built from the game's own measures, so the stunt the game draws
# over them follows their faces (Stefan, 7 December 2026: render them and split the loop in two, so the car is
# covered where it should be). A height of h units rises 0.9 h up the screen, as the game draws it (`skatestift.ts`).
def hz(h):
    return 0.9 * h * M / HOCH


def band(bm, reihe_a, reihe_b):
    """Quads between two rows of points (x, y, h in units)."""
    for (a1, a2), (b1, b2) in zip(zip(reihe_a, reihe_a[1:]), zip(reihe_b, reihe_b[1:])):
        bm.faces.new([bm.verts.new(P(p[0], p[1], hz(p[2]))) for p in (a1, a2, b2, b1)])


def looping(e, breite):
    """A track once round a circle between two concrete pads, as `loopingBild` draws it. The pieces whose driving face
    looks away from the viewer (`loopLicht` under DECKT) are a part of their own, cut out of the picture again and laid
    over the car, which goes behind them; the rest lies in the picture."""
    u, ein = e["u"], e["ein"]
    q = {"x": -u["y"], "y": u["x"]}
    r, a0, v, w, laenge = 19, 23, 12, 10, 46
    rand = breite / 2 - 4
    boden = lambda a, c: (ein["x"] + u["x"] * a + q["x"] * c, ein["y"] + u["y"] * a + q["y"] * c)
    stellen = [(a, -v, 0.0, 1.0, 0.0) for a in range(-2, a0, 5)]
    for i in range(41):
        phi = i / 40 * 2 * math.pi
        stellen.append((a0 + r * math.sin(phi), -v + 2 * v * i / 40, r * (1 - math.cos(phi)), math.cos(phi) - math.sin(phi) * u["y"], phi))
    stellen += [(a, v, 0.0, 1.0, 0.0) for a in range(a0 + 5, laenge + 5, 5)]
    hinten, vorn_, schienen = bmesh.new(), bmesh.new(), Kiste()
    for s0, s1 in zip(stellen, stellen[1:]):
        # The track and, a little outward from the circle's middle, its underside: a band with a thickness.
        def kante(s, c, dick):
            a, cc, h, _, phi = s
            if h > 0 or dick:
                a, h = a - math.sin(phi) * dick, h + math.cos(phi) * dick - (dick if h == 0 else 0)
            return (*boden(a, cc + c), max(0.0, h))
        ziel = vorn_ if (s0[3] + s1[3]) / 2 < 0.5 else hinten
        for dick in (0.0, -1.2):
            band(ziel, [kante(s0, -w, dick), kante(s0, w, dick)], [kante(s1, -w, dick), kante(s1, w, dick)])
        for c in (-w, w):
            band(ziel, [kante(s0, c, 0.0), kante(s0, c, -1.2)], [kante(s1, c, 0.0), kante(s1, c, -1.2)])
    teile = [objekt("looping", hinten, "skatebeton")]
    if vorn_.faces:
        o = objekt("loopvorn", vorn_, "skatebeton")
        # It lies over whatever stands on the loop's ground, so its foot is the loop's southmost corner.
        fuss = max(boden(a, c)[1] for a in (-10, laenge + 12) for c in (-rand, rand))
        VORN.append((o, {"mesh": "looping", "y": fuss}))
        teile.append(o)
    for o in teile:
        bmesh_flach = o.data
        bmesh_flach.polygons.foreach_set("use_smooth", np.zeros(len(bmesh_flach.polygons), bool))
    # Concrete pads across the whole road where the track starts and where it ends.
    pads = Kiste()
    for von, bis in ((-10, a0 - r + 2), (a0 + r - 2, laenge + 12)):
        m_ = boden((von + bis) / 2, 0)
        pads.box("skatebeton", m_, (u["x"], u["y"]), bis - von, 2 * rand, 0.0, 0.12, fase=0.05)
    # Steel posts under the loop's sides, two at its front and two at its back.
    for phi in (math.pi / 2, 3 * math.pi / 2):
        for seite in (-1, 1):
            a, c = a0 + r * math.sin(phi), -v + v * phi / math.pi + seite * (w + 1.5)
            schienen.box("stahl", boden(a, c), (u["x"], u["y"]), 2.2, 2.2, 0.0, hz(r))
    pads.fertig("loopplatten")
    schienen.fertig("looppfosten")


def rampe(e, breite):
    """The corkscrew ramp of `rampeBild`: a plank deck level with the road where the car drives on, its edge that
    faces the viewer rising high above the other towards the lip, standing on its sides and its lip face. As in the
    game's drawing, height also leans it to the left (SCHRAEG in `skatestift.ts`), so its twist and its high side show
    on a leg that runs up the screen, and the stunt's car flies along its face."""
    u, ein = e["u"], e["ein"]
    q = {"x": -u["y"], "y": u["x"]}
    laenge, hoch_, halb = 34, 26, breite / 2 - 5
    hohe = 1 if q["x"] * 0.35 + q["y"] > 0 else -1
    hoehe = lambda s, t: hoch_ * s ** 1.4 * ((hohe * t + 1) / 2) + 1.5 * s
    boden = lambda s, t, h=0.0: (ein["x"] + u["x"] * s * laenge + q["x"] * t * halb - 0.35 * h, ein["y"] + u["y"] * s * laenge + q["y"] * t * halb)
    oben = lambda s, t, dz=0.0: (*boden(s, t, hoehe(s, t)), hoehe(s, t) + dz)
    deck, unter, seiten = bmesh.new(), bmesh.new(), bmesh.new()
    ss = [i / 14 for i in range(15)]
    tt = [-1 + i / 4 for i in range(9)]
    # Planks across the way with a dark seam between them, over a dark plate.
    for s0, s1 in zip(ss, ss[1:]):
        s1_ = s0 + (s1 - s0) * 0.86
        band(deck, [oben(s0, t, 0.25) for t in tt], [oben(s1_, t, 0.25) for t in tt])
    band(unter, [oben(s, -1) for s in ss], [oben(s, 1) for s in ss])
    for t in (-1, 1):
        band(seiten, [(*boden(s, t), 0.0) for s in ss], [oben(s, t) for s in ss])
    band(seiten, [(*boden(1, t), 0.0) for t in tt], [oben(1, t) for t in tt])
    objekt("rampendeck", deck, "rampenholz")
    objekt("rampenunterbau", unter, "beton")
    objekt("rampenseiten", seiten, "rampenholz")
    # Steel edges at the lip and where the car drives on, a strip along each, a hair above the deck.
    kanten, d = bmesh.new(), 1.4 / laenge
    for s0, s1 in ((0.0, d), (1.0 - d, 1.0)):
        band(kanten, [oben(s0, t, 0.35) for t in tt], [oben(s1, t, 0.35) for t in tt])
    objekt("rampenkanten", kanten, "stahl")


def steilkurve(e, bahn_):
    """The banked turn of `steilkurveBild`: the corner's outer bank, curved, a concrete face sloping down from its
    coping onto the road, raised along a curve so it reads as a bowl, with a steel coping and its back wall."""
    k, u = e["ecke"], e["u"]
    aus = e["kunst"]["aus"]
    l_ab = math.hypot(aus["x"] - k["x"], aus["y"] - k["y"])
    ab = {"x": (aus["x"] - k["x"]) / l_ab, "y": (aus["y"] - k["y"]) / l_ab}
    breite = bahn_["breite"]
    aussen = bahn_["links"] if u["x"] * ab["y"] - u["y"] * ab["x"] > 0 else bahn_["rechts"]
    nah = [p for p in aussen if math.hypot(p["x"] - k["x"], p["y"] - k["y"]) < breite * 0.8]
    pts = [(nah[0]["x"] - u["x"] * breite * 0.6, nah[0]["y"] - u["y"] * breite * 0.6), (nah[0]["x"], nah[0]["y"]), (nah[-1]["x"], nah[-1]["y"]), (nah[-1]["x"] + ab["x"] * breite * 0.6, nah[-1]["y"] + ab["y"] * breite * 0.6)]
    for _ in range(3):
        neu_ = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            neu_ += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        pts = neu_ + [pts[-1]]
    n = len(pts) - 1
    fuss = []
    for i, p in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(n, i + 1)]
        tl = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        tx, ty = (b[0] - a[0]) / tl, (b[1] - a[1]) / tl
        innen = 1 if (k["x"] - p[0]) * -ty + (k["y"] - p[1]) * tx > 0 else -1
        dicke = math.sin(math.pi * i / n) ** 0.6
        fuss.append((p[0] - ty * innen * 17 * dicke, p[1] + tx * innen * 17 * dicke, 8 * dicke))
    lagen = [i / 8 for i in range(9)]
    flaeche_ = bmesh.new()
    reihen = [[(f[0] + (p[0] - f[0]) * t, f[1] + (p[1] - f[1]) * t, f[2] * t * t) for p, f in zip(pts, fuss)] for t in lagen]
    for r0, r1 in zip(reihen, reihen[1:]):
        band(flaeche_, r0, r1)
    rueck = bmesh.new()
    band(rueck, [(p[0], p[1], f[2]) for p, f in zip(pts, fuss)], [(p[0], p[1], 0.0) for p in pts])
    objekt("steilkurve", flaeche_, "skatebeton")
    objekt("steilkurvenwand", rueck, "skatebeton")
    kante = Kiste()
    for (p0, f0), (p1, f1) in zip(zip(pts, fuss), zip(pts[1:], fuss[1:])):
        hm = hz((f0[2] + f1[2]) / 2)
        kante.box("stahl", ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), (p1[0] - p0[0], p1[1] - p0[1]), math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.3, 1.6, hm, hm + 0.12)
    kante.fertig("steilkurvenkante")


SKATEPARK = bool(WUESTE and bahn.get("skatepark"))
for e in bahn.get("skatepark") or [] if WUESTE else []:
    if e["art"] == "looping":
        looping(e, bahn["breite"])
    elif e["art"] == "rolle":
        rampe(e, bahn["breite"])
    else:
        steilkurve(e, bahn)
if DSCHUNGEL:
    gelaende("waldboden", "pfad", waldfeld)
# For looking at a style: the car at its tee, in its teal.
if os.environ.get("VORSCHAU"):
    # VORSCHAU=x,y,heading places it; anything else leaves it at the tee.
    tee = bahn["punkte"][0]
    ort_ = [float(v) for v in os.environ["VORSCHAU"].split(",")] if "," in os.environ["VORSCHAU"] else [tee["x"] + 30, tee["y"], math.pi]
    modell({"mesh": "car", "x": ort_[0], "y": ort_[1], "size": 7.3, "angle": ort_[2]}, spielmesh.stoffe((0.02, 0.5, 0.46)))

# A dim cold sky: it is what stands in the puddles away from the lamps.
welt = bpy.data.worlds.new("nacht")
try:
    welt.use_nodes = True
except Exception as e:
    print("welt:", e)
hg = welt.node_tree.nodes["Background"]
hg.inputs[0].default_value = (0.008, 0.06, 0.11, 1)
hg.inputs[1].default_value = 1.5
if EIS:
    # An overcast day: the grey sky lights everything from all sides, a veiled sun gives soft shadows.
    # Two lights to choose from while the style is open (STIL): `a` a closed grey sky, soft from all sides with a
    # faint sun; `b` a veiled low sun, with long blue shadows that bring out the snow's relief.
    stil = os.environ.get("STIL", "a")
    himmel, staerke, farbe, kraft, winkel, richtung = {
        "a": ((0.74, 0.8, 0.88, 1), 0.85, (1.0, 0.97, 0.93), 1.1, 40, (0.6, 0.4, -1.0)),
        "b": ((0.5, 0.66, 0.9, 1), 0.5, (1.0, 0.91, 0.78), 3.4, 5, (0.95, 0.45, -0.42)),
    }[stil]
    hg.inputs[0].default_value = himmel
    hg.inputs[1].default_value = staerke
    sonne = bpy.data.lights.new("sonne", "SUN")
    sonne.color, sonne.energy, sonne.angle = farbe, kraft, math.radians(winkel)
    so = bpy.data.objects.new("sonne", sonne)
    so.rotation_euler = Vector(richtung).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(so)
if NATUR:
    # Six lights to choose from while the style is open (LICHT). Each: the sky's colour and strength, the sun's
    # colour, strength and size in degrees, and the way its light travels (x east, y up the screen, z up). The
    # jungle's are the desert's with less exposure, since green growth is darker than sand, and `regen` is its
    # haze after a shower.
    himmel, staerke, farbe, kraft, winkel, richtung, BELICHTUNG = {
        "mittag": ((0.42, 0.6, 0.95, 1), 0.9, (1.0, 0.97, 0.9), 5.2, 1, (0.26, -0.2, -1.0), -1.05),
        "nachmittag": ((0.38, 0.56, 0.95, 1), 0.75, (1.0, 0.9, 0.72), 4.6, 2, (0.75, -0.38, -0.62), -0.6),
        "abend": ((0.34, 0.36, 0.8, 1), 0.7, (1.0, 0.6, 0.3), 4.4, 3, (0.93, -0.3, -0.27), -0.3),
        "morgen": ((0.55, 0.62, 0.95, 1), 0.6, (1.0, 0.8, 0.66), 3.6, 3, (-0.9, -0.32, -0.36), -0.5),
        "regen": ((0.62, 0.7, 0.86, 1), 0.75, (1.0, 0.93, 0.82), 1.8, 14, (0.7, -0.4, -0.6), -0.2),
        "daemmerung": ((0.22, 0.2, 0.55, 1), 0.6, (1.0, 0.42, 0.3), 0.35, 20, (0.97, -0.2, -0.1), 0.2),
    }[LICHT]
    if DSCHUNGEL:
        BELICHTUNG += 0.75
    hg.inputs[0].default_value = himmel
    hg.inputs[1].default_value = staerke
    sonne = bpy.data.lights.new("sonne", "SUN")
    sonne.color, sonne.energy, sonne.angle = farbe, kraft, math.radians(winkel)
    so = bpy.data.objects.new("sonne", sonne)
    so.rotation_euler = Vector(richtung).to_track_quat("-Z", "Y").to_euler()
    col.objects.link(so)
    if not TAG:
        # At dusk the yard's lamps are on: one on every shed and crane, warm.
        for m in [k for k in kurs.get("kulisse", []) if k["mesh"] in ("shed", "crane", "bus", "timberShed")]:
            licht = bpy.data.lights.new("hoflampe", "POINT")
            licht.color, licht.energy, licht.shadow_soft_size = (1.0, 0.6, 0.28), 900, 0.2
            o = bpy.data.objects.new("hoflampe", licht)
            o.location = P(m["x"], m["y"] + 16, 3.4)
            col.objects.link(o)
            LICHTER.append((m["x"], m["y"] + 16, 0.8))
scene.world = welt

# ---------- camera and render ----------
cam = bpy.data.cameras.new("kamera")
cam.type = "ORTHO"
mitte = P(r["x"] + r["w"] / 2, r["y"] + r["h"] / 2)
blick = Vector((0, math.sin(PHI), -math.cos(PHI)))
ko = bpy.data.objects.new("kamera", cam)
ko.location = mitte - blick * 300
ko.rotation_euler = (PHI, 0, 0)
cam.ortho_scale = max(r["w"], r["h"]) * M
cam.clip_end = 2000
col.objects.link(ko)
scene.camera = ko
scene.render.resolution_x = round(r["w"] * DICHTE)
scene.render.resolution_y = round(r["h"] * DICHTE)
scene.render.resolution_percentage = 100
scene.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as e:  # CPU rendering still gives the picture
    print("GPU:", e)
scene.cycles.samples = PROBEN
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.02
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.sample_clamp_indirect = 6.0
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception as e:
    print("look:", e)
# The ice world as bright as snow under a white sky: at -0.6 it came out grey beside the game's own picture.
scene.view_settings.exposure = float(os.environ.get("BELICHTUNG", -0.1 if EIS else BELICHTUNG)) if EIS or NATUR else 0.55
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"


scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)

# Glare: what is very bright spreads a little, as it does in a lens. Not by day: snow is bright all over.
bild = bpy.data.images.load(OUT)
w, hh = bild.size
px = np.array(bild.pixels[:], dtype=np.float32).reshape(hh, w, 4)
rgb = px[..., :3]
hell = np.clip(rgb.max(axis=2, keepdims=True) - 0.72, 0, 1) / 0.28 * rgb
k = 4
klein = hell[: hh // k * k, : w // k * k].reshape(hh // k, k, w // k, k, 3).mean(axis=(1, 3))
def weich(a, radius):
    for achse in (0, 1):
        for _ in range(3):
            c = np.cumsum(np.pad(a, [(radius + 1, radius) if i == achse else (0, 0) for i in range(3)], mode="edge"), axis=achse)
            a = (np.take(c, range(2 * radius + 1, c.shape[achse]), axis=achse) - np.take(c, range(0, c.shape[achse] - 2 * radius - 1), axis=achse)) / (2 * radius + 1)
    return a
schein = (weich(klein, 3) * 0.55 + weich(klein, 12) * 0.5) * (0.0 if TAG else 1.0)
schein = np.repeat(np.repeat(schein, k, axis=0), k, axis=1)
voll_schein = np.zeros_like(rgb)
voll_schein[: schein.shape[0], : schein.shape[1]] = schein
px[..., :3] = np.clip(rgb + voll_schein, 0, 1)
bild.pixels[:] = px.ravel()
bild.filepath_raw = OUT
bild.file_format = "PNG"
bild.save()
print("fertig", OUT, scene.render.resolution_x, scene.render.resolution_y)


# ---------- what can stand in front of the car ----------
def vorn_schicht():
    """The yard's models cut out of the finished picture, piece by piece: the game lays a piece over whatever stands
    behind it. A second render shows them white on black, hidden where something else covers them."""
    weiss = bpy.data.materials.new("vorn")
    weiss.use_nodes = True
    for m in bpy.data.materials:
        n, l = m.node_tree.nodes, m.node_tree.links
        em = n.new("ShaderNodeEmission")
        em.inputs[0].default_value = (1, 1, 1, 1) if m is weiss else (0, 0, 0, 1)
        l.new(em.outputs[0], next(k for k in n if k.type == "OUTPUT_MATERIAL").inputs[0])
    for o, _ in VORN:
        o.data = o.data.copy()
        o.data.materials.clear()
        o.data.materials.append(weiss)
    hg.inputs[1].default_value = 0.0
    scene.cycles.samples = 8
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    maske_pfad = OUT.replace(".png", "-maske.png")
    scene.render.filepath = maske_pfad
    bpy.ops.render.render(write_still=True)
    m_bild = bpy.data.images.load(maske_pfad)
    maske = np.array(m_bild.pixels[:], dtype=np.float32).reshape(hh, w, 4)[..., 0]
    karte = np.array(bild.pixels[:], dtype=np.float32).reshape(hh, w, 4)
    steig = HOCH / M
    stuecke, breit, hoch, zeile, x0, y0 = [], 2048, 0, 0, 0, 0
    for o, m in VORN:
        ecken = [o.matrix_world @ Vector(c) for c in o.bound_box]
        xs = [(e.x / M - r["x"]) * DICHTE for e in ecken]
        ys = [(-e.y * STAUCH / M - e.z * steig - r["y"]) * DICHTE for e in ecken]
        a, b = max(0, math.floor(min(xs)) - 3), min(w, math.ceil(max(xs)) + 3)
        c, d = max(0, math.floor(min(ys)) - 3), min(hh, math.ceil(max(ys)) + 3)
        if a >= b or c >= d or maske[hh - d:hh - c, a:b].max() < 0.5:
            continue
        if x0 + b - a > breit:
            x0, y0, zeile = 0, y0 + zeile + 2, 0
        # An arch the car drives under stands on its southern foot, so the whole of it lies over the car (Stefan,
        # 7 December 2026: on Root Arch the car was under half of it and over the other half).
        fuss = max(-e.y * STAUCH / M for e in ecken) if m["mesh"] in BOEGEN else m["y"]
        stuecke.append({"sx": x0, "sy": y0, "w": b - a, "h": d - c, "x": r["x"] + a / DICHTE, "y": r["y"] + c / DICHTE, "fuss": round(fuss, 2), "von": (a, c)})
        x0, zeile = x0 + b - a + 2, max(zeile, d - c)
    hoch = max(1, y0 + zeile)  # a course without yard models still gets its (empty) sheet
    blatt = np.zeros((hoch, breit, 4), dtype=np.float32)
    for s_ in stuecke:
        a, c = s_.pop("von")
        # Image rows run bottom up in Blender.
        teil = karte[hh - c - s_["h"]:hh - c, a:a + s_["w"]].copy()
        teil[..., 3] = maske[hh - c - s_["h"]:hh - c, a:a + s_["w"]]
        blatt[hoch - s_["sy"] - s_["h"]:hoch - s_["sy"], s_["sx"]:s_["sx"] + s_["w"]] = teil
    aus = bpy.data.images.new("vorn", breit, hoch, alpha=True)
    aus.alpha_mode = "STRAIGHT"
    aus.pixels[:] = blatt.ravel()
    aus.filepath_raw = OUT.replace(".png", "-vorn.png")
    aus.file_format = "PNG"
    aus.save()
    # Where the picture's top left lies in the game; `bahn.mjs` adds how it is cut into tiles. The game knows the
    # desert's day as `nachmittag`, the light its maps are rendered in.
    json.dump({"licht": ("nachmittag" if WUESTE else "dschungel" if DSCHUNGEL else "tag") if TAG else "nacht", "karte": {"x": r["x"], "y": r["y"], "dichte": DICHTE}, "vorn": stuecke, "lichter": LICHTER, **({"wind": WIND} if WIND else {}), **({"dach": DACH} if DACH and EIS else {}), **({"skatepark": True} if SKATEPARK else {})}, open(OUT.replace(".png", "-vorn.json"), "w"))
    print("vorn", len(stuecke), breit, hoch)


vorn_schicht()
