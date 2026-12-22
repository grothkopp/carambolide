import type Phaser from "phaser";
import { groundAngle } from "./bildraum";
import type { Blechspuren } from "./blechspuren";
import type { YardAudio } from "./hofklang";
import type { Hofkamera } from "./hofkamera";
import type { Missgeschick } from "./missgeschick";
import type { ReliefSprite } from "./relief";
import type { Kreuzung } from "./polizeiplan";
import { lackierteTextur, WAGENFELD } from "./wagenlack";
import { SEITE } from "./polizeiplan";

// The parts of the yard the police reaches, out of `YardParts` in hofablauf.ts, which holds the police itself.
type Hof = {
  speed: number;
  car: ReliefSprite;
  audio: YardAudio;
  view: Hofkamera;
  wear: Blechspuren;
  mishap: Missgeschick;
};

// Wanted (quest 41, Stefan, 6 December 2026): a police car waits with its blue light flashing in a side street
// across the approach. A moving car that comes within AUSLOESER before the crossing, fast enough to reach it, sets
// it off, and so does a car that stops within STEHEN of the crossing: it shoots across the road in DAUER ms. A car
// still in its way is rammed, shoved to the far end of the side street opposite and then sent back to where its flick
// began, as from the river, and the police backs into its side street to wait again; a car that got past leaves it parked across the road. With these numbers a car
// faster than about 230 units a second at the crossing is past first.
const AUSLOESER = 30,
  STEHEN = 36,
  DAUER = 780,
  // Half the police car's length and width, and the reach of the player's car around its centre.
  LAENGE = 15,
  BREITE = 8,
  WAGEN = 11,
  // Where the police waits and where it stops, from the crossing's middle.
  WARTEN = 24,
  POLIZEIBLAU = [0.14, 0.26, 0.62];

type Zustand = "aus" | "wartet" | "faehrt" | "steht" | "zurueck";

// The light bar on the roof, blue and red, and the blue glow that flashes over it; drawn once at 4 px a unit.
function zeichnen(scene: Phaser.Scene) {
  if (scene.textures.exists("polizei-balken")) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0x292331).fillRoundedRect(0, 0, 12, 40, 3);
  g.fillStyle(0x2f6bff).fillRect(2, 2, 8, 17);
  g.fillStyle(0xe5483b).fillRect(2, 21, 8, 17);
  g.generateTexture("polizei-balken", 12, 40);
  g.clear();
  g.fillStyle(0x4f8bff, 0.35).fillCircle(40, 40, 40);
  g.fillStyle(0x9cc0ff, 0.8).fillCircle(40, 40, 16);
  g.generateTexture("polizei-licht", 80, 80);
  g.destroy();
}

export class Polizei {
  private zustand: Zustand = "aus";
  private k?: Kreuzung;
  private wagen?: Phaser.GameObjects.Image;
  private balken?: Phaser.GameObjects.Image;
  private licht?: Phaser.GameObjects.Image;
  private zeit = 0;
  // How far along the road from the crossing's middle it drives across: towards a car standing near it.
  private versatz = 0;
  private gerammt = false;

  // It holds the next pull until it is back in place or parked.
  get moving() {
    return this.zustand === "faehrt" || this.zustand === "zurueck";
  }

  place(scene: Phaser.Scene, k: Kreuzung | undefined) {
    this.k = k;
    this.zustand = k ? "wartet" : "aus";
    this.zeit = this.versatz = 0;
    this.gerammt = false;
    for (const bild of [this.wagen, this.balken, this.licht]) bild?.setVisible(Boolean(k));
    if (!k) return;
    zeichnen(scene);
    const blick = Math.atan2(-k.q.y, -k.q.x),
      a = groundAngle(blick);
    this.wagen ??= scene.add.image(0, 0, lackierteTextur(scene, "anlaufpolizei", POLIZEIBLAU)).setDepth(2.66);
    this.wagen
      .setFrame((64 + Math.round((a * 64) / (2 * Math.PI))) % 64)
      .setScale(48 / WAGENFELD)
      .setName("polizei");
    this.balken ??= scene.add
      .image(0, 0, "polizei-balken")
      .setScale(1 / 4)
      .setDepth(2.67);
    this.balken.setRotation(blick);
    if (!this.licht) {
      this.licht = scene.add
        .image(0, 0, "polizei-licht")
        .setScale(1 / 4)
        .setDepth(2.68);
      // The blue light flashes; under reduced motion it stays lit.
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        scene.tweens.add({ targets: this.licht, alpha: 0.15, duration: 220, yoyo: true, repeat: -1 });
    }
    this.setzen(k.halb + WARTEN);
  }

