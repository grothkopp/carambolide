import type { Anlauf } from "./anfahrten";
import { ausdehnung } from "./kursrand";
import { fullPullPixels, launchSpeed } from "./zugpfeil";
import type Phaser from "phaser";
import type { PickupZone } from "./abschlepper";
import { APRON, BOTTOM, DETAIL, RAND, UMLAND, WIDTH, fieldHeight } from "./bildraum";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
function crop(center: number, world: number, visible: number) {
  const room = world - visible;
  return room < 4 ? room / 2 : clamp(center - visible / 2, 0, room);
}

type Point = { x: number; y: number };
type Frame = Point & { width: number };

export class Hofkamera {
  x = 0;
  y = -APRON;
  width = WIDTH;
  height = 0;
  private screenW = 0;
  private screenH = 0;
  private since = 0;
  private leftPx = NaN;
  private topPx = NaN;
  private markerX = NaN;
  private markerY = NaN;
  power = 0;
  lookAhead = 0;
  private spread = 0;
  private releaseAt = Infinity;
  private leadX = 0;
  private leadY = 0;
  private shakeX = 0;
  private shakeY = 0;
  private look?: Frame;
  private returning = false;
  private readonly marker = document.querySelector<HTMLElement>("#parkzeiger")!;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly scene: Phaser.Scene;
  private readonly car: Phaser.GameObjects.Container;
  private readonly zone: PickupZone;
  private bounds!: ReturnType<typeof ausdehnung>;
  private route: Point[] = [];
  private distances: number[] = [];
  constructor(scene: Phaser.Scene, car: Phaser.GameObjects.Container, zone: PickupZone, course: Anlauf) {
    this.scene = scene;
    this.car = car;
    this.zone = zone;
    this.setCourse(course);
    const canvas = scene.game.canvas;
    const measure = () => {
      this.screenW = canvas.clientWidth;
      this.screenH = canvas.clientHeight;
      this.markerX = NaN;
      this.update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    this.survey();
    measure();
    scene.events.on("postupdate", this.update, this);
    scene.events.once("shutdown", () => {
      observer.disconnect();
      scene.events.off("postupdate", this.update, this);
    });
  }

  setCourse(course: Anlauf) {
    this.bounds = ausdehnung(course, fieldHeight(this.scene));
    this.route = [this.zone.paint, ...[...course.punkte].reverse()];
    this.distances = [0];
    for (let i = 1; i < this.route.length; i++) {
      const a = this.route[i - 1],
        b = this.route[i];
      this.distances.push(this.distances[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
  }

  private subject(t: number): Point {
    if (t >= 1) return { x: this.zone.cameraX(this.car.x), y: this.car.y };
    const distance = this.distances[this.distances.length - 1] * t;
    const i = Math.max(
      1,
      this.distances.findIndex((d) => d >= distance),
    );
    const a = this.route[i - 1],
      b = this.route[i];
    const f = (distance - this.distances[i - 1]) / (this.distances[i] - this.distances[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  survey() {
    this.look = undefined;
    this.since = performance.now();
    this.releaseAt = Infinity;
    this.leadX = this.leadY = this.power = this.spread = 0;
    this.update();
  }

  aim(power: number) {
    this.releaseAt = Infinity;
    this.power = power;
    if (power <= 0) return;
    if (this.progress() < 1) this.look = { x: this.x, y: this.y, width: this.width };
    this.since = -Infinity;
    this.returning = true;
  }

  shotStopped() {
    this.releaseAt = performance.now() + 220;
  }

  kick(nx: number, ny: number, strength: number) {
    if (this.reduced.matches) return;
    const amp = Math.min(4.5, strength * 3.8);
    this.shakeX += nx * amp;
    this.shakeY += ny * amp;
  }

  anchor(point: Point): Frame {
    const units = this.width / this.screenW;
    return { x: this.x + point.x * units, y: this.y + point.y * units, width: this.width };
  }

  inspect(anchor: Frame, point: Point, magnification: number) {
    this.since = -Infinity;
    this.returning = false;
    const width = this.limitWidth(anchor.width / magnification);
    const units = width / this.screenW;
    this.look = { x: anchor.x - point.x * units, y: anchor.y - point.y * units, width };
    this.update(0, 0);
  }

  private limitWidth(width: number) {
    const worldHeight = fieldHeight(this.scene) + APRON + BOTTOM;
    const aspect = this.screenW / this.screenH;
    const baseWidth = Math.min(WIDTH, worldHeight * aspect);
    return clamp(
      width,
      baseWidth / 2.5,
      Math.max(
        this.bounds.right - this.bounds.left,
        (this.bounds.bottom - this.bounds.top - 2 * UMLAND + 2 * RAND) * aspect,
      ),
    );
  }

  private viewWidth(normal: number, delta: number) {
    if (!this.look) return normal;
    const look = this.look;
    if (this.returning) {
      look.width += (normal - look.width) * this.returnBlend(delta);
      if (Math.abs(normal - look.width) < 0.05) look.width = normal;
    }
    return this.limitWidth(look.width);
  }

  private returnBlend(delta: number) {
    return this.reduced.matches ? 1 : 1 - Math.exp(-delta / 125);
  }

  private focus(x: number, y: number, normalWidth: number, delta: number) {
    const look = this.look;
    if (look && this.returning) {
      const blend = this.returnBlend(delta);
      look.x += (x - look.x) * blend;
      look.y += (y - look.y) * blend;
      if (look.width === normalWidth && Math.hypot(x - look.x, y - look.y) < 0.1) this.look = undefined;
    }
    this.x = this.look?.x ?? x;
    this.y = this.look?.y ?? y;
  }

  private progress() {
    if (this.reduced.matches) return 1;
    const t = clamp((performance.now() - this.since - 420) / 2300, 0, 1);
    return t * t * (3 - 2 * t);
  }

  private shotFrame(delta: number) {
    if (performance.now() >= this.releaseAt) this.power = 0;
    const target = this.power * this.power * (3 - 2 * this.power);
    const blend = this.reduced.matches ? 1 : 1 - Math.exp(-delta / (target < this.spread ? 225 : 95));
    this.spread += (target - this.spread) * blend;
    if (Math.abs(target - this.spread) < 0.001) this.spread = target;
  }

  private update(_time = 0, delta = 16) {
    if (!this.screenW || !this.screenH) return;
    const world = fieldHeight(this.scene) + APRON + BOTTOM;
    const fit = Math.max(this.screenW / WIDTH, this.screenH / world);
    const baseW = this.screenW / fit,
      baseH = this.screenH / fit;
    const t = this.progress();
    const park = this.zone.paint;
    const subject = this.subject(t);
    const cx = subject.x,
      cy = subject.y + APRON;
    this.shotFrame(delta);
    const marginPx = fullPullPixels(this.screenW, this.screenH) + Math.min(10, this.screenH * 0.025);
    const fraction = marginPx / this.screenW;
    // Leave the entire pull on screen, even where the painted outskirts end.
    const safeWidth = Math.min(cx - this.bounds.left, this.bounds.right - cx) / fraction;
    const openWidth = this.limitWidth(WIDTH + 60);
    const normalWidth = Math.min(safeWidth, baseW + (openWidth - baseW) * this.spread);
    this.width = this.viewWidth(normalWidth, delta);
    this.height = (this.width * this.screenH) / this.screenW;
    const zoom = baseW / this.width;
    const margin = this.width * fraction;
    const lead = Math.min((launchSpeed(this.power) ** 2 / 360) * 0.44, this.width * 0.3);
    const blend = this.returnBlend(delta);
    this.leadX += (Math.cos(this.car.rotation) * lead + this.lookAhead - this.leadX) * blend;
    this.leadY += (Math.sin(this.car.rotation) * lead - this.leadY) * blend;
    const frameX = clamp(cx + this.leadX - this.width / 2, cx - this.width + margin, cx - margin);
    const frameY = clamp(cy + this.leadY - this.height / 2, cy - this.height + margin, cy - margin);
    this.focus(frameX, frameY - APRON, normalWidth, delta);
    const rightmost = this.bounds.right - this.width;
    this.x =
      rightmost < this.bounds.left
        ? (this.bounds.left + rightmost) / 2
        : clamp(this.x, this.bounds.left, rightmost);
    this.y = clamp(
      this.y,
      Math.min(this.bounds.top, cy - this.height / 2),
      Math.max(this.bounds.bottom - this.height, cy - this.height / 2),
    );
    if (this.shakeX || this.shakeY) {
      const decay = Math.exp(-delta / 65);
      this.shakeX = Math.abs(this.shakeX * decay) < 0.05 ? 0 : -this.shakeX * decay;
      this.shakeY = Math.abs(this.shakeY * decay) < 0.05 ? 0 : -this.shakeY * decay;
    }
    const left = crop(cx, WIDTH, baseW),
      top = crop(cy, world, baseH);
    this.project(zoom, left, top, fit);
    this.showMarker((park.x - this.x) * fit * zoom, (park.y - this.y) * fit * zoom);
  }

  private project(zoom: number, left: number, top: number, fit: number) {
    const camera = this.scene.cameras.main;
    if (camera.zoom !== DETAIL * zoom) camera.setZoom(DETAIL * zoom);
    const sx = this.x - left / zoom + this.shakeX,
      sy = this.y - top / zoom + this.shakeY;
    if (sx !== camera.scrollX || sy !== camera.scrollY) camera.setScroll(sx, sy);
    if (left * fit !== this.leftPx || top * fit !== this.topPx) {
      this.leftPx = left * fit;
      this.topPx = top * fit;
      this.scene.game.canvas.style.objectPosition = `${(-this.leftPx).toFixed(2)}px ${(-this.topPx).toFixed(2)}px`;
    }
  }

  private showMarker(px: number, py: number) {
    if (px === this.markerX && py === this.markerY) return;
    this.markerX = px;
    this.markerY = py;
    const marker = this.marker;
    const outside = px < 12 || px > this.screenW - 12 || py < 12 || py > this.screenH - 12;
    if (marker.hidden === outside) marker.hidden = !outside;
    if (!outside) return;
    const mx = clamp(px, 25, this.screenW - 25),
      my = clamp(py, 74, this.screenH - 72);
    marker.style.left = mx + "px";
    marker.style.top = my + "px";
    marker.style.setProperty("--richtung", Math.atan2(py - my, px - mx) + "rad");
  }
}
