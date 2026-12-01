import type Phaser from "phaser";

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

function paint(scene: Phaser.Scene, key: string, rows: string[]) {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, Math.max(...rows.map((row) => row.length)), rows.length)!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const colour = palette[row[x]];
      if (colour) {
        texture.context.fillStyle = colour;
        texture.context.fillRect(x, y, 1, 1);
      }
    }
  });
  texture.refresh();
}

export class ScrapHeap {
  private broken = false;
  private readonly heap: Phaser.GameObjects.Container;
  private readonly bits: Phaser.GameObjects.Image[];
  private readonly dust: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene) {
    this.heap = scene.add.container(201, scene.scale.height * 0.6).setName("blechhaufen");
    this.bits = parts.map((part) => {
      const key = "schrott-" + part.name;
      paint(scene, key, part.pixels);
      const bit = scene.add.image(part.x, part.y, key).setAngle(part.angle);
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
    this.heap.y = height * 0.6;
  }

  cross(x: number, y: number, dx: number, dy: number, distance: number) {
    if (this.broken || distance <= 0) return;
    const rx = this.heap.x - x,
      ry = this.heap.y - y;
    // Sweep the car's footprint over this straight leg; a long frame may cross the whole heap.
    const along = rx * dx + ry * dy,
      across = Math.abs(rx * dy - ry * dx);
    const gapX = Math.max(0, -12 - along, along - distance - 12);
    const gapY = Math.max(0, across - 6);
    if (gapX * gapX + gapY * gapY > 7 * 7) return;
    this.broken = true;
    this.dust.emitParticleAt(this.heap.x, this.heap.y, 12);
    this.bits.forEach((bit, i) => {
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
