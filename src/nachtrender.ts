import Phaser from "phaser";
import { fieldHeight } from "./bildraum";
import { ersatz } from "./ersatzbild";
import { ladeFiguren, Nachtfiguren, tiefe } from "./nachtfiguren";
import { wagenVorab } from "./nachtwagen";
import { nachtton } from "./nachtton";
import { kegel } from "./stadthof-bild";
import reiheStadt from "./assets/studie/reihe-stadt.webp";

const dateien = import.meta.glob<string>("./assets/studie/*-nacht-*-*.webp", {
    eager: true,
    import: "default",
  }),
  notizen = import.meta.glob<Notiz>("./assets/studie/*-nacht-*.json", { eager: true, import: "default" });

// Second graphics study (branch sg/grafik-studie, Stefan, 6 December 2026): the first one relit the game's painted
// picture with a shader and still read as that picture. This one swaps the picture for a rendered one. The
// workshop (`werkstatt/nachtrender`) builds the course as a 3D scene in Blender from the game's own data (road,
// bank pieces, blocks, street lamps, the yard's models, parked cars), with wet asphalt and paving as materials and
// the lamps as lights, and Cycles renders it through the game's camera: 38.7 degrees off the vertical, 4 px per
// unit. The picture lies under the car as the course's ground, banks, buildings and yard; whatever moves is a
// rendered sprite (`nachtfiguren.ts`), and the comic layer rests. `?grafik=render` turns it on, for Backlot only.
// A course lies differently on an upright phone, where the field is 240 units high instead of 180, so each
// format has its own picture (`quer`, `hoch`): two tiles across, three down, each a unit larger than its step so no
// seam shows between them, starting 160 units outside the game's own baked rectangle so a zoomed-out view stays
// inside it. `hoch` is the height of a tile in px. The yard's models are cut out of the picture once more
// (`vorn`): each piece lies over whatever stands behind it.
type Notiz = {
  vorn: { sx: number; sy: number; w: number; h: number; x: number; y: number; fuss: number }[];
  lichter: number[][];
};
const DICHTE = 4,
  BREIT = 2040,
  KARTEN: Record<string, { x: number; y: number; hoch: number }> = {
    "hinterhof-quer": { x: -372, y: -370, hoch: 1655 },
    "hinterhof-hoch": { x: -372, y: -370, hoch: 1735 },
  },
  // The game's own banks, yard backdrop, headlight cones, far surroundings and prop sprites, which the picture
  // and its sprites replace.
  ERSETZT = [
    "anlauf-waende",
    "hof-kulisse",
    "stadthof",
    "anlauf-umland",
    "anlauf-fernstrasse",
    "stadt-fernkorridor",
    "kleinteile",
  ],
  NACHT = "#06080c";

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
  private karte: Bild[] = [];
  private kegel?: Bild;
  private glut?: Bild;

  constructor(scene: Phaser.Scene, kurs: () => string) {
    this.scene = scene;
    this.kurs = kurs;
    this.figuren = new Nachtfiguren(scene);
    this.ton = nachtton(scene);
  }

  // The street's tiles, and over them the pieces that can cover a sprite.
  private legen(id: string, karte: { x: number; y: number; hoch: number }) {
    const { scene } = this,
      notiz = notizen[`./assets/studie/${id.replace("-", "-nacht-")}.json`];
    for (let i = 0; i < 6; i++)
      this.karte.push(
        scene.add
          .image(
            karte.x + ((i % 2) * BREIT) / DICHTE,
            karte.y + (Math.floor(i / 2) * karte.hoch) / DICHTE,
            `nachtrender-${id}-${i}`,
          )
          .setOrigin(0)
          .setScale(1 / DICHTE)
          .setDepth(-1.4),
      );
    const vorn = scene.textures.get(`nachtrender-${id}-vorn`);
    for (const [i, v] of notiz.vorn.entries()) {
      vorn.add(i, 0, v.sx, v.sy, v.w, v.h);
      this.karte.push(
        scene.add
          .image(v.x, v.y, vorn, i)
          .setOrigin(0)
          .setScale(1 / DICHTE)
          .setDepth(tiefe(v.fuss))
          .setName("nachtvorn"),
      );
    }
    this.figuren.lichter = notiz.lichter;
  }

  // The rendered street of this course, or the game's own picture where there is none.
  zeigen = () => {
    const { scene } = this,
      id = this.kurs() + (fieldHeight(scene) > 200 ? "-hoch" : "-quer"),
      karte = KARTE(this.kurs(), fieldHeight(scene));
    for (const k of this.karte) k.destroy();
    this.karte = [];
    this.figuren.aus();
    kegel.an = true;
    ersatz.zeichnen = undefined;
    if (!karte) return this.ton.aus();
    this.legen(id, karte);
    this.ton.an();
    kegel.an = false;
    ersatz.zeichnen = this.figuren.zeichnen;
    // Past the picture's edge there is only the night.
    scene.cameras.main.setBackgroundColor(NACHT);
    for (const altes of scene.children.list)
      if (ERSETZT.includes(altes.name)) (altes as Bild).setVisible(false);
    lichter(scene);
    this.kegel ??= scene.add
      .image(0, 0, "nachtkegel")
      .setOrigin(0, 0.5)
      .setDepth(2.9)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.glut ??= scene.add.image(0, 0, "nachtruecklicht").setDepth(2.9).setBlendMode(Phaser.BlendModes.ADD);
  };

  // After the sprites are placed: the car's light turns with it on the ground, which the view foreshortens up the
  // screen.
  licht = () => {
    const { wagen } = this.figuren,
      an = this.karte.length > 0 && wagen.da;
    this.kegel?.setVisible(an);
    this.glut?.setVisible(an);
    if (!this.karte.length) return;
    this.ton.neue();
    if (!an) return;
    const dx = Math.cos(wagen.winkel),
      dy = -0.78 * Math.sin(wagen.winkel);
    this.kegel!.setPosition(wagen.x + dx * 13, wagen.y + dy * 13)
      .setRotation(Math.atan2(dy, dx))
      .setScale(0.5 * Math.hypot(dx, dy), 0.42);
    this.glut!.setPosition(wagen.x - dx * 17, wagen.y - dy * 17).setScale(0.55);
  };
}

const KARTE = (id: string, height: number) => KARTEN[id + (height > 200 ? "-hoch" : "-quer")];

// With `?grafik=render`, the study's pictures load with the game's own, so the first picture is already the
// rendered one, and the game paints no picture of its own for a course the study has one of.
export function ladeNachtrender(load: Phaser.Loader.LoaderPlugin) {
  if (new URLSearchParams(location.search).get("grafik") !== "render") return;
  for (const [pfad, url] of Object.entries(dateien))
    load.image("nachtrender-" + pfad.replace(/^.*\/|-nacht|\.webp$/g, ""), url);
  ladeFiguren(load);
  load.image("nachtreihe-stadt", reiheStadt);
  wagenVorab();
  ersatz.bild = (id, height) => !!KARTE(id, height);
}

export function nachtrender(scene: Phaser.Scene, kurs: () => string) {
  const render = new Nachtrender(scene, kurs);
  render.figuren.fertig();
  render.zeigen();
  scene.events.on("bahnstart", render.zeigen);
  scene.events.on("prerender", render.licht);
  scene.events.once("shutdown", () => {
    ersatz.zeichnen = ersatz.bild = undefined;
    scene.events.off("bahnstart", render.zeigen);
    scene.events.off("prerender", render.licht);
  });
}
