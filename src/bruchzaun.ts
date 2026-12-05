import type Phaser from "phaser";
import type { Wand } from "./kursrand";

// Weathered planks a shade off the banks beside them: a patched spot, not a door.
const TINTE = 0x3a2f2c,
  BRETT = 0x9b7653,
  KANTE = 0xb99670;

// The weak plank fence in front of a shortcut: drawn live above the baked banks, so a hard hit can take it away.
export class Bruchzaun {
  private readonly g: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(2.75).setName("bruchzaun");
  }

  get steht() {
    return this.g.visible;
  }

  place(waende: Wand[]) {
    const g = this.g.clear().setVisible(true);
    for (const { von, bis } of waende.filter((w) => w.bruch)) {
      for (const [breite, farbe, hoehe] of [
        [3.4, TINTE, 2],
        [2, BRETT, 2],
        [3.4, TINTE, 4.6],
        [2, BRETT, 4.6],
        [0.8, KANTE, 5],
      ] as const)
        g.lineStyle(breite, farbe).lineBetween(von.x, von.y - hoehe, bis.x, bis.y - hoehe);
      const laenge = Math.hypot(bis.x - von.x, bis.y - von.y);
      for (let t = 0; t <= laenge; t += 14) {
        const x = von.x + ((bis.x - von.x) * t) / laenge,
          y = von.y + ((bis.y - von.y) * t) / laenge;
        g.fillStyle(TINTE).fillRect(x - 1, y - 6, 2, 6.5);
      }
    }
  }

  brechen() {
    this.g.setVisible(false);
  }
}
