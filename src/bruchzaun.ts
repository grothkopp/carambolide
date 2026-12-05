import type Phaser from "phaser";
import type { Wand } from "./kursrand";

// Weathered planks a shade off the banks beside them, a patched spot rather than a door; on ice, packed snow.
const STOFF = {
  holz: { tinte: 0x3a2f2c, brett: 0x9b7653, kante: 0xb99670 },
  schnee: { tinte: 0x6d8ea0, brett: 0xe3eff4, kante: 0xffffff },
};

// A shortcut's plank pieces, drawn live above the baked banks so a hit can take each one away on its own.
export class Bruchzaun {
  private readonly stuecke: Phaser.GameObjects.Graphics[];
  constructor(scene: Phaser.Scene) {
    this.stuecke = [1, 2].map((n) =>
      scene.add
        .graphics()
        .setDepth(2.75)
        .setName("bruchzaun-" + n),
    );
  }

  // The pieces still standing, 1 where the shortcut leaves the road and 2 where it rejoins it.
  get stehen() {
    return [1, 2].filter((n) => this.stuecke[n - 1].visible);
  }

  place(waende: Wand[], biom: string) {
    const { tinte: TINTE, brett: BRETT, kante: KANTE } = biom === "eis" ? STOFF.schnee : STOFF.holz;
    for (const [i, g] of this.stuecke.entries()) {
      g.clear().setVisible(false);
      for (const { von, bis } of waende.filter((w) => w.bruch === i + 1)) {
        g.setVisible(true);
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
  }

  brechen(stueck: number) {
    this.stuecke[stueck - 1]?.setVisible(false);
  }
}
