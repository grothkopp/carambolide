import { expect, test } from "vitest";
import courses from "./bahnen.json";
import { firstContact } from "./hofplan";
import { FUSS, nordbauten } from "./kulissenfuss";

// Every model that stands along a north edge has a footprint, or the car would drive through it.
test("Jeder Bau am Nordrand hat eine Grundfläche", () => {
  let bauten = 0;
  for (const [id, course] of Object.entries(courses)) {
    if (!("kulisse" in course)) continue;
    for (const o of nordbauten(course, 180)) {
      expect(FUSS[o.mesh], `${id}: ${o.mesh}`).toBeDefined();
      expect(o.length * o.width, `${id}: ${o.mesh}`).toBeGreaterThan(0);
      bauten++;
    }
  }
  expect(bauten).toBeGreaterThan(40);
});

// Wanted (Stefan, 6 December 2026): beside the depot rails the car rolled north through the first shed.
test("Auf Wanted hält der Wagen an der Halle links der Depotbanden", () => {
  const bauten = nordbauten(courses.wagenschuppen, 180);
  const hit = firstContact(bauten, 30, 100, 0, -1);
  expect(hit?.object.mesh).toBe("brickWorks");
  expect(hit!.distance).toBeLessThan(60);
  expect(firstContact([], 30, 100, 0, -1)).toBeUndefined();
});
