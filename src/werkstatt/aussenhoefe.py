"""Generate the desert bowls, conveyor and side-tipping quarry wagon for both renderers."""
from math import cos, sin, tau, exp
from random import Random
import json
from biome import GAME, Terrain, markings, flakes
from mesh import Mesh, save


def ring(x, y, w, h):
    return [(x+w*cos(i*tau/24), y+h*sin(i*tau/24)) for i in range(24)]


def desert(g, layout, quarry):
    rng = Random(1802 if quarry else 1801)
    g.rect(-88,-550,505,1100,-1,'d69564' if quarry else 'e6a56c')
    for y in range(-485,480,65):
        curve=lambda x:y+14*sin(x/51+y)+9*sin(x/126-y)
        g.strip(curve,4,-.78,'cf9063' if quarry else 'd89c69')
        g.strip(lambda x:curve(x)+3.6,1.3,-.56,'e5ab74' if quarry else 'f0b37d')
    flakes(g,rng,1800,['f5c482','b47752','df975e'],3,(-78,401,-475,473),-.24)
    x,y,w,h=layout['pit']
    road=lambda u: y+(44 if quarry else 42)*exp(-((u-x)/72)**2)
    if quarry:
        # A strip of patched, purple-black haul road survives under the quarry dust.
        for width,z,c in [(17,-.11,'b3826d'),(15,0,'565563'),(12,.12,'767078')]:
            g.strip(road,width,z,c,5)
        for u in range(-79,400,17):
            g.stroke((u,road(u)),(u+6,road(u+6)),.73,.42,'dfb871')
        for u in range(-85,410,7):
            v=road(u)+rng.choice((-1,1))*rng.uniform(11,14)
            g.stroke((u,v),(u+3,v+rng.uniform(-1,1)),.6,.38,'b6927a')
    else:
        for width,z,c in [(16,-.12,'ce9367'),(14,0,'ecb885'),(10,.12,'f1c48e')]:
            g.strip(road,width,z,c,5)
        for shift in (-4.2,4.2):
            g.strip(lambda x:road(x)+shift,.56,.27,'d9a276',5)
    for i in range(420):
        u,v=rng.uniform(-40,360),rng.uniform(-100,90)
        if abs(v-road(u))<14: continue
        length=rng.uniform(.7,3)
        g.patch([(u-length,v),(u,v-.3*length),(u+length*.42,v),(u+.1,v+.14*length)],.43,rng.choice(['be8263','f2c687','bd886c']))
    for i in range(19):
        u,v=rng.uniform(-30,350),rng.uniform(-95,78)
        if abs(v-road(u))<18: continue
        for j in range(4):
            u1,v1=u+rng.uniform(1,4),v+rng.uniform(-2,2)
            g.stroke((u,v),(u1,v1),.29,.49,'ae7b65')
            if j==2:g.stroke((u,v),(u-1,v+2.6),.25,.49,'ae7b65')
            u,v=u1,v1
    if quarry:
        for i in range(-10,26):
            a=134+i*4
            g.stroke((a-2,-64+i*2.7),(a+2,-70+i*2.7),1,.12,'8c654d')
        for d in (-67,-61):
            g.stroke((94,d-27),(234,d+67.5),.8,.18,'6e6666')
    outer=ring(x,y,w,h)
    strata=[(1.15,'bb8365'),(1.04,'e3b17e'),(.98,'ab7762'),(.82,'a97156'),(.66,'896358'),(.45,'6f5657')]
    for i,(scale,c) in enumerate(strata):
        edge=[(x+(u-x)*scale+(sin(j*1.6)+cos(j*.73))*1.4,y+(v-y)*scale+i*.27+sin(j*2.15)*1.3)
              for j,(u,v) in enumerate(outer)]
        g.patch(edge,.75+i*.25,c)
        if i in (0,2):
            for j in range(4,23,3):
                u,v=edge[j]
                g.patch([(u,v),(u+2,v-1),(x+(u-x)*.91,y+(v-y)*.9)],.88+i*.25,'f0bd83' if i==0 else '815c53')
    if not quarry:
        for i in range(60):
            a=.21*i
            r=.6+i*.43
            g.stroke((x+r*cos(a),y+0.69*r*sin(a)),(x+r*cos(a+.15),y+.69*r*sin(a+.15)),.54,2.4,'e4ad78')
    markings(g,*layout['park'])


def conveyor():
    m=Mesh()
    for x in (-2.8,0,2.8):
        h=2.1+.36*x
        for y in (-.58,.58):
            m.tube((x,y,0),(x,y,h),.10,.10,'536275',5)
    for y in (-.66,.66):
        m.tube((-3.2,y,.95),(3.3,y,3.29),.14,.14,'e9a74f',6)
        for i in range(10):
            x=-3+i*.63
            m.tube((x,y,1.22+.36*x),(x+.54,y,2.09+.36*x),.05,.05,'986144',5)
        m.tube((-3.2,y,1.59),(3.3,y,3.93),.08,.08,'f3be6c',5)
    m.face([(-3.2,-.60,1.10),(3.3,-.60,3.44),(3.3,.60,3.44),(-3.2,.60,1.10)],'394b59')
    return m


