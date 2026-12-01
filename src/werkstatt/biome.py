"""Generate assets/biome.bin with Python 3, then run bilder.mjs against the local Vite server."""
from math import sin, cos, hypot
from pathlib import Path
from random import Random
import json
from mesh import Mesh, save
from requisiten import models

GAME = Path(__file__).resolve().parents[1]
GOLD, ASPHALT = "ffd461", "4f5861"


class Terrain(Mesh):
    """Paint in driving coordinates, relative to the baseline shared with the physics."""
    def __init__(self, height):
        super().__init__(ink=False)
        self.baseline = height*.6

    def patch(self, pts, z, color):
        area = sum(x*v-y*u for (x,y),(u,v) in zip(pts,pts[1:]+pts[:1]))
        vertices = [(x/6, -(y+self.baseline)/4.68, (z*.72+.58)/6) for x,y in pts]
        self.face(vertices[::-1] if area > 0 else vertices, color)

    def rect(self,x,y,w,h,z,color):
        self.patch([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],z,color)

    def stroke(self, a, b, width, z, color):
        dx,dy=b[0]-a[0], b[1]-a[1]
        l=hypot(dx,dy)
        vx,vy=-dy/l*width/2,dx/l*width/2
        self.patch([(a[0]+vx,a[1]+vy),(b[0]+vx,b[1]+vy),
                    (b[0]-vx,b[1]-vy),(a[0]-vx,a[1]-vy)],z,color)

    def strip(self, curve, halfwidth, z, color, step=8):
        for x in range(-88,409,step):
            a,b=curve(x),curve(x+step)
            self.patch([(x,a-halfwidth),(x+step,b-halfwidth),(x+step,b+halfwidth),(x,a+halfwidth)],z,color)


def flakes(g, rng, count, colors, size, region, z):
    x0,x1,y0,y1=region
    for _ in range(count):
        x,y=rng.uniform(x0,x1),rng.uniform(y0,y1)
        w,h=rng.uniform(.22,1)*size,rng.uniform(.12,.32)*size
        g.patch([(x-w,y),(x+.25*w,y-h),(x+w,y-h*.33),(x-w*.44,y+h*.18)],z,rng.choice(colors))


def jungle(g):
    rng=Random(311)
    g.rect(-88,-550,505,1100,-1,"799759")
    # The quay, river bends and empty wagon rails continue past the viewport.
    bank=lambda x:-133+13*sin(x/71)+7*sin(x/27)
    for width,z,c in [(32,-.76,"517e57"),(25,-.60,"b9ac6e"),(21,-.46,"398b89"),(15,-.33,"36999a")]:
        g.strip(bank,width,z,c)
    for x in range(-80,408,4):
        y=bank(x)+rng.uniform(-13,15)
        g.stroke((x,y),(x+rng.uniform(3,13),y-.5),rng.uniform(.4,.9),-.11,"75b8a2")
    for y in (-360,215):
        g.strip(lambda x:y+26*sin(x/93),18,-.52,"598452")
        g.strip(lambda x:y+26*sin(x/93),11,-.35,"37978a")
    flakes(g,rng,1400,["aab167","60844f","88a75c"],2.3,(-78,401,-475,473),-.18)
    lane=lambda x:4+16*sin((x+44)/69)+3*sin(x/17)
    for w,z,c in [(71,-.06,"8b985c"),(65,.03,"b69c67"),(58,.12,"c5a672"),(45,.21,"cdaF7c")]:
        g.strip(lane,w,z,c)
    for dy in (-9,11):
        g.strip(lambda x:lane(x)+dy,1.3,.27,"b79b70")
    for x in range(-82,409,5):
        y=lane(x)-32
        g.stroke((x-.65,y-4),(x+.85,y+4),1.1,.33,"947b58")
    for dy in (-34.8,-29.3):
        g.strip(lambda x:lane(x)+dy,.55,.42,"636d65")
        g.strip(lambda x:lane(x)+dy+.4,.18,.48,"ced0a2")
    for _ in range(610):
        x=rng.uniform(-72,390); y=lane(x)+rng.uniform(-57,57)
        w=rng.uniform(.2,2.1)
        g.stroke((x,y),(x+w,y+w*.28),rng.uniform(.19,.62),.56,rng.choice(["b19263","dec492","ba9e72"]))
    # Pressed leaf litter and slivers along the old timber tramway.
    for _ in range(135):
        x=rng.uniform(-74,397)
        y=lane(x)-32+rng.choice((-1,1))*rng.uniform(4.4,8.5)
        g.stroke((x,y),(x+rng.uniform(.8,2.4),y+rng.uniform(-.7,1)),.36,.62,"ac8358")
    # Broken undergrowth on the two yard shoulders.
    for _ in range(130):
        x=rng.uniform(-80,400)
        y=lane(x)+rng.choice((-1,1))*rng.uniform(68,86)
        for j in range(3):
            off=rng.uniform(-2.2,2.2)
            g.patch([(x-.5,y),(x+off,y-rng.uniform(1,3.8)),(x+.5,y+.2)],.56,rng.choice(["527c50","9aad58"]))


