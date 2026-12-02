import type Phaser from "phaser";
import type { Course } from "./hofplan";
import type { SandTracks } from "./fahrspuren";
import {
  drawBoxcars,
  drawRaisedBridge,
  drawVans,
  paintCrosswalk,
  paintDepotTracks,
  paintPitFloor,
  paintRailFloor,
} from "./stadthof-bild";

type Mode = "none" | "verkehr" | "depot" | "zug" | "baugrube";
type CarPose = { x: number; y: number };

const VAN_SPAN = 188;
const TRAIN_CYCLE = 256;
const BOX_OFFSETS = [0, 128] as const;
const FLAT_OFFSETS = [64, 192] as const;

function wrap(v: number, span: number) {
  return ((v % span) + span) % span;
}

export class Stadthof {
  private readonly g: Phaser.GameObjects.Graphics;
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
  private readonly vanYs = [0, 0];
  private readonly boxYs = [0, 0];
  private readonly flatYs = [0, 0];
  private readonly pitBox = { x: 0, base: 0, w: 0, h: 0, height: 180 };
  private readonly trainState = { x: 157, base: 108, height: 180, danger: false, pulse: false };

  get moving() {
    return this.lowering;
  }

  constructor(scene: Phaser.Scene, tracks: SandTracks) {
    this.tracks = tracks;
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
      this.tracks.setFloor(undefined);
      return "";
    }
    this.syncPositions();
    this.tracks.setFloor(this.paintFloor);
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
    this.elapsed = (this.elapsed + delta) % this.period;
    this.syncPositions();
    if (this.mode === "zug") this.tracks.invalidate();
    this.drawOverlay();
    return false;
  }

  private syncPositions() {
    for (let i = 0; i < 2; i++) {
      this.vanYs[i] = this.base - VAN_SPAN / 2 + wrap(this.elapsed / this.period + i * 0.5, 1) * VAN_SPAN;
      this.boxYs[i] =
        this.base -
        TRAIN_CYCLE / 2 +
        wrap((this.elapsed / this.period) * TRAIN_CYCLE + BOX_OFFSETS[i], TRAIN_CYCLE);
      this.flatYs[i] =
        this.base -
        TRAIN_CYCLE / 2 +
        wrap((this.elapsed / this.period) * TRAIN_CYCLE + FLAT_OFFSETS[i], TRAIN_CYCLE);
    }
  }

  private boxcarAt(y: number) {
    return Math.abs(y - this.boxYs[0]) <= 30 || Math.abs(y - this.boxYs[1]) <= 30;
  }

  hazard(car: CarPose, altitude: number) {
    if (this.mode === "verkehr") return this.vanHazard(car);
    if (this.mode === "zug") return this.trainHazard(car, altitude);
    if (this.mode === "baugrube") return this.pitHazard(car);
    return "";
  }

  private vanHazard(car: CarPose) {
    if (Math.abs(car.x - this.laneX) > 15) return "";
    if (Math.abs(car.y - this.vanYs[0]) <= 22 || Math.abs(car.y - this.vanYs[1]) <= 22)
      return "Lieferwagen getroffen · Lücke abpassen";
    return "";
  }

  private trainHazard(car: CarPose, altitude: number) {
    if (Math.abs(car.x - this.laneX) > 17 || Math.abs(car.y - this.base) > 29) return "";
    if (this.boxcarAt(car.y)) return "Hoher Güterwagen · Flachwagen abwarten";
    return altitude < 2 ? "Im Gleisbett · über einen Flachwagen springen" : "";
  }

  private pitHazard(car: CarPose) {
    const dx = Math.abs(car.x - this.laneX),
      dy = Math.abs(car.y - this.base);
    if (dx > this.pitHalfW - 2 || dy > this.pitHalfH - 2) return "";
    return this.bridge >= 1 && dy <= 20 ? "" : "In der Baugrube · Riegel am X lösen";
  }

  private paintFloor = (ctx: CanvasRenderingContext2D, scale: number) => {
    ctx.save();
    ctx.scale(scale, scale);
    if (this.mode === "verkehr") paintCrosswalk(ctx, this.laneX, this.base, this.height);
    else if (this.mode === "depot") paintDepotTracks(ctx, this.base);
    else if (this.mode === "zug") paintRailFloor(ctx, this.laneX, this.base, this.height, this.flatYs);
    else if (this.mode === "baugrube") {
      this.pitBox.x = this.laneX;
      this.pitBox.base = this.base;
      this.pitBox.w = this.pitHalfW;
      this.pitBox.h = this.pitHalfH;
      this.pitBox.height = this.height;
      paintPitFloor(ctx, this.pitBox, this.bridge >= 1);
    }
    ctx.restore();
  };

  private drawOverlay() {
    this.g.clear();
    if (this.mode === "verkehr") drawVans(this.g, this.laneX, this.height, this.vanYs);
    else if (this.mode === "zug") {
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
