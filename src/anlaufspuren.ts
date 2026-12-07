import type Phaser from "phaser";
import { WIDTH } from "./bildraum";

const imFeld = (x: number, y: number, height: number) => x >= 0 && x <= WIDTH && y >= 0 && y < height;

export class Anlaufspuren {
  private readonly lines: Phaser.GameObjects.Graphics[];
  constructor(scene: Phaser.Scene) {
    this.lines = Array.from({ length: 4 }, () => scene.add.graphics().setDepth(-0.65));
  }
  clear() {
    this.lines.forEach((g) => g.clear());
  }
  begin() {
    this.lines.unshift(this.lines.pop()!.clear());
    this.lines.forEach((g, i) => g.setAlpha([0.48, 0.31, 0.18, 0.09][i]));
  }
  // On a rendered picture by day a track is a blue groove, as `fahrspuren.ts` draws it on the field.
  tag = false;
  mark(start: { x: number; y: number }, angle: number, from: number, to: number, height: number) {
    const { x, y } = start,
      { tag } = this;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    if (imFeld(x, y, height) && imFeld(x + to * dx, y + to * dy, height)) return;
    const zieh = (offset: number) => {
      const ax = x - dy * offset,
        ay = y + dx * offset;
      line.lineBetween(ax + from * dx, ay + from * dy, ax + to * dx, ay + to * dy);
    };
    const line = this.lines[0].lineStyle(tag ? 1.4 : 2, tag ? 0x1c3764 : 0x211e24, 1);
    for (const offset of [-5, 5]) zieh(offset);
    if (!tag) return;
    // The groove's wall that faces the sun, on its east side.
    line.lineStyle(1.2, 0xfff1dc, 1);
    for (const offset of [-5, 5]) zieh(offset + (dy < 0 ? 1.3 : -1.3));
  }
}
