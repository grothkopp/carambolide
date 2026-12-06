import Phaser from "phaser";
import type { Model } from "./comic-renderer";
import { Nachtwagen, WAGENBILDER, WAGENFELD } from "./nachtwagen";
import { schaden } from "./wagenschaden";
import plan from "./assets/studie/teile.json";
import dunkel from "./assets/studie/teile-dunkel.webp";
import hell from "./assets/studie/teile-hell.webp";
import stadtplan from "./assets/studie/stadt.json";
import stadtDunkel from "./assets/studie/stadt-dunkel.webp";
import stadtHell from "./assets/studie/stadt-hell.webp";

// The rendered study's moving things (`werkstatt/nachtrender/figuren.py`): each of the game's models the comic
// layer would draw shows as a rendered sprite instead, the car in its damage and paint, bumper, small props and
// their pieces, scrap, the pigeon, the tow truck. A sprite is two pictures, one in the dark and one under a lamp;
// the lit one lies over the dark one the more, the nearer a light of the rendered street stands. All of them sort
// by where they stand on the ground, together with the pieces of the street that can cover them (`tiefe`).
type Bild = Phaser.GameObjects.Image;
type Teil = { x: number; y: number; feld: number; zahl: number; spalten: number; mass: number; fuss: number };
// px per world unit of every sheet (`figuren.py`).
const DICHTE = plan.dichte;
// A part's frames lie on one of two sheet pairs: the props (`teile`) or the city's vehicles (`stadt`).
type Blatt = { teile: Record<string, Teil>; keys: readonly string[]; dunkel: string; hell: string };
type Licht = readonly number[];
const SAETZE: Blatt[] = [
    { teile: plan.teile, keys: ["nachtteile-dunkel", "nachtteile-hell"], dunkel, hell },
    {
      teile: stadtplan.teile,
      keys: ["nachtstadt-dunkel", "nachtstadt-hell"],
      dunkel: stadtDunkel,
      hell: stadtHell,
    },
  ],
  TEILE: Record<string, Teil & { blatt: Blatt }> = {},
  WAGEN: Teil = { x: 0, y: 0, feld: WAGENFELD, zahl: 64, spalten: 1, mass: 7.3, fuss: 0.5 },
  M = 1 / 7.3,
  TAU = 2 * Math.PI,
  // Every model's frame names by heading, `<model>:<heading>`.
  NAMEN: Record<string, string[]> = {};
for (const blatt of SAETZE)
  for (const [name, t] of Object.entries(blatt.teile)) {
    TEILE[name] = { ...t, blatt };
    NAMEN[name] = Array.from({ length: t.zahl }, (_, k) => `${name}:${k}`);
  }

// Where a thing standing at ground height y sorts among the others; the fan of the headlights lies at 2.9.
export const tiefe = (y: number) => 3 + (y + 1000) / 20000;

// How much of a lamp's light reaches a ground point, 1 right under it: the lit street's own falloff.
function schein(x: number, y: number, lichter: readonly Licht[]) {
  let summe = 0;
  for (const l of lichter) {
    const dx = (x - l[0]) * M,
      dy = ((y - l[1]) * M) / 0.78,
      d2 = dx * dx + dy * dy + 18;
    if (d2 < 576) summe += (l[2] * 2.08 * Math.min(1, (24 - Math.sqrt(d2)) / 14)) / (1 + d2 * 0.06);
  }
  return Math.min(1, summe);
}

// The sheets' texture keys, which a rendered picture needs loaded before it shows.
export const FIGURENBLAETTER = SAETZE.flatMap((b) => b.keys);
export function ladeFiguren(load: Phaser.Loader.LoaderPlugin) {
  for (const b of SAETZE) load.image(b.keys[0], b.dunkel).image(b.keys[1], b.hell);
}

