import type Phaser from "phaser";
import { WIDTH } from "./bildraum";
import { SAND_OPACITY, type Sandspur } from "./sandspur";

const imFeld = (x: number, y: number, height: number) => x >= 0 && x <= WIDTH && y >= 0 && y < height;

export class Anlaufspuren {
  private readonly lines: Phaser.GameObjects.Graphics[];
  // The shadows of a desert track's ridges, under the tracks.
  private readonly schatten: Phaser.GameObjects.Graphics[];
  private readonly stueck = { x: 0, y: 0, winkel: 0, von: 0, bis: 0 };
  constructor(scene: Phaser.Scene) {
    this.lines = Array.from({ length: 4 }, () => scene.add.graphics().setDepth(-0.65));
    this.schatten = Array.from({ length: 4 }, () => scene.add.graphics().setDepth(-0.66));
  }
  clear() {
    this.lines.forEach((g) => g.clear());
    this.schatten.forEach((g) => g.clear());
  }
  begin() {
    const deckt = this.sand ? SAND_OPACITY : [0.48, 0.31, 0.18, 0.09];
    for (const reihe of [this.lines, this.schatten]) {
      reihe.unshift(reihe.pop()!.clear());
      reihe.forEach((g, i) => g.setAlpha(deckt[i]));
    }
  }
  // On a painted desert map a track is pressed sand between two ridges (`sandspur.ts`).
  sand?: Sandspur;
  // On a rendered picture by day a track is a blue groove, as `fahrspuren.ts` draws it on the field.
  tag = false;
  mark(start: { x: number; y: number }, angle: number, from: number, to: number, height: number) {
    const { x, y } = start,
      { tag } = this;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    if (imFeld(x, y, height) && imFeld(x + to * dx, y + to * dy, height)) return;
    if (this.sand) {
      Object.assign(this.stueck, start);
      this.stueck.winkel = angle;
      this.stueck.von = from;
      this.stueck.bis = to;
      return this.sand.linien(this.lines[0], this.schatten[0], this.stueck);
    }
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
