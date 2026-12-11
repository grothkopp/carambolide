import type { Course } from "./hofplan";
import type { Model } from "./comic-renderer";

type TipperCourse = Extract<Course, { tipper: boolean }>;
export const tipperFrame = { x: 104, y: -86, width: 110, height: 118, count: 9 };

// The skip rotates around the axle at its discharge end. Gravel then lands in the cutting.
export function positionTipper(models: Model[], course: TipperCourse, baseline: number, t: number) {
  const [bed, load, fill, chock] = models;
  const [x, y, angle] = course.wreck;
  const [pitX, pitY, radius] = course.pit;
  const slide = Math.min(1, Math.max(0, (t - 0.21) / 0.66));
  chock.x = course.target[0] + 8 - 7 * Math.min(1, t / 0.18);
  chock.y = baseline + course.target[1] - 4 + 8 * Math.min(1, t / 0.18);
  chock.size = 5;
  chock.angle = angle + 0.6 * Math.min(1, t / 0.18);
  bed.x = x;
  bed.y = baseline + y;
  bed.angle = angle;
  bed.size = 8;
  bed.hingeX = 12;
  bed.hingeZ = 10;
  bed.pitch = Math.min(1, t / 0.52) * 0.96;
  load.x = x + (pitX - x) * slide;
  load.y = baseline + y + (pitY - y) * slide;
  load.z = (16 + bed.pitch * 7) * (1 - slide);
  load.angle = angle;
  load.stretch = 1.65;
  load.size = 7.6 * (1 - slide);
  fill.x = pitX;
  fill.y = baseline + pitY;
  fill.size = radius * 1.28 * slide;
}

export class Sandgrube {
  readonly models: Model[] = [];
  private course?: TipperCourse;
  private pit?: number[];
  private baseline = 0;
  progress = 0;
  moving = false;
  // A car that reaches the hollow while the gravel still slides: the rest pours under it at once.
  private eilig = false;
  place(course: Course, height: number) {
    this.baseline = height * 0.6;
    this.pit = "pit" in course ? course.pit : undefined;
    this.course = "tipper" in course ? course : undefined;
    this.progress = 0;
    this.moving = false;
    this.eilig = false;
    this.models.length = 0;
    if (!this.course) return "";
    for (const mesh of ["tipperBed", "quarryGravel", "quarryGravel", "chock"])
      this.models.push({ mesh, x: 0, y: 0, size: 0 });
    positionTipper(this.models, this.course, this.baseline, 0);
    return "Keil am gelben X lösen · Süden frei";
  }
  release() {
    this.moving = !!this.course && this.progress < 1;
    return this.moving;
  }
  tick(delta: number) {
    if (!this.moving || !this.course) return false;
    this.progress = Math.min(1, this.progress + delta / (this.eilig ? 120 : 950));
    positionTipper(this.models, this.course, this.baseline, this.progress);
    this.moving = this.progress < 1;
    return !this.moving;
  }
  fallAt(x: number, y: number) {
    if (!this.pit || this.progress === 1) return "";
    const [cx, cy, rx, ry] = this.pit;
    if (((x - cx) / rx) ** 2 + ((y - this.baseline - cy) / ry) ** 2 >= 1) return "";
    if (!this.course) return "Im Staubtrichter · außen herum";
    // From the release on the hollow holds the car (Stefan, 11 December 2026: through the X and over the hollow in
    // one flick still fell in).
    this.eilig ||= this.moving;
    return this.moving ? "" : "In der Senke · Keil am X lösen";
  }
}
