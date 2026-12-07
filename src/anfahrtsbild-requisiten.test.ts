import { expect, test } from "vitest";
import { anlauf } from "./anfahrten";
import { frei, modelle } from "./anfahrtsbild-requisiten";

// The approach's models keep off a course's shortcut (Stefan, 7 December 2026: on Loading Yard a bus stood on the
// passage, and the painted map drove through it). The spot is where that bus stood; the control is a spot the game
// does use for a model on this course.
test("Auf der Abkürzung des Verladeplatzes steht kein Modell", () => {
  const bahn = anlauf("verladeplatz", 180),
    objekt = (x: number, y: number) => ({
      x,
      y,
      groesse: 0.53,
      radius: 12,
      frame: modelle.indexOf("bus") * 2,
    });
  expect(bahn.abkuerzung?.von).toEqual({ x: -112, y: 276 });
  expect(frei(objekt(-87.25, 186.42), bahn, 180, [])).toBe(false);
  expect(frei(objekt(-210.89, -193.27), bahn, 180, [])).toBe(true);
});
