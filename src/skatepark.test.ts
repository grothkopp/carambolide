import { expect, test } from "vitest";
import { anlauf } from "./anfahrten";
import { kursrand } from "./kursrand";
import { ausgang } from "./skatepark";
import { bahnpunkt } from "./kunstfahrt";

const unterschied = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// The stand-in through Dust Bowl's banked turn follows the curve (Stefan, 6 December 2026): it starts on the
// heading it came in on, ends on the next leg's, and turns one way only by no more than the corner turns.
test("Die Steilkurve dreht den Wagen nur so weit wie die Ecke", () => {
  const bahn = anlauf("staubtrichter", 540),
    e = bahn.skatepark.find((x) => x.art === "steilkurve")!,
    k = e.kunst,
    wand = kursrand(bahn, 540, 300).find((w) => w.kunst === k)!;
  // The car's centre where its nose meets the banked wall, coming down the leg's centre line.
  const n = { x: wand.von.y - wand.bis.y, y: wand.bis.x - wand.von.x },
    bis = ((wand.von.x - e.ein.x) * n.x + (wand.von.y - e.ein.y) * n.y) / (e.u.x * n.x + e.u.y * n.y) - 16;
  const von = { x: e.ein.x + e.u.x * bis, y: e.ein.y + e.u.y * bis },
    aus = ausgang(k, von, e.u),
    ein = Math.atan2(e.u.y, e.u.x),
    ecke = Math.abs(unterschied(aus.richtung, ein));
  expect(Math.abs(unterschied(bahnpunkt(k, von, aus, 0).winkel, ein))).toBeLessThan(0.05);
  expect(Math.abs(unterschied(bahnpunkt(k, von, aus, 1).winkel, aus.richtung))).toBeLessThan(0.05);
  const schritte: number[] = [];
  for (let s = 0.02; s <= 1.0001; s += 0.02)
    schritte.push(unterschied(bahnpunkt(k, von, aus, s).winkel, bahnpunkt(k, von, aus, s - 0.02).winkel));
  const dreh = Math.sign(unterschied(aus.richtung, ein));
  expect(schritte.every((d) => d * dreh > -1e-6)).toBe(true);
  expect(schritte.reduce((a, d) => a + Math.abs(d), 0)).toBeLessThan(ecke + 0.05);
});
