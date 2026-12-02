"""Small yard equipment and the pieces left on the road after a hit."""
from math import cos, sin, tau
from pathlib import Path
from mesh import Mesh, save


def ring(radius, z, offset=0, squash=1):
    return [(offset + radius*cos(i*tau/12), squash*radius*sin(i*tau/12), z) for i in range(12)]


def drum(paint, crushed):
    m = Mesh()
    wall = [(.43,.02),(.48,.08),(.44,.16),(.46,.43),(.49,.46),
            (.45,.51),(.46,.84),(.49,.87),(.45,.92),(.45,1.27),(.48,1.32)]
    levels = [ring(r, z if not crushed else z*.26, (0.32*z if crushed else 0),
                   (.73 if crushed else 1)) for r,z in wall]
    for i, (low, high) in enumerate(zip(levels, levels[1:])):
        m.rings(low, high, "494650" if i in (0,3,6,9) else paint)
    m.face(levels[-1], paint if not crushed else "483a3a")
    if not crushed:
        m.tube((.18,-.07,1.33),(.18,-.07,1.38),.075,.075,"393940")
    return m


def tyre(torn=False):
    m = Mesh()
    outline = [(.33,.04),(.56,.04),(.64,.13),(.65,.37),(.53,.48),(.34,.48),(.30,.37),(.33,.04)]
    for i in range(7 if torn else 12):
        def point(r,z,j):
            a = tau*j/12
            return (r*cos(a), r*sin(a), z * (.55 if torn else 1))
        for k, ((a,z),(b,w)) in enumerate(zip(outline,outline[1:])):
            m.face([point(a,z,i),point(a,z,i+1),point(b,w,i+1),point(b,w,i)],
                   "5a5860" if k == 4 or (k == 2 and i%3==0) else "35343d")
    return m


def crate():
    m = Mesh()
    for j in range(3):
        m.box(0,0,.03+j*.31,1.38,.99,.28,["a46940","c1814d","ba7848"][j])
    for x in (-.57,.57):
        m.box(x,0,0,.14,1.05,1,"7d543d")
    for j in range(4):
        m.box(-.51+j*.34,0,.95,.30,1.01,.07,"e2ad70")
    return m


if __name__ == "__main__":
    meshes = {}
    for key, paint in [("oilDrum","c8563e"),("blueDrum","429694"),("ochreDrum","d88b37")]:
        meshes[key] = drum(paint, False)
        meshes[key+"Fold"] = drum(paint, True)
    lid = Mesh()
    lid.tube((0,0,.03),(0,0,.12),.46,.46,"a8a59a",12)
    lid.tube((.18,-.07,.12),(.18,-.07,.15),.07,.07,"50434a")
    foot, tip, cone = Mesh(), Mesh(), Mesh()
    for m in (cone,foot):
        m.box(0,0,0,.73,.68,.12,"51414a")
    for r1,r2,z1,z2,c in [(.29,.19,.12,.52,"f18537"),(.19,.13,.52,.73,"f6ebc6"),(.13,.04,.73,1.03,"ec7838")]:
        cone.tube((0,0,z1),(0,0,z2),r1,r2,c)
        tip.tube((z1-.55,0,.28-.2*z1),(z2-.55,0,.28-.2*z2),r1,r2,c)
    plank = Mesh()
    plank.box(0,0,.04,1.31,.28,.10,"ce9257")
    plank.box(-.45,0,.14,.08,.08,.05,"665351")
    meshes.update(oilLid=lid, roadTyre=tyre(), tyreStrip=tyre(True),
                  yardCone=cone, coneFoot=foot, coneTip=tip, slatBox=crate(), looseSlat=plank)
    save(Path(__file__).resolve().parents[1]/"assets/kleinteile.bin", meshes)
