import type Phaser from "phaser";
import { tagteil, tiefe } from "./nachtfiguren";

// The windsocks of a painted map (Stefan, 6 December 2026: they should move slowly in the wind): the picture
// holds their poles, the cloth is a sprite of 24 frames through one slow sway (`figuren.py wind`). All of them blow
// the same way, each a moment behind the one upwind of it, as a gust runs over the land. Under reduced motion the
// cloth holds still.
const DAUER = 3600, // ms for one sway
  // ms a gust takes per unit of ground on its way east.
  LAUF = 6;

export class Windsaecke {
  private readonly scene: Phaser.Scene;
  private readonly tuecher: Phaser.GameObjects.Image[] = [];
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  private namen: string[] = [];
  private zahl = 0;
  private uhr = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.events.on("preupdate", this.wehen);
    scene.events.once("shutdown", () => scene.events.off("preupdate", this.wehen));
  }

  // `wind`: each pole's foot and its model's size, from the picture's notes; without any, no cloth shows. `tag`: the
  // day whose sun the cloth is rendered under.
  zeigen(wind: number[][] = [], tag: Parameters<typeof tagteil>[1] = "tag") {
    this.zahl = wind.length;
    for (const bild of this.tuecher) bild.setVisible(false);
    if (!wind.length) return;
    const t = tagteil("windtuch", tag);
    this.namen = t.namen;
    for (const [i, [x, y, groesse]] of wind.entries())
      (this.tuecher[i] ??= this.scene.add.image(0, 0, t.key, t.namen[0]).setName("windtuch"))
        .setTexture(t.key, t.namen[0])
        .setOrigin(0.5, t.fuss)
        .setPosition(x, y)
        .setScale(groesse * t.skala)
        // Over the piece of the picture that holds its own pole.
        .setDepth(tiefe(y) + 1e-6)
        .setVisible(true);
  }

  private wehen = (_zeit: number, dt: number) => {
    if (!this.zahl || this.still.matches) return;
    this.uhr += dt;
    const n = this.namen.length;
    for (let i = 0; i < this.zahl; i++) {
      const bild = this.tuecher[i],
        takt = (this.uhr - bild.x * LAUF) / DAUER,
        name = this.namen[Math.floor((takt - Math.floor(takt)) * n) % n];
      if (bild.frame.name !== name) bild.setFrame(name);
    }
  };
}
