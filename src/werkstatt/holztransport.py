"""Generate the three timber yards and their moving parts for live and baked rendering."""
from math import sin, cos, exp
from random import Random
import json
from biome import GAME, Terrain, markings, flakes
from mesh import Mesh, save


def forest(g, layout, seed):
    rng = Random(seed)
    g.rect(-87,-510,500,1020,-1,'52795b')
    for y in range(-400,451,80):
        g.strip(lambda x:y+sin(x/36+y)*10+cos(x/57)*7,18,-.8,'608d60',12)
        g.strip(lambda x:y+sin(x/36+y)*10+cos(x/57)*7,7,-.6,'488779',12)
    flakes(g,rng,420,['8ea557','9eab64','466f58'],3,(-78,401,-477,475),-.43)
    lane=lambda x:4+17*sin((x+seed)/55)
    for w,z,c in [(71,-.25,'6d8b54'),(62,0,'9c9b60'),(55,.15,'bb9b67')]:
        g.strip(lane,w,z,c,9)
    for _ in range(160):
        x=rng.uniform(-50,371);y=lane(x)+rng.uniform(-48,49);d=rng.uniform(1,3)
        g.patch([(x-d,y),(x,y-d*.32),(x+d,y-.1),(x-.2,y+.46*d)],.35,rng.choice(['ab855e','c6ab77','a99d62']))
    markings(g,*layout['park'])


def timberway(g, key):
    if key=='wurzelbogen':
        line=lambda x:-3+12*sin((x-155)/53)
        g.strip(line,16,.47,'917853')
        g.strip(line,14,.62,'c2ac76')
        # The bank lifts gently beyond the arch and fades back to the dirt at the eastern end.
        g.patch([(148,-16),(179,-19),(223,-14),(228,13),(181,18),(148,14)],.70,'957250')
        g.patch([(148,-16),(179,-19),(223,-14),(226,10),(181,15),(148,12)],.84,'d6b879')
        for x in range(151,222,6):
            g.stroke((x,-11),(x+1,10),.55,.93,'b59461')
    if key=='stauholz':
        stream=lambda x:-52+14*sin((x-128)/54)-8*cos(x/31)
        for w,z,c in [(22,.51,'718b59'),(19,.62,'39796e'),(14,.72,'4a9e85')]:
            g.strip(stream,w,z,c,8)
        for x in range(-45,371,9):
            y=stream(x)+3*sin(1.7*x)
            g.stroke((x,y),(x+5,y-.4),.84,.85,'8ccab0')
        for x in range(140,278,6):
            g.rect(x,-21,4.7,36,.57,'be9362' if x%4 else 'c79e69')
            g.stroke((x+1,-16),(x+4,10),.5,.71,'a17b55')
    if key=='kronenwinde':
        # The timber crib encloses a flooded cutting. Only the west and east landings line up.
        g.rect(142,-43,52,78,.53,'796e50')
        g.rect(145,-40,46,72,.63,'398a82')
        for y in range(-37,31,5):
            for x in (149,163,178):
                g.stroke((x,y),(x+6,y+.5*sin(y)),.65,.78,'76bda4')
        for x in (136,191):
            for i in range(4):g.rect(x+2*i,-18,1.7,36,.82,'cbb081' if i%2 else 'b48d62')
        path=lambda x:45*exp(-((x-168)/64)**4)
        g.strip(path,8,.50,'d4b377',5)
        for x in range(117,223,8):
            y=path(x)
            g.stroke((x,y+3),(x+3,y+3),.5,.73,'a58b5e')