def windpump():
    m=Mesh()
    for x in (-1,1):
        for y in (-1,1):
            m.tube((x*.92,y*.8,0),(x*.19,y*.14,4.2),.083,.062,'596678',5)
    for z in (.7,1.7,2.7):
        a,b=.95-.17*z,.78-.14*z
        m.tube((-a,-b,z),(a-.15,-b+.14,z+.85),.045,.04,'986b57',5)
        m.tube((a,-b,z),(-a+.15,-b+.14,z+.85),.045,.04,'986b57',5)
    m.tube((0,-.42,4.3),(0,.48,4.3),.19,.14,'604f52')
    m.face([(0,.30,4.25),(.7,2.0,4.75),(.70,2.02,4.06)],'d8834e')
    for i in range(12):
        def blade(rad,angle):
            a=angle+i*tau/12
            return (rad*cos(a),-.4-.10*cos(a),4.3+rad*sin(a))
        m.face([blade(.36,0),blade(1.46,0),blade(1.5,.36),blade(.35,.15)],'b3bebc' if i%3 else 'd77b52')
    return m


def chock():
    m=Mesh()
    rail=[(-.65,-.50,0),(.65,-.50,0),(.48,-.50,.78)]
    back=[(x,.5,z) for x,y,z in rail]
    m.rings(rail,back,'e59c3e')
    m.face(rail,'f8c44e')
    m.face(back,'9e5e49')
    return m


def truck():
    base, skip = Mesh(), Mesh()
    base.box(0,0,.53,5,1.8,.48,'3e5061')
    for x in (-1.68,1.68):
        for s in (-1,1):
            base.tube((x,s*.76,.6),(x,s*1.12,.6),.61,.61,'343645',10)
            base.tube((x,s*1.12,.6),(x,s*1.16,.6),.28,.28,'a7a5a1',9)
    base.box(-2.2,0,1.01,.67,1.5,.7,'50a8aa')
    base.box(-2.2,0,1.71,.66,1.49,.33,'355367')
    base.box(-2.2,0,2.04,.8,1.63,.12,'d1d9bf')
    def edge(l,w,z):
        return [(-l,-w,z),(l,-w,z),(l,w,z),(-l,w,z)]
    bottom, lip, inside=edge(1.72,.72,1.18),edge(2.12,1,2.17),edge(1.99,.85,2.16)
    skip.rings(bottom,lip,'e68442')
    skip.rings(lip,inside,'ffc66a')
    skip.rings(inside,bottom,'864e46')
    skip.face(bottom,'694e48')
    for x in (-1.32,-.4,.52,1.44):
        skip.tube((x,-.74,1.19),(x+.12,-1.02,2.13),.06,.07,'f0a75c',5)
    return base,skip


def gravel():
    m=Mesh(ink=False)
    colors=['a49b88','bcb6a1','817b76','d0c0a3','92897e']
    rng=Random(81)
    rim=[(cos(i*tau/24),sin(i*tau/24),0) for i in range(24)]
    crest=[(.58*x,.58*y,.15+rng.random()*.04) for x,y,_ in rim]
    for i in range(24):
        j=(i+1)%24
        m.face([rim[i],rim[j],crest[j],crest[i]],rng.choice(colors))
        m.face([crest[i],crest[j],(0,0,.22)],rng.choice(colors))
    return m


def wind():
    m=Mesh(ink=False)
    for strand in range(4):
        for j in range(20):
            def tip(i,dy):
                t=i/20
                r=.26+1.78*t
                a=t*7.3+strand*1.57
                return (r*cos(a)+.83*t,r*sin(a),.6+4.0*t+dy)
            m.face([tip(j,0),tip(j+1,0),tip(j+1,.18+strand*.026),tip(j,.18+strand*.026)],['ffce91','e5a56f','f5bc83','d4976b'][strand])
    return m


if __name__ == '__main__':
    layouts=json.loads((GAME/'bahnen.json').read_text())
    base,skip=truck()
    meshes={'tipperBase':base,'tipperBed':skip,'quarryGravel':gravel(),'conveyor':conveyor(),'dustSpiral':wind(),'windPump':windpump(),'chock':chock()}
    for key in ('staubtrichter','kippwerk'):
        layout=layouts[key]
        for height in (180,240):
            g=Terrain(height)
            desert(g,layout,'tipper' in layout)
            meshes[layout['ground']+str(height)]=g
    save(GAME/'assets/aussenhoefe.bin',meshes)
