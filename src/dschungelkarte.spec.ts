import { expect, test } from "@playwright/test";
import { collectErrors } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";

// The jungle stands at noon (Stefan, 7 December 2026: look E2, `werkstatt/nachtrender/stil/dschungel-e2-mittag-bluehwild.jpg`,
// flowering and overgrown): its sprites come from the sheets rendered under that sun, and what moves in its yards
// shows as a sprite, the ferry's deck, the logjam's log by its heading and the winch's bridge by its pitch.
test("Der Dschungel liegt im Mittagslicht, mit Fähre, Sperrstamm und Brücke als Bildern", async ({
  page,
}) => {
  const tag = () =>
    page.evaluate<{ blaetter: string[]; bilder: string[] }>(`(() => {
      const figuren = ${yard}.children.list.filter((o) => o.name === "nachtfigur" && o.visible);
      return {
        blaetter: [...new Set(figuren.map((o) => o.texture.key))].sort(),
        bilder: figuren.map((o) => String(o.frame.name)),
      };
    })()`);
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=seilfaehre");
  await page.waitForFunction(bereit);
  await expect
    .poll(async () => (await tag()).blaetter)
    .toEqual(["nachtdschungel-dschungel", "nachtteile-dschungel", "nachtwagen-dunkel", "nachtwagen-hell"]);
  expect((await tag()).bilder).toContain("ferryDeck:0");
  // The ice world's drifting ice stays on the ice world's rivers.
  expect(await page.evaluate(`${yard}.children.list.some((o) => o.name === "treibeis" && o.visible)`)).toBe(
    false,
  );
  await page.goto("/examples/restwert/?bahn=stauholz");
  await page.waitForFunction(bereit);
  // The log lies across the road; released, it swings through its arc as it drifts off.
  await expect.poll(async () => (await tag()).bilder).toContain("sperrstamm:11");
  await page.evaluate(`${yard}.wood.release()`);
  await expect.poll(async () => (await tag()).bilder).toContain("sperrstamm:0");
  await page.goto("/examples/restwert/?bahn=kronenwinde");
  await page.waitForFunction(bereit);
  // The bridge stands raised; let go, it sinks onto the channel.
  await expect.poll(async () => (await tag()).bilder).toContain("haengebruecke:0");
  await page.evaluate(`${yard}.wood.release()`);
  await expect.poll(async () => (await tag()).bilder).toContain("haengebruecke:7");
  // Down, it lies under the car that crosses it (Stefan, 7 December 2026: the car drove under it).
  const tiefe = (name: string) =>
    page.evaluate<number>(
      `Math.min(...${yard}.children.list.filter((o) => o.name === "nachtfigur" && o.visible && String(o.frame.name).startsWith("${name}")).map((o) => o.depth))`,
    );
  await page.evaluate(`(() => { const s = ${yard}; s.car.setPosition(170, s.ground.height * 0.6 - 10); })()`);
  // Once the car is drawn there: on the bridge, 10 units north of its middle line.
  await expect.poll(() => tiefe("__BASE")).toBeCloseTo(3 + (240 * 0.6 - 10 + 1000) / 20000, 5);
  await expect.poll(async () => (await tiefe("__BASE")) - (await tiefe("haengebruecke"))).toBeGreaterThan(0);
  // Root Arch's arch lies over the car wherever it drives through, its south side too (Stefan, 7 December 2026: the car
  // was under half of the arch and over the other half).
  await page.goto("/examples/restwert/?bahn=wurzelbogen");
  await page.waitForFunction(bereit);
  await expect
    .poll(() => page.evaluate(`${yard}.children.list.some((o) => o.name === "nachtvorn")`))
    .toBe(true);
  // The arch's piece: the only one there 80 units high.
  const bogen = () =>
    page.evaluate<number>(
      `Math.max(...${yard}.children.list.filter((o) => o.name === "nachtvorn" && o.x <= 156 && o.x + o.displayWidth >= 156 && o.displayHeight > 80).map((o) => o.depth))`,
    );
  await page.evaluate(`(() => { const s = ${yard}; s.car.setPosition(160, s.ground.height * 0.6 + 15); })()`);
  await expect.poll(() => tiefe("__BASE")).toBeCloseTo(3 + (240 * 0.6 + 15 + 1000) / 20000, 5);
  expect(await bogen()).toBeGreaterThan(await tiefe("__BASE"));
  expect(errors).toEqual([]);
});
