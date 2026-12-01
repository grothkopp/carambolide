import type { Course } from "./hofplan";

export class Fahrgrund {
  private readonly ice?: number[];
  private readonly sample: boolean;
  readonly height: number;
  constructor(course: Course, height: number) {
    this.height = height;
    this.ice = "ice" in course ? course.ice : undefined;
    this.sample = !!this.ice || "ramp" in course || "pit" in course || "rinne" in course || "holz" in course;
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
