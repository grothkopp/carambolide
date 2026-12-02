import { APRON, BOTTOM, RAND, UMLAND, WIDTH } from "./bildraum";

type Point = { x: number; y: number };
type Bounds = { left: number; right: number; top: number; bottom: number };

export type PullPin = {
  u: number;
  v: number;
  baseW: number;
  manual: boolean;
};

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function crop(center: number, world: number, visible: number) {
  const room = world - visible;
  return room < 4 ? room / 2 : clamp(center - visible / 2, 0, room);
}

export function buildRoute(park: Point, points: readonly Point[]) {
  const route = [park, ...[...points].reverse()];
  const distances = [0];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i];
    distances.push(distances[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { route, distances };
}

export function routePoint(route: Point[], distances: number[], t: number): Point {
  const distance = distances[distances.length - 1] * t;
  const i = Math.max(
    1,
    distances.findIndex((d) => d >= distance),
  );
  const a = route[i - 1],
    b = route[i];
  const f = (distance - distances[i - 1]) / (distances[i] - distances[i - 1] || 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

export function limitCameraWidth(
  width: number,
  fieldH: number,
  screenW: number,
  screenH: number,
  bounds: Bounds,
) {
  const worldHeight = fieldH + APRON + BOTTOM;
  const aspect = screenW / screenH;
  const baseWidth = Math.min(WIDTH, worldHeight * aspect);
  return clamp(
    width,
    baseWidth / 2.5,
    Math.max(bounds.right - bounds.left, (bounds.bottom - bounds.top - 2 * UMLAND + 2 * RAND) * aspect),
  );
}

export function clampCameraPos(
  rect: { x: number; y: number; width: number; height: number },
  cy: number,
  bounds: Bounds,
) {
  const rightmost = bounds.right - rect.width;
  return {
    x: rightmost < bounds.left ? (bounds.left + rightmost) / 2 : clamp(rect.x, bounds.left, rightmost),
    y: clamp(
      rect.y,
      Math.min(bounds.top, cy - rect.height / 2),
      Math.max(bounds.bottom - rect.height, cy - rect.height / 2),
    ),
  };
}

export function normalTargetWidth(opts: {
  cx: number;
  bounds: Bounds;
  baseW: number;
  openW: number;
  spread: number;
  fraction: number;
  floorW: number;
}) {
  const safeWidth = Math.min(opts.cx - opts.bounds.left, opts.bounds.right - opts.cx) / opts.fraction;
  return Math.max(opts.floorW, Math.min(safeWidth, opts.baseW + (opts.openW - opts.baseW) * opts.spread));
}

export function blendLook(
  look: { x: number; y: number; width: number },
  target: { x: number; y: number; width: number },
  blend: number,
) {
  look.x += (target.x - look.x) * blend;
  look.y += (target.y - look.y) * blend;
  return look.width === target.width && Math.hypot(target.x - look.x, target.y - look.y) < 0.1;
}

export function decayShake(shake: Point, delta: number) {
  if (!shake.x && !shake.y) return;
  const decay = Math.exp(-delta / 65);
  shake.x = Math.abs(shake.x * decay) < 0.05 ? 0 : -shake.x * decay;
  shake.y = Math.abs(shake.y * decay) < 0.05 ? 0 : -shake.y * decay;
}

export function placeParkMarker(
  marker: HTMLElement,
  px: number,
  py: number,
  screenW: number,
  screenH: number,
) {
  const outside = px < 12 || px > screenW - 12 || py < 12 || py > screenH - 12;
  if (marker.hidden === outside) marker.hidden = !outside;
  if (!outside) return;
  const mx = clamp(px, 25, screenW - 25),
    my = clamp(py, 74, screenH - 72);
  marker.style.left = mx + "px";
  marker.style.top = my + "px";
  marker.style.setProperty("--richtung", Math.atan2(py - my, px - mx) + "rad");
}

export function startPullPin(
  car: Point,
  view: { x: number; y: number; width: number; height: number },
  manual: boolean,
): PullPin | undefined {
  if (!view.width || !view.height) return;
  const u = (car.x - view.x) / view.width;
  const v = (car.y - view.y) / view.height;
  // When pull-anywhere is active and the car was panned offscreen, let the camera return to it.
  if (u < -0.05 || u > 1.05 || v < -0.05 || v > 1.05) return;
  return { u: clamp(u, 0.02, 0.98), v: clamp(v, 0.02, 0.98), baseW: view.width, manual };
}

export function solvePullFrame(
  pin: PullPin,
  opts: {
    car: Point;
    bounds: Bounds;
    baseW: number;
    openW: number;
    power: number;
    spread: number;
    screenW: number;
    screenH: number;
    marginPx: number;
    blend: number;
    limitW: (w: number) => number;
  },
) {
  if (opts.power > 0) {
    const minU = Math.min(0.5, opts.marginPx / opts.screenW);
    const minV = Math.min(0.5, opts.marginPx / opts.screenH);
    const goalU = clamp(pin.u, minU, 1 - minU);
    const goalV = clamp(pin.v, minV, 1 - minV);
    pin.u += (goalU - pin.u) * opts.blend;
    pin.v += (goalV - pin.v) * opts.blend;
    if (Math.abs(goalU - pin.u) < 0.0005) pin.u = goalU;
    if (Math.abs(goalV - pin.v) < 0.0005) pin.v = goalV;
  }

  const autoW = opts.baseW + (opts.openW - opts.baseW) * opts.spread;
  const desiredW =
    pin.baseW < opts.baseW ? pin.baseW + (opts.openW - pin.baseW) * opts.spread : Math.max(pin.baseW, autoW);
  const leftRoom = (opts.car.x - opts.bounds.left) / Math.max(0.05, pin.u);
  const rightRoom = (opts.bounds.right - opts.car.x) / Math.max(0.05, 1 - pin.u);
  const pinSafeW = Math.min(leftRoom, rightRoom);
  const width = opts.limitW(Math.max(pin.baseW, Math.min(desiredW, pinSafeW)));
  const height = (width * opts.screenH) / opts.screenW;
  const rawX = opts.car.x - pin.u * width;
  const rightmost = opts.bounds.right - width;
  const x =
    rightmost < opts.bounds.left
      ? (opts.bounds.left + rightmost) / 2
      : clamp(rawX, opts.bounds.left, rightmost);
  const y = opts.car.y - pin.v * height;
  return { x, y, width, height };
}
