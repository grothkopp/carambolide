import { expect, test } from "vitest";
import { abrissHit, abrissLaunch } from "./abriss";

test("six wrecks in one flick spell KAPUTT and the seventh starts over", () => {
  abrissLaunch();
  const words = Array.from({ length: 7 }, () => abrissHit());
  expect(words.map((w) => w.wort)).toEqual(["K", "KA", "KAP", "KAPU", "KAPUT", "KAPUTT!", "K"]);
  expect(words.map((w) => w.kaputt)).toEqual([false, false, false, false, false, true, false]);
});

test("a new flick starts the word again", () => {
  abrissLaunch();
  abrissHit();
  abrissHit();
  abrissLaunch();
  expect(abrissHit()).toEqual({ stufe: 1, kaputt: false, wort: "K" });
});
