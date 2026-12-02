import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { drawCarHeadlights } from "./stadthof-bild";

type Biom = Anlauf["biom"];
type Pose = { x: number; y: number; rotation: number };
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: number;
};
type Burst = { text: Phaser.GameObjects.Text; age: number; life: number; y0: number };
type Mote = { x: number; y: number; vx: number; vy: number; size: number };

const INK = 0x292331;
const PALETTE: Record<Biom, [dust: number, mote: number]> = {
  wueste: [0xe8b578, 0xf7cfa0],
  dschungel: [0x8fa85b, 0xcbe07e],
  eis: [0xf4fafc, 0xffffff],
  stadt: [0x9c9296, 0xffdf8e],
};

export class Karambol {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly sparks: Spark[] = [];
  private readonly bursts: Burst[] = [];
  private readonly motes: Mote[] = [];
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private biom: Biom = "wueste";
  private cueActive = true;
  private cueUsed = false;
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(3.6).setName("karambol-fx");
    for (let i = 0; i < 28; i++)
      this.sparks.push({ x: 0, y: 0, vx: 0, vy: 0, age: 1, life: 1, size: 2, color: 0xffcf61 });
    for (let i = 0; i < 3; i++) {
      const text = scene.add
        .text(0, 0, "", {
          fontFamily: "system-ui, sans-serif",
          fontStyle: "italic 900",
          fontSize: "11px",
          color: "#ffdf78",
          stroke: "#292331",
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(3.9)
        .setVisible(false);
      this.bursts.push({ text, age: 1, life: 1, y0: 0 });
    }
    for (let i = 0; i < 16; i++) this.motes.push({ x: 0, y: 0, vx: 0, vy: 0, size: 1 });
  }

  reset(biom: Biom, car: Pose) {
    this.biom = biom;
    this.cueActive = !this.cueUsed;
    for (const s of this.sparks) s.age = s.life;
    for (const b of this.bursts) {
      b.age = b.life;
      b.text.setVisible(false);
    }
    this.seedMotes(car);
  }

  hideCue() {
    this.cueActive = false;
    this.cueUsed = true;
  }

  private seedMotes(car: Pose) {
    const fast = this.biom === "eis";
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const seed = (i * 73 + 19) % 100;
      m.x = car.x - 160 + ((i * 53) % 340);
      m.y = car.y - 110 + ((i * 37) % 220);
      m.vx = fast ? 36 + (seed % 22) : 10 + (seed % 14);
      m.vy = fast ? 14 + (seed % 10) : this.biom === "dschungel" ? 6 + (seed % 8) : 3 + (seed % 5);
      m.size = fast ? 1.8 : 1.3 + (seed % 3) * 0.35;
    }
  }

  private emit(pos: [number, number], vel: [number, number], life: number, size: number, color: number) {
    for (const s of this.sparks) {
      if (s.age < s.life) continue;
      s.x = pos[0];
      s.y = pos[1];
      s.vx = vel[0];
      s.vy = vel[1];
      s.age = 0;
      s.life = life;
      s.size = size;
      s.color = color;
      return;
    }
  }

  private pop(x: number, y: number, word: string, color = "#ffdf78") {
    if (this.reduced.matches) return;
    let slot = this.bursts[0];
    for (const b of this.bursts) {
      if (b.age >= b.life) {
        slot = b;
        break;
      }
      if (b.age > slot.age) slot = b;
    }
    slot.age = 0;
    slot.life = 430;
    slot.y0 = y - 10;
    slot.text
      .setText(word)
      .setColor(color)
      .setPosition(x, slot.y0)
      .setAngle(((Math.round(x) % 3) - 1) * 7)
      .setScale(0.55)
      .setAlpha(1)
      .setVisible(true);
  }

  bankHit(x: number, y: number, nx: number, ny: number, strength: number) {
    const count = strength > 0.65 ? 9 : 5;
    for (let i = 0; i < count; i++) {
      const spread = (i / Math.max(1, count - 1) - 0.5) * 1.9;
      const ca = Math.cos(spread),
        sa = Math.sin(spread);
      const speed = (38 + (i % 3) * 26) * (0.55 + strength * 0.65);
      const vx = (nx * ca - ny * sa) * speed;
      const vy = (nx * sa + ny * ca) * speed;
      this.emit([x, y], [vx, vy], 190 + (i % 3) * 55, 1.7 + (i % 2) * 0.7, i % 2 ? 0xfff3c4 : 0xff9d47);
    }
    if (strength > 0.48) this.pop(x + nx * 8, y + ny * 8, strength > 0.78 ? "BÄM!" : "KLANG!");
  }

  launch(car: Pose, power: number) {
    if (power < 0.5) return;
    const dx = Math.cos(car.rotation),
      dy = Math.sin(car.rotation);
    const rx = car.x - dx * 10,
      ry = car.y - dy * 10;
    const color = PALETTE[this.biom][0];
    for (let i = 0; i < 6; i++) {
      const side = (i % 2 === 0 ? -1 : 1) * (3 + (i % 3) * 2);
      const back = 22 + i * 7;
      this.emit(
        [rx - dy * side, ry + dx * side],
        [-dx * back * power - dy * side * 3, -dy * back * power + dx * side * 3],
        250 + i * 35,
        2.3 + (i % 2),
        color,
      );
    }
  }

