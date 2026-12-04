import type Phaser from "phaser";
import { expect, test } from "vitest";
import courses from "./bahnen.json" with { type: "json" };
import type { SandTracks } from "./fahrspuren";
import { Holztransport } from "./holztransport";
import { Sandgrube } from "./sandgrube";
import { spielmeldungen } from "./spielmeldungen";
import { Stadthof } from "./stadthof";

// Anything asked of it answers with itself, so drawing calls chain into nothing.
const nothing: unknown = new Proxy(() => undefined, { get: () => nothing, apply: () => nothing });

// The hint before the X, right after it while the mechanism still moves, and once it stands.
const cases = {
  kippwerk: () => {
    const pit = new Sandgrube();
    pit.place(courses.kippwerk, 180);
    return { m: pit, hint: () => pit.fallAt(177, 108) };
  },
  kronenwinde: () => {
    const wood = new Holztransport();
    wood.place(courses.kronenwinde, 180, []);
    return { m: wood, hint: () => wood.waterHint };
  },
  hochbahn: () => {
    const city = new Stadthof(nothing as Phaser.Scene, nothing as SandTracks);
    city.place(courses.hochbahn, 180);
    return { m: city, hint: () => city.hazard({ x: 158, y: 108 - 22, rotation: 0 }, 0) };
  },
};

test.each(Object.entries(cases))("%s asks for the X only until it is hit", (id, make) => {
  const { m, hint } = make();
  expect(hint()).toMatch(/am X/);
  expect(m.release()).toBeTruthy();
  expect(hint()).not.toMatch(/am X/);
  m.tick(200);
  expect(hint()).not.toMatch(/am X/);
  m.tick(5000);
  expect(hint()).not.toMatch(/am X/);
  if (id === "hochbahn") expect(spielmeldungen[hint()]).toBe("In the excavation · try again");
});
