import type Phaser from "phaser";
import type { Course } from "./hofplan";
import type { SandTracks } from "./fahrspuren";
import { carReach } from "./bildraum";
import type { Model } from "./comic-renderer";
import { ersatz } from "./ersatzbild";
import {
  drawBoxcars,
  drawOuterFlatcars,
  drawRaisedBridge,
  drawVans,
  drawWarnLamps,
  paintCrosswalk,
  paintPitFloor,
  paintRailFloor,
} from "./stadthof-bild";

type Mode = "none" | "verkehr" | "depot" | "zug" | "baugrube";
type CarPose = { x: number; y: number; rotation: number };

const VAN_SPAN = 188;
// The gap from each van to the next, going round as one line: two to four vans close behind one another, then a gap
// of its own length, a pattern unlike the train's (Stefan, 7 December 2026: a few cars close together, then a gap).
// The line is 7 VAN_SPAN long, so it comes round whole.
const AUTOS = [46, 46, 190, 134, 46, 240, 46, 46, 46, 150, 46, 160, 120];
const AUTO_LANG = AUTOS.reduce((a, b) => a + b);
const AUTO_AB = AUTOS.map((_, i) => AUTOS.slice(0, i).reduce((a, b) => a + b, 0));
const TRAIN_CYCLE = 256;
// The freight train's wagons in order, a boxcar (true) or a flatcar (false), `WAGEN` units apart, going round as one
// long train: a flatcar comes after three, two, four or five boxcars, so a jump wants a look up the line first
// (Stefan, 7 December 2026: not every other wagon flat).
const ZUG = [3, 2, 4, 2, 3, 5, 2, 3].flatMap((n) => [...Array<boolean>(n).fill(true), false]);
const WAGEN = 64;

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
  // How long the traffic or train takes to come round whole, so the clock wraps without a jump.
  private umlauf = 1;
  private pitHalfW = 26;
  private pitHalfH = 26;
  private bridge = 0;
  private lowering = false;
  private readonly vanYs = AUTOS.map(() => 0);
  private readonly boxYs = ZUG.filter((hoch) => hoch).map(() => 0);
  private readonly flatYs = ZUG.filter((hoch) => !hoch).map(() => 0);
  private readonly pitBox = { x: 0, base: 0, w: 0, h: 0 };
  private readonly trainState = { x: 157, base: 108, height: 180, danger: false, pulse: false };

  get moving() {
    return this.lowering;
  }

  constructor(scene: Phaser.Scene, tracks: SandTracks) {
    this.tracks = tracks;
    this.low = scene.add.graphics().setDepth(-1.1).setName("stadthof-boden");
    this.g = scene.add.graphics().setDepth(2.62).setName("stadthof");
    ersatz.fahrzeuge = (out) => this.fahrzeuge(out);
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
      this.umlauf = (this.period * AUTO_LANG) / VAN_SPAN;
      return "verkehr";
    }
    if ("depot" in course) return "depot";
    if ("zug" in course) {
      this.laneX = 157;
      this.period = 6800;
      this.umlauf = (this.period * ZUG.length * WAGEN) / TRAIN_CYCLE;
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
    this.umstellen();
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
    this.elapsed = (this.elapsed + delta) % this.umlauf;
    this.syncPositions();
    if (this.mode === "zug") this.tracks.invalidate();
    this.drawOverlay();
    return false;
  }

  private zugLampen() {
    this.trainState.x = this.laneX;
    this.trainState.base = this.base;
    this.trainState.height = this.height;
    this.trainState.danger = this.boxcarAt(this.base);
    this.trainState.pulse = Math.floor(this.elapsed / 220) % 2 === 0;
    return this.trainState;
  }

  private syncPositions() {
    if (this.mode === "verkehr") {
      const vanPhase = (this.elapsed / this.period) * VAN_SPAN + AUTO_LANG / 2;
      for (let i = 0; i < AUTOS.length; i++)
        this.vanYs[i] = this.base + wrap(vanPhase + AUTO_AB[i], AUTO_LANG) - AUTO_LANG / 2;
    }
    if (this.mode !== "zug") return;
    const lang = ZUG.length * WAGEN,
      trainPhase = (this.elapsed / this.period) * TRAIN_CYCLE;
    let box = 0,
      flach = 0;
    for (let i = 0; i < ZUG.length; i++) {
      const y = this.base + wrap(trainPhase + i * WAGEN, lang) - lang / 2;
      if (ZUG[i]) this.boxYs[box++] = y;
      else this.flatYs[flach++] = y;
    }
  }

  private boxcarAt(y: number, gap = 30) {
    for (let i = 0; i < this.boxYs.length; i++) if (Math.abs(y - this.boxYs[i]) <= gap) return true;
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
    for (let i = 0; i < AUTOS.length; i++) {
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
    for (let i = 0; i < AUTOS.length; i++)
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

  // Where a stand-in draws the models (`ersatzbild.ts`), its picture holds the crosswalk, the track and the pit, and
  // the vans, wagons and bridge are its sprites (`fahrzeuge`): the yard then paints only the warning lamps.
  private nacht = false;
  private umstellen() {
    if (this.nacht === !!ersatz.zeichnen) return;
    this.nacht = !!ersatz.zeichnen;
    this.tracks.invalidate();
    this.drawOverlay();
  }

  // The vans, wagons and the pit's bridge as models, for a stand-in to draw.
  fahrzeuge(out: Model[]) {
    const ein = (mesh: string, x: number, y: number) => out.push({ mesh, x, y, size: 1, angle: 0 });
    const im = (y: number) => y > -520 && y < this.height + 520;
    if (this.mode === "verkehr") this.vanYs.forEach((y, i) => im(y) && ein("van" + (i % 4), this.laneX, y));
    else if (this.mode === "zug") {
      for (const y of this.boxYs) if (im(y)) ein("boxcar", this.laneX, y);
      // A flatcar and the bridge stand at their north end, so a car on them sorts over them (`figuren.py stadt`).
      for (const y of this.flatYs) if (im(y)) ein("flatcar", this.laneX, y - 24);
    } else if (this.mode === "baugrube")
      ein(this.bridge >= 1 ? "bridge" : "bridgeUp", this.laneX, this.base - 20);
  }

  private paintFloor = (ctx: CanvasRenderingContext2D, scale: number) => {
    if (this.nacht) return;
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
    if (this.nacht) return this.mode === "zug" && drawWarnLamps(this.g, this.zugLampen());
    if (this.mode === "verkehr") drawVans(this.g, this.laneX, this.height, this.vanYs);
    else if (this.mode === "zug") {
      drawOuterFlatcars(this.low, this.laneX, this.height, this.flatYs);
      drawBoxcars(this.g, this.zugLampen(), this.boxYs);
    } else if (this.mode === "baugrube" && this.bridge < 1) {
      drawRaisedBridge(this.g, this.laneX, this.base, this.pitHalfW, this.bridge);
    }
  }
}
