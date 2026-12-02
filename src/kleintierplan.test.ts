import { expect, test } from "vitest";
import { anlauf } from "./anfahrten";
import courses from "./bahnen.json" with { type: "json" };
import { ARTEN, tierplaetze } from "./kleintierplan";

test("every course has moving wildlife of its world, placed beside the track and outside the yard", () => {
  for (const id of Object.keys(courses)) {
    const bahn = anlauf(id, 180),
      arten = ARTEN[bahn.biom];
    expect(
      arten.some((a) => a.weise === "kreist"),
      id,
    ).toBe(true);
    for (const [n, art] of arten.entries()) {
      const plaetze = tierplaetze(bahn, art.zahl, 14, art.bild + n);
      expect(plaetze.length, id + " " + art.bild).toBeGreaterThan(0);
      for (const p of plaetze) expect(p.x < -14 || p.y < -14 || p.y > 254, id).toBe(true);
    }
  }
});
