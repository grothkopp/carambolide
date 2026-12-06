import { expect, test } from "@playwright/test";
import { breiterWeg, spieleAnfahrt } from "./hofprobe";
import { collectErrors, pose, touchShot } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";

async function open(page: import("@playwright/test").Page) {
  await page.goto("/examples/restwert/?bahn=wurzelbogen");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
}

// Autopilot: Root Arch forks twice. The straight cut through the meander's tips reaches the yard in three flicks,
// the wide road through every dip in five.
test("Wurzelbogen: Über die Schneise sind es drei Schnipper bis zum Hof", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  expect(await spieleAnfahrt(page, true)).toBe(3);
  expect(errors).toEqual([]);
});

test("Wurzelbogen: Über die breite Straße sind es fünf Schnipper bis zum Hof", async ({ page }) => {
  await open(page);
  expect(await spieleAnfahrt(page, true, breiterWeg)).toBe(5);
});

// Six pieces of scrap down the dead end: one flick through them spells KAPUTT and gives the flick back.
test("Wurzelbogen: Ein Schnipper in die Sackgasse buchstabiert KAPUTT und endet an einer Bande", async ({
  page,
}) => {
  await open(page);
  const gasse = await page.evaluate<{ a: { x: number; y: number }; b: { x: number; y: number } }>(`(() => {
    const s = ${yard}, z = s.bahn.abzweige.find((z) => z.sackgasse);
    s.car.setPosition(z.punkte[0].x, z.punkte[0].y);
    s.view.shotStopped();
    return { a: z.punkte[0], b: z.punkte[1] };
  })()`);
  const lang = Math.hypot(gasse.b.x - gasse.a.x, gasse.b.y - gasse.a.y),
    u = { x: (gasse.b.x - gasse.a.x) / lang, y: (gasse.b.y - gasse.a.y) / lang };
  await (
    await touchShot(page)
  )(gasse.a.x + u.x * 400, gasse.a.y + u.y * 400);
  await expect(page.locator("#kombo .tricks")).toContainText("Crunch");
  await expect(page.locator("#shot-note")).toHaveText("KAPUTT! This flick is on the house.");
  await expect(page.locator("#strokes")).toHaveText("0");
  await expect(page.locator("#kombo .tricks")).toContainText(/Bank|Carom|Carambolide/);
  // The car stays in the dead end: it never got past its closed end.
  const ende = await pose(page);
  expect((ende.x - gasse.a.x) * u.x + (ende.y - gasse.a.y) * u.y).toBeLessThan(lang);
});
