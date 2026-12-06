import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { drawCarHeadlights } from "./stadthof-bild";
import { caromCall, caromCourse, caromLaunch } from "./carambolage";
import { abrissLaunch } from "./abriss";
import { ersatz } from "./ersatzbild";
import { showKaputt } from "./abriss-anzeige";
import { CUE_FULL, drawCue, drawGrabRing, RING_FULL, drawCancelRing } from "./zughinweis";
import { Schwebstaub } from "./schwebstaub";
import { KomboAnzeige } from "./kombo-anzeige";

type Biom = Anlauf["biom"];
type Pose = { x: number; y: number; rotation: number; altitude?: number; sink?: number };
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

const INK = 0x292331;
const PALETTE: Record<Biom, [dust: number, mote: number]> = {
  wueste: [0xe8b578, 0xf7cfa0],
  dschungel: [0x8fa85b, 0xcbe07e],
  eis: [0xf4fafc, 0xffffff],
  stadt: [0x9c9296, 0xffdf8e],
};

export class Karambol {
  private readonly g: Phaser.GameObjects.Graphics;
  // Where the models are sprites of their own (`ersatzbild.ts`), the ring at the car lies here: on the ground,
  // over the headlights' fan and under every sprite.
  private readonly boden: Phaser.GameObjects.Graphics;
  private readonly sparks: Spark[] = [];
  private readonly staub = new Schwebstaub();
  // The words for each hit, gathered into one combo per flick.
  readonly combo = new KomboAnzeige();
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private biom: Biom = "wueste";
  private cueActive = true;
  private cueUsed = false;
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(3.6).setName("karambol-fx");
    this.boden = scene.add.graphics().setDepth(2.95).setName("karambol-boden");
    for (let i = 0; i < 28; i++)
      this.sparks.push({ x: 0, y: 0, vx: 0, vy: 0, age: 1, life: 1, size: 2, color: 0xffcf61 });
    scene.events.on("bahnstart", caromCourse);
  }

  reset(biom: Biom, car: Pose) {
    this.biom = biom;
    this.cueActive = !this.cueUsed;
    this.combo.course();
    for (const s of this.sparks) s.age = s.life;
    this.staub.seed(biom, car);
  }

  hideCue() {
    this.cueActive = false;
    this.cueUsed = true;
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

  private spray(x: number, y: number, nx: number, ny: number, strength: number) {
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
  }

  ram(at: { x: number; y: number }, hit: { nx: number; ny: number }, strength: number) {
    this.spray(at.x, at.y, hit.nx, hit.ny, strength);
    this.ring([at.x, at.y], 6, 30 + 40 * strength, 320, PALETTE[this.biom][0]);
  }

  bankHit(x: number, y: number, nx: number, ny: number, strength: number) {
    this.spray(x, y, nx, ny, strength);
    const chain = caromCall();
    if (chain > 1)
      this.ring([x, y], Math.min(12, 4 + chain * 2), 34 + chain * 9, 330, chain > 2 ? 0xff7a59 : 0xffcf61);
  }

  launch(car: Pose, power: number) {
    caromLaunch();
    abrissLaunch();
    showKaputt(0);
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

  smash(x: number, y: number, size = 1) {
    this.ring([x, y], size > 1 ? 14 : 7, 44 * size, 260, PALETTE[this.biom][0]);
  }

  hazard(x: number, y: number, water: boolean, traffic: boolean) {
    const color = water ? 0x9ce3f0 : traffic ? 0xff8c42 : PALETTE[this.biom][0];
    this.ring([x, y], 10, 40, 310, color);
  }

  chain(x: number, y: number) {
    this.ring([x, y], 10, 56, 360, 0xffcf61);
  }

  // `ring` at the car: the grab ring while it waits for a pull, red while letting go would cancel the flick.
  tick(
    delta: number,
    car: Pose,
    aiming: boolean,
    strokes: number,
    ring: "griff" | "abbruch" | false = false,
  ) {
    this.clock += delta;
    const dt = delta / 1000;
    const g = this.g;
    g.clear();
    if (this.biom === "stadt" && !car.sink) drawCarHeadlights(g, car);
    if (!this.reduced.matches) this.staub.draw(g, dt, car, PALETTE[this.biom][1]);
    this.drawSparks(g, delta, dt);
    this.boden.clear();
    if (ring === "abbruch") drawCancelRing(this.ringbild(), car, !!ersatz.zeichnen);
    else if (!aiming) this.hinweise(g, car, strokes, ring === "griff");
  }

  // Under reduced motion the hint stands still instead of vanishing: it is the course's only word on the pull.
  private hinweise(g: Phaser.GameObjects.Graphics, car: Pose, strokes: number, grabRing: boolean) {
    const still = this.reduced.matches;
    if (grabRing) drawGrabRing(this.ringbild(), car, still ? RING_FULL : this.clock, !!ersatz.zeichnen);
    if (this.cueActive && strokes === 0) drawCue(g, car, still ? CUE_FULL : this.clock);
  }

  private ringbild() {
    return ersatz.zeichnen ? this.boden : this.g;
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
}
