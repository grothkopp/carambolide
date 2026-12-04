import type Phaser from "phaser";
import type { Course } from "./hofplan";
import type { SandTracks } from "./fahrspuren";
import { carReach } from "./bildraum";
import {
  drawBoxcars,
  drawOuterFlatcars,
  drawRaisedBridge,
  drawVans,
  paintCrosswalk,
  paintPitFloor,
  paintRailFloor,
} from "./stadthof-bild";

type Mode = "none" | "verkehr" | "depot" | "zug" | "baugrube";
type CarPose = { x: number; y: number; rotation: number };

const VAN_SPAN = 188;
const VAN_STEP = 94;
const VAN_COUNT = 13;
const TRAIN_CYCLE = 256;
const TRAIN_STEP = 128;
const TRAIN_COUNT = 11;

function wrap(v: number, span: number) {
  return ((v % span) + span) % span;
}

export class Stadthof {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly low: Phaser.GameObjects.Graphics;
  private readonly tracks: SandTracks;
  private mode: Mode = "none";
  private height = 180;
  private base = 108;
  private laneX = 154;
  private period = 4200;
  private elapsed = 0;
  private pitHalfW = 26;
  private pitHalfH = 26;
  private bridge = 0;
  private lowering = false;
  private readonly vanYs = Array.from({ length: VAN_COUNT }, () => 0);
  private readonly boxYs = Array.from({ length: TRAIN_COUNT }, () => 0);
  private readonly flatYs = Array.from({ length: TRAIN_COUNT }, () => 0);
  private readonly pitBox = { x: 0, base: 0, w: 0, h: 0 };
  private readonly trainState = { x: 157, base: 108, height: 180, danger: false, pulse: false };

  get moving() {
    return this.lowering;
  }

  constructor(scene: Phaser.Scene, tracks: SandTracks) {
    this.tracks = tracks;
    this.low = scene.add.graphics().setDepth(-1.1).setName("stadthof-boden");
    this.g = scene.add.graphics().setDepth(2.62).setName("stadthof");
  }

  place(course: Course, height: number) {
    this.height = height;
    this.base = height * 0.6;
    this.elapsed = 0;
    this.bridge = 0;
    this.lowering = false;
    this.mode = this.modeOf(course);
    if (this.mode === "none") {
      this.g.clear();
      this.low.clear();
      this.tracks.setFloor(undefined);
      return "";
    }
    this.syncPositions();
    this.tracks.setFloor(this.mode === "depot" ? undefined : this.paintFloor);
    this.drawOverlay();
    if (this.mode === "verkehr") return "Lücke zwischen den Lieferwagen abpassen";
    if (this.mode === "depot") return "Über die oberen Depotbanden zum P";
    if (this.mode === "zug") return "Warnlampe beachten · über Flachwagen springen";
    return "Bühnenriegel am X lösen · Viaduktweg im Süden frei";
  }

  private modeOf(course: Course): Mode {
    if ("verkehr" in course) {
      this.laneX = course.verkehr[0];
      this.period = course.verkehr[1];
      return "verkehr";
    }
    if ("depot" in course) return "depot";
    if ("zug" in course) {
      this.laneX = 157;
      this.period = 6800;
      return "zug";
    }
    if ("baugrube" in course) {
      this.laneX = course.baugrube[0];
      this.pitHalfW = course.baugrube[2];
      this.pitHalfH = course.baugrube[3];
      return "baugrube";
    }
    return "none";
  }

  release() {
    if (this.mode !== "baugrube" || this.lowering || this.bridge >= 1) return false;
    this.lowering = true;
    return true;
  }

  tick(delta: number) {
    if (this.mode === "none" || this.mode === "depot") return false;
    if (this.mode === "baugrube") {
      if (!this.lowering) return false;
      this.bridge = Math.min(1, this.bridge + delta / 560);
      const done = this.bridge >= 1;
      if (done) this.lowering = false;
      this.tracks.invalidate();
      this.drawOverlay();
      return done;
    }
    this.elapsed = (this.elapsed + delta) % (this.period * 2);
    this.syncPositions();
    if (this.mode === "zug") this.tracks.invalidate();
    this.drawOverlay();
    return false;
  }

  private syncPositions() {
    const vanPhase = wrap((this.elapsed / this.period) * VAN_SPAN, VAN_STEP);
    const vanMid = Math.floor(VAN_COUNT / 2);
    for (let i = 0; i < VAN_COUNT; i++) this.vanYs[i] = this.base + vanPhase + (i - vanMid) * VAN_STEP;
    const trainPhase = wrap((this.elapsed / this.period) * TRAIN_CYCLE, TRAIN_STEP);
    const trainMid = Math.floor(TRAIN_COUNT / 2);
    for (let i = 0; i < TRAIN_COUNT; i++) {
      const origin = this.base + trainPhase + (i - trainMid) * TRAIN_STEP;
      this.boxYs[i] = origin;
      this.flatYs[i] = origin + TRAIN_STEP / 2;
    }
  }

