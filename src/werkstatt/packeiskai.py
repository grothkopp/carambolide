"""Build the four outer ice-harbour courses and their harbour equipment."""
import json
from math import cos, sin, tau
from random import Random
from biome import GAME, Terrain, flakes, markings
from mesh import Mesh, save


def bollard():
    m = Mesh()
    for x in (-1.65, 0, 1.65):
        m.box(x, 0, 0, .72, .57, .15, "52687d")
        m.tube((x, 0, .12), (x, 0, .76), .22, .21, "496879")
        m.tube((x, 0, .64), (x, 0, .88), .3, .32, "f3b35b")
    m.box(0, -.18, .34, 4.75, .27, .33, "537385")
    m.box(0, -.18, .68, 4.75, .27, .10, "e3f2f1")
    return m


def beacon():
    m = Mesh()
    m.tube((0,0,0),(0,0,.32),.93,.77,"647f8e",8)
    for i,paint in enumerate(["dc724e","eaecca","dc724e","edf5e6"]):
        m.tube((0,0,.32+i*.79),(0,0,1.11+i*.79),.39-i*.045,.35-i*.045,paint,8)
    m.box(0,0,3.54,.78,.78,.18,"466976")
    m.tube((0,0,3.72),(0,0,4.14),.28,.24,"f8c56d",6)
    return m


def bow():
    m=Mesh()
    rim=[(-4.3,-1.45),(1.72,-1.56),(3.3,-.93),(4.33,0),(3.3,.93),(1.72,1.56),(-4.3,1.45)]
    low=[(x*.93,y*.7,.02) for x,y in rim]
    mid=[(x,y,.61) for x,y in rim]
    top=[(x,y,1.44+max(0,x-1)*.085) for x,y in rim]
    m.rings(low,mid,"a54c46"); m.rings(mid,top,"375771"); m.face(top,"648e9d")
    m.box(-2.2,0,1.46,2.77,2.54,.94,"ef8952")
    m.box(-2.2,0,2.40,2.38,2.36,.74,"5a899c")
    for x in (-2.9,-2.14,-1.39):
        m.box(x,-1.19,2.55,.55,.06,.37,"a8e1e3")
    m.box(-2.2,0,3.16,2.8,2.55,.20,"e8f3ec")
    m.tube((-3.05,.41,3.34),(-3.05,.41,4.12),.21,.19,"465867")
    m.box(.24,0,1.55,1.23,.85,.39,"e7ba75")
    for side in (-1,1):
        m.tube((-.45,side*1.25,1.64),(2.01,side*1.19,1.69),.065,.065,"f3d9a1",5)
    return m


def strip_ice(g,layout,rng):
    x,y,x2,y2=layout["ice"]; w=x2-x; h=y2-y
    g.rect(x,y,w,h,.44,"7eb4c9")
    g.rect(x+1.1,y+1.1,w-2.2,h-2.2,.53,"93d8e6")
    for _ in range(round(w/4)):
        u=rng.uniform(x+2,x2-5); v=rng.uniform(y+2,y2-2)
        l=min(x2-u-1,rng.uniform(3,14))
        g.stroke((u,v),(u+l,v-.8),.54,.65,"d7f0ed")


def split_water(g,x,x2,y,y2,rng):
    # The safely drivable edge follows the ragged white lip within two game pixels.
    shore = [(x,y),(x+8,y-1.6),(x+14,y+.7),(x2-4,y-1.3),(x2,y)]
    for v in range(y+5,y2-2,7):
        shore.append((x2+rng.uniform(-1.3,1.7),v))
    shore += [(x2,y2),(x2-7,y2+1.6),(x+10,y2-.8),(x,y2)]
    for v in range(y2-5,y+2,-7):
        shore.append((x+rng.uniform(-1.8,1.1),v))
    center=((x+x2)/2,(y+y2)/2)
    for i,a in enumerate(shore):
        b=shore[(i+1)%len(shore)]
        g.patch([center,a,b],.86,"436d85")
        c=(a[0]*.91+center[0]*.09,a[1]*.91+center[1]*.09)
        d=(b[0]*.91+center[0]*.09,b[1]*.91+center[1]*.09)
        g.patch([a,b,d,c],.92,["8ab8ca","a9ccdb","719bb2"][i%3])
        if i%4==0:
            g.stroke(a,(a[0]+(a[0]-center[0])*.25,a[1]+(a[1]-center[1])*.14),.7,.76,"91b5c7")
    for v in range(y+2,y2-2,4):
        u=rng.uniform(x+3,x2-7)
        g.stroke((u,v),(min(x2-3,u+rng.uniform(4,11)),v-.44),.6,.96,"6a9cae")
    for i in (0,1,2):
        u=x+6+i*7; v=y+5+(i%2)*8
        g.patch([(u-2,v),(u,v-1),(u+3,v-.5),(u+1.6,v+1.2)],1.02,"c4dfe2")