export class Nachtfiguren {
  lichter: readonly Licht[] = [];
  // The car as it was last drawn, for the light it throws on the ground.
  readonly wagen = { da: false, x: 0, y: 0, winkel: 0 };
  private readonly scene: Phaser.Scene;
  private readonly blaetter: Nachtwagen;
  private readonly paare: Bild[][] = [];
  // The car has a pair to itself, on the two pictures its sheets are painted into.
  private wagenpaar?: Bild[];
  private readonly seil: Phaser.GameObjects.Rectangle;
  private benutzt = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.blaetter = new Nachtwagen(scene);
    this.seil = scene.add.rectangle(0, 0, 1, 1, 0x23252b).setOrigin(0, 0.5).setVisible(false);
  }

  // Every model's frames on both sheets.
  fertig() {
    for (const [name, t] of Object.entries(TEILE))
      for (const key of t.blatt.keys) {
        const textur = this.scene.textures.get(key);
        for (let k = 0; k < t.zahl; k++)
          textur.add(
            NAMEN[name][k],
            0,
            t.x + (k % t.spalten) * t.feld,
            t.y + Math.floor(k / t.spalten) * t.feld,
            t.feld,
            t.feld,
          );
      }
  }

  private neuesPaar() {
    return [0, 1].map(() => this.scene.add.image(0, 0, "nachtteile-dunkel").setName("nachtfigur"));
  }

  private stelle(m: Model, t: Teil, paar: Bild[], keys: readonly string[], frame: string | number) {
    const y = m.y - 0.74 * (m.z ?? 0),
      skala = m.size / t.mass / DICHTE,
      // What stands on something, as the car on the tow truck's deck, lies over it.
      rang = tiefe(m.y) + (m.z ?? 0) * 1e-5;
    for (let i = 0; i < 2; i++) {
      const bild = paar[i];
      if (bild.texture.key !== keys[i] || bild.frame.name !== frame) bild.setTexture(keys[i], frame);
      bild.setOrigin(0.5, t.fuss).setPosition(m.x, y).setScale(skala).setVisible(true);
      if (bild.depth !== rang + i * 1e-6) bild.setDepth(rang + i * 1e-6);
    }
    paar[1].setAlpha(schein(m.x, m.y, this.lichter));
  }

  private fahre(m: Model, winkel: number) {
    const richtung = ((Math.round((winkel * WAGEN.zahl) / TAU) % WAGEN.zahl) + WAGEN.zahl) % WAGEN.zahl;
    if (!this.blaetter.male(schaden.stufe, richtung)) return;
    this.wagenpaar ??= this.neuesPaar();
    this.stelle(m, WAGEN, this.wagenpaar, WAGENBILDER, "__BASE");
    // For tests: what the car's picture shows.
    this.wagenpaar[0].setState(this.blaetter.stand);
    this.wagen.da = true;
    this.wagen.x = m.x;
    this.wagen.y = m.y - 0.74 * (m.z ?? 0);
    this.wagen.winkel = winkel;
  }

  // The tow truck's cable: a line from its winch along the model's heading, which the view foreshortens.
  private spanne(m: Model) {
    const dx = Math.cos(m.angle ?? 0) * (m.stretch ?? 1),
      dy = -0.78 * Math.sin(m.angle ?? 0) * (m.stretch ?? 1);
    this.seil
      .setPosition(m.x, m.y - 0.74 * (m.z ?? 0))
      .setRotation(Math.atan2(dy, dx))
      .setDisplaySize(Math.max(1, Math.hypot(dx, dy)), 0.8)
      .setDepth(tiefe(m.y) + 2e-6)
      .setVisible(true);
  }

  private zeige(m: Model) {
    const winkel = m.angle ?? 0;
    if (m.mesh === "wire") return this.spanne(m);
    if (m.mesh === "car") return this.fahre(m, winkel);
    const t = TEILE[m.mesh];
    if (!t) return;
    const k = ((Math.round((winkel * t.zahl) / TAU) % t.zahl) + t.zahl) % t.zahl;
    this.stelle(m, t, (this.paare[this.benutzt++] ??= this.neuesPaar()), t.blatt.keys, NAMEN[m.mesh][k]);
  }

  zeichnen = (modelle: Model[]) => {
    this.benutzt = 0;
    this.wagen.da = false;
    this.seil.setVisible(false);
    for (const m of modelle) if (m.size > 0) this.zeige(m);
    if (!this.wagen.da && this.wagenpaar) for (const bild of this.wagenpaar) bild.setVisible(false);
    for (let n = this.benutzt; n < this.paare.length; n++)
      for (const bild of this.paare[n]) bild.setVisible(false);
  };

  aus() {
    for (const paar of this.paare) for (const bild of paar) bild.setVisible(false);
    if (this.wagenpaar) for (const bild of this.wagenpaar) bild.setVisible(false);
    this.wagen.da = false;
    this.seil.setVisible(false);
  }
}
