import { freiesWasser, type Wasserlauf } from "./wasserlauf";
import type { Punkt } from "./anfahrten";
import type { Course } from "./hofplan";

export class Fahrgrund {
  private readonly ice?: number[];
  private readonly sample: boolean;
  readonly height: number;
  private readonly wasser?: Wasserlauf;
  private readonly wasserHinweis: string;
  constructor(course: Course, height: number, wasser?: Wasserlauf) {
    this.wasser = wasser;
    this.wasserHinweis =
      "holz" in course && course.holz === "kronenwinde"
        ? "Im Seitenarm · am X die Brücke senken oder am Ufer entlang"
        : "Im Wasser · neuer Anlauf";
    this.height = height;
    this.ice = "ice" in course ? course.ice : undefined;
    this.sample =
      !!wasser ||
      !!this.ice ||
      "ramp" in course ||
      "pit" in course ||
      "rinne" in course ||
      "holz" in course ||
      "verkehr" in course ||
      "zug" in course ||
      "baugrube" in course;
  }
  wasserBei(car: Punkt, getragen: boolean) {
    return !getragen && freiesWasser(this.wasser, car) ? this.wasserHinweis : "";
  }
  interval(remaining: number) {
    return this.sample ? Math.min(remaining, 1 / 120) : remaining;
  }
  dragAt(x: number, y: number) {
    const ice = this.ice;
    const relativeY = y - this.height * 0.6;
    if (ice && x >= ice[0] && relativeY >= ice[1] && x <= ice[2] && relativeY <= ice[3]) return 90;
    return 180;
  }
}
