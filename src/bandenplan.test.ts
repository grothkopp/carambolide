import { expect, test } from "vitest";
import { anlauf } from "./anfahrten";
import courses from "./bahnen.json" with { type: "json" };
import { bandenplan, hoehe, NIEDRIG, nordkante, type Gelaende } from "./bandenplan";
import { kursrand } from "./kursrand";
import { korridorFuer } from "./stadtkorridor";

const ids = Object.keys(courses) as (keyof typeof courses)[];

function gelaende(id: keyof typeof courses, height: number) {
  const bahn = anlauf(id, height),
    waende = kursrand(bahn, height, height * 0.6 + courses[id].park[1]);
  const info: Gelaende = { biom: bahn.biom, id, bahn, height, korridor: korridorFuer(courses[id], height) };
  return { waende, info };
}

test.each(ids)("Die Bandenstücke von %s decken jede Wand genau von Endpunkt zu Endpunkt", (id) => {
  for (const height of [180, 240]) {
    const { waende, info } = gelaende(id, height),
      plan = bandenplan(waende, info);
    for (const w of waende.filter((w) => !w.torfluegel && !w.starttor && !nordkante(w))) {
      const l = Math.hypot(w.bis.x - w.von.x, w.bis.y - w.von.y),
        a = Math.atan2(w.bis.y - w.von.y, w.bis.x - w.von.x);
      const auf = plan.filter(
        (st) =>
          Math.abs(st.a - a) < 1e-9 &&
          Math.abs((st.x - w.von.x) * Math.sin(a) - (st.y - w.von.y) * Math.cos(a)) < 1e-6 &&
          (st.x - w.von.x) * Math.cos(a) + (st.y - w.von.y) * Math.sin(a) > -1e-6 &&
          (st.x - w.von.x) * Math.cos(a) + (st.y - w.von.y) * Math.sin(a) < l - 1e-6,
      );
      expect(auf.reduce((summe, st) => summe + st.laenge, 0)).toBeCloseTo(l, 6);
      expect(auf.some((st) => Math.hypot(st.x - w.von.x, st.y - w.von.y) < 1e-6)).toBe(true);
      expect(auf.every((st) => st.bande === w.bande)).toBe(true);
    }
    expect(bandenplan(waende, info)).toEqual(plan);
  }
});

test.each(ids)("Hohe Bandenstücke von %s stehen nie zwischen Kamera und Fahrbahn", (id) => {
  const { waende, info } = gelaende(id, 180);
  for (const st of bandenplan(waende, info)) {
    if (hoehe(st.art) <= NIEDRIG) continue;
    const c = Math.cos(st.a);
    expect(Math.abs(c) < 0.35 || st.seite * c > 0.35).toBe(true);
  }
});

test("Ein Material hält mehrere Stücke, statt nach jedem Stück zu wechseln", () => {
  for (const id of ids) {
    const { waende, info } = gelaende(id, 180),
      plan = bandenplan(waende, info).sort((p, q) => p.nr - q.nr);
    const wechsel = plan.filter((st, i) => i > 0 && st.art !== plan[i - 1].art).length;
    expect(plan.length / (wechsel + 1)).toBeGreaterThan(3);
    expect(new Set(plan.filter((st) => st.bande).map((st) => st.art)).size).toBeGreaterThan(2);
  }
});
