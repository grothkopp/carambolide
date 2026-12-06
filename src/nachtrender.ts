import Phaser from "phaser";
import { fieldHeight } from "./bildraum";
import wagenblatt from "./assets/studie/wagen-nacht.webp";
import { kegel } from "./stadthof-bild";

const dateien = import.meta.glob<string>("./assets/studie/*-nacht-*-*.webp", {
  eager: true,
  import: "default",
});

// Second graphics study (branch sg/grafik-studie, Stefan, 6 December 2026): the first one relit the game's painted
// picture with a shader and still read as that picture. This one swaps the picture for a rendered one. The
// workshop (`werkstatt/nachtrender`) builds the course as a 3D scene in Blender from the game's own data (road,
// bank pieces, blocks, street lamps), with wet asphalt and paving as materials and the lamps as lights, and
// Cycles renders it through the game's camera: 38.7 degrees off the vertical, 4 px per unit. The picture lies
// under the car as the course's ground, banks and buildings; the car is the game's model rendered the same way in
// 64 headings. `?grafik=render` turns it on, for Backlot only.
// A course lies differently on an upright phone, where the field is 240 units high instead of 180, so each
// format has its own picture (`quer`, `hoch`): two tiles across, three down, each a unit larger than its step so no
// seam shows between them, starting 160 units outside the game's
// own baked rectangle so a zoomed-out view stays inside it. `hoch` is the height of a tile in px.
const DICHTE = 4,
  FELD = 256,
  BREIT = 2040,
  KARTEN: Record<string, { x: number; y: number; hoch: number }> = {
    "hinterhof-quer": { x: -372, y: -370, hoch: 1655 },
    "hinterhof-hoch": { x: -372, y: -370, hoch: 1735 },
  },
  // The game's own banks, yard backdrop, headlight cones and far surroundings, which the picture replaces.
  ERSETZT = [
    "anlauf-waende",
    "hof-kulisse",
    "stadthof",
    "anlauf-umland",
    "anlauf-fernstrasse",
    "stadt-fernkorridor",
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
  private kacheln: Bild[] = [];
  private wagen?: Bild;
  private kegel?: Bild;
  private glut?: Bild;

  constructor(scene: Phaser.Scene, kurs: () => string) {
    this.scene = scene;
    this.kurs = kurs;
  }

  laden() {
    const { load } = this.scene;
    for (const [pfad, url] of Object.entries(dateien))
      load.image("nachtrender-" + pfad.replace(/^.*\/|-nacht|\.webp$/g, ""), url);
    load.spritesheet("wagen-nacht", wagenblatt, { frameWidth: FELD, frameHeight: FELD });
    load.once("complete", this.zeigen);
    load.start();
  }

  // The rendered ground of this course, or the game's own picture where there is none.
  zeigen = () => {
    const { scene } = this,
      id = this.kurs() + (fieldHeight(scene) > 200 ? "-hoch" : "-quer"),
      karte = KARTEN[id];
    for (const k of this.kacheln) k.destroy();
    this.kacheln = [];
    kegel.an = true;
    if (!karte || !scene.textures.exists("wagen-nacht")) return;
    for (let i = 0; i < 6; i++)
      this.kacheln.push(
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
    kegel.an = false;
    // Past the picture's edge there is only the night.
    scene.cameras.main.setBackgroundColor(NACHT);
    for (const altes of scene.children.list)
      if (ERSETZT.includes(altes.name)) (altes as Bild).setVisible(false);
    this.wagen ??= scene.add.image(0, 0, "wagen-nacht", 0).setDepth(3).setName("wagen-nacht");
    lichter(scene);
    this.kegel ??= scene.add
      .image(0, 0, "nachtkegel")
      .setOrigin(0, 0.5)
      .setDepth(2.9)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.glut ??= scene.add.image(0, 0, "nachtruecklicht").setDepth(2.9).setBlendMode(Phaser.BlendModes.ADD);
  };

  // Ground light turns with the car on the ground, which the view foreshortens up the screen.
  private licht(alt: Bild) {
    const a = (this.scene.children.getByName("wagen") as Bild).rotation,
      kurz = 1 / Math.hypot(Math.cos(a), Math.sin(a) / 0.78),
      dx = Math.cos(a) * kurz,
      dy = Math.sin(a) * kurz;
    this.kegel!.setPosition(alt.x + dx * 13, alt.y + dy * 13)
      .setRotation(a)
      .setScale(0.5 * kurz, 0.42);
    this.glut!.setPosition(alt.x - dx * 17, alt.y - dy * 17).setScale(0.55);
  }

  // After the game has placed its approach car: the rendered one takes its place, frame for frame.
  wagenbild = () => {
    const alt = this.scene.children.getByName("anlaufwagen") as Bild | null,
      aktiv = this.kacheln.length > 0;
    const sichtbar = aktiv && !!alt?.visible;
    for (const bild of [this.wagen, this.kegel, this.glut]) bild?.setVisible(sichtbar);
    if (!sichtbar || !alt || !this.wagen) return;
    this.licht(alt);
    this.wagen
      .setPosition(alt.x, alt.y)
      .setFrame(Number(alt.frame.name))
      .setScale((alt.scaleX * alt.frame.width) / FELD);
    for (const name of ["anlaufwagen", "anlaufstange", "anlaufschatten"])
      (this.scene.children.getByName(name) as Bild | null)?.setVisible(false);
  };
}

export function nachtrender(scene: Phaser.Scene, kurs: () => string) {
  const render = new Nachtrender(scene, kurs);
  render.laden();
  scene.events.on("bahnstart", render.zeigen);
  scene.events.on("prerender", render.wagenbild);
  scene.events.once("shutdown", () => {
    scene.events.off("bahnstart", render.zeigen);
    scene.events.off("prerender", render.wagenbild);
  });
}
