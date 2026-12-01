"""Blender -b Biomwerkstatt.blend -P tiere.py exports the four animals and their Canvas views."""
import math
from pathlib import Path
import subprocess
import sys
import tempfile

import bpy

folder = Path(__file__).resolve().parent
sys.path.insert(0, str(folder))
from mesh import Mesh, save

assets = folder.parent / "assets"
animals = [
    ("lizard", "Eidechse", 12),
    ("kingfisher", "Eisvogel auf dem Fährseil", 13),
    ("hare", "Schneehase", 12),
    ("pigeon", "Bahnsteigtaube", 14),
]

def channel(v):
    srgb = 12.92*v if v <= .0031308 else 1.055*v**(1/2.4)-.055
    return round(255 * min(1, max(0, srgb)))

def faces(obj):
    for face in obj.data.polygons:
        material = obj.data.materials[face.material_index]
        color = tuple(channel(v) for v in material.diffuse_color[:3])
        yield [tuple(obj.data.vertices[i].co) for i in face.vertices], color, face.normal

def view(facets, column, row, scale):
    turn = math.tau * column / 8
    c, s = math.cos(turn), math.sin(turn)
    polygons = []
    for vertices, rgb, normal in facets:
        points = [(x*c-y*s, x*s+y*c, z) for x,y,z in vertices]
        depth = sum(-y*.78*.74+z*.78 for x,y,z in points) / len(points)
        light = .77 + .23 * max(0, normal.z)
        fill = ''.join(f'{round(k*light):02x}' for k in rgb)
        coords = ' '.join(f'{column*96+48+x*scale*3:.2f},{row*96+64-(y*.78+z*.74)*scale*3:.2f}' for x,y,z in points)
        polygons.append((depth, f'<polygon points="{coords}" fill="#{fill}"/>'))
    return ''.join(shape for _,shape in sorted(polygons))

models, sprites = {}, []
for row, (key, name, scale) in enumerate(animals):
    model = models[key] = Mesh()
    facets = list(faces(bpy.data.objects[name]))
    for vertices, rgb, _ in facets:
        model.face(vertices, bytes(rgb).hex())
    for col in range(8):
        sprites.append(view(facets, col, row, scale))
save(assets / 'tiere.bin', models)
with tempfile.TemporaryDirectory() as temp:
    svg = Path(temp) / 'tiere.svg'
    svg.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="768" height="384">'+''.join(sprites)+'</svg>')
    subprocess.run(['magick','-background','none',str(svg),'-define','webp:lossless=true',str(assets/'tiere.webp')],check=True)