def draw(g,key,l):
    rng=Random({"schlepperkaje":811,"schollenpost":812,"pressruecken":813,"eisbrecher":814}[key])
    g.rect(-88,-550,505,1100,-1,"cfdee8" if key=="eisbrecher" else "dfedec")
    for y0 in (-365,-147,138,328):
        edge=lambda u:y0+12*sin(u/48+y0)+8*cos(u/35)
        for w,z,c in [(17,-.71,"b4d2e0"),(13,-.56,"8db6ce"),(9,-.38,"4d829e")]:
            g.strip(edge,w,z,c,12)
        for u in range(-80,408,11):
            v=edge(u)
            g.patch([(u-4,v),(u,v-4),(u+7,v-2),(u+8,v+2),(u+1,v+2.6)],-.25,"c0e0e5")
    flakes(g,rng,930,["b6d2dc","f1f8f6","c4dee8"],4.6,(-86,406,-475,473),-.02)
    if key in ("schlepperkaje","eisbrecher"):
        lane=lambda x: -13+6*sin(x/88) if key=="schlepperkaje" else 4-6*cos((x-135)/68)
        for w,z,c in [(62,.03,"b5c9d3"),(59,.10,"d1e1e6"),(52,.16,"9fb4c1"),(49,.22,"b8cbd2")]:
            g.strip(lane,w,z,c)
        for u in range(-80,401,27):
            g.stroke((u,lane(u)-45),(u+3,lane(u)+45),.43,.31,"8ea8b8")
        for u in range(-80,402,17):
            v=lane(u)+(-39 if key=="schlepperkaje" else 28)
            g.stroke((u,v),(u+8,v),.67,.36,"eed29c")
    else:
        curve=lambda x:(44 if key=="schollenpost" else 35)*cos((x-158)/78)
        for w,z,c in [(14,.03,"b9d1da"),(12,.15,"cddfe5"),(8,.20,"e2ebe8")]:
            g.strip(curve,w,z,c)
        for a in (-4.2,4.2):
            g.strip(lambda x:curve(x)+a,.38,.27,"b8cbd2")
    strip_ice(g,l,rng)
    if key in ("pressruecken","schollenpost"):
        if key=="pressruecken":
            r=l["ramp"]; x,x2,y,y2=r["lip"],r["far"],-r["ditch"],r["ditch"]
        else:
            cx,cy,w,h=l["rinne"];x,x2,y,y2=cx-w,cx+w,cy-h,cy+h
        split_water(g,x,x2,y,y2,rng)
        if key=="pressruecken":
            foot,lip,rise,lane=r["foot"],r["lip"],r["rise"]/0.74,r["lane"]
            def point(u,v):
                return (u/6,-(v+g.baseline)/4.68,(1+(u-foot)/(lip-foot)*rise)/6)
            for i,c in enumerate(["acd1df","d3e9ee","e9f4f1","c3deea","d9ebec"]):
                a=foot+(lip-foot)*i/5;b=foot+(lip-foot)*(i+1)/5
                g.face([point(a,lane),point(b,lane),point(b,-lane),point(a,-lane)],c)
            for v in (-lane,lane):
                g.face([point(foot,v),point(lip,v),(lip/6,-(v+g.baseline)/4.68,.14)],"77aec9")
    if key=="eisbrecher":
        # Fractured blue ice surrounds the hull trapped in the working basin.
        for sx,sy,col,z in [(51,38,"a1bece",.39),(47,35,"b4d2da",.42)]:
            edge=[(166+sx*cos(i*tau/15),-28+sy*sin(i*tau/15)) for i in range(15)]
            g.patch(edge,z,col)
        for i in range(10):
            a=i*tau/10; u=166+42*cos(a);v=-28+30*sin(a)
            g.stroke((u,v),(u+6*cos(a+.2),v+5*sin(a+.2)),.65,.55,"8faaba")
        for u in range(118,216,9):
            g.stroke((u,-36),(u+6,-38),.62,.75,"eff1de")
        g.rect(160,-36,12,8,.78,"718f9e")
    markings(g,*l["park"])


if __name__=="__main__":
    layouts=json.loads((GAME/"bahnen.json").read_text())
    line=Mesh(False); line.tube((0,0,1.5),(1,0,1.5),.72,.72,"d5914e",6)
    meshes={"quayBollards":bollard(),"harbourLamp":beacon(),"breakerBow":bow(),"mooringLine":line}
    for key in ("schlepperkaje","schollenpost","pressruecken","eisbrecher"):
        for h in (180,240):
            g=Terrain(h); draw(g,key,layouts[key]); meshes[layouts[key]["ground"]+str(h)]=g
    save(GAME/"assets/packeiskai.bin",meshes)
