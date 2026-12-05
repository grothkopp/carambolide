import { expect, test } from "vitest";
import { courseScore, Kombo, OVER_PAR, PICKUP, starsFor } from "./kombo";

test("verschiedene Tricks heben den Multiplikator, gutgeschrieben wird beim Stehen", () => {
  const combo = new Kombo();
  combo.trick("bande");
  combo.trick("schrott");
  combo.trick("schrott");
  expect([combo.base, combo.multiplier, combo.points]).toEqual([200, 2, 400]);
  expect(combo.land()).toBe(400);
  expect(combo.total).toBe(400);
  expect(combo.points).toBe(0);
});

test("derselbe Trick zweimal bringt weniger als zwei verschiedene", () => {
  const same = new Kombo(),
    mixed = new Kombo();
  same.trick("schrott");
  same.trick("schrott");
  mixed.trick("schrott");
  mixed.trick("sprung");
  expect(same.points).toBeLessThan(mixed.points);
  for (let i = 0; i < 20; i++) same.trick("schrott");
  expect(same.points).toBeLessThan(400);
});

test("eine Panne verwirft die laufende Kombo, eine neue Bahn den Stand", () => {
  const combo = new Kombo();
  combo.trick("x");
  combo.land();
  combo.trick("sprung");
  combo.trick("bande");
  combo.bail();
  expect(combo.land()).toBe(0);
  expect(combo.total).toBe(250);
  combo.course();
  expect(combo.total).toBe(0);
});

test("die Trickzeile nennt jede Art einmal mit ihrer Anzahl", () => {
  const combo = new Kombo();
  for (const t of ["bande", "schrott", "bande", "bande", "schrott", "kaputt"] as const) combo.trick(t);
  expect(combo.line("en")).toBe("Carom ×3 + 2× Crunch + KAPUTT!");
  expect(combo.line("de")).toBe("Carambolage ×3 + 2× Schrott + KAPUTT!");
  const two = new Kombo();
  two.trick("bande");
  two.trick("bande");
  expect(two.line("en")).toBe("Double Bank");
  for (let i = 0; i < 4; i++) two.trick("bande");
  expect(two.line("de")).toBe("Carambolide ×6");
});

test("Parken bringt 500, Schnipper über der Richtzahl kosten nur Kombopunkte", () => {
  expect(courseScore(0, 9, 4)).toBe(PICKUP);
  expect(courseScore(1200, 4, 4)).toBe(1700);
  expect(courseScore(1200, 6, 4)).toBe(1400);
  expect(courseScore(200, 8, 4)).toBe(PICKUP);
});

test("Jeder Schnipper unter der Richtzahl bringt 500 dazu", () => {
  expect(courseScore(1200, 2, 4)).toBe(2700);
  expect(courseScore(0, 3, 4)).toBe(1000);
});

test("Sterne sind reine Punkteschwellen, der erste ist die Abholung", () => {
  const thresholds = [1200, 2000] as const;
  expect([0, 500, 1199, 1200, 2000].map((p) => starsFor(p, thresholds))).toEqual([0, 1, 1, 2, 3]);
});

test("ein Schnipper, der nur eine frische Bande trifft, kostet mehr, als er bringt", () => {
  const combo = new Kombo();
  combo.trick("bande");
  expect(combo.land()).toBeLessThan(OVER_PAR);
});
