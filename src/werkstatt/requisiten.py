"""Palms and timber, pack ice and brickworks for the three driving courts."""
from math import cos, sin, tau
from random import Random
from mesh import Mesh

INK, STEEL, CREAM = "34394c", "8798a0", "f7eac8"
BARK, CORE, RUST = "845035", "e8ac63", "a04d38"
ORANGE, SNOW, ICE = "f38743", "e9f9f8", "96dce5"


def logs():
    m = Mesh()
    for x,y,z in [(-.08,-.54,.56),(.08,.54,.56),(0,0,1.43)]:
        m.tube((x-2.52,y,z),(x+2.52,y,z),.54,.51,BARK,10)
        for end in (-1,1):
            t=x+end*2.52
            m.tube((t,y,z),(t+end*.015,y,z),.47,.47,CORE,10)
            m.tube((t+end*.02,y+.035,z),(t+end*.03,y+.035,z),.2,.2,"b37748",9)
        # Split bark catches light along the tangent the driving camera actually sees.
        for start,end,sy,sz,tone in [
            (-2.32,-1.59,-.76,.66,"bf885c"),(-1.11,.61,-.77,.65,"a26945"),
            (.88,2.25,-.55,.84,"c88f5a"),(-.83,1.55,-.96,.28,"5c4238"),
            (-1.88,-.36,-.30,.95,"a5744b")]:
            m.tube((x+start,y+sy*.54,z+sz*.54),(x+end,y+sy*.54,z+sz*.54),
                   .027,.008,tone,4)
        for band in (-1.35,1.14):
            m.tube((band,y,z),(band+.11,y,z),.552,.552,"473e3b",10)
    return m


def plow():
    m=Mesh()
    section=[(-1.06,.12),(-.58,.44),(-.19,1.17),(-.27,1.65),(-.64,1.62),(-.53,1.14),(-.79,.58)]
    a=[(-2.6,y,z) for y,z in section]
    b=[(2.6,y,z) for y,z in section]
    m.rings(a,b,ORANGE)
    m.face(a[::-1],RUST)
    m.face(b,RUST)
    m.box(0,-.96,.06,5.2,.25,.13,STEEL)
    for x in (-2.26,2.26):
        m.tube((x,-.3,1.53),(x,-.31,2.18),.055,.052,CREAM)
    for x in (-1.72,1.72):
        m.tube((x,-.19,1.12),(x*.4,.80,.37),.13,.14,INK)
        m.box(x*.4,.48,.16,.28,1.16,.19,STEEL)
    m.box(0,.82,.22,1.64,.42,.3,INK)
    for x in (-1.85,-.95,.96,1.86):
        m.face([(x,-.53,1.15),(x+.27,-.53,1.15),(x+.55,-.646,1.59),(x+.28,-.646,1.59)],CREAM)
    return m


def skip():
    m=Mesh()
    def rim(l,w,z):
        return [(-l,-w,z),(l,-w,z),(l,w,z),(-l,w,z)]
    bottom, lip, inside=rim(1.97,.83,.14),rim(2.6,1.10,1.55),rim(2.45,.95,1.48)
    m.rings(bottom,lip,"3f8e93")
    m.rings(lip,inside,"a7c7b5")
    floor=rim(1.82,.70,.41)
    m.rings(inside,floor,"294d5a")
    m.face(floor,"303b46")
    for x in (-1.63,-.52,.52,1.63):
        for s in (-1,1):
            m.tube((x,s*.84,.22),(x,s*1.10,1.46),.065,.07,"467a7b",5)
    for x in (-2.2,2.2):
        m.box(x,-1.1,1.18,.49,.06,.22,CREAM)
    m.box(-.55,-.04,.46,1.77,.52,.16,BARK,.32)
    m.box(.54,-.22,.55,1.39,.68,.14,RUST,-.37)
    return m


def palm():
    m=Mesh()
    path=[(0,0,0),(.09,.03,1.4),(.42,.18,2.9),(.69,.24,4.35),(.75,.28,5.23)]
    for i,(a,b) in enumerate(zip(path,path[1:])):
        r=.41-.055*i
        m.tube(a,b,r,r*.79,BARK,7)
        m.tube(a,tuple(.9*u+.1*v for u,v in zip(a,b)),r+.021,r*.98,"c49660",7)
    x,y,z=path[-1]
    for i in range(10):
        a=tau*i/10+.22
        d=(cos(a),sin(a)); w=(-d[1],d[0])
        reach=2.32+(i%3)*.33
        def leaf(t,off,h):
            return (x+reach*d[0]*t+w[0]*off,y+reach*d[1]*t+w[1]*off,z+h)
        tone=("2f8561","48a05a","549a46","36845e")[i%4]
        for j in range(4):
            t=j/4
            height=sin(t*3.4)*.79-t*t*.61
            next_h=sin((t+.25)*3.4)*.79-(t+.25)**2*.61
            start=leaf(t,0,height); tip=leaf(t+.25,0,next_h)
            for s in (-1,1):
                wing=leaf(t+.31,s*(.12+.33*sin((t+.12)*3.25)),height-.14)
                pts=[start,tip,wing]
                m.face(pts if s==1 else pts[::-1],tone if s==1 else "83b858")
        m.tube((x,y,z-.18),leaf(.55,0,.62),.068,.022,"a6c45f",5)
    return m


