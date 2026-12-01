import type courses from "./bahnen.json";
import type { ReliefSprite } from "./relief";
import type { SandTracks } from "./fahrspuren";
import type { travel } from "./fahrweg";

type Ramp = typeof courses.verladeplatz.ramp;
function onDeck(x: number, y: number, r: Ramp) {
  return x > r.foot && x < r.lip && y <= r.lane;
}
export class Verladung {
  ramp?: Ramp;
  private baseline = 0;
  private run = 0;
  private flown = 0;
  private climbing = false;
  place(car: ReliefSprite, ramp: Ramp | undefined, baseline: number) {
    this.ramp = ramp;
    this.baseline = baseline;
    this.reset(car);
  }
  reset(car: ReliefSprite) {
    this.run = 0;
    this.climbing = false;
    car.setAltitude(0);
    const r = this.ramp;
    if (r && car.x >= r.foot && car.x < r.lip && Math.abs(car.y - this.baseline) <= r.lane) {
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
      return false;
    }
    const y = Math.abs(car.y - this.baseline);
    if (!this.run && !this.climbing && from > r.foot && onDeck(car.x, y, r)) {
      car.setPosition(from, oldY);
      step.speed = 0;
      step.event = "solid";
      return false;
    }
    if (!this.run) this.deck(car, from, y, step, tracks);
    if (this.run) {
      this.flown += step.step;
      const t = Math.min(1, this.flown / this.run);
      car.setAltitude((1 - t) * (r.rise + 45 * t));
      if (t < 1 && step.speed > 0) return false;
      this.run = 0;
      car.setAltitude(0);
      tracks.startSegment(car);
    }
    return car.x >= r.lip && car.x < r.far && y <= r.ditch;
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
