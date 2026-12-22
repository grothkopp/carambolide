import type { Auszeit } from "./auszeit";
import type { YardAudio } from "./hofklang";
import type { Hofkamera } from "./hofkamera";
import type { Holztransport } from "./holztransport";
import type { Karambol } from "./karambol";
import type { Pendelsteg } from "./pendelsteg";
import type { ReliefSprite } from "./relief";
import { setText } from "./sprache";
import type { Stadthof } from "./stadthof";
import type { Verladung } from "./verladung";

// The parts of the yard a mishap reaches, out of `YardParts` in hofablauf.ts, which holds the mishap itself.
type Hof = {
  car: ReliefSprite;
  city: Stadthof;
  ferry: Pendelsteg;
  fx: Karambol;
  audio: YardAudio;
  view: Hofkamera;
  beat: Auszeit;
  note: HTMLElement;
  jump: Verladung;
  wood: Holztransport;
};

// Water, pits, trains and vans send the car back to where its shot began.
export class Missgeschick {
  private readonly yard: Hof;
  private x = 0;
  private y = 0;
  private heading = 0;
  constructor(yard: Hof) {
    this.yard = yard;
  }

  mark(heading: number) {
    const { car, city, ferry } = this.yard;
    ferry.markLie(car.x, car.y);
    if (city.onLane(car.x)) return;
    this.x = car.x;
    this.y = car.y;
    this.heading = heading;
  }

  // Whether the car is still within the first units of the shot it took from its marked lie (`streifen` in
  // fahrweg.ts).
  frisch(car: { x: number; y: number }) {
    return Math.hypot(car.x - this.x, car.y - this.y) < 4;
  }

  // Returns the speed that keeps the shot open while the car goes under: no new pull, no pickup.
  strike(reason: string, water: boolean, traffic: boolean) {
    const { car, fx, audio, view, beat, note } = this.yard;
    fx.combo.bail();
    fx.hazard(car.x, car.y, water, traffic);
    audio.fx(water ? "splash" : traffic ? "horn" : "pit");
    view.kick(0, 1, 0.5);
    setText(note, reason);
    if (beat.fall(!traffic)) return 1;
    return this.back();
  }

  // A restart can fall into the middle of it.
  cancel() {
    this.yard.beat.clear();
    this.yard.car.setSink(0);
    this.yard.audio.still();
    return 0;
  }

  back() {
    const { car, ferry, jump, wood, view } = this.yard;
    car.setSink(0);
    car.setPosition(this.x, ferry.restoreY(this.y)).setRotation(this.heading);
    jump.reset(car);
    wood.supports(car);
    view.shotStopped();
    return 0;
  }
}
