import { expect, test } from "vitest";
import { anlauf } from "./anfahrten";
import { wasserlauf, freiesWasser, imPolygon } from "./wasserlauf";
import { Fahrgrund } from "./fahrgrund";
import courses from "./bahnen.json" with { type: "json" };

test.each([180, 240])(
  "The ferry basin continues upstream and downstream, with a dry causeway (%i)",
  (height) => {
    const id = "seilfaehre",
      basis = height * 0.6;
    const fluss = wasserlauf(id, height, anlauf(id, height));
    const grund = new Fahrgrund(courses[id], height, fluss);
    const mid = (dy: number) => ({ x: 163, y: basis + dy });
    expect(freiesWasser(fluss, mid(-77))).toBe(true);
    expect(freiesWasser(fluss, mid(79))).toBe(true);
    expect(freiesWasser(fluss, mid(54))).toBe(false);
    expect(grund.wasserBei(mid(-24), true)).toBe("");
    expect(grund.wasserBei(mid(-24), false)).toMatch(/Wasser/);
    expect(freiesWasser(fluss, { x: 110, y: basis })).toBe(false);
  },
);

test.each([180, 240])(
  "The timber stream continues across the yard entrance and keeps off the approach road (%i)",
  (height) => {
    const bahn = anlauf("stauholz", height),
      fluss = wasserlauf("stauholz", height, bahn);
    for (const x of [-25, -1, 0, 1, 25, 319, 320, 321]) {
      const y = height * 0.6 - 52 + 14 * Math.sin((x - 128) / 54) - 8 * Math.cos(x / 31);
      expect(imPolygon({ x, y }, fluss!.ufer)).toBe(true);
      if (x >= 0 && x < 300) expect(freiesWasser(fluss, { x, y })).toBe(true);
    }
    // West of the yard no bank point lies on the approach's road: it ran through the stream twice (Stefan,
    // 7 December 2026).
    const strasse = [...bahn.links, ...[...bahn.rechts].reverse()],
      westen = fluss!.ufer.filter((p) => p.x < -40 && p.x > -900);
    expect(westen.length).toBeGreaterThan(100);
    for (const p of westen) expect(imPolygon(p, strasse)).toBe(false);
    expect(wasserlauf("hof", height, anlauf("hof", height))).toBeUndefined();
  },
);