  private ring(pos: [number, number], count: number, speed: number, life: number, color: number) {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      this.emit(pos, [Math.cos(a) * speed, Math.sin(a) * speed], life, 2.2, color);
    }
  }

  smash(x: number, y: number, label = "CRUNCH!") {
    this.ring([x, y], 7, 44, 260, PALETTE[this.biom][0]);
    this.pop(x, y, label, label.includes("★") ? "#ffcf61" : "#fff1cf");
  }

  hazard(x: number, y: number, water: boolean, traffic: boolean) {
    const color = water ? 0x9ce3f0 : traffic ? 0xff8c42 : PALETTE[this.biom][0];
    this.ring([x, y], 10, 40, 310, color);
    this.pop(x, y, water ? "SPLASH!" : traffic ? "HONK!" : "KRACH!", water ? "#b9f4ff" : "#ff9b70");
  }

  chain(x: number, y: number) {
    this.ring([x, y], 10, 56, 360, 0xffcf61);
    this.pop(x, y, "KRAWUMM!", "#ffcf61");
  }

  tick(delta: number, car: Pose, aiming: boolean, strokes: number, grabRing = false) {
    this.clock += delta;
    const dt = delta / 1000;
    const g = this.g;
    g.clear();
    if (this.biom === "stadt") drawCarHeadlights(g, car);
    this.drawMotes(g, dt, car);
    this.drawSparks(g, delta, dt);
    this.updateBursts(delta);
    if (grabRing && !aiming && !this.reduced.matches) this.drawGrabRing(g, car);
    if (this.cueActive && !aiming && strokes === 0) this.drawCue(g, car);
  }

  private drawGrabRing(g: Phaser.GameObjects.Graphics, car: Pose) {
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * 0.004),
      radius = 15.5 + pulse * 2.5;
    g.lineStyle(2.2, INK, 0.24 + pulse * 0.14).strokeCircle(car.x, car.y, radius);
    g.lineStyle(1.3, 0xffcf61, 0.34 + pulse * 0.22).strokeCircle(car.x, car.y, radius - 0.6);
  }

  private drawMotes(g: Phaser.GameObjects.Graphics, dt: number, car: Pose) {
    if (this.reduced.matches) return;
    const color = PALETTE[this.biom][1];
    const isIce = this.biom === "eis";
    g.fillStyle(color, isIce ? 0.55 : 0.34);
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x > car.x + 190) m.x -= 380;
      if (m.x < car.x - 190) m.x += 380;
      if (m.y > car.y + 130) m.y -= 260;
      if (m.y < car.y - 130) m.y += 260;
      if (isIce) g.fillRect(m.x, m.y, m.size * 2.2, 0.9);
      else g.fillCircle(m.x, m.y, m.size);
    }
  }

  private drawSparks(g: Phaser.GameObjects.Graphics, delta: number, dt: number) {
    for (const s of this.sparks) {
      if (s.age >= s.life) continue;
      s.age += delta;
      const t = Math.min(1, s.age / s.life);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy *= 0.92;
      const r = s.size * (1 - 0.6 * t);
      g.fillStyle(INK, (1 - t) * 0.7).fillCircle(s.x, s.y, r + 0.7);
      g.fillStyle(s.color, 1 - t).fillCircle(s.x, s.y, r);
    }
  }

  private updateBursts(delta: number) {
    for (const b of this.bursts) {
      if (b.age >= b.life) continue;
      b.age += delta;
      const t = Math.min(1, b.age / b.life);
      const pop = t < 0.22 ? 0.55 + (t / 0.22) * 0.65 : 1.2 - ((t - 0.22) / 0.78) * 0.25;
      b.text
        .setScale(pop)
        .setY(b.y0 - t * 14)
        .setAlpha(t > 0.65 ? (1 - t) / 0.35 : 1);
      if (t >= 1) b.text.setVisible(false);
    }
  }

  private drawCue(g: Phaser.GameObjects.Graphics, car: Pose) {
    if (this.reduced.matches) return;
    const phase = (this.clock % 1700) / 1700;
    const pull = 24 + 24 * Math.sin(Math.min(1, phase * 1.25) * Math.PI * 0.5);
    const fade = phase > 0.8 ? (1 - phase) / 0.2 : 0.9;
    const bx = -Math.cos(car.rotation),
      by = -Math.sin(car.rotation);
    for (let d = 24; d <= pull; d += 6) {
      const px = car.x + bx * d,
        py = car.y + by * d;
      g.fillStyle(INK, fade * 0.8).fillCircle(px, py, 2.2);
      g.fillStyle(0xffcf61, fade).fillCircle(px, py, 1.3);
    }
    const hx = car.x + bx * (pull + 4),
      hy = car.y + by * (pull + 4);
    g.lineStyle(2, INK, fade * 0.85).strokeCircle(hx, hy, 5.2);
    g.lineStyle(1.4, 0xfff1cf, fade).strokeCircle(hx, hy, 4.2);
  }
}
