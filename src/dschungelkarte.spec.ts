import { expect, test } from "@playwright/test";
import { collectErrors } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";

// The jungle stands at noon (Stefan, 7 December 2026: look E2 of the vault's `Work/Grafikstudie/Dschungelwelt`,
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
  expect(errors).toEqual([]);
});
