import type Phaser from "phaser";
import { Anlaufspuren } from "./anlaufspuren";
import { WIDTH, fieldHeight } from "./bildraum";
import { SAND_BOGEN, SAND_OPACITY, Sandspur } from "./sandspur";

const REAR = 8,
  SCALE = 2;
const TREAD = "#211e24";
// On a rendered picture by day (the ice world's low sun from the west) a track is a groove in snow and frost: its
// floor in blue shadow, and the wall that faces the sun lit. The dark line reads on snow, the pale one on bare ice.
const RILLE = "#1c3764",
  KANTE = "#fff1dc";
const OPACITY = [0.48, 0.31, 0.18, 0.09];
export const TRACK_HEIGHT = 256;

export class SandTracks {
  private readonly anlauf: Anlaufspuren;
  // On a painted desert map a track is pressed sand between two ridges (`sandspur.ts`).
  private readonly sand: Sandspur;
  private wueste = false;
  private readonly ort = { x: 0, y: 0 };
  private readonly history: CanvasRenderingContext2D[];
  readonly texture: Phaser.Textures.CanvasTexture;
  readonly image: Phaser.GameObjects.Image;
  revision = 0;
  private readonly pawprints: { x: number; y: number }[] = [];
  private floor?: (ctx: CanvasRenderingContext2D, scale: number) => void;
  private burnout = 0;
  private tag = false;
  private composed = -1;
  private distance = 0;
  private x = 0;
  private y = 0;
  private angle = 0;

  constructor(scene: Phaser.Scene) {
    this.anlauf = new Anlaufspuren(scene);
    this.sand = new Sandspur(scene);
    this.texture = scene.textures.createCanvas("reifenspuren", WIDTH * SCALE, TRACK_HEIGHT * SCALE)!;
    this.image = scene.add
      .image(0, 0, this.texture.key)
      .setOrigin(0)
      .setScale(1 / SCALE);
    this.history = OPACITY.map(() => {
      const canvas = document.createElement("canvas");
      canvas.width = WIDTH * SCALE;
      canvas.height = TRACK_HEIGHT * SCALE;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(SCALE, SCALE);
      return ctx;
    });
    scene.events.on("prerender", this.compose, this);
    scene.events.on("renderlicht", this.beleuchten);
    scene.events.once("shutdown", () => {
      scene.events.off("prerender", this.compose, this);
      scene.events.off("renderlicht", this.beleuchten);
    });
  }

  private beleuchten = (licht?: string) => {
    this.tag = this.anlauf.tag = licht === "tag";
    this.wueste = licht === "nachmittag";
    this.anlauf.sand = this.wueste ? this.sand : undefined;
    this.revision++;
  };

  setFloor(draw?: (ctx: CanvasRenderingContext2D, scale: number) => void) {
    this.floor = draw;
    this.revision++;
  }

  invalidate() {
    this.revision++;
  }

  compose = () => {
    if (this.composed === this.revision) return;
    const ctx = this.texture.context;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    this.floor?.(ctx, SCALE);
    ctx.fillStyle = "rgba(55, 85, 110, 0.53)";
    for (const print of this.pawprints) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(
          (print.x - side * 1.35) * SCALE,
          (print.y + side * 1.6) * SCALE,
          2.3 * SCALE,
          0.85 * SCALE,
          0.51,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    for (let i = this.history.length - 1; i >= 0; i--) {
      ctx.globalAlpha = (this.wueste ? SAND_OPACITY : OPACITY)[i];
      ctx.drawImage(this.history[i].canvas, 0, 0);
    }
    ctx.globalAlpha = 1;
    this.composed = this.revision;
  };

  hareLanded(x: number, y: number) {
    this.pawprints.push({ x, y });
    this.revision++;
  }

  clear() {
    this.anlauf.clear();
    this.pawprints.length = 0;
    for (const ctx of this.history) ctx.clearRect(0, 0, WIDTH, TRACK_HEIGHT);
    this.revision++;
  }

  beginShot(car: Phaser.GameObjects.Container, power = 0) {
    this.anlauf.begin();
    this.sand.tief = this.burnout = power >= 0.68 ? 22 : 0;
    const newest = this.history.pop()!;
    newest.clearRect(0, 0, WIDTH, TRACK_HEIGHT);
    this.history.unshift(newest);
    this.startSegment(car);
    this.revision++;
  }

  startSegment(car: Phaser.GameObjects.Container) {
    this.angle = car.rotation;
    this.distance = 0;
    this.ort.x = this.x = car.x - REAR * Math.cos(this.angle);
    this.ort.y = this.y = car.y - REAR * Math.sin(this.angle);
  }

  extend(distance: number) {
    const from = Math.ceil(this.distance);
    this.distance += distance;
    const end = Math.ceil(this.distance);
    if (end <= from) return;
    this.anlauf.mark({ x: this.x, y: this.y }, this.angle, from, end, fieldHeight(this.image.scene));
    const ctx = this.history[0];
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    const burnEnd = this.burnout > 0 && from < this.burnout ? Math.min(end, this.burnout) : from;
    if (this.wueste) this.sand.zeichnen(ctx, this.ort, this.angle, from, end);
    else if (this.tag) {
      // The lit wall is the one on the groove's east side.
      const ost = Math.sin(this.angle) < 0 ? 1 : -1;
      for (const y of [-6, 4]) {
        ctx.fillStyle = RILLE;
        ctx.fillRect(from, y + 0.3, end - from, 1.4);
        // Spinning wheels dig deeper.
        if (burnEnd > from) ctx.fillRect(from, y - 0.3, burnEnd - from, 2.6);
        ctx.fillStyle = KANTE;
        ctx.fillRect(from, y + 1 + ost * 1.3 - 0.6, end - from, 1.2);
      }
    } else {
      ctx.fillStyle = TREAD;
      for (const y of [-6, 4]) ctx.fillRect(from, y, end - from, 2);
      ctx.fillStyle = "#16111c";
      if (burnEnd > from) for (const y of [-6.5, 3.5]) ctx.fillRect(from, y, burnEnd - from, 3);
    }
    ctx.restore();
    this.revision++;
  }

  rebound(car: Phaser.GameObjects.Container, heading: number) {
    const sweep = Math.atan2(Math.sin(heading - car.rotation), Math.cos(heading - car.rotation));
    const ctx = this.history[0];
    ctx.lineWidth = this.wueste ? SAND_BOGEN.breit : this.tag ? 1.4 : 2;
    ctx.strokeStyle = this.wueste ? SAND_BOGEN.farbe : this.tag ? RILLE : TREAD;
    ctx.globalAlpha = this.wueste ? SAND_BOGEN.alpha : 1;
    for (const wheel of [-5, 5]) {
      const from = car.rotation + Math.atan2(wheel, -REAR);
      ctx.beginPath();
      ctx.arc(car.x, car.y, Math.hypot(REAR, wheel), from, from + sweep, sweep < 0);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    car.setRotation(heading);
    this.startSegment(car);
    this.revision++;
  }
}
