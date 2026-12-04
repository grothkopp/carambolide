import type { ReliefSprite } from "./relief";

// Short beats in which the shot pauses: the whole world holds on a hard hit, and the car goes under
// after a miss before it is back at its lie. Reduced motion skips both.
export class Auszeit {
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private held = 0;
  private left = 0;
  private total = 1;
  private sinks = false;

  // Traffic and ferries stop with the car, so a hit never changes the gap behind it.
  hold(ms: number) {
    if (!this.reduced.matches) this.held = Math.max(this.held, ms);
  }
  holds(delta: number) {
    if (this.held <= 0) return false;
    this.held -= delta;
    return true;
  }

  // Returns false where the car goes back at once.
  fall(sinks: boolean) {
    if (this.reduced.matches) return false;
    this.sinks = sinks;
    this.left = this.total = sinks ? 420 : 160;
    return true;
  }
  get pausing() {
    return this.held > 0 || this.left > 0;
  }
  get falling() {
    return this.left > 0;
  }
  // The car rolls on a little while it goes under. Returns true once it is gone.
  sink(delta: number, car: ReliefSprite) {
    this.left -= delta;
    const t = Math.min(1, 1 - this.left / this.total);
    if (this.sinks) {
      const way = (46 * (1 - t) * delta) / 1000;
      car.setPosition(car.x + Math.cos(car.rotation) * way, car.y + Math.sin(car.rotation) * way);
      car.setSink(Math.min(1, t / 0.85) ** 2);
    }
    return t >= 1;
  }
  clear() {
    this.held = this.left = 0;
  }
}
