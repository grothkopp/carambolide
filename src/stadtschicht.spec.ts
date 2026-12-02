import { expect, test } from "./deutscher-spieltest";
import { imZielhof } from "./hofprobe";
import { collectErrors, pointerFor, pose, touchShot } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

test("Lieferfenster: Lieferwagen stoppt den Schuss, die Lücke trägt bis zur Abholung", async ({
  page,
}, info) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=lieferfenster");
  await imZielhof(page);
  const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height * 0.6");
  const flick = await touchShot(page);
  // Wait for a van approaching the centerline so a straight shot intercepts it.
  await page.waitForFunction(
    "((s) => s.city.vanYs.some((y) => y > s.ground.height * 0.6 - 30 && y < s.ground.height * 0.6 - 4))(window.game.scene.getScenes(true)[0])",
  );
  await flick(262, baseline);
  await expect(page.locator("#shot-note")).toContainText("Lieferwagen getroffen");
  await page.screenshot({ path: info.outputPath("lieferfenster.png") });
  // Now time the gap and park cleanly.
  await page.waitForFunction(
    "((s) => s.city.vanYs.every((y) => Math.abs(y - s.ground.height * 0.6) > 38))(window.game.scene.getScenes(true)[0])",
  );
  await flick(262, baseline);
  await expect(page.locator("#ergebnis")).toBeVisible();
  await expect(page.locator(".ergebnisbild")).toHaveAttribute("data-biome", "stadt");
  expect(errors).toEqual([]);
});

test("Flachwagen: Hoher Güterwagen blockiert, Flachwagen lässt sich überspringen", async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=flachwagen");
  await imZielhof(page);
  const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height * 0.6");
  const flick = await touchShot(page);
  await flick(98, baseline);
  await page.screenshot({ path: info.outputPath("flachwagen.png") });
  // Wait for a flatcar aligned with the ramp and jump cleanly over the rails to P.
  await page.waitForFunction(
    "((s) => !s.city.boxcarAt(s.ground.height * 0.6) && s.city.flatYs.some((y) => Math.abs(y - s.ground.height * 0.6) < 12))(window.game.scene.getScenes(true)[0])",
  );
  await flick(262, baseline);
  await expect(page.locator("#ergebnis")).toBeVisible();
  await expect(page.locator("#stern-auftrag")).toHaveAccessibleName(/verdient/);
  expect(errors).toEqual([]);
});

test("Unter der Hochbahn: Baugrube fängt den Wagen, X senkt die Rampe zum P", async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hochbahn");
  await imZielhof(page);
  const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height * 0.6");
  const flick = await touchShot(page);
  await flick(200, baseline);
  await expect(page.locator("#shot-note")).toContainText("In der Baugrube");
  await flick(106, baseline - 16);
  await page.waitForFunction("((s) => !s.city.moving)(window.game.scene.getScenes(true)[0])");
  await expect(page.locator("#shot-note")).toContainText("Rampe unten");
  await page.screenshot({ path: info.outputPath("hochbahn-bruecke.png") });
  await flick(262, baseline);
  await expect(page.locator("#ergebnis")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Ziellinie erscheint beim Zielen, Clubrunde überlebt Neuladen", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/");
  await page.locator("#clubrunde-start").tap();
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  await expect(page.locator("#clubrunde-stand")).toContainText("1/3");
  await page.reload();
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  await expect(page.locator("#clubrunde-stand")).toContainText("1/3");
  const box = (await page.locator("canvas").boundingBox())!;
  const p = await pointerFor(page, true, box.x + box.width / 2, box.y + box.height / 2);
  await p("start");
  await p("move", box.x + box.width / 2 - 45, box.y + box.height / 2);
  const sightVisible = await page.evaluate<boolean>(
    "window.game.scene.getScenes(true)[0].children.getByName('ziellinie').visible",
  );
  expect(sightVisible).toBe(true);
  await p("cancel");
  const after = await pose(page);
  expect(after.aiming).toBe(false);
  expect(errors).toEqual([]);
});
