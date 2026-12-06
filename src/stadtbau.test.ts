import { expect, test } from "vitest";
import { Bau, dreiecke, M, STAUCH } from "./stadtbau";

const flaeche = (p: { x: number; y: number }[], nr: number[]) => {
  let summe = 0;
  for (let i = 0; i < nr.length; i += 3) {
    const [a, b, c] = [p[nr[i]], p[nr[i + 1]], p[nr[i + 2]]];
    summe += Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
  }
  return summe;
};

// A road is a hollow polygon: its triangles must cover it once, whichever way round it is given.
test("Ein hohles Vieleck wird genau einmal mit Dreiecken belegt", () => {
  const haken = [
    { x: 0, y: 0 },
    { x: 30, y: 0 },
    { x: 30, y: 10 },
    { x: 10, y: 10 },
    { x: 10, y: 30 },
    { x: 0, y: 30 },
  ];
  for (const p of [haken, [...haken].reverse()]) {
    const nr = dreiecke(p);
    expect(nr).toHaveLength(12);
    expect(flaeche(p, nr)).toBeCloseTo(500);
  }
});

test("Eine Kiste hat zwölf Dreiecke, nach außen gerichtet, in Metern auf dem gestreckten Boden", () => {
  const b = new Bau();
  b.box("beton", [73, 0], [0, 1], [14.6, 7.3], [0, 2]);
  expect(b.daten).toHaveLength(36 * 7);
  const ecken = Array.from({ length: 36 }, (_, i) => b.daten.slice(i * 7, i * 7 + 7));
  // 14.6 units along the screen's y are 2 m on the screen and 2 / 0.78 m on the ground; 7.3 units across are 1 m.
  expect(Math.max(...ecken.map((e) => e[0])) - Math.min(...ecken.map((e) => e[0]))).toBeCloseTo(1);
  expect(Math.max(...ecken.map((e) => e[1])) - Math.min(...ecken.map((e) => e[1]))).toBeCloseTo(2 / STAUCH);
  for (const [x, y, z, nx, ny, nz, stoff] of ecken) {
    expect(stoff).toBe(2);
    expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1);
    // The normal points away from the box's middle.
    expect((x - 73 * M) * nx + y * ny + (z - 1) * nz).toBeGreaterThan(0);
  }
});
