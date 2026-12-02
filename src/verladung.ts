import { Buskeil, type Ramp } from "./buskeil";
import type { Course, Fixture } from "./hofplan";
import type { ReliefSprite } from "./relief";
import type { SandTracks } from "./fahrspuren";
import type { travel } from "./fahrweg";

function onDeck(x: number, y: number, r: Ramp) {
  return x > r.foot && x < r.lip && y <= r.lane;
}
export class Verladung {
  ramp?: Ramp;
  readonly latch = new Buskeil();
  get open() {
    return this.latch.progress === 1;
  }
  private baseline = 0;
  private run = 0;
  private flown = 0;
  private climbing = false;
  place(car: ReliefSprite, course: Course & { ramp?: Ramp }, fixtures: Fixture[], height: number) {
    this.ramp = course.ramp;
    this.baseline = height * 0.6;
    this.latch.place(this.ramp && fixtures.find((o) => o.mesh === "bus"), this.ramp, course.wreck, height);
    this.reset(car);
    if (!this.ramp) return "";
    if (course.ground === "groundCity") return "Gleisrampe · über einen Flachwagen springen";
    return this.open ? "Eislippe · mit Schwung über den Riss" : "Busflanke anstoßen · Rampe lösen";
  }
  private blocked(from: number, x: number, y: number, r: Ramp) {
    return !this.run && !this.climbing && (!this.open || from > r.foot) && onDeck(x, y, r);
  }
  reset(car: ReliefSprite) {
    this.run = 0;
    this.climbing = false;
    car.setAltitude(0);
    const r = this.ramp;
    if (this.open && r && car.x >= r.foot && car.x < r.lip && Math.abs(car.y - this.baseline) <= r.lane) {
      this.climbing = true;
      car.setAltitude((r.rise * (car.x - r.foot)) / (r.lip - r.foot));
    }
  }
  advance(car: ReliefSprite, step: ReturnType<typeof travel>, tracks: SandTracks) {
    const from = car.x,
      oldY = car.y;
    car.setPosition(from + step.dx * step.step, car.y + step.dy * step.step);
    const r = this.ramp;
    if (!r) {
      tracks.extend(step.step);
      return "";
    }
    const y = Math.abs(car.y - this.baseline);
    if (this.blocked(from, car.x, y, r)) {
      car.setPosition(from, oldY);
      step.speed = 0;
      step.event = this.open ? "solid" : "raised";
      return "";
    }
    if (!this.open) tracks.extend(step.step);
    else if (!this.run) this.deck(car, from, y, step, tracks);
    if (this.run) {
      this.flown += step.step;
      const t = Math.min(1, this.flown / this.run);
      car.setAltitude((1 - t) * (r.rise + 45 * t));
      if (t < 1 && step.speed > 0) return "";
      this.run = 0;
      car.setAltitude(0);
      tracks.startSegment(car);
    }
    return car.x >= r.lip && car.x < r.far && y <= r.ditch ? "Im Graben · neuer Anlauf" : "";
  }
  private deck(
    car: ReliefSprite,
    from: number,
    y: number,
    step: ReturnType<typeof travel>,
    tracks: SandTracks,
  ) {
    const r = this.ramp!;

    if (from <= r.foot && car.x >= r.foot && y <= r.lane) this.climbing = true;
    if (y > r.lane || car.x < r.foot) this.climbing = false;
    if (this.climbing && car.x >= r.lip) {
      this.run = Math.max(1, step.speed * 0.24);
      this.flown = -step.step + (car.x - r.lip) / step.dx;
      this.climbing = false;
    } else {
      car.setAltitude(this.climbing ? (r.rise * (car.x - r.foot)) / (r.lip - r.foot) : 0);
      tracks.extend(step.step);
    }
  }
}
