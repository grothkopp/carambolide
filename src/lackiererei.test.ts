import { expect, test } from "vitest";
import { LACKE, lackId, lackOffen, lackRGB, lackWaehlen } from "./lackiererei";

test("the yard teal is open from the start and keeps the model's own colour", () => {
  expect(lackOffen(LACKE[0], 0, 0)).toBe(true);
  expect(lackId()).toBe("hof");
  expect(lackRGB[0]).toBeLessThan(0);
});

test("stars open the fleet paints in order, carambolage badges the two workshop paints", () => {
  const offen = (sterne: number, tricks: number) =>
    LACKE.filter((lack) => lackOffen(lack, sterne, tricks)).map((lack) => lack.id);
  expect(offen(5, 0)).toEqual(["hof"]);
  expect(offen(6, 0)).toEqual(["hof", "taxi"]);
  expect(offen(42, 1)).toEqual(["hof", "taxi", "post", "bauhof", "wehr"]);
  expect(offen(0, 2)).toEqual(["hof", "rost"]);
  expect(offen(60, 6)).toHaveLength(LACKE.length);
});

test("a locked paint stays in the can, an open one tints the car", () => {
  expect(lackWaehlen("post", 14, 0)).toBe(false);
  expect(lackId()).toBe("hof");
  expect(lackWaehlen("post", 15, 0)).toBe(true);
  expect(lackId()).toBe("post");
  expect(lackRGB.map((v) => Math.round(v * 255))).toEqual([0xf6, 0xc2, 0x1c]);
  expect(lackWaehlen("hof", 0, 0)).toBe(true);
  expect(lackRGB[0]).toBeLessThan(0);
});
