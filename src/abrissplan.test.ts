import { expect, test } from "vitest";
import { anlauf } from "./anfahrten";
import courses from "./bahnen.json" with { type: "json" };
import { reihe, schneise, sperre } from "./abrissplan";

const ids = Object.keys(courses);

test("every course offers one row of six in a straight line", () => {
  for (const id of ids) {
    const p = reihe(anlauf(id, 180));
    expect(p, id).toHaveLength(6);
    const dx = p[1].x - p[0].x,
      dy = p[1].y - p[0].y;
    expect(Math.hypot(dx, dy), id).toBeCloseTo(9);
    expect((p[5].x - p[0].x) * dy - (p[5].y - p[0].y) * dx, id).toBeCloseTo(0);
  }
});

test("desert and city block the first leg, jungle and ice overgrow it", () => {
  for (const id of ids) {
    const bahn = anlauf(id, 180),
      hart = bahn.biom === "wueste" || bahn.biom === "stadt";
    expect(sperre(bahn), id).toHaveLength(hart ? 6 : 0);
    expect(schneise(bahn).length > 10, id).toBe(!hart);
  }
});

// The barricade across the first leg keeps off a skatepark element and its landing (Stefan, 7 December 2026: on
// Tipper Works it lay on the ramp).
test.each([180, 240])(
  "Tipper Works: die Sperre liegt nicht auf der Rampe und ihrer Landung (%i)",
  (height) => {
    const bahn = anlauf("kippwerk", height),
      e = bahn.skatepark.find((el) => el.art === "rolle")!,
      bis = Math.hypot(e.kunst.aus.x - e.ein.x, e.kunst.aus.y - e.ein.y);
    for (const p of sperre(bahn)) {
      const entlang = (p.x - e.ein.x) * e.u.x + (p.y - e.ein.y) * e.u.y;
      expect(entlang < -6 || entlang > bis + 6).toBe(true);
    }
  },
);

// No post of the row stands on a skatepark element or its landing (Stefan, 11 December 2026: on Tipper Works the
// cacti stood on the ramp).
test.each([180, 240])("the row keeps off every skatepark element and its landing (%i)", (height) => {
  for (const id of ids) {
    const bahn = anlauf(id, height);
    for (const p of reihe(bahn))
      for (const e of bahn.skatepark) {
        const t = (p.x - e.ein.x) * e.u.x + (p.y - e.ein.y) * e.u.y,
          quer = Math.abs((p.y - e.ein.y) * e.u.x - (p.x - e.ein.x) * e.u.y),
          bis = Math.hypot(e.kunst.aus.x - e.ein.x, e.kunst.aus.y - e.ein.y);
        expect(quer > bahn.breite || t < -20 || t > bis + 20, `${id} ${e.art}`).toBe(true);
      }
  }
});
