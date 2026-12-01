import { fullPullPixels } from "./zugpfeil";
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
  private look?: Frame;
  private returning = false;
  private readonly marker = document.querySelector<HTMLElement>("#parkzeiger")!;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly scene: Phaser.Scene;
  private readonly car: Phaser.GameObjects.Container;
  private readonly zone: PickupZone;
  constructor(scene: Phaser.Scene, car: Phaser.GameObjects.Container, zone: PickupZone) {
    this.scene = scene;
    this.car = car;
    this.zone = zone;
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
    return clamp(width, baseWidth / 2.5, Math.min(WIDTH + 2 * RAND, (worldHeight + 2 * UMLAND) * aspect));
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
    const cx = clamp(park.x + (this.zone.cameraX(this.car.x) - park.x) * t, 0, WIDTH);
    const cy = park.y + (this.car.y - park.y) * t + APRON;
    this.shotFrame(delta);
    const marginPx = fullPullPixels(this.screenW, this.screenH) + Math.min(10, this.screenH * 0.025);
    const fraction = marginPx / this.screenW;
    // Leave the entire pull on screen, even where the painted outskirts end.
    const safeWidth = Math.min(cx + RAND, WIDTH + RAND - cx) / fraction;
    const openWidth = this.limitWidth(WIDTH + 24);
    const normalWidth = Math.min(safeWidth, baseW + (openWidth - baseW) * this.spread);
    this.width = this.viewWidth(normalWidth, delta);
    this.height = (this.width * this.screenH) / this.screenW;
    const zoom = baseW / this.width;
    const margin = this.width * fraction;
    const lead = Math.min(360 * this.power * this.power * 0.44, this.width * 0.3);
    const blend = this.returnBlend(delta);
    this.leadX += (Math.cos(this.car.rotation) * lead + this.lookAhead - this.leadX) * blend;
    this.leadY += (Math.sin(this.car.rotation) * lead - this.leadY) * blend;
    const frameX = clamp(crop(cx + this.leadX, WIDTH, this.width), cx - this.width + margin, cx - margin);
    const frameY = clamp(crop(cy + this.leadY, world, this.height), cy - this.height + margin, cy - margin);
    this.focus(frameX, frameY - APRON, normalWidth, delta);
    this.x = clamp(this.x, -RAND, WIDTH + RAND - this.width);
    this.y = clamp(this.y, -APRON - UMLAND, world - APRON + UMLAND - this.height);
    const left = crop(cx, WIDTH, baseW),
      top = crop(cy, world, baseH);
    this.project(zoom, left, top, fit);
    this.showMarker((park.x - this.x) * fit * zoom, (park.y - this.y) * fit * zoom);
  }

  private project(zoom: number, left: number, top: number, fit: number) {
    const camera = this.scene.cameras.main;
    if (camera.zoom !== DETAIL * zoom) camera.setZoom(DETAIL * zoom);
    const sx = this.x - left / zoom,
      sy = this.y - top / zoom;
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