def jetty():
    m=Mesh()
    for x in (-3.05,3.05):
        for y in (-1.57,1.57):
            m.tube((x,y,0),(x,y,3.37),.18,.14,BARK)
    for j in range(13):
        m.box(-3.04+j*.51,0,.55,.49,3.68,.22,"b78353" if j%3 else CORE)
    for s in (-1,1):
        m.face([(-3.64,s*2.19,3.14),(3.64,s*2.19,3.14),(3.64,0,4.34),(-3.64,0,4.34)][::s],"3f8b86")
        for j in range(12):
            x=-3.48+j*.63
            m.tube((x,s*2.19,3.15),(x,0,4.35),.048,.048,"79aca0",5)
    m.box(-1.1,0,.8,1.44,.95,.83,RUST)
    return m


def floe():
    m=Mesh()
    rim=[(-3.2,-.63),(-2.6,-1.45),(-.9,-1.78),(1.54,-1.35),(3.14,-.38),(2.65,.91),(.47,1.43),(-2.22,1.16)]
    low=[(x*.94,y*.94,0) for x,y in rim]
    lip=[(x,y,.58+(i%3)*.17) for i,(x,y) in enumerate(rim)]
    m.rings(low,lip,"70bdd8")
    top=[(x*.81,y*.77,z+.3) for x,y,z in lip]
    m.rings(lip,top,"b4eaf3")
    for i in range(len(top)):
        m.face([top[i],top[(i+1)%len(top)],(.34,.1,1.18)],SNOW)
    return m


def cabin():
    m=Mesh()
    for y in (-1.36,1.36):
        m.box(0,y,.09,6.12,.28,.28,INK)
    m.box(0,0,.39,5.63,3.13,2.62,"d56947")
    m.box(0,0,2.97,6.09,3.54,.24,"455269")
    m.box(-.13,.08,3.20,5.8,3.29,.17,SNOW)
    m.box(1.41,.63,3.34,.4,.4,1.04,STEEL)
    m.box(-1.66,-1.58,.45,1.06,.09,2.03,"315563")
    m.box(.58,-1.595,1.49,2.05,.10,.9,CREAM)
    for x in (.12,1.05):
        m.box(x,-1.66,1.61,.80,.07,.63,"6297ae")
    m.box(1.98,-1.60,.79,.51,.10,.49,ORANGE)
    return m


def windsock():
    m=Mesh()
    m.tube((0,0,0),(0,0,4.05),.09,.07,INK)
    m.tube((0,0,3.52),(.32,0,3.9),.035,.035,STEEL)
    path=[(.25,0,3.99),(.91,.03,4.03),(1.51,.06,3.94),(2.08,.18,3.78),(2.54,.24,3.65)]
    for i,(a,b) in enumerate(zip(path,path[1:])):
        m.tube(a,b,.38-.065*i,.315-.065*i,ORANGE if i%2==0 else CREAM,8)
    return m


def warehouse():
    m=Mesh()
    m.box(0,0,0,8.05,4.35,4.07,"b26952")
    rng=Random(72)
    for j in range(6):
        for i in range(9):
            x=-3.7+.86*i+(.35 if j%2 else 0)
            if abs(x-.99)<1.72 or rng.random()<.54: continue
            m.box(x,-2.185,.31+j*.53,.59,.055,.16,rng.choice(("ca8062","965b51")))
    m.box(1.04,-2.22,0,3.25,.17,3.26,"494754")
    m.box(1.04,-2.33,.06,2.96,.09,2.92,"788483")
    for j in range(9):
        m.box(1.04,-2.39,.22+j*.31,2.96,.05,.052,"4f6268")
    m.box(-2.81,-2.23,1.56,1.37,.13,1.44,CREAM)
    for x in (-3.12,-2.48):
        m.box(x,-2.32,1.7,.5,.08,1.13,"435663")
    for j in range(3):
        x=-4.17+j*2.78
        a=[(x,-2.29,4.04),(x+2.78,-2.29,4.04),(x+.47,-2.29,5.19)]
        b=[(u,2.29,w) for u,_,w in a]
        m.rings(a,b,"687486")
        m.face(a,"865b54")
        m.face(b[::-1],"865b54")
        m.face([a[0],a[2],b[2],b[0]],"91b9bd")
    return m


def water_tank():
    m=Mesh()
    for x in (-1.05,1.05):
        for y in (-1.05,1.05):
            m.box(x,y,0,.15,.15,3.43,INK)
    for s in (-1,1):
        m.tube((-1.05,1.05*s,.22),(1.05,1.05*s,3.24),.075,.075,INK)
        m.tube((-1.05,1.05*s,3.24),(1.05,1.05*s,.22),.075,.075,INK)
    m.tube((0,0,3.17),(0,0,5.77),1.69,1.69,"bf7158",12)
    for z in (3.4,4.61,5.6):
        m.tube((0,0,z),(0,0,z+.1),1.73,1.73,INK,12)
    m.tube((0,0,5.76),(0,0,6.39),1.83,.21,"738990",12)
    return m


def models():
    return dict(jungleLogs=logs(), icePlow=plow(), citySkip=skip(), kapokPalm=palm(),
                timberShed=jetty(), iceBank=floe(), iceCabin=cabin(), windSock=windsock(),
                brickWorks=warehouse(), waterTower=water_tank())
