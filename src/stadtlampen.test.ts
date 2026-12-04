import type Phaser from "phaser";
import { expect, test } from "vitest";
import { drawCarHeadlights } from "./stadthof-bild";

function lamps(rotation: number, altitude = 0) {
  const dots: [number, number][] = [],
    cones: number[][] = [];
  const g = {
    fillStyle: () => g,
    fillTriangle: (...p: number[]) => (cones.push(p), g),
    fillCircle: (x: number, y: number) => (dots.push([x, y]), g),
  };
  drawCarHeadlights(g as unknown as Phaser.GameObjects.Graphics, { x: 100, y: 50, rotation, altitude });
  return { dots, cones };
}

test("Both headlamps sit at the nose of a car driving right, above the ground", () => {
  const { dots } = lamps(0);
  expect(dots).toHaveLength(2);
  for (const [x, y] of dots) {
    // The nose ends 16 units ahead, the front wheel at 12.
    expect(x).toBeGreaterThan(112);
    expect(x).toBeLessThan(116);
    // A wheel stands 4 units below the car's centre.
    expect(y).toBeLessThan(51);
  }
});

test("Lamps and light rise with a jumping car", () => {
  const ground = lamps(0),
    air = lamps(0, 12);
  ground.dots.forEach(([x, y], i) => expect(air.dots[i]).toEqual([x, y - 12]));
  ground.cones.forEach((p, i) => expect(air.cones[i][1]).toBeCloseTo(p[1] - 12));
});

test("A car driving away shows its light, not its lamps", () => {
  const { dots, cones } = lamps(-Math.PI / 2);
  expect(dots).toEqual([]);
  expect(cones).toHaveLength(6);
});
