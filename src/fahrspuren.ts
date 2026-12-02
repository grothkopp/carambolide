import type Phaser from "phaser";
import { Anlaufspuren } from "./anlaufspuren";
import { WIDTH, fieldHeight } from "./bildraum";

const REAR = 8,
  SCALE = 2;
const TREAD = "#211e24";
const OPACITY = [0.48, 0.31, 0.18, 0.09];
export const TRACK_HEIGHT = 256;

export class SandTracks {
  private readonly anlauf: Anlaufspuren;
  private readonly history: CanvasRenderingContext2D[];
  readonly texture: Phaser.Textures.CanvasTexture;
  readonly image: Phaser.GameObjects.Image;
  revision = 0;
  private readonly pawprints: { x: number; y: number }[] = [];
  private floor?: (ctx: CanvasRenderingContext2D, scale: number) => void;
  private burnout = 0;
  private composed = -1;
  private distance = 0;
  private x = 0;
  private y = 0;
  private angle = 0;

  constructor(scene: Phaser.Scene) {
    this.anlauf = new Anlaufspuren(scene);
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
    scene.events.once("shutdown", () => scene.events.off("prerender", this.compose, this));
  }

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
      ctx.globalAlpha = OPACITY[i];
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
    this.burnout = power >= 0.68 ? 22 : 0;
    const newest = this.history.pop()!;
    newest.clearRect(0, 0, WIDTH, TRACK_HEIGHT);
    this.history.unshift(newest);
    this.startSegment(car);
    this.revision++;
  }

  startSegment(car: Phaser.GameObjects.Container) {
    this.angle = car.rotation;
    this.distance = 0;
    this.x = car.x - REAR * Math.cos(this.angle);
    this.y = car.y - REAR * Math.sin(this.angle);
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
    ctx.fillStyle = TREAD;
    for (const y of [-6, 4]) ctx.fillRect(from, y, end - from, 2);
    if (this.burnout > 0 && from < this.burnout) {
      const burnEnd = Math.min(end, this.burnout);
      ctx.fillStyle = "#16111c";
      for (const y of [-6.5, 3.5]) ctx.fillRect(from, y, burnEnd - from, 3);
    }
    ctx.restore();
    this.revision++;
  }

  rebound(car: Phaser.GameObjects.Container, heading: number) {
    const sweep = Math.atan2(Math.sin(heading - car.rotation), Math.cos(heading - car.rotation));
    const ctx = this.history[0];
    ctx.lineWidth = 2;
    ctx.strokeStyle = TREAD;
    for (const wheel of [-5, 5]) {
      const from = car.rotation + Math.atan2(wheel, -REAR);
      ctx.beginPath();
      ctx.arc(car.x, car.y, Math.hypot(REAR, wheel), from, from + sweep, sweep < 0);
      ctx.stroke();
    }
    car.setRotation(heading);
    this.startSegment(car);
    this.revision++;
  }
}
