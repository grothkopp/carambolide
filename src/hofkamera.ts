import type { Anlauf } from "./anfahrten";
import { ausdehnung } from "./kursrand";
import { fullPullPixels, launchSpeed } from "./zugpfeil";
import * as cam from "./hofkamera-zug";
import type { PullPin } from "./hofkamera-zug";
import { Randzeiger } from "./randzeiger";
import type Phaser from "phaser";
import type { PickupZone } from "./abschlepper";
import { APRON, BOTTOM, DETAIL, WIDTH, fieldHeight } from "./bildraum";

type Point = { x: number; y: number };
type Frame = Point & { width: number };

export class Hofkamera {
  x = 0;
  y = -APRON;
  width = WIDTH;
  height = 0;
  power = 0;
  lookAhead = 0;
  folge?: Point;
  private screenW = 0;
  private screenH = 0;
  private since = 0;
  private leftPx = NaN;
  private topPx = NaN;
  private spread = 0;
  private releaseAt = Infinity;
  private lead = { x: 0, y: 0 };
  private shake = { x: 0, y: 0 };
  private look?: Frame;
  private pull?: PullPin;
  private shotFloorW = 0;
  private returning = false;
  private readonly zeiger = new Randzeiger(() => this.home());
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
      this.zeiger.reset();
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
    ({ route: this.route, distances: this.distances } = cam.buildRoute(this.zone.paint, course.punkte));
  }

  survey() {
    this.look = this.pull = undefined;
    this.since = performance.now();
    this.releaseAt = Infinity;
    this.lead.x = this.lead.y = this.power = this.spread = this.shotFloorW = 0;
    this.update();
  }

  screenOf(point: Point): Point {
    const scale = this.width ? this.screenW / this.width : 0;
    return { x: (point.x - this.x) * scale, y: (point.y - this.y) * scale };
  }

  home() {
    this.look = { x: this.x, y: this.y, width: this.width };
    this.since = -Infinity;
    this.pull = undefined;
    return (this.returning = true);
  }

  skip = () => this.progress() < 1 && this.home();

  beginAim() {
    // Only a view the player holds counts as framed, never the camera's own way back after a shot.
    const held = Boolean(this.look) && !this.returning;
    this.releaseAt = Infinity;
    this.power = 0;
    if (this.progress() < 1) this.look = { x: this.x, y: this.y, width: this.width };
    this.since = -Infinity;
    this.pull = cam.startPullPin(this.car, this, Boolean(this.look));
    this.returning = !this.pull;
    return held && Boolean(this.pull);
  }

  aim(power: number) {
    if (power > 0 && !this.pull) this.beginAim();
    this.releaseAt = Infinity;
    this.power = power;
  }

  launch() {
    if (!this.pull) return;
    this.shotFloorW = this.pull.manual ? this.width : 0;
    this.look = { x: this.x, y: this.y, width: this.width };
    this.pull = undefined;
    this.returning = true;
  }

  cancelAim() {
    this.power = 0;
    if (!this.pull) return;
    const { u, v, baseW, manual } = this.pull;
    this.pull = undefined;
    if (manual) {
      const baseH = (baseW * this.screenH) / this.screenW;
      this.look = { x: this.car.x - u * baseW, y: this.car.y - v * baseH, width: baseW };
      this.returning = false;
      this.spread = 0;
    } else {
      this.look = { x: this.x, y: this.y, width: this.width };
      this.returning = true;
    }
  }

  shotStopped() {
    this.releaseAt = performance.now() + 220;
  }

  kick(nx: number, ny: number, strength: number) {
    if (this.reduced.matches) return;
    const amp = Math.min(4.5, strength * 3.8);
    this.shake.x += nx * amp;
    this.shake.y += ny * amp;
  }

  anchor(point: Point): Frame {
    const units = this.width / this.screenW;
    return { x: this.x + point.x * units, y: this.y + point.y * units, width: this.width };
  }

  inspect(anchor: Frame, point: Point, magnification: number) {
    this.since = -Infinity;
    this.pull = undefined;
    this.returning = false;
    this.shotFloorW = 0;
    const width = this.limitWidth(anchor.width / magnification);
    const units = width / this.screenW;
    this.look = { x: anchor.x - point.x * units, y: anchor.y - point.y * units, width };
    this.update(0, 0);
  }

  // The closest and the widest view the map allows.
  readonly zoomGrenzen = (): [number, number] => [this.limitWidth(0), this.limitWidth(Infinity)];

  private limitWidth(width: number) {
    return cam.limitCameraWidth(width, fieldHeight(this.scene), this.screenW, this.screenH, this.bounds);
  }

  private returnBlend(delta: number) {
    return this.reduced.matches ? 1 : 1 - Math.exp(-delta / 125);
  }

  private progress() {
    if (this.reduced.matches) return 1;
    const t = cam.clamp((performance.now() - this.since - 420) / 2300, 0, 1);
    return t * t * (3 - 2 * t);
  }

  private shotFrame(delta: number) {
    if (performance.now() >= this.releaseAt) this.power = this.shotFloorW = 0;
    const target = this.power * this.power * (3 - 2 * this.power);
    const blend = this.reduced.matches ? 1 : 1 - Math.exp(-delta / (target < this.spread ? 225 : 95));
    this.spread += (target - this.spread) * blend;
    if (Math.abs(target - this.spread) < 0.001) this.spread = target;
  }

  private updateNormal(cx: number, cy: number, baseW: number, marginPx: number, delta: number) {
    const fraction = marginPx / this.screenW;
    const normalW = cam.normalTargetWidth({
      cx,
      bounds: this.bounds,
      baseW,
      openW: this.limitWidth(cam.offenBreite(this.screenW, this.screenH)),
      spread: this.spread,
      fraction,
      floorW: this.shotFloorW,
    });
    const blend = this.returnBlend(delta);
    if (this.look && this.returning) {
      this.look.width += (normalW - this.look.width) * blend;
      if (Math.abs(normalW - this.look.width) < 0.05) this.look.width = normalW;
    }
    this.width = this.look ? this.limitWidth(this.look.width) : normalW;
    this.height = (this.width * this.screenH) / this.screenW;
    const margin = this.width * fraction;
    const lead = Math.min((launchSpeed(this.power) ** 2 / 360) * 0.44, this.width * 0.3);
    this.lead.x += (Math.cos(this.car.rotation) * lead + this.lookAhead - this.lead.x) * blend;
    this.lead.y += (Math.sin(this.car.rotation) * lead - this.lead.y) * blend;
    const fx = cam.clamp(cx + this.lead.x - this.width / 2, cx - this.width + margin, cx - margin);
    const fy = cam.clamp(cy + this.lead.y - this.height / 2, cy - this.height + margin, cy - margin) - APRON;
    if (this.look && this.returning && cam.blendLook(this.look, { x: fx, y: fy, width: normalW }, blend))
      this.look = undefined;
    ({ x: this.x, y: this.y } = cam.clampCameraPos(
      { x: this.look?.x ?? fx, y: this.look?.y ?? fy, width: this.width, height: this.height },
      cy,
      this.bounds,
    ));
  }

  private update = (_time = 0, delta = 16) => {
    if (!this.screenW || !this.screenH) return;
    const world = fieldHeight(this.scene) + APRON + BOTTOM;
    const fit = Math.max(this.screenW / WIDTH, this.screenH / world);
    const baseW = this.screenW / fit,
      baseH = this.screenH / fit;
    const t = this.progress();
    const subject =
      t >= 1
        ? (this.folge ?? { x: this.zone.cameraX(this.car.x), y: this.car.y })
        : cam.routePoint(this.route, this.distances, t);
    const cx = subject.x,
      cy = subject.y + APRON;
    this.shotFrame(delta);
    const marginPx = fullPullPixels(this.screenW, this.screenH) + Math.min(10, this.screenH * 0.025);
    if (this.pull) this.applyPull(baseW, marginPx, delta);
    else this.updateNormal(cx, cy, baseW, marginPx, delta);
    cam.decayShake(this.shake, delta);
    const zoom = baseW / this.width;
    this.project(zoom, cam.crop(cx, WIDTH, baseW), cam.crop(cy, world, baseH), fit);
    // The car's chip never shows the opening pan or the loaded truck leaving.
    const car = t >= 1 && cx === this.car.x ? this.car : undefined;
    this.zeiger.place(this, this.screenW, this.screenH, this.zone.paint, car);
  };

  private applyPull(baseW: number, marginPx: number, delta: number) {
    const f = cam.solvePullFrame(this.pull!, {
      car: this.car,
      bounds: this.bounds,
      baseW,
      openW: this.limitWidth(cam.offenBreite(this.screenW, this.screenH)),
      power: this.power,
      spread: this.spread,
      screenW: this.screenW,
      screenH: this.screenH,
      marginPx,
      blend: this.returnBlend(delta),
      limitW: (w) => this.limitWidth(w),
    });
    this.x = f.x;
    this.y = f.y;
    this.width = f.width;
    this.height = f.height;
  }

  private project(zoom: number, left: number, top: number, fit: number) {
    const camera = this.scene.cameras.main;
    if (camera.zoom !== DETAIL * zoom) camera.setZoom(DETAIL * zoom);
    const sx = this.x - left / zoom + this.shake.x,
      sy = this.y - top / zoom + this.shake.y;
    if (sx !== camera.scrollX || sy !== camera.scrollY) camera.setScroll(sx, sy);
    if (left * fit !== this.leftPx || top * fit !== this.topPx) {
      this.leftPx = left * fit;
      this.topPx = top * fit;
      this.scene.game.canvas.style.objectPosition = `${(-this.leftPx).toFixed(2)}px ${(-this.topPx).toFixed(2)}px`;
    }
  }
}
