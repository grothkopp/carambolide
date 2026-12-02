import type Phaser from "phaser";
import { WIDTH } from "./bildraum";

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
  mark(start: { x: number; y: number }, angle: number, from: number, to: number, height: number) {
    const { x, y } = start;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    const endX = x + to * dx,
      endY = y + to * dy;
    if (
      x >= 0 &&
      x <= WIDTH &&
      y >= 0 &&
      y < height &&
      endX >= 0 &&
      endX <= WIDTH &&
      endY >= 0 &&
      endY < height
    )
      return;
    const line = this.lines[0].lineStyle(2, 0x211e24, 1);
    for (const offset of [-5, 5]) {
      const ax = x - dy * offset,
        ay = y + dx * offset;
      line.lineBetween(ax + from * dx, ay + from * dy, ax + to * dx, ay + to * dy);
    }
  }
}
