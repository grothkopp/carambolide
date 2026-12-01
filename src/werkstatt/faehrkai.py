"""Build the Kapok ferry basin and the two moving crossing decks."""
from random import Random
import json
from biome import GAME, Terrain, jungle, markings
from mesh import Mesh, save


def ferry():
    deck = Mesh()
    for edge in (-1, 1):
        deck.tube((-3.75, edge * 1.53, .16), (3.75, edge * 1.53, .16), .31, .31, "704f41", 7)
    for i, wood in enumerate(["af7245","d19b60","c68b51","deb17a"] * 4):
        deck.box(-3.52+i*.47, 0, .30, .45, 3.70, .16, wood)
    for edge in (-1, 1):
        for x in (-2.85, 2.85):
            deck.box(x, edge*1.72, .46, .22, .21, .53, "39545a")
            deck.box(x, edge*1.72, .9, .25, .24, .12, "f3c14a")
    deck.box(0, 1.52, .45, 1.2, .34, .3, "277874")
    return deck


def floe():
    ice = Mesh()
    rim = [(-3.56,-1.62),(-2.2,-1.87),(2.87,-1.77),(3.75,-1.04),(3.62,1.52),(1.04,1.86),(-3.3,1.6),(-3.73,.5)]
    lower = [(x,y,.03) for x,y in rim]
    top = [(x*.98,y*.96,.44) for x,y in rim]
    ice.rings(lower,top,"4e9fb7")
    ice.face(top,"caedf3")
    for x,y,dx,dy in [(-2.7,.32,1.12,-.75),(-1.6,-.43,.8,.42),(.9,.91,.92,-.65),(1.82,.26,1.4,.22)]:
        ice.face([(x,y,.46),(x+dx,y+dy,.46),(x+dx*.42,y+dy*.42+.09,.46)],"74b7cf")
    return ice


def quay(layout, height):
    g=Terrain(height)
    jungle(g)
    x,y,rx,ry=layout["rinne"]
    # Straight cut where the cable runs, with a timber causeway left at its southern edge.
    for extra,z,c in [(4,.84,"836e50"),(1.7,.99,"6c9c86"),(0,1.16,"297f83")]:
        g.rect(x-rx-extra,y-ry-extra,2*(rx+extra),2*(ry+extra),z,c)
    g.rect(x-rx+2,y-ry+1,2*rx-4,2*ry-3,1.28,"309799")
    rng=Random(191)
    for _ in range(85):
        a,b=rng.uniform(x-rx+2,x+rx-8),rng.uniform(y-ry+2,y+ry-3)
        g.stroke((a,b),(a+rng.uniform(1,6),b-.6),.54,1.6,rng.choice(["60b5ae","86c8ac","267f87"]))
    for side in (-1,1):
        end=x+side*(rx+4)
        g.stroke((end,y-ry),(end,y+ry),2.6,1.70,"906541")
        for dock in (-24,24):
            for i in range(5):
                g.rect(end-4,dock-9+i*4,8,3.8,1.84,"cca06a" if i%2 else "b78653")
            g.rect(end-4,dock-1,8,1.5,2,"ffcc60")
    # The tow cable lies just outside the east edge of the moving deck.
    g.stroke((x+rx+2,y-ry-6),(x+rx+2,y+ry+5),.72,2.1,"44565b")
    for i in range(18):
        g.rect(x-rx-7+i*3.8,ry+5,3.35,16,1.5,"be9963" if i%3 else "987b53")
    markings(g,*layout["park"])
    return g


if __name__=="__main__":
    layout=json.loads((GAME/"bahnen.json").read_text())["seilfaehre"]
    meshes={"ferryDeck":ferry(),"iceFloe":floe()}
    for h in (180,240):
        meshes[layout["ground"]+str(h)]=quay(layout,h)
    save(GAME/"assets/faehrkai.bin",meshes)