  // The police car's middle `quer` to the right of the crossing's middle, `versatz` along the road.
  private setzen(quer: number) {
    const k = this.k!,
      x = k.p.x + k.q.x * quer + k.u.x * this.versatz,
      y = k.p.y + k.q.y * quer + k.u.y * this.versatz;
    this.wagen!.setPosition(x, y);
    this.balken!.setPosition(x, y - 9);
    this.licht!.setPosition(x, y - 9);
  }

  tick(p: Hof, delta: number) {
    if (!this.k || this.zustand === "aus" || this.zustand === "steht") return;
    const k = this.k,
      dx = p.car.x - k.p.x,
      dy = p.car.y - k.p.y,
      laengs = dx * k.u.x + dy * k.u.y,
      quer = dx * k.q.x + dy * k.q.y;
    if (this.zustand === "zurueck") return this.zurueck(delta);
    if (this.zustand === "faehrt") return this.fahren(p, delta, laengs, quer);
    this.ausloesen(p, laengs, quer);
  }

  // A car about to reach the crossing, or standing at it, sets it off.
  private ausloesen(p: Hof, laengs: number, quer: number) {
    if (Math.abs(quer) >= this.k!.halb) return;
    const kommt = laengs > -AUSLOESER && laengs < 0 && p.speed ** 2 / 360 > -laengs,
      steht = p.speed === 0 && Math.abs(laengs) <= STEHEN;
    if (!kommt && !steht) return;
    this.versatz = steht ? Math.max(-18, Math.min(18, laengs)) : 0;
    this.zustand = "faehrt";
    p.audio.fx("horn");
  }

  // Across the road. A car in the way is rammed and shoved along in front of it to the far end of the side street
  // opposite, and only there sent back to where its flick began (Stefan, 6 December 2026).
  private fahren(p: Hof, delta: number, laengs: number, quer: number) {
    const von = this.k!.halb + WARTEN,
      tempo = (2 * von) / DAUER,
      ende = this.gerammt ? (von + SEITE - LAENGE - 2 * WAGEN) / tempo : DAUER;
    this.zeit = Math.min(ende, this.zeit + delta);
    const mitte = von - tempo * this.zeit;
    this.setzen(mitte);
    const trifft =
      Math.abs(laengs - this.versatz) < BREITE + WAGEN && Math.abs(quer - mitte) < LAENGE + WAGEN;
    if (!this.gerammt && trifft && p.car.sink === 0) {
      this.gerammt = true;
      p.speed = 0;
      p.wear.dent(0.45);
      p.view.kick(-this.k!.q.x, -this.k!.q.y, 0.8);
      p.audio.hit("crash", 0.9);
    }
    if (this.gerammt) this.schieben(p, laengs, Math.min(quer, mitte - LAENGE - WAGEN));
    if (this.zeit < ende) return;
    if (this.gerammt) p.speed = p.mishap.strike("Von der Polizei gerammt · noch mal", false, true);
    this.zustand = this.gerammt ? "zurueck" : "steht";
  }

  // The rammed car, `quer` to the right of the crossing's middle, still where it was along the road.
  private schieben(p: Hof, laengs: number, quer: number) {
    const k = this.k!;
    p.car.setPosition(k.p.x + k.u.x * laengs + k.q.x * quer, k.p.y + k.u.y * laengs + k.q.y * quer);
  }

  // After a ram it backs into its side street and waits for the next try.
  private zurueck(delta: number) {
    const von = this.k!.halb + WARTEN;
    this.zeit = Math.max(0, this.zeit - delta);
    this.setzen(von - ((2 * von) / DAUER) * this.zeit);
    if (this.zeit > 0) return;
    this.zustand = "wartet";
    this.gerammt = false;
    this.versatz = 0;
  }
}
