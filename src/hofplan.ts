import { carReach } from "./bildraum";
import { biomKulisse } from "./biomkulisse";
import courses from "./bahnen.json";
import type { Floor, Model } from "./comic-renderer";
import type { Kunst } from "./skatepark";

// x/y denote ground contact on the orthographic driving plane. Footprints use model metres.
export type Fixture = Model & {
  length: number;
  width: number;
  bank?: boolean;
  centreX?: number;
  bruch?: number;
  tor?: { ux: number; uy: number; weit: number };
  kunst?: Kunst;
};

export type Course = (typeof courses)[keyof typeof courses];

const SEAMLESS = new Set(["groundIce", "groundJungle", "groundCity", "groundBowl", "groundQuarry"]);
const MOOD: Record<string, number> = { groundJungle: 1, groundIce: 2, groundCity: 3 };

export function yardFloor(course: Course, height: number, suffix = ""): Floor {
  const habitat = "habitat" in course ? course.habitat : course.ground;
  const ramp = course.ground === "groundPressruecken" && "ramp" in course ? course.ramp : undefined;
  return {
    mesh: course.ground + height + suffix,
    x: 0,
    y: 0,
    size: 6,
    landscape: SEAMLESS.has(habitat) ? 2 : 1,
    mood: MOOD[habitat] ?? 0,
    ramp: ramp ? [ramp.foot, height * 0.6 - ramp.lane, ramp.lip, height * 0.6 + ramp.lane] : undefined,
  };
}

const hulls: Record<string, [number, number]> = { rootFoot: [1.45, 1.45], breakerBow: [8.6, 3.2] };
function yardFixtures(h: number, course: Extract<Course, { hindernis: string }>): Fixture[] {
  const [x, y, angle] = course.wreck;
  const [length, width] = hulls[course.hindernis] ?? [5.2, 2.2];
  return [
    ...("holz" in course && course.holz === "wurzelbogen"
      ? [{ mesh: "rootFoot", x, y: h + 30, size: 8, length: 1.45, width: 1.45 }]
      : []),
    {
      mesh: course.hindernis,
      x,
      y: h + y,
      angle,
      size: 8,
      length,
      width,
    },
    ...course.rails.map(([rx, ry, heading]) => ({
      mesh: course.ground === "groundSchlepperkaje" ? "quayBollards" : "rail-mid",
      x: rx,
      y: h + ry,
      angle: heading,
      size: 9.4,
      length: 4.75,
      width: 0.34,
      bank: true,
    })),
  ];
}
export function fixtures(height: number, course: Course): Fixture[] {
  const h = height * 0.6;
  if ("hindernis" in course) return yardFixtures(h, course);
  return [
    { mesh: "fence", x: -12, y: h - 97, size: 8, angle: -0.08, length: 17.5, width: 0.2, centreX: 8.65 },
    { mesh: "fence", x: 128, y: h - 89, size: 8.8, angle: 0.035, length: 17.5, width: 0.2, centreX: 8.65 },
    { mesh: "fence", x: 279, y: h - 93, size: 9, angle: -0.065, length: 17.5, width: 0.2, centreX: 8.65 },
    { mesh: "bluff", x: 27, y: h - 105, size: 13.6, angle: 0.42, length: 5.2, width: 2.55 },
    { mesh: "bluff", x: 124, y: h - 100, size: 10.2, angle: -0.25, length: 5.2, width: 2.55 },
    { mesh: "bluff", x: 306, y: h - 102, size: 15.5, angle: 1.8, length: 5.2, width: 2.55 },
    {
      mesh: "bus",
      x: course.wreck[0],
      y: h + course.wreck[1],
      size: 9.6,
      angle: course.wreck[2],
      length: 6.96,
      width: 2.27,
    },
    { mesh: "shed", x: 48, y: h - 72, size: 10.4, angle: -0.13, length: 5.6, width: 3.8 },
    { mesh: "crane", x: 273, y: h - 69, size: 9.1, angle: -0.17, length: 2.1, width: 1.66 },
    ...course.rails.map(([x, y, angle], i) => ({
      mesh: ["rail-west", "rail-mid", "rail-east"][i],
      x,
      y: h + y,
      size: 9.4,
      angle,
      length: [4.85, 4.75, 3.32][i],
      width: 0.34,
      bank: true,
    })),
    { mesh: "rocks", x: 9, y: height - 9, size: 15, angle: 0.6, length: 3.7, width: 1.55 },
    { mesh: "rocks", x: 153, y: height + 5, size: 12.4, angle: -0.31, length: 3.7, width: 1.55 },
  ];
}

