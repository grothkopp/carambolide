import { expect, test } from "vitest";
import {
  BADGE_AT,
  caromBadges,
  caromBest,
  caromCourse,
  caromCall,
  caromHit,
  caromLaunch,
  caromRound,
  caromRoundBest,
  caromWord,
} from "./carambolage";

test("a flick counts its banks and a new flick starts over", () => {
  caromCourse({ name: "Prallhof" });
  expect(caromHit(0, 0, 0, 1)).toBe(1);
  expect(caromHit(200, 0, 0, -1)).toBe(2);
  caromLaunch();
  expect(caromHit(0, 0, 0, 1)).toBe(1);
  expect(caromRoundBest()).toBe(2);
  expect(caromBest("prallhof")).toBe(2);
});

test("each hit is announced once", () => {
  caromCourse({ name: "Übungshof" });
  caromHit(0, 0, 0, 1);
  caromHit(200, 0, 0, -1);
  expect(caromCall()).toBe(2);
  expect(caromCall()).toBe(0);
});

test("a new round keeps the course record and clears the round", () => {
  caromCourse({ name: "Kippwerk" });
  for (let i = 0; i < BADGE_AT; i++) caromHit(200 * i, 0, 0, 1);
  caromRound();
  expect(caromRoundBest()).toBe(0);
  expect(caromBest("kippwerk")).toBe(BADGE_AT);
  expect(caromBadges()).toBeGreaterThanOrEqual(1);
});

test("a car swinging between the same two rails counts each place once", () => {
  caromCourse({ name: "Staubtrichter" });
  for (let i = 0; i < 3; i++) {
    caromHit(-454, -31, 0, 1);
    caromHit(-454, 23, 0, -1);
  }
  expect(caromRoundBest()).toBe(2);
  expect(caromCall()).toBe(2);
  expect(caromHit(-454, -31, 0, 1)).toBe(0);
  expect(caromCall()).toBe(0);
});

test("a corner and a new stretch of the same rail still count", () => {
  caromCourse({ name: "Räumhof" });
  expect(caromHit(0, 0, 0, 1)).toBe(1);
  expect(caromHit(6, 4, -1, 0)).toBe(2);
  expect(caromHit(60, 0, 0, 1)).toBe(3);
});

test("the callout grows with the chain", () => {
  expect(caromWord(1, "DOPPELBANDE!")).toBe("");
  expect(caromWord(2, "DOPPELBANDE!")).toBe("DOPPELBANDE!");
  expect(caromWord(2, "DOUBLE BANK!")).toBe("DOUBLE BANK!");
  expect(caromWord(3, "DOUBLE BANK!")).toBe("CARAMBOLAGE!");
  expect(caromWord(4, "")).toBe("4× CARAMBOLAGE!");
  expect(caromWord(6, "")).toBe("6× CARAMBOLIDE!");
});
