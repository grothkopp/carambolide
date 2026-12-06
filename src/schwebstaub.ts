import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";

type Biom = Anlauf["biom"];
type Point = { x: number; y: number };
type Mote = { x: number; y: number; vx: number; vy: number; size: number };

// Dust, pollen, snow or light specks that drift around the car and wrap at the edge of its surroundings.
export class Schwebstaub {
  private readonly motes: Mote[] = [];
  private fast = false;
  constructor() {
    for (let i = 0; i < 16; i++) this.motes.push({ x: 0, y: 0, vx: 0, vy: 0, size: 1 });
  }

  seed(biom: Biom, car: Point) {
    const fast = (this.fast = biom === "eis");
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const seed = (i * 73 + 19) % 100;
      m.x = car.x - 160 + ((i * 53) % 340);
      m.y = car.y - 110 + ((i * 37) % 220);
      m.vx = fast ? 36 + (seed % 22) : 10 + (seed % 14);
      m.vy = fast ? 14 + (seed % 10) : biom === "dschungel" ? 6 + (seed % 8) : 3 + (seed % 5);
      m.size = fast ? 1.8 : 1.3 + (seed % 3) * 0.35;
    }
  }

  draw(g: Phaser.GameObjects.Graphics, dt: number, car: Point, color: number) {
    g.fillStyle(color, this.fast ? 0.55 : 0.34);
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x > car.x + 190) m.x -= 380;
      if (m.x < car.x - 190) m.x += 380;
      if (m.y > car.y + 130) m.y -= 260;
      if (m.y < car.y - 130) m.y += 260;
      // Blown snow: a thin streak.
      if (this.fast) g.fillRect(m.x, m.y, m.size * 3.6, 0.5);
      else g.fillCircle(m.x, m.y, m.size);
    }
  }
}
