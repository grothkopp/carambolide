import { WIDTH, fieldHeight } from "./bildraum";
import type Phaser from "phaser";
import { bakeRelief, ReliefSprite, surface } from "./relief";

const palette: Record<string, string> = {
  "1": "#453d35",
  "2": "#6c5344",
  "3": "#a3573d",
  "4": "#ce8255",
  "5": "#e6b88a",
  "6": "#59756d",
  "7": "#94a294",
  "8": "#b9baaa",
  "9": "#dbc59f",
  X: "#ffdb70",
};

const parts = [
  {
    name: "tuer",
    x: -3,
    y: 1,
    angle: -16,
    pixels: [
      "....11111111..",
      "...1677777711.",
      "..16766666171.",
      ".111111111171.",
      "1666666777771.",
      "1666776661161.",
      "1666666666661.",
      "..1222222221..",
    ],
  },
  {
    name: "wellblech",
    x: 2,
    y: 2,
    angle: 14,
    pixels: [
      ".151445144541",
      "1453445344531",
      "1453445344531",
      "1453445344531",
      "1453445344531",
      "1232232222321",
      ".11..111111..",
    ],
  },
  {
    name: "rohr",
    x: -2,
    y: -3,
    angle: -30,
    pixels: ["..........1111", ".1111111115871", "1877787787711.", "12222222211..."],
  },
  {
    name: "radkappe",
    x: 4,
    y: -3,
    angle: 18,
    pixels: ["..1111..", ".187871.", "18722771", "17288271", "18722771", ".177771.", "..1111.."],
  },
];

const markedParts = [
  ...parts,
  {
    name: "auftragsschild",
    x: 0,
    y: -1,
    angle: 0,
    pixels: [
      "..11111111111..",
      ".1777777777771.",
      "177222222222771",
      "172XX22222XX271",
      "1722XX222XX2271",
      "17222XX2XX22271",
      "172222XXX222271",
      "17222XX2XX22271",
      "1722XX222XX2271",
      "172XX22222XX271",
      "177222222222771",
      ".1777777777771.",
      "..11111111111..",
    ],
  },
];

