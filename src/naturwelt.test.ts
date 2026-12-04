import { expect, test } from "vitest";
import { anlauf, type Punkt } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { einfahrtPunkt, segAbstand } from "./anfahrtsbild-marken";
import { imPolygon, wasserlauf } from "./wasserlauf";
import { eisWelt } from "./naturwelt";

// A pen that keeps the outline of every ridge: eisGrat fills it in this blue.
function grate(id: string, height: number) {
  const bahn = anlauf(id, height),
    lauf = wasserlauf(id, height, bahn),
    ridges: Punkt[][] = [];
  let path: Punkt[] = [];
  const pen: Record<string, unknown> = {
    fillStyle: "",
    beginPath: () => (path = []),
    moveTo: (x: number, y: number) => path.push({ x, y }),
    lineTo: (x: number, y: number) => path.push({ x, y }),
    fill: () => pen.fillStyle === "#7fb2c7" && ridges.push(path),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  for (const name of ["save", "restore", "closePath", "stroke", "arc"]) pen[name] = () => undefined;
  const r = { x: -700, y: -500, w: 1500, h: 1000 };
  eisWelt(pen as unknown as CanvasRenderingContext2D, r, { bahn, height, torY: 108, lauf }, zufall(id));
  return { bahn, lauf, ridges };
}

// Points along the outline, so a ridge that spans the road between two corners counts too.
function rand(ring: Punkt[]) {
  return ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length];
    return [0, 0.25, 0.5, 0.75].map((t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
  });
}

test.each(["eisbrecher", "schollenpost", "schlepperkaje", "raeumhof", "pressruecken"])(
  "The ice ridges of %s stay off the road, its tail behind the tee and the water",
  (id) => {
    for (const height of [180, 240]) {
      const { bahn, lauf, ridges } = grate(id, height);
      const road = [einfahrtPunkt(bahn.punkte, 400), ...bahn.punkte];
      for (const p of ridges.flatMap(rand)) {
        for (let i = 1; i < road.length; i++)
          expect(segAbstand(p, road[i - 1], road[i])).toBeGreaterThan(bahn.breite / 2);
        if (lauf) expect(imPolygon(p, lauf.ufer)).toBe(false);
      }
    }
  },
);

test("Open ice still carries ridges", () => {
  expect(grate("pressruecken", 180).ridges.length).toBeGreaterThan(5);
});
