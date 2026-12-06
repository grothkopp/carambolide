import type Phaser from "phaser";
import type { YardParts } from "./hofablauf";
import type { Kreuzung } from "./polizeiplan";
import { SEITE } from "./polizeiplan";
import { setText } from "./sprache";

// Wanted (quest 41, Stefan, 6 December 2026): a police car waits with its blue light flashing in a side street
// across the approach. A moving car that comes within AUSLOESER before the crossing, fast enough to reach it, sets it
// off, once: it shoots across the road in DAUER ms into the side street opposite and stays there. A car still in its
// way is rammed, a bail, and shoved along in front of it into that side street, where it stops and play goes on.
// With these numbers a car faster than about 230 units a second at the crossing is past first, a medium flick.
const AUSLOESER = 30,
  DAUER = 780,
  // Half the police car's length and width, and the reach of the player's car around its centre.
  LAENGE = 15,
  BREITE = 8,
  WAGEN = 11,
  // Where the police waits and where it stops, from the crossing's middle.
  WARTEN = 24,
  PIXEL = 4;

type Zustand = "aus" | "wartet" | "faehrt" | "steht";

// The police car drawn once into a texture, nose to the right: white doors between black ends, a light bar across.
function zeichnen(scene: Phaser.Scene) {
  if (scene.textures.exists("polizei")) return;
  const g = scene.make.graphics({}, false),
    s = PIXEL,
    w = 2 * LAENGE * s,
    h = 2 * BREITE * s;
  g.fillStyle(0x292331).fillRoundedRect(0, 0, w, h, 4 * s);
  g.fillStyle(0xf4f1e8).fillRect(9 * s, 1 * s, 12 * s, h - 2 * s);
  g.fillStyle(0x3b4a63).fillRoundedRect(20 * s, 2.5 * s, 4 * s, h - 5 * s, 1 * s);
  g.fillStyle(0x3b4a63).fillRoundedRect(5 * s, 3 * s, 3 * s, h - 6 * s, 1 * s);
  g.fillStyle(0x2f6bff).fillRect(14 * s, 2 * s, 2.5 * s, BREITE * s - 2 * s);
  g.fillStyle(0xe5483b).fillRect(14 * s, BREITE * s, 2.5 * s, BREITE * s - 2 * s);
  g.generateTexture("polizei", w, h);
  g.clear();
  g.fillStyle(0x4f8bff, 0.35).fillCircle(10 * s, 10 * s, 10 * s);
  g.fillStyle(0x9cc0ff, 0.8).fillCircle(10 * s, 10 * s, 4 * s);
  g.generateTexture("polizei-licht", 20 * s, 20 * s);
  g.destroy();
}

export class Polizei {
  private zustand: Zustand = "aus";
  private k?: Kreuzung;
  private wagen?: Phaser.GameObjects.Image;
  private licht?: Phaser.GameObjects.Image;
  private zeit = 0;
  private schiebt = false;

  // It holds the next pull until it has crossed.
  get moving() {
    return this.zustand === "faehrt";
  }

  place(scene: Phaser.Scene, k: Kreuzung | undefined) {
    this.k = k;
    this.zustand = k ? "wartet" : "aus";
    this.zeit = 0;
    this.schiebt = false;
    if (!k) {
      this.wagen?.setVisible(false);
      this.licht?.setVisible(false);
      return;
    }
    zeichnen(scene);
    this.wagen ??= scene.add
      .image(0, 0, "polizei")
      .setScale(1 / PIXEL)
      .setDepth(2.66)
      .setName("polizei");
    if (!this.licht) {
      this.licht = scene.add
        .image(0, 0, "polizei-licht")
        .setScale(1 / PIXEL)
        .setDepth(2.67);
      // The blue light flashes; under reduced motion it stays lit.
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        scene.tweens.add({ targets: this.licht, alpha: 0.15, duration: 220, yoyo: true, repeat: -1 });
    }
    this.wagen.setVisible(true).setRotation(Math.atan2(-k.q.y, -k.q.x));
    this.licht.setVisible(true);
    this.setzen(k.halb + WARTEN);
  }

  // The police car's middle `quer` to the right of the crossing's middle.
  private setzen(quer: number) {
    const k = this.k!,
      x = k.p.x + k.q.x * quer,
      y = k.p.y + k.q.y * quer;
    this.wagen!.setPosition(x, y);
    this.licht!.setPosition(x, y);
  }

  tick(p: YardParts, delta: number) {
    if (!this.k || this.zustand === "aus" || this.zustand === "steht") return;
    const k = this.k,
      dx = p.car.x - k.p.x,
      dy = p.car.y - k.p.y,
      laengs = dx * k.u.x + dy * k.u.y,
      quer = dx * k.q.x + dy * k.q.y;
    if (this.zustand === "faehrt") this.fahren(p, delta, laengs, quer);
    else if (laengs > -AUSLOESER && laengs < 0 && Math.abs(quer) < k.halb && p.speed ** 2 / 360 > -laengs) {
      this.zustand = "faehrt";
      p.audio.fx("horn");
    }
  }

  // Across the road; a car in the way is rammed and shoved along in front of it into the side street.
  private fahren(p: YardParts, delta: number, laengs: number, quer: number) {
    const k = this.k!,
      von = k.halb + WARTEN;
    this.zeit = Math.min(DAUER, this.zeit + delta);
    const mitte = von - (2 * von * this.zeit) / DAUER;
    this.setzen(mitte);
    if (!this.schiebt && Math.abs(laengs) < BREITE + WAGEN && Math.abs(quer - mitte) < LAENGE + WAGEN)
      this.rammen(p);
    if (this.schiebt) {
      const vorn = Math.max(-SEITE + WAGEN, Math.min(quer, mitte - LAENGE - WAGEN));
      p.car.setPosition(k.p.x + k.u.x * laengs + k.q.x * vorn, k.p.y + k.u.y * laengs + k.q.y * vorn);
    }
    if (this.zeit >= DAUER) this.zustand = "steht";
  }

  private rammen(p: YardParts) {
    this.schiebt = true;
    p.speed = 0;
    p.fx.combo.bail();
    p.wear.dent(0.45);
    p.view.kick(-this.k!.q.x, -this.k!.q.y, 0.8);
    p.view.shotStopped();
    p.audio.hit("blech", 0.9);
    setText(p.note, "Polizei! Zu langsam über die Kreuzung · Abflug");
  }
}