export function scenery(height: number, objects: Fixture[], course?: Course): Model[] {
  if (course && "kulisse" in course) {
    const fixed = "trosse" in course ? objects.filter((o) => o.mesh !== "breakerBow") : objects;
    const models = [...fixed, ...biomKulisse(course.kulisse, height)];
    if ("holz" in course && course.holz === "wurzelbogen")
      models.push({ mesh: "wurzelbogen", x: course.wreck[0], y: height * 0.6, size: 8 });
    if ("pit" in course && !("tipper" in course))
      models.push({ mesh: "dustSpiral", x: course.pit[0], y: height * 0.6 + course.pit[1], size: 5.8 });
    return models;
  }
  const h = height * 0.6;
  return [
    ...objects,
    { mesh: "signage", x: 48, y: h - 72, size: 10.4, angle: -0.13 },
    { mesh: "bluff", x: 317, y: height + 11, size: 10.4, angle: 2.3 },
  ];
}

type Hit = { object: Fixture; distance: number; nx: number; ny: number; bank: boolean };
// Continuous separating-axis test between the rolling car and a projected rectangular footprint.
function contact(o: Fixture, x: number, y: number, dx: number, dy: number): Hit | undefined {
  const c = Math.cos(o.angle ?? 0),
    s = Math.sin(o.angle ?? 0);
  const ax = (c * o.length * o.size) / 2,
    ay = (-0.78 * s * o.length * o.size) / 2;
  const bx = (-s * o.width * o.size) / 2,
    by = (-0.78 * c * o.width * o.size) / 2;
  const shift = (o.centreX ?? 0) * o.size;
  x -= o.x + c * shift;
  y -= o.y - 0.78 * s * shift;
  let gap = Infinity,
    outward = 0,
    ox = 0,
    oy = 0;
  let enter = -Infinity,
    exit = Infinity,
    nx = 0,
    ny = 0;
  for (const [vx, vy] of [
    [-ay, ax],
    [-by, bx],
    [dx, dy],
    [-dy, dx],
  ]) {
    const norm = Math.hypot(vx, vy),
      a = vx / norm,
      b = vy / norm,
      d = dx * a + dy * b;
    const r = Math.abs(ax * a + ay * b) + Math.abs(bx * a + by * b) + carReach(d, -dy * a + dx * b);
    const pos = x * a + y * b;
    const penetration = r - Math.abs(pos);
    if (penetration < gap) {
      gap = penetration;
      ox = Math.sign(pos) * a;
      oy = Math.sign(pos) * b;
      outward = dx * ox + dy * oy;
    }
    if (Math.abs(d) < 1e-8) {
      if (Math.abs(pos) >= r) return;
      continue;
    }
    const first = (-r - pos) / d,
      last = (r - pos) / d,
      near = Math.min(first, last);
    if (near > enter) {
      enter = near;
      nx = -Math.sign(d) * a;
      ny = -Math.sign(d) * b;
    }
    exit = Math.min(exit, Math.max(first, last));
  }
  if (exit <= Math.max(0, enter)) return;
  // Turning in place can put a corner inside the object. Allow a shot that separates the bodies.
  if (enter < -0.02)
    return outward < -0.00001 ? { object: o, distance: 0, nx: ox, ny: oy, bank: !!o.bank } : undefined;
  return { object: o, distance: Math.max(0, enter), nx, ny, bank: !!o.bank };
}

export function firstContact(objects: Fixture[], x: number, y: number, dx: number, dy: number) {
  let first: Hit | undefined;
  for (const o of objects) {
    const hit = contact(o, x, y, dx, dy);
    if (hit && (!first || hit.distance < first.distance)) first = hit;
  }
  return first;
}