def ice(g, slick):
    rng=Random(413)
    g.rect(-88,-550,505,1100,-1,"d9ecf1")
    for y0 in (-355,-122,124,305):
        line=lambda x:y0+12*sin((x+y0)/38)+8*cos(x/24)
        for w,z,c in [(13,-.7,"a9cddd"),(10,-.5,"74b4cb"),(7,-.32,"438baf")]:
            g.strip(line,w,z,c,12)
        for x in range(-80,395,9):
            y=line(x)
            g.patch([(x-2,y-2),(x+7,y-4),(x+11,y),(x+6,y+2),(x,y+1)],-.14,"d9f1f3")
    flakes(g,rng,1100,["bbd7e3","ecf6f7","c7e2e8"],4.6,(-78,401,-475,473),-.04)
    lane=lambda x:-12+25*sin((x-65)/115)
    for w,z,c in [(68,.02,"c4dbe2"),(64,.10,"e4f2f1"),(57,.18,"a8bec8"),(54,.27,"b7c8cd")]:
        g.strip(lane,w,z,c)
    for dy in (-45,-33,39,47):
        g.strip(lambda x:lane(x)+dy,.48,.36,"d4e4e6")
    for _ in range(220):
        x=rng.uniform(-80,398); y=lane(x)+rng.uniform(-52,52)
        g.stroke((x,y),(x+rng.uniform(2,7),y+.65),.37,.42,rng.choice(["99b2bf","c9dada"]))
    x1,y1,x2,y2=slick
    g.rect(x1,y1,x2-x1,y2-y1,.51,"80bccc")
    g.rect(x1+1,y1+1,x2-x1-2,y2-y1-2,.59,"8bd4df")
    for i in range(8):
        x=x1+4+i*12
        y=y1+4+rng.random()*12
        width=min(x2-x-1,rng.uniform(6,23))
        g.patch([(x,y+2),(x+width*.3,y),(x+width,y-1),(x+width*.72,y+.4)],.68,"cdf1ec")
    for x,y in [(x1+8,y2-2),(x2-18,y1+2)]:
        for a,b in [((x,y),(x+5,y-2)),((x+5,y-2),(x+9,y-.65)),((x+5,y-2),(x+4,y-4))]:
            g.stroke(a,b,.44,.74,"73b8cd")


def city(g):
    rng=Random(607)
    g.rect(-88,-550,505,1100,-1,"9b8c88")
    for y in (-389,-198,140,313):
        g.rect(-88,y-12,505,29,-.58,"b2a399")
        g.rect(-88,y-7,505,19,-.4,"626575")
        for x in range(-80,406,19):
            g.rect(x,y+2.6,7,.6,-.22,"ddcfa9")
    for x in range(-80,408,23):
        g.rect(x,-500,.65,985,-.16,"90817c")
    for y in range(-475,490,14):
        g.rect(-82,y,486,.58,-.12,"8e827e")
    g.rect(-80,-75,484,156,.02,"555660")
    g.rect(-80,-72,484,150,.13,"998f8e")
    g.rect(-80,-69,484,143,.21,"878185")
    for y in (-54,57):
        for x in range(-77,406,21):
            g.rect(x,y,rng.uniform(9,17),.64,.3,"c9bd9e")
    for _ in range(23):
        x,y=rng.uniform(-80,395),rng.uniform(-64,62)
        w,h=rng.uniform(5,22),rng.uniform(2,8)
        g.patch([(x,y),(x+w*.21,y-h),(x+w,y-h*.82),(x+w*.90,y+h*.26)],.37,"807d82")
    flakes(g,rng,920,["77777e","a09895","989292"],.95,(-78,401,-69,72),.46)
    for x,y in [(-9,33),(32,-49),(105,47),(190,-38),(249,52),(305,-47)]:
        g.rect(x-4.1,y-1.6,8.2,3.2,.56,"4e515e")
        for j in range(7):
            g.rect(x-3.1+j,y-1.17,.29,2.34,.66,"a09c94")
    # Forked repairs cut across the casting yard. Narrow tar seams keep the route readable.
    for x,y in [(25,44),(87,-43),(114,3),(204,35),(291,-19)]:
        path=[(x-8,y+5),(x-3,y+1),(x-1,y+1.6),(x+3,y-2.8),(x+7,y-3.1),(x+10,y-5.3)]
        for a,b in zip(path,path[1:]):
            g.stroke(a,b,.42,.55,"66636b")
        g.stroke(path[3],(x+2.6,y-6.2),.34,.55,"66636b")
    # The worn yellow diagonal markings belong to the loading doors.
    for x in (4,185,267):
        for j in range(9):
            a=x+j*3.1
            g.stroke((a,-59),(a+2.3,-64),.8,.56,"cfb272")


def markings(g,x,y):
    g.rect(x-24,y-16,48,32,.82,ASPHALT)
    for sx in (-1,1):
        for sy in (-1,1):
            u,v=x+sx*20.8,y+sy*12.7
            g.stroke((u-sx*8,v),(u,v),1.22,.96,GOLD)
            g.stroke((u,v),(u,v-sy*5.2),1.22,.96,GOLD)
    for yoff in (-12.7,12.7):
        for xoff in range(-9,11,4):
            g.stroke((x+xoff-1,y+yoff+1),(x+xoff+1,y+yoff-1),.6,.96,GOLD)
    for a,b in [((-2.4,5.1),(-2.4,-5.1)),((-2.6,-4.7),(2.1,-4.7)),
                ((2.1,-4.7),(3.1,-3.6)),((3.1,-3.6),(3.1,-.8)),
                ((3.1,-.8),(2.1,.35)),((2.1,.35),(-2.4,.35))]:
        g.stroke((x+a[0],y+a[1]),(x+b[0],y+b[1]),1.25,1.04,GOLD)


if __name__ == '__main__':
    layouts=json.loads((GAME/'bahnen.json').read_text())
    meshes=models()
    for key, draw in [('palmenlager',jungle),('raeumhof',ice),('hinterhof',city)]:
        layout=layouts[key]
        for h in (180,240):
            g=Terrain(h)
            if key=='raeumhof':
                draw(g,layout['ice'])
            else:
                draw(g)
            markings(g,*layout['park'])
            meshes[layout['ground']+str(h)]=g
    save(GAME/'assets/biome.bin',meshes)
