import type { Course } from "./hofplan";
import type { Model } from "./comic-renderer";
import type { ReliefSprite } from "./relief";

type Crossing = Extract<Course, { pendel: number[] }>;

export class Pendelsteg {
  readonly model: Model = { mesh: "ferryDeck", x: 0, y: 0, size: 0 };
  private course?: Crossing;
  private baseline = 0;
  private elapsed = 0;
  private lieOffset?: number;
  place(course: Course, height: number) {
    this.course = "pendel" in course ? course : undefined;
    this.elapsed = 0;
    this.lieOffset = undefined;
    this.baseline = height * 0.6;
    if (!this.course) {
      this.model.size = 0;
      return "";
    }
    const [x, y, amplitude, rx, ry] = this.course.pendel;
    this.model.mesh = "ice" in this.course ? "iceFloe" : "ferryDeck";
    this.model.size = ry / (1.85 * 0.78);
    this.model.stretch = rx / (3.75 * this.model.size);
    this.model.x = x;
    this.model.y = this.baseline + y - amplitude;
    return this.model.mesh === "iceFloe"
      ? "Scholle abpassen · Landweg frei"
      : "Auf die Fähre schnippen · der Uferweg bleibt frei";
  }
  private aboard(x: number, y: number) {
    if (!this.course) return false;
    const p = this.course.pendel;
    return Math.abs(x - p[0]) <= p[3] && Math.abs(y - this.model.y) <= p[4];
  }
  tick(delta: number, car: ReliefSprite, atRest: boolean) {
    if (!this.course) return;
    const [, y, amp, , , period] = this.course.pendel;
    const carry = atRest && this.aboard(car.x, car.y);
    this.elapsed = (this.elapsed + delta) % period;
    const phase = this.elapsed / period;
    // Lay alongside each dock for a quarter-cycle so a player can line up a shot.
    const blend = Math.min(1, Math.max(0, (phase < 0.5 ? phase : 1 - phase) * 4 - 0.5));
    const next = this.baseline + y - amp * Math.cos(Math.PI * blend);
    if (carry) car.setY(car.y + next - this.model.y);
    this.model.y = next;
  }
  markLie(x: number, y: number) {
    this.lieOffset = this.aboard(x, y) ? y - this.model.y : undefined;
  }
  restoreY(y: number) {
    return this.lieOffset === undefined ? y : this.model.y + this.lieOffset;
  }
  fallAt(x: number, y: number) {
    if (!this.course) return "";
    const [cx, cy, rx, ry] = this.course.rinne;
    return Math.abs(x - cx) < rx && Math.abs(y - this.baseline - cy) < ry && !this.aboard(x, y)
      ? "Im Wasser · neuer Anlauf"
      : "";
  }
}
