import { expect, test } from "vitest";
import { SCHADEN_MAX, schaden, schadenHit, schadenReset } from "./wagenschaden";

test("hard hits add up to damage levels and a brush with the bank does not", () => {
  schadenReset();
  expect(schadenHit(0.05)).toBe(0);
  expect(schadenHit(0.5)).toBe(0);
  expect(schadenHit(0.5)).toBe(1);
  expect(schadenHit(3)).toBe(2);
  expect(schaden.stufe).toBe(2);
});

test("the wreck stops at the last level and a new round repairs it", () => {
  schadenReset();
  for (let i = 0; i < 20; i++) schadenHit(1);
  expect(schaden.stufe).toBe(SCHADEN_MAX);
  expect(schadenHit(1)).toBe(0);
  schadenReset();
  expect(schaden.stufe).toBe(0);
});
