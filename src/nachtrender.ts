import Phaser from "phaser";
import { fieldHeight } from "./bildraum";
import { ersatz } from "./ersatzbild";
import { DICHTE, geladen, gerendert, kartenId, kartenIn, ladeKarte, licht, notiz } from "./nachtkarte";
import { figurenblaetter, ladeFiguren, Nachtfiguren, sonne, tiefe } from "./nachtfiguren";
import { wagenVorab } from "./nachtwagen";
import { nachtton } from "./nachtton";
import { Windsaecke } from "./windsack";
import { Treibeis } from "./treibeis";
import { Stadtleben } from "./stadtleben";
import { Sandwind } from "./sandwind";
import { wasserlauf } from "./wasserlauf";
import type { Anlauf } from "./anfahrten";
import { kegel } from "./stadthof-bild";
import reiheStadt from "./assets/studie/reihe-stadt.webp";
import reiheEis from "./assets/studie/reihe-eis.webp";
import tiereStadt from "./assets/studie/kleintiere-nacht.webp";
import tiereEis from "./assets/studie/kleintiere-tag.webp";
import huegelEis from "./assets/studie/huegel-tag.webp";
import sandwind from "./assets/studie/sandwind.webp";
import buschDschungel from "./assets/studie/busch-dschungel.webp";

// The rendered picture (Stefan, 6 December 2026: it ran smoothest on his phone, and the game moves over to it course
// by course): the workshop (`werkstatt/nachtrender`) builds a course as a 3D scene in Blender from the game's own
// data (road, banks, blocks, street lamps, the yard's models, parked cars), with wet asphalt and paving as materials
// and the lamps as lights, and Cycles renders it through the game's camera, 38.7 degrees off the vertical. The
// picture (`nachtkarte.ts`) lies under the car as the course's ground, banks, buildings and yard; whatever moves is
// a rendered sprite (`nachtfiguren.ts`), and the comic layer rests. The yard's models are cut out of the picture
// once more (`vorn`): each piece lies over whatever stands behind it. A course without a picture keeps the game's.
const ERSETZT = [
    // The game's own banks, yard backdrop, far surroundings and prop sprites, which the picture and its sprites
    // replace. The city yards' vans, trains and bridge (`stadthof`) still show as the game draws them.
    "anlauf-waende",
    "hof-kulisse",
    "anlauf-umland",
    "anlauf-fernstrasse",
    "stadt-fernkorridor",
    "kleinteile",
  ],
  // Past the picture's edge: the night, or by day the snow, the sand or the forest in the tone the painted maps hold
  // at their rims.
  SCHEINWERFER = 3.4,
  RAND = { nacht: "#06080c", tag: "#8a99af", nachmittag: "#cc966b", dschungel: "#51521e" };

// The sprites' sheets a picture needs before it shows, in its light, and with them the rendered stand-ins for what
// the game paints in code (`nachtton.ts`: the city's scooters, pigeons, bats and newspaper by night, the ice world's
// snowmen, hare and gull by day) and the mounds its snow drift is heaped from (`dickicht.ts`), and the jungle's bushes
// its thicket is heaped from. Otherwise what the game paints in code in the desert and the jungle stays as it paints
// it. The desert's sheet is the streamers of sand a gust blows over the map (`sandwind.ts`).
const DAZU: Record<keyof typeof RAND, [string, string][]> = {
  nacht: [
    ["nachtreihe-stadt", reiheStadt],
    ["nachtkleintiere", tiereStadt],
  ],
  tag: [
    ["tagreihe-eis", reiheEis],
    ["tagkleintiere", tiereEis],
    ["eishuegel", huegelEis],
  ],
  nachmittag: [["sandwind", sandwind]],
  dschungel: [["dschungelbusch", buschDschungel]],
};
const figuren = (id: string) => [...figurenblaetter(licht(id)), ...DAZU[licht(id)].map(([key]) => key)];

function ladeAlles(load: Phaser.Loader.LoaderPlugin, id: string) {
  const karte = ladeKarte(load, id);
  if (figuren(id).every((key) => load.textureManager.exists(key))) return karte;
  ladeFiguren(load, licht(id));
  for (const [key, url] of DAZU[licht(id)]) load.image(key, url);
  return true;
}

const bereit = (textures: Phaser.Textures.TextureManager, id: string) =>
  geladen(textures, id) && figuren(id).every((key) => textures.exists(key));

type Bild = Phaser.GameObjects.Image;

