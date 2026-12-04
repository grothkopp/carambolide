import type { Course, Fixture } from "./hofplan";
import type { Model } from "./comic-renderer";
import type { ReliefSprite } from "./relief";

export const woodFrame = { x: 116, y: -79, width: 104, height: 111, count: 9 };
export class Holztransport {
  readonly models: Model[] = [];
  id = "";
  progress = 0;
  moving = false;
  private baseline = 0;
  private log?: Fixture;
  place(course: Course, height: number, objects: Fixture[]) {
    this.id = "holz" in course ? course.holz : "";
    this.baseline = height * 0.6;
    this.progress = 0;
    this.moving = false;
    this.models.length = 0;
    this.log = undefined;
    if (this.id === "stauholz") {
      this.log = {
        mesh: "sperrstamm",
        x: 162,
        y: this.baseline,
        angle: Math.PI / 2,
        size: 8,
        length: 6.4,
        width: 1.04,
      };
      objects.push(this.log);
      this.models.push(this.log);
      return "Den Sperrstamm am X entriegeln";
    }
    if (this.id === "kronenwinde") {
      this.models.push({ mesh: "haengebruecke", x: 145, y: this.baseline, z: 2.9, size: 6.3 });
      this.position(0);
      return "X an der Winde lösen · Uferweg im Süden";
    }
    return this.id === "wurzelbogen" ? "Durch den Bogen auf den Wurzelpfad" : "";
  }
  lookAhead(x: number) {
    if (!this.models.length) return 0;
    return Math.max(0, Math.min(33, (165 - x) * 0.55)) * this.progress;
  }
  release() {
    if (!this.models.length || this.progress || this.moving) return "";
    this.moving = true;
    return this.log ? "Stamm gelöst · er treibt ab" : "Winde gelöst · Brücke sinkt";
  }
  // Until the X has let the winch go: afterwards there is nothing left to hit.
  get waterHint() {
    return this.id === "kronenwinde" && !this.progress && !this.moving
      ? "Im Seitenarm · am X die Brücke senken oder am Ufer entlang"
      : "";
  }
  position(t: number) {
    this.progress = t;
    if (this.log) {
      this.log.y = this.baseline - 54 * t;
      this.log.x = 162 + 27 * t;
      this.log.angle = Math.PI * 0.5 * (1 - t) + 0.18 * t;
    } else if (this.models.length) {
      this.models[0].pitch = -1.24 * (1 - t);
    }
  }
  tick(delta: number) {
    if (!this.moving) return "";
    this.position(Math.min(1, this.progress + delta / 1000));
    this.moving = this.progress < 1;
    return this.moving
      ? ""
      : this.log
        ? "Bucht frei · am Rechen vorbei"
        : "Brücke unten · über die Bohlen zum P";
  }
  supports(car: ReliefSprite) {
    const y = car.y - this.baseline;
    if (this.id === "wurzelbogen") {
      const rise = Math.max(0, Math.min(1, (car.x - 148) / 33, (225 - car.x) / 22, (19 - Math.abs(y)) / 8));
      car.setAltitude(3 * rise);
    }
    return (
      this.id === "kronenwinde" && this.progress === 1 && car.x >= 142 && car.x <= 194 && Math.abs(y) <= 18
    );
  }
}
