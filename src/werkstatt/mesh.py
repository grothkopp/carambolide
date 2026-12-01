"""Small flat-shaded meshes in metres for the orthographic Restwert renderer."""
from collections import defaultdict
from math import cos, sin, tau, hypot
import json
import struct


def minus(a, b):
    return tuple(i - j for i, j in zip(a, b))


def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def unit(v):
    length = hypot(*v)
    return tuple(i / length for i in v)


class Mesh:
    def __init__(self, ink=True):
        self.verts = {}
        self.indices = []
        self.edges = defaultdict(list)
        self.ink = ink

    def face(self, pts, paint):
        n = cross(minus(pts[1], pts[0]), minus(pts[2], pts[0]))
        if hypot(*n) < 1e-8:
            return
        n = unit(n)
        color = bytes.fromhex(paint)
        ids = []
        coords = []
        for p in pts:
            pos = tuple(round(v*128) for v in p)
            vertex = struct.pack('<hhhbbb', *pos, *(round(c*127) for c in n)) + color
            ids.append(self.verts.setdefault(vertex, len(self.verts)))
            coords.append(pos)
        for i in range(1, len(ids)-1):
            self.indices.extend((ids[0], ids[i], ids[i+1]))
        if self.ink:
            for i, p in enumerate(coords):
                j = (i+1) % len(ids)
                self.edges[tuple(sorted((p, coords[j])))].append((n, ids[i], ids[j]))

    def rings(self, low, high, paint):
        for i in range(len(low)):
            j = (i+1) % len(low)
            self.face([low[i], low[j], high[j], high[i]], paint)

    def box(self, x, y, z, length, width, height, paint, turn=0):
        rim = [(x+u*cos(turn)-v*sin(turn), y+u*sin(turn)+v*cos(turn), z)
               for u,v in [(-length/2,-width/2),(length/2,-width/2),
                           (length/2,width/2),(-length/2,width/2)]]
        lid = [(a,b,c+height) for a,b,c in rim]
        self.rings(rim, lid, paint)
        self.face(lid, paint)

    def tube(self, a, b, r1, r2, paint, sides=8):
        axis = unit(minus(b,a))
        u = unit(cross((0,0,1) if abs(axis[2]) < .9 else (0,1,0), axis))
        v = cross(axis,u)
        def ring(p,r):
            return [tuple(p[k]+r*(u[k]*cos(tau*i/sides)+v[k]*sin(tau*i/sides))
                          for k in range(3)) for i in range(sides)]
        low, high = ring(a,r1), ring(b,r2)
        self.rings(low, high, paint)
        self.face(low[::-1], paint)
        self.face(high, paint)

    def buffers(self):
        lines = []
        for faces in self.edges.values():
            n,i,j = faces[0]
            if len(faces) == 1 or sum(a*b for a,b in zip(n,faces[-1][0])) < .45:
                lines.extend((i,j))
        indices = self.indices + lines
        return b''.join(self.verts), struct.pack('<%dH' % len(indices), *indices), len(self.indices), len(lines)


def save(path, meshes):
    vertices, indices = bytearray(), bytearray()
    slices = {}
    for name, mesh in meshes.items():
        v,i,tri,lines = mesh.buffers()
        slices[name] = [len(vertices), len(indices), tri, lines]
        vertices.extend(v)
        indices.extend(i)
    header = json.dumps(dict(meshes=slices, vertices=len(vertices)), separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<I', len(header)) + header + vertices + indices)