// The car's own light on the ground, added to the picture: a soft warm fan ahead of the nose and a red glow behind
// the tail. Several fans laid over each other, each narrower, give the fan its soft edge.
function lichter(scene: Phaser.Scene) {
  if (scene.textures.exists("nachtkegel")) return;
  const kegel = scene.textures.createCanvas("nachtkegel", 256, 160)!,
    g = kegel.context;
  for (let i = 0; i < 7; i++) {
    const halb = 78 - i * 9,
      verlauf = g.createLinearGradient(0, 0, 256, 0);
    verlauf.addColorStop(0, "rgba(255, 226, 170, 0.16)");
    verlauf.addColorStop(0.55, "rgba(255, 214, 150, 0.06)");
    verlauf.addColorStop(1, "rgba(255, 214, 150, 0)");
    g.fillStyle = verlauf;
    g.beginPath();
    g.moveTo(0, 80 - 5);
    g.lineTo(256, 80 - halb);
    g.lineTo(256, 80 + halb);
    g.lineTo(0, 80 + 5);
    g.fill();
  }
  kegel.refresh();
  const rot = scene.textures.createCanvas("nachtruecklicht", 64, 64)!,
    glut = rot.context.createRadialGradient(32, 32, 0, 32, 32, 32);
  glut.addColorStop(0, "rgba(255, 40, 20, 0.5)");
  glut.addColorStop(1, "rgba(255, 40, 20, 0)");
  rot.context.fillStyle = glut;
  rot.context.fillRect(0, 0, 64, 64);
  rot.refresh();
}

class Nachtrender {
  private readonly scene: Phaser.Scene;
  private readonly kurs: () => string;
  readonly figuren: Nachtfiguren;
  private readonly ton: ReturnType<typeof nachtton>;
  // What moves on a painted ice map besides the game's models: the windsocks' cloth and ice on the river.
  private readonly wind: Windsaecke;
  private readonly treibeis: Treibeis;
  // What lives on a painted night map: the light behind its windows and a lamp that flickers.
  private readonly leben: Stadtleben;
  private readonly sandwind: Sandwind;
  private karte: Bild[] = [];
  private versteckt: Bild[] = [];
  // One fan of light per headlight (Stefan, 7 December 2026: the one fan from the car's middle looked wrong).
  private kegel: Bild[] = [];
  private glut?: Bild;
  private tag = false;

  constructor(scene: Phaser.Scene, kurs: () => string) {
    this.scene = scene;
    this.kurs = kurs;
    this.figuren = new Nachtfiguren(scene, licht(kartenId(kurs(), fieldHeight(scene))));
    this.ton = nachtton(scene);
    this.wind = new Windsaecke(scene);
    this.treibeis = new Treibeis(scene);
    this.leben = new Stadtleben(scene);
    this.sandwind = new Sandwind(scene);
  }

  // The street's tiles, and over them the pieces that can cover a sprite.
  private legen(id: string) {
    const { scene } = this,
      { karte, vorn, lichter, wind, dach, sand } = notiz(id)!,
      dichte = karte.dichte ?? DICHTE;
    for (let i = 0; i < karte.spalten * karte.zeilen; i++)
      this.karte.push(
        scene.add
          .image(
            karte.x + ((i % karte.spalten) * karte.schritt[0]) / dichte,
            karte.y + (Math.floor(i / karte.spalten) * karte.schritt[1]) / dichte,
            `nachtrender-${id}-${i}`,
          )
          .setOrigin(0)
          .setScale(1 / dichte)
          .setDepth(-1.4),
      );
    const stuecke = scene.textures.get(`nachtrender-${id}-vorn`);
    for (const [i, v] of vorn.entries()) {
      if (!stuecke.has(String(i))) stuecke.add(i, 0, v.sx, v.sy, v.w, v.h);
      this.karte.push(
        scene.add
          .image(v.x, v.y, stuecke, i)
          .setOrigin(0)
          .setScale(1 / dichte)
          .setDepth(tiefe(v.fuss))
          .setName("nachtvorn"),
      );
    }
    this.wind.zeigen(wind, sonne(licht(id)));
    // A lamp that flickers dims the sprites near it too.
    this.figuren.lichter = this.leben.zeigen(id) ?? lichter;
    this.sandwind.zeigen(sand);
    // Ice drifts only on the ice world's rivers; the jungle's water flows plain under its painting.
    if (licht(id) !== "tag") return;
    const feld = {
      x: karte.x,
      y: karte.y,
      w: (karte.spalten * karte.schritt[0]) / dichte,
      h: (karte.zeilen * karte.schritt[1]) / dichte,
    };
    const bahn = (scene as unknown as { bahn: Anlauf }).bahn;
    this.treibeis.zeigen(wasserlauf(this.kurs(), fieldHeight(scene), bahn), feld, dach);
  }

  // The game's own picture again: what the last rendered one hid shows.
  private abbauen() {
    for (const k of this.karte) k.destroy();
    this.karte = [];
    for (const altes of this.versteckt) if (altes.active) altes.setVisible(true);
    this.versteckt = [];
    this.figuren.aus();
    this.wind.zeigen();
    this.treibeis.zeigen();
    this.leben.zeigen();
    this.sandwind.zeigen();
    kegel.an = true;
    ersatz.zeichnen = undefined;
  }

  // A picture that is not there yet loads, and shows if its course is still the one played.
  private nachladen(id: string) {
    const { load } = this.scene;
    if (!ladeAlles(load, id)) return;
    load.once("complete", () => {
      if (kartenId(this.kurs(), fieldHeight(this.scene)) === id) this.zeigen();
    });
    load.start();
  }