function paint(scene: Phaser.Scene, key: string, rows: string[]) {
  if (scene.textures.exists(key)) return;
  const ctx = surface(Math.max(...rows.map((row) => row.length)), rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const colour = palette[row[x]];
      if (colour) {
        ctx.fillStyle = colour;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  if (key === "sandstaub") {
    scene.textures.addCanvas(key, ctx.canvas);
    return;
  }
  bakeRelief(scene, key, ctx, (x, y) => {
    if (key === "schrott-auftragsschild") return 2 + Math.floor((rows.length - 1 - y) / 3);
    if (key === "schrott-rohr") return x > 6 ? 4 : 2;
    if (key === "schrott-wellblech") return 2 + Number(x % 3 === 0);
    return y < rows.length / 2 ? 4 : 2;
  });
}

// Project the swept car rectangle onto its longitudinal and transverse axes.
function touches(along: number, across: number, distance: number, radius: number) {
  const endGap = Math.max(0, -12 - along, along - distance - 12);
  const sideGap = Math.max(0, Math.abs(across) - 6);
  return endGap * endGap + sideGap * sideGap <= radius * radius;
}

export class ScrapHeap {
  private broken = false;
  private readonly touched = new Set<ReliefSprite>();
  readonly heap: Phaser.GameObjects.Container;
  readonly bits: ReliefSprite[];
  private readonly dust: Phaser.GameObjects.Particles.ParticleEmitter;

  private readonly pieces: typeof parts;
  private readonly offsetY: number;
  private readonly onScatter: () => void;

  get cleared() {
    return this.broken;
  }

  constructor(scene: Phaser.Scene, onScatter: () => void, marked = false) {
    this.onScatter = onScatter;
    this.pieces = marked ? markedParts : parts;
    this.offsetY = marked ? 38 : 0;
    this.heap = scene.add
      .container(marked ? 168 : 201, fieldHeight(scene) * 0.6 + this.offsetY)
      .setName(marked ? "schrottziel" : "blechhaufen");
    this.bits = this.pieces.map((part) => {
      const key = "schrott-" + part.name;
      paint(scene, key, part.pixels);
      const bit = new ReliefSprite(scene, part.x, part.y, key).setAngle(part.angle);
      this.heap.add(bit);
      return bit;
    });
    paint(scene, "sandstaub", ["..99..", ".9999.", "999999", ".9999."]);
    this.dust = scene.add.particles(0, 0, "sandstaub", {
      emitting: false,
      maxParticles: 12,
      lifespan: { min: 220, max: 430 },
      speed: { min: 12, max: 42 },
      scale: { start: 0.65, end: 1.55 },
      alpha: { start: 0.75, end: 0 },
      rotate: { min: 0, max: 180 },
    });
  }

  resize(height: number) {
    this.heap.y = height * 0.6 + this.offsetY;
  }

  reset() {
    this.broken = false;
    this.touched.clear();
    this.dust.killAll();
    this.bits.forEach((bit, i) => {
      this.heap.scene.tweens.killTweensOf(bit);
      const part = this.pieces[i];
      bit
        .setArt("schrott-" + part.name)
        .setPosition(part.x, part.y)
        .setAngle(part.angle);
    });
  }

  beginPass() {
    this.touched.clear();
  }

  cross(x: number, y: number, dx: number, dy: number, distance: number) {
    if (distance <= 0) return;
    const rx = this.heap.x - x,
      ry = this.heap.y - y;
    if (this.broken) {
      for (const bit of this.bits) {
        if (this.touched.has(bit)) continue;
        const bx = rx + bit.x,
          by = ry + bit.y;
        const across = by * dx - bx * dy;
        if (touches(bx * dx + by * dy, across, distance, bit.width * 0.4)) {
          this.touched.add(bit);
          this.nudge(bit, dx, dy, across);
        }
      }
    } else if (touches(rx * dx + ry * dy, ry * dx - rx * dy, distance, 7)) {
      this.scatter(dx, dy);
    }
  }

  private nudge(bit: ReliefSprite, dx: number, dy: number, across: number) {
    const offset = Math.max(-1, Math.min(1, across / 8));
    const forward = 9 - 7 * Math.abs(offset),
      side = 6 * offset;
    const { tweens } = this.heap.scene;
    const x = this.heap.x + bit.x + dx * forward - dy * side;
    const y = this.heap.y + bit.y + dy * forward + dx * side;
    tweens.killTweensOf(bit);
    tweens.add({
      targets: bit,
      x: Math.max(5, Math.min(WIDTH - 5, x)) - this.heap.x,
      y: Math.max(15, Math.min(fieldHeight(this.heap.scene) - 5, y)) - this.heap.y,
      angle: bit.angle + (Math.sign(offset) || 1) * (18 + 15 * Math.abs(offset)),
      duration: 190,
      ease: "Cubic.Out",
    });
  }

  private scatter(dx: number, dy: number) {
    this.broken = true;
    this.onScatter();
    this.dust.emitParticleAt(this.heap.x, this.heap.y, 12);
    this.bits.forEach((bit, i) => {
      this.touched.add(bit);
      if (this.pieces[i].name === "auftragsschild") bit.setArt("schrott-wellblech");
      const forward = 13 + 4 * i,
        side = (i % 2 === 0 ? -1 : 1) * (8 + 2 * i);
      this.heap.scene.tweens.add({
        targets: bit,
        x: bit.x + dx * forward - dy * side,
        y: bit.y + dy * forward + dx * side,
        angle: bit.angle + side * 7,
        duration: 280 + 35 * i,
        ease: "Cubic.Out",
      });
    });
  }
}
