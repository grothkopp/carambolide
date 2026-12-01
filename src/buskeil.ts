import type { Fixture } from "./hofplan";
import type { Model } from "./comic-renderer";
import type { travel } from "./fahrweg";
import type courses from "./bahnen.json";

export type Ramp = typeof courses.verladeplatz.ramp;

// The bus slips north first. Once its flank clears the hinge the unsupported plate drops.
function positionLatch(bus: Fixture, deck: Model, wreck: number[], baseline: number, progress: number) {
  const slide = Math.min(1, progress / 0.62);
  const eased = 1 - (1 - slide) ** 2;
  bus.x = wreck[0] + 12 * eased;
  bus.y = baseline + wreck[1] - 33 * eased;
  bus.angle = wreck[2] - 0.98 * eased;
  const fall = Math.max(0, (progress - 0.35) / 0.65);
  deck.pitch = 1.06 * (1 - fall ** 2);
}

export class Buskeil {
  bus?: Fixture;
  deck?: Model;
  progress = 0;
  moving = false;
  private wreck: number[] = [];
  private baseline = 0;

  place(bus: Fixture | undefined, ramp: Ramp | undefined, wreck: number[], height: number) {
    this.bus = bus;
    this.wreck = wreck;
    this.baseline = height * 0.6;
    this.progress = ramp && !bus ? 1 : 0;
    this.moving = false;
    this.deck = bus &&
      ramp && {
        mesh: "groundDock" + height + "-deck",
        x: 0,
        y: 0,
        size: 6,
        hingeX: ramp.lip,
        hingeZ: ramp.rise / 0.74 + 1.38,
      };
    if (this.bus && this.deck) positionLatch(this.bus, this.deck, wreck, this.baseline, 0);
  }

  lookAhead(x: number) {
    return this.bus ? Math.max(0, Math.min(25, this.wreck[0] - x - 16)) * (1 - this.progress) : 0;
  }

  hit(contact: ReturnType<typeof travel>["contact"]) {
    if (!this.bus || !contact || this.moving || this.progress === 1 || contact.object !== this.bus)
      return false;
    // The long side's normal is perpendicular to the bus axis on the projected ground plane.
    const a = this.bus.angle!;
    const side =
      Math.abs(contact.nx * 0.78 * Math.sin(a) + contact.ny * Math.cos(a)) /
      Math.hypot(0.78 * Math.sin(a), Math.cos(a));
    if (side < 0.85) return false;
    this.moving = true;
    return true;
  }

  tick(delta: number) {
    if (!this.moving) return false;
    this.progress = Math.min(1, this.progress + delta / 700);
    positionLatch(this.bus!, this.deck!, this.wreck, this.baseline, this.progress);
    this.moving = this.progress < 1;
    return !this.moving;
  }
}
