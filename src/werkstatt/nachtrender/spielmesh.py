"""Night study: the game's own models (`assets/*.bin`, written by `werkstatt/mesh.py`) as Blender meshes.

A vertex is twelve bytes: position in 1/128 m, normal, colour. A model's faces fall into materials by their colour,
as the game's shaders tell paint, glass and tyres apart; the car's teal bodywork is its own material, so a sheet can
be rendered in white paint and tinted later.
"""
import bpy, bmesh, glob, json, math, struct


def bibliotheken(ordner):
    """Every model of every library: name -> (vertices, triangle indices)."""
    alle = {}
    for pfad in sorted(glob.glob(ordner + "/*.bin")):
        roh = open(pfad, "rb").read()
        lang = struct.unpack("<I", roh[:4])[0]
        kopf = json.loads(roh[4:4 + lang])
        ecken_ab = 4 + lang
        index_ab = ecken_ab + kopf["vertices"]
        anfaenge = sorted(s[0] for s in kopf["meshes"].values())
        for name, (v_ab, i_ab, dreiecke, _) in kopf["meshes"].items():
            v_ende = next((o for o in anfaenge if o > v_ab), kopf["vertices"])
            ecken = [struct.unpack_from("<hhhbbbBBB", roh, ecken_ab + k) for k in range(v_ab, v_ende, 12)]
            alle[name] = (ecken, struct.unpack_from(f"<{dreiecke}H", roh, index_ab + i_ab))
    # The loading yard's floor ends with its deck, which the game drops as a model of its own (`comic-renderer.ts`).
    for name in ("groundDock180", "groundDock240"):
        if name in alle:
            ecken, index = alle[name]
            alle[name], alle[name + "-deck"] = (ecken, index[:-162]), (ecken, index[-162:])
    return alle


def linear(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def stoff(name, rauh, metall=0.0, lack=0.0, farbe=None, leuchtet=0.0, ton=(0.8, 0.8, 0.8)):
    """A material that takes its colour from the vertex colours times `ton`, or from `farbe`."""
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
        mal = n.new("ShaderNodeVectorMath")
        mal.operation = "MULTIPLY"
        mal.inputs[1].default_value = ton
        l.new(a.outputs["Color"], mal.inputs[0])
        l.new(mal.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rauh
    b.inputs["Metallic"].default_value = metall
    b.inputs["Coat Weight"].default_value = lack
    b.inputs["Coat Roughness"].default_value = 0.08
    if leuchtet:
        b.inputs["Emission Color"].default_value = (*farbe, 1)
        b.inputs["Emission Strength"].default_value = leuchtet
    return m


def stoffe(karosse=(0.8, 0.8, 0.8)):
    """The materials of a model, in the order `welcher` numbers them."""
    return [
        stoff("lack", 0.5),
        stoff("scheibe", 0.04, farbe=(0.012, 0.016, 0.02)),
        stoff("gummi", 0.75),
        stoff("chrom", 0.25, 0.9),
        stoff("karosse", 0.32, 0.25, 1.0, ton=karosse),
        stoff("loch", 0.9, farbe=(0.01, 0.008, 0.012)),
    ]


def welcher(r, g, b, wagen):
    hell = max(r, g, b)
    if wagen and g > r * 2.5 and b > r * 2.5:
        return 4  # the teal bodywork, which the paint shop repaints
    if wagen and r > 120 and b > r + 15 and g > r + 15:
        return 1  # the pale blue of the windows
    if hell < 80:
        return 2  # tyres, undersides, dark trim
    if wagen and abs(r - g) < 14 and abs(g - b) < 26 and 120 < hell < 215:
        return 3  # greys: bumpers, rack, hub caps
    return 0


def tuch(r, g, b):
    """The windsock's cloth, orange and cream; its pole and bracket are dark and grey."""
    return r > 200


def _zufall(zelle, a, b):
    return math.modf(abs(math.sin(zelle[0] * a[0] + zelle[1] * a[1] + zelle[2] * a[2]) * b))[0]


def verbeult(ecke, stufe):
    """The comic shader's damage (`vertex` in hoflicht.ts): position, darkening, and whether a door is gone."""
    x, y, z = ecke[:3]
    zelle = (math.floor(x / 52), math.floor(y / 52), math.floor(z / 52))
    h1 = _zufall(zelle, (12.9898, 78.233, 37.719), 43758.5453)
    h2 = _zufall(zelle, (39.346, 11.135, 83.155), 24634.6345)
    qx = x + (h1 - 0.5) * 58 * stufe / 6
    qy = y + (h2 - 0.5) * 58 * stufe / 6
    qz = z - (h2 * 44 * stufe / 6 if z >= 60 else 0)
    if stufe > 3.5 and x < -140:
        qx += (-140 - x) * 0.62
        qz *= 0.74 + 0.14 * h1
    dunkel = 1 - 0.6 * stufe / 6 * (h1 >= 0.5)
    tuer = abs(y) > 112 and -150 < x < 80 and 50 < z < 165
    return (qx, qy, qz), dunkel, tuer and (stufe > 4.5 or (stufe > 2.5 and y > 0))


def netz(alle, name, stufe=0, teil=None):
    """A Blender mesh of one model, its faces sorted into `stoffe()`; `stufe` dents the car as the game does.
    `teil` keeps only the faces whose colour it says yes to: a windsock's pole without its cloth, or the cloth."""
    ecken, index = alle[name]
    wagen = name == "car"
    bm = bmesh.new()
    lage = [verbeult(e, stufe) if stufe else (e[:3], 1.0, False) for e in ecken]
    vs = [bm.verts.new((p[0] / 128, p[1] / 128, p[2] / 128)) for p, _, _ in lage]
    bm.verts.ensure_lookup_table()
    schicht = bm.loops.layers.color.new("farbe")
    for t in range(0, len(index), 3):
        a, b, c = index[t:t + 3]
        if len({a, b, c}) < 3 or (teil and not teil(*ecken[a][6:9])):
            continue
        try:
            f = bm.faces.new((vs[a], vs[b], vs[c]))
        except ValueError:
            continue
        r, g, bl = ecken[a][6:9]
        f.material_index = 5 if lage[a][2] else welcher(r, g, bl, wagen)
        # The bodywork keeps only how light its teal is: the paint itself comes later.
        grau = min(1.0, g / 255 / 0.847) if f.material_index == 4 else None
        for loop, i in zip(f.loops, (a, b, c)):
            d = lage[i][1]
            farbe = (grau,) * 3 if grau is not None else tuple(linear(k) for k in ecken[i][6:9])
            loop[schicht] = (farbe[0] * d, farbe[1] * d, farbe[2] * d, 1)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me