  private boxcarAt(y: number, gap = 30) {
    for (let i = 0; i < TRAIN_COUNT; i++) if (Math.abs(y - this.boxYs[i]) <= gap) return true;
    return false;
  }

  hazard(car: CarPose, altitude: number) {
    if (this.mode === "verkehr") return this.vanHazard(car);
    if (this.mode === "zug") return this.trainHazard(car, altitude);
    if (this.mode === "baugrube") return this.pitHazard(car);
    return "";
  }

  private vanHazard(car: CarPose) {
    if (Math.abs(car.x - this.laneX) > 15) return "";
    for (let i = 0; i < VAN_COUNT; i++) {
      if (Math.abs(car.y - this.vanYs[i]) <= 22) return "Lieferwagen getroffen · Lücke abpassen";
    }
    return "";
  }

  private trainHazard(car: CarPose, altitude: number) {
    if (Math.abs(car.x - this.laneX) > 17) return "";
    if (this.boxcarAt(car.y)) return "Hoher Güterwagen · Flachwagen abwarten";
    return altitude < 2 ? "Im Gleisbett · über einen Flachwagen springen" : "";
  }

  // The default reach covers the car in any direction, so a lie outside it stays clear after a turn.
  onLane(x: number, reach = 14) {
    const half = this.mode === "verkehr" ? 10 : this.mode === "zug" ? 13 : -99;
    return Math.abs(x - this.laneX) < half + reach;
  }

  // The whole car counts at rest, its nose included. A flatcar passes below it; vans and boxcars do not.
  restHazard(car: CarPose) {
    if (!this.onLane(car.x, carReach(Math.cos(car.rotation), Math.sin(car.rotation)))) return "";
    const reach = carReach(Math.sin(car.rotation), Math.cos(car.rotation));
    if (this.mode === "zug")
      return this.boxcarAt(car.y, 26 + reach) ? "Hoher Güterwagen · Flachwagen abwarten" : "";
    for (let i = 0; i < VAN_COUNT; i++)
      if (Math.abs(car.y - this.vanYs[i]) < 17 + reach) return "Lieferwagen getroffen · Lücke abpassen";
    return "";
  }

  private pitHazard(car: CarPose) {
    const dx = Math.abs(car.x - this.laneX),
      dy = Math.abs(car.y - this.base);
    if (dx > this.pitHalfW - 2 || dy > this.pitHalfH - 2) return "";
    if (this.bridge >= 1 && dy <= 20) return "";
    const released = this.lowering || this.bridge > 0;
    return released ? "In der Baugrube · neuer Anlauf" : "In der Baugrube · Riegel am X lösen";
  }

  private paintFloor = (ctx: CanvasRenderingContext2D, scale: number) => {
    ctx.save();
    ctx.scale(scale, scale);
    if (this.mode === "verkehr") paintCrosswalk(ctx, this.laneX, this.base);
    else if (this.mode === "zug") paintRailFloor(ctx, this.laneX, this.base, this.height, this.flatYs);
    else if (this.mode === "baugrube") {
      this.pitBox.x = this.laneX;
      this.pitBox.base = this.base;
      this.pitBox.w = this.pitHalfW;
      this.pitBox.h = this.pitHalfH;
      paintPitFloor(ctx, this.pitBox, this.bridge >= 1);
    }
    ctx.restore();
  };

  private drawOverlay() {
    this.g.clear();
    this.low.clear();
    if (this.mode === "verkehr") {
      const shift = Math.floor(((this.elapsed / this.period) * VAN_SPAN) / VAN_STEP);
      drawVans(this.g, this.laneX, this.height, this.vanYs, shift);
    } else if (this.mode === "zug") {
      drawOuterFlatcars(this.low, this.laneX, this.height, this.flatYs);
      this.trainState.x = this.laneX;
      this.trainState.base = this.base;
      this.trainState.height = this.height;
      this.trainState.danger = this.boxcarAt(this.base);
      this.trainState.pulse = Math.floor(this.elapsed / 220) % 2 === 0;
      drawBoxcars(this.g, this.trainState, this.boxYs);
    } else if (this.mode === "baugrube" && this.bridge < 1) {
      drawRaisedBridge(this.g, this.laneX, this.base, this.pitHalfW, this.bridge);
    }
  }
}