  // The rendered street of this course, or the game's own picture where there is none.
  zeigen = () => {
    const { scene } = this,
      id = kartenId(this.kurs(), fieldHeight(scene));
    this.abbauen();
    // The sheets' frames first: what hears of the light places sprites of them.
    this.figuren.fertig();
    // What the game paints itself in a picture's light hears which light shows, if any (`dickicht.ts`, `bergetor.ts`,
    // `blechteile.ts`, `fahrspuren.ts`).
    scene.events.emit("renderlicht", bereit(scene.textures, id) ? licht(id) : undefined);
    if (!notiz(id)) return this.ton.aus();
    if (!bereit(scene.textures, id)) {
      this.ton.aus();
      return this.nachladen(id);
    }
    this.tag = licht(id) !== "nacht";
    this.figuren.setzeLicht(licht(id));
    this.legen(id);
    // The painted sprites take the night's tint only at night; by day only their rendered stand-ins come in.
    this.ton.an(this.tag);
    kegel.an = false;
    ersatz.zeichnen = this.figuren.zeichnen;
    scene.cameras.main.setBackgroundColor(RAND[licht(id)]);
    this.versteckt = scene.children.list.filter((o) => ERSETZT.includes(o.name)) as Bild[];
    for (const altes of this.versteckt) altes.setVisible(false);
    lichter(scene);
    if (!this.kegel.length)
      this.kegel = [0, 1].map(() =>
        scene.add
          .image(0, 0, "nachtkegel")
          .setOrigin(0, 0.5)
          .setDepth(2.9)
          .setBlendMode(Phaser.BlendModes.ADD),
      );
    this.glut ??= scene.add.image(0, 0, "nachtruecklicht").setDepth(2.9).setBlendMode(Phaser.BlendModes.ADD);
  };

  // The other pictures of this format and light, which is to say of this world, behind the game, so a course chosen
  // next has its own at once. All worlds' pictures together would be tens of MB on a phone.
  vorrat = () => {
    const { load } = this.scene,
      hier = kartenId(this.kurs(), fieldHeight(this.scene)),
      welt = kartenIn(fieldHeight(this.scene) > 200 ? "hoch" : "quer").filter(
        (id) => licht(id) === licht(hier),
      );
    if (load.isLoading() || !notiz(hier)) return;
    if (welt.filter((id) => ladeKarte(load, id)).length) load.start();
  };

  // After the sprites are placed: the car's light turns with it on the ground, which the view foreshortens up the
  // screen.
  scheinwerfer = () => {
    const { wagen } = this.figuren,
      // By day the car's light does not show on the ground.
      an = this.karte.length > 0 && wagen.da && !this.tag;
    for (const k of this.kegel) k.setVisible(an);
    this.glut?.setVisible(an);
    if (!this.karte.length) return;
    this.ton.neue();
    if (!an) return;
    const dx = Math.cos(wagen.winkel),
      dy = -0.78 * Math.sin(wagen.winkel),
      // Across the car, to its headlights, 3.4 units either side of its middle.
      qx = -Math.sin(wagen.winkel) * SCHEINWERFER,
      qy = -0.78 * Math.cos(wagen.winkel) * SCHEINWERFER;
    for (const [i, k] of this.kegel.entries())
      k.setPosition(wagen.x + dx * 12 + (i ? qx : -qx), wagen.y + dy * 12 + (i ? qy : -qy))
        .setRotation(Math.atan2(dy, dx))
        .setScale(0.5 * Math.hypot(dx, dy), 0.17)
        .setAlpha(0.9);
    this.glut!.setPosition(wagen.x - dx * 17, wagen.y - dy * 17).setScale(0.55);
  };
}

// The pictures of the course the game opens on load with the game's own, so its first frame is already the rendered
// one, and the game paints no picture of its own for a course whose rendered one is there (`ersatz.bild`).
export function ladeNachtrender(load: Phaser.Loader.LoaderPlugin, kurs: string) {
  if (!gerendert()) return;
  if (notiz(kartenId(kurs, fieldHeight(load.scene)))) {
    ladeAlles(load, kartenId(kurs, fieldHeight(load.scene)));
    wagenVorab(licht(kartenId(kurs, fieldHeight(load.scene))));
  }
  ersatz.bild = (id, height) => bereit(load.textureManager, kartenId(id, height));
}

export function nachtrender(scene: Phaser.Scene, kurs: () => string) {
  if (!gerendert()) return;
  const render = new Nachtrender(scene, kurs);
  render.zeigen();
  scene.time.delayedCall(1500, render.vorrat);
  scene.events.on("bahnstart", render.zeigen);
  scene.events.on("prerender", render.scheinwerfer);
  scene.events.once("shutdown", () => {
    ersatz.zeichnen = ersatz.bild = undefined;
    scene.events.off("bahnstart", render.zeigen);
    scene.events.off("prerender", render.scheinwerfer);
  });
}