def arch():
    m=Mesh();pts=[(0,-4.8,0),(.04,-4.45,2.1),(.2,-3.6,3.8),(.24,-1.3,4.2),(-.06,.9,4.15),(-.05,3.1,3.75),(.07,4.3,2.2),(0,4.8,.2)]
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        m.tube(a,b,.55-.02*i,.58-.02*i,'845941' if i%3 else '996d46',9)
    for y in (-2.8,-1.7,.1,2.3):
        m.tube((0,y,4.2),(.05,y-.12,3.4),.07,.05,'618548',6)
        m.tube((.05,y-.12,3.4),(.02,y+.21,3.1),.05,.03,'8aaa55',5)
    for y in (-3.9,1.8):
        m.tube((0,y,3.8),(1,y+.5,4.6),.21,.06,'916245',7)
        m.face([(1,y+.5,4.6),(1.72,y+.42,4.75),(1.6,y+.98,4.57)],'93b258')
    return m


def stump():
    m=Mesh()
    m.tube((0,0,.03),(0,0,.79),.8,.50,'80563e')
    for i in range(5):
        a=i*1.257
        m.tube((0,0,.34),(1.4*cos(a),1.4*sin(a),.04),.27,.05,'916644',6)
    return m


def trunk():
    m=Mesh()
    m.tube((-3.2,0,.56),(3.2,0,.54),.57,.49,'875b3e',10)
    for x,s in [(-3.2,-1),(3.2,1)]:
        m.tube((x,0,.55),(x+s*.02,0,.55),.45,.42,'efb970',10)
        m.tube((x+s*.02,0,.55),(x+s*.03,0,.55),.21,.20,'ba8050',10)
    m.tube((.54,0,.8),(.94,.49,1.17),.20,.12,'9b7147',7)
    for x in (-1.6,1.6):m.tube((x,0,.55),(x+.12,0,.55),.55,.55,'584d44',10)
    return m


def bridge():
    m=Mesh()
    for i in range(12):
        x=.30+i*.61
        m.box(x,0,0,.55,7.32,.16,'b88452' if i%3 else 'd8a465')
    for y in (-3.52,3.52):
        m.tube((0,y,-.04),(7.35,y,-.04),.12,.12,'62503c',6)
        for x in (.12,3.68,7.23):
            m.tube((x,y,0),(x,y,1.02),.09,.07,'956543',6)
        m.tube((.12,y,1.02),(3.68,y,.86),.045,.045,'d6c793',6)
        m.tube((3.68,y,.86),(7.23,y,1.02),.045,.045,'d6c793',6)
    return m


def winch():
    m=Mesh()
    for x in (-1.7,1.7):
        for y in (-.81,.81):
            m.tube((x,y,.03),(x*.60,y*.76,3.2),.15,.12,'815b43',8)
        m.tube((x,-.82,.15),(x*.58,.56,2.9),.09,.08,'c48e54',6)
    m.box(0,0,2.91,2.55,1.66,.35,'dcaa62')
    m.tube((-1.55,0,1.3),(1.55,0,1.3),.25,.25,'65574b',8)
    for x in (-.7,.7):
        m.tube((x,0,1.3),(x+.13,0,1.3),.76,.76,'c88749',10)
    m.tube((-1,0,2.1),(2.35,.2,4.35),.12,.10,'c39054',7)
    m.tube((0,0,1.9),(2.35,.2,4.35),.10,.08,'7c6449',6)
    m.tube((2.35,-.1,4.35),(2.35,.48,4.35),.37,.37,'b85837',9)
    m.tube((2.35,.07,4.02),(.12,0,1.55),.045,.045,'bbb89a',6)
    for i in range(9):m.tube((i*.13-.53,0,1.3),(i*.13-.43,0,1.3),.5,.52,'a7a185',9)
    return m


if __name__=='__main__':
    courses=json.loads((GAME/'bahnen.json').read_text())
    meshes={'wurzelbogen':arch(),'rootFoot':stump(),'sperrstamm':trunk(),'haengebruecke':bridge(),'canopyWinch':winch()}
    for key,seed in [('wurzelbogen',121),('stauholz',162),('kronenwinde',224)]:
        c=courses[key]
        for h in (180,240):
            g=Terrain(h);forest(g,c,seed);timberway(g,key)
            meshes[c['ground']+str(h)]=g
    save(GAME/'assets/holztransport.bin',meshes)
