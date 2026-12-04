import { clamp } from "./hofkamera-zug";

type Point = { x: number; y: number };

type Screen = { w: number; h: number; inset: number };

function point(marker: HTMLElement, px: number, py: number, { w: screenW, h: screenH, inset }: Screen) {
  const outside = px < inset || px > screenW - inset || py < inset || py > screenH - inset;
  if (marker.hidden === outside) marker.hidden = !outside;
  if (!outside) return;
  const mx = clamp(px, 25, screenW - 25),
    my = clamp(py, 74, screenH - 72);
  marker.style.left = mx + "px";
  marker.style.top = my + "px";
  marker.style.setProperty("--richtung", Math.atan2(py - my, px - mx) + "rad");
}

// Chips at the screen edge: one points to the parking bay, one leads back to a car the player panned away from.
export class Randzeiger {
  private readonly bay = document.querySelector<HTMLElement>("#parkzeiger")!;
  private readonly chip = document.querySelector<HTMLElement>("#wagenzeiger")!;
  private readonly last = [NaN, NaN, NaN, NaN];
  private readonly screen = { w: 0, h: 0, inset: 0 };

  constructor(home: () => void) {
    this.chip.onclick = home;
  }

  reset() {
    this.last[0] = NaN;
  }

  place(view: Point & { width: number }, screenW: number, screenH: number, bay: Point, car?: Point) {
    const scale = screenW / view.width,
      last = this.last;
    const bx = (bay.x - view.x) * scale,
      by = (bay.y - view.y) * scale;
    const cx = car ? (car.x - view.x) * scale : screenW / 2,
      cy = car ? (car.y - view.y) * scale : screenH / 2;
    if (bx === last[0] && by === last[1] && cx === last[2] && cy === last[3]) return;
    last[0] = bx;
    last[1] = by;
    last[2] = cx;
    last[3] = cy;
    const screen = this.screen;
    screen.w = screenW;
    screen.h = screenH;
    screen.inset = 12;
    point(this.bay, bx, by, screen);
    // A car half over the edge is still in sight: its chip waits until the car has left.
    screen.inset = -10;
    point(this.chip, cx, cy, screen);
    if (this.chip.hidden || this.bay.hidden) return;
    const bayTop = parseFloat(this.bay.style.top);
    const apart = Math.abs(parseFloat(this.chip.style.left) - parseFloat(this.bay.style.left)) > 44;
    if (apart || Math.abs(parseFloat(this.chip.style.top) - bayTop) > 40) return;
    // Both lie the same way: the car's chip steps aside along the edge.
    this.chip.style.top = bayTop + (bayTop > screenH / 2 ? -44 : 44) + "px";
  }
}
