import type Phaser from "phaser";
import { zufall } from "./anfahrtsbild-gelaende";

// Gusts over a painted desert map (Stefan, 7 December 2026: a gust that shifts sand somewhere off the road, so the
// painted map does not look dead). Every few seconds a gust runs through what the camera shows: a handful of
// streamers, bundles of thin pale lines of blown sand with their shadow, start from west to east on open sand and
// run east with the windsocks' wind while they fade in and out. Where they may start is in the map's notes
// (`sand`, from `werkstatt/nachtrender/leben.py sand`): the west ends of strips of open sunlit sand, clear of road,
// yard, rock and plants, so no streamer crosses the road. Their sheet is `sandwind.webp` (`leben.py schleier`).
// Under reduced motion there is none.
const ZAHL = 12, // streamers at once
  FELD = [320, 96], // px of one streamer's frame, at 4 px per unit
  SPALTEN = 2,
  ARTEN = 6,
  PAUSE = [3.5, 9], // seconds between two gusts
  JE = [7, 11], // streamers in a gust
  VERSUCHE = 500, // spots a gust tries: a view holds a few of a map's hundreds
  FRONT = 1.4, // seconds a gust takes from the west edge of the view to the east edge
  DAUER = [1.1, 1.8], // seconds a streamer shows
  WEG = [28, 38], // units it runs east meanwhile
  SCHATTEN = 0.3; // its shadow's alpha against its own

// `t`: seconds since it started, negative while it waits; past `dauer` it rests.
type Fahne = {
  bild: Phaser.GameObjects.Image;
  schatten: Phaser.GameObjects.Image;
  x: number;
  t: number;
  dauer: number;
  weg: number;
  stark: number;
};

type Sicht = { x: number; y: number; width: number; height: number };

export class Sandwind {
  private readonly scene: Phaser.Scene;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly fahnen: Fahne[] = [];
  private readonly z = zufall("sandwind");
  private sand: number[][] = [];
  private rest = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.events.on("preupdate", this.wehen);
    scene.events.once("shutdown", () => scene.events.off("preupdate", this.wehen));
  }

  private aus(spanne: number[]) {
    return spanne[0] + this.z() * (spanne[1] - spanne[0]);
  }

  // `sand`: where streamers may start, from the picture's notes; without any, no gust blows.
  zeigen(sand: number[][] = []) {
    this.sand = this.still.matches ? [] : sand;
    for (const f of this.fahnen) {
      f.t = f.dauer;
      f.bild.setVisible(false);
      f.schatten.setVisible(false);
    }
    if (!this.sand.length) return;
    const blatt = this.scene.textures.get("sandwind");
    for (let i = 0; i < ARTEN && !blatt.has(String(i)); i++)
      blatt.add(i, 0, (i % SPALTEN) * FELD[0], Math.floor(i / SPALTEN) * FELD[1], FELD[0], FELD[1]);
    for (let i = this.fahnen.length; i < ZAHL; i++) {
      const bild = () => this.scene.add.image(0, 0, blatt, 0).setOrigin(0, 0.5).setVisible(false);
      this.fahnen.push({
        // The shadow lies under every streamer, and both just over the map.
        schatten: bild().setTint(0x000000).setDepth(-1.39).setName("sandschatten"),
        bild: bild().setDepth(-1.38).setName("sandwind"),
        x: 0,
        t: 1,
        dauer: 1,
        weg: 0,
        stark: 0,
      });
    }
    this.rest = 1.5;
  }

  // One streamer starts at a spot of the notes, `verzug` seconds from now.
  private starten(f: Fahne, ort: number[], verzug: number) {
    const skala = (0.65 + this.z() * 0.25) / 4,
      art = Math.floor(this.z() * ARTEN),
      kopf = this.z() < 0.5;
    f.x = ort[0];
    f.t = -verzug;
    f.dauer = this.aus(DAUER);
    f.weg = this.aus(WEG);
    f.stark = 0.85 + this.z() * 0.15;
    f.bild
      .setFrame(art)
      .setFlipY(kopf)
      .setScale(skala)
      .setPosition(ort[0], ort[1])
      .setAlpha(0)
      .setVisible(true);
    // The sun stands in the upper left: the shadow falls a little right and down.
    f.schatten
      .setFrame(art)
      .setFlipY(kopf)
      .setScale(skala)
      .setPosition(ort[0] + 1.5, ort[1] + 1.2)
      .setAlpha(0)
      .setVisible(true);
  }

  private frei() {
    for (let i = 0; i < this.fahnen.length; i++)
      if (this.fahnen[i].t >= this.fahnen[i].dauer) return this.fahnen[i];
  }

  // A gust: streamers at spots the camera shows, each starting as the gust's front reaches it on its way east. It
  // tries spots at random, so a view with little open sand gets a thin gust or none.
  private boe() {
    const { sand } = this,
      // The game's own camera frame (`hofkamera.ts`): Phaser's `worldView` assumes a camera that zooms about its
      // middle, and this one's origin is its corner.
      sicht = (this.scene as unknown as { view: Sicht }).view;
    let zahl = Math.round(this.aus(JE));
    for (let k = 0; k < VERSUCHE && zahl > 0; k++) {
      const ort = sand[Math.floor(this.z() * sand.length)];
      if (ort[0] < sicht.x - 40 || ort[0] > sicht.x + sicht.width) continue;
      if (ort[1] < sicht.y || ort[1] > sicht.y + sicht.height) continue;
      const frei = this.frei();
      if (!frei) return;
      this.starten(frei, ort, Math.max(0, ((ort[0] - sicht.x) / sicht.width) * FRONT));
      zahl--;
    }
  }

  private wehen = (_zeit: number, dt: number) => {
    if (!this.sand.length) return;
    const sek = dt / 1000;
    this.rest -= sek;
    if (this.rest <= 0) {
      this.boe();
      this.rest = this.aus(PAUSE);
    }
    for (let i = 0; i < this.fahnen.length; i++) {
      const f = this.fahnen[i];
      if (f.t >= f.dauer) continue;
      f.t += sek;
      if (f.t < 0) continue;
      const k = Math.min(1, f.t / f.dauer),
        // In over the first quarter of its time, out over the last half.
        a = f.stark * Math.min(1, k / 0.25, (1 - k) / 0.5);
      f.bild.setX(f.x + f.weg * k).setAlpha(a);
      f.schatten.setX(f.x + f.weg * k + 1.5).setAlpha(a * SCHATTEN);
      if (k >= 1) {
        f.bild.setVisible(false);
        f.schatten.setVisible(false);
      }
    }
  };
}
