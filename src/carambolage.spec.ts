import { expect, test } from "./deutscher-spieltest";
import { anlauf } from "./anfahrten";
import { carPointer, collectErrors, pullForRange, touchShot } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

test("Prallhof: Zwei Banden in einem Schnipper zählen als Carambolage bis in die Bahntafel", async ({
  page,
}) => {
  test.setTimeout(70000);
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=prallhof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const height = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height");
  const [tee, bend] = anlauf("prallhof", height).punkte;
  const record = () => page.evaluate(() => Number(localStorage.getItem("restwert:carambolage:prallhof")));
  expect(await record()).toBe(0);

  const pull = (pullForRange(497.8) * 375) / 320;
  const theta = Math.atan2(bend.y - tee.y, bend.x - tee.x);
  const p = await carPointer(page, true);
  await p("start");
  await p("move", -pull * Math.cos(theta), -pull * Math.sin(theta));
  await p("end");
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  const chain = await record();
  expect(chain).toBeGreaterThanOrEqual(2);

  const flick = await touchShot(page);
  const baseline = height * 0.6;
  for (const [x, y] of [
    [153, 34],
    [266, -10],
  ])
    await flick(x, baseline + y);
  const row = page.locator("#carambolage-ergebnis");
  await expect(row).toBeVisible();
  await expect(row).toContainText("Carambolage ×" + chain);

  await page.locator("#club-ergebnis").tap();
  await expect(page.locator(".carambolage-rekord")).toContainText("Beste Carambolage ×" + chain);
  await expect(page.locator(".trickzahl")).toHaveText(`◆ ${chain >= 3 ? 1 : 0} / 20`);
  expect(errors).toEqual([]);
});

test("Ein Schnipper ohne Bande lässt Wertung und Bestmarke leer", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const p = await carPointer(page, true);
  await p("start");
  await p("move", -30, 0);
  await p("end");
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  expect(await page.evaluate(() => localStorage.getItem("restwert:carambolage:hof"))).toBeNull();
  await expect(page.locator("#carambolage-ergebnis")).toBeHidden();
});

test("Ein Wagen, der am Abschlag zwischen zwei Leitplanken pendelt, verdient kein ◆", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const p = await carPointer(page, true);
  await page.evaluate(`{
    const fx = window.game.scene.getScenes(true)[0].fx, treffer = fx.bankHit.bind(fx);
    window.__banden = 0;
    fx.bankHit = (...lage) => (window.__banden++, treffer(...lage));
  }`);
  await p("start");
  // A full pull straight down the screen: the car leaves across the road.
  await p("move", 0, 110);
  await p("end");
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  expect(await page.evaluate("window.__banden")).toBeGreaterThanOrEqual(4);
  expect(await page.evaluate(() => Number(localStorage.getItem("restwert:carambolage:hof")))).toBe(2);
});
