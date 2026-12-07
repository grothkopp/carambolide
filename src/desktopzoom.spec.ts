import { expect, test } from "@playwright/test";

// On the desktop the wheel zooms two notches less far out and three notches less far in than the map allows
// (Stefan, 7 December 2026). A notch is 100 px of `deltaY`, a factor e^0.2 on the view's width.
test.use({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";
const RAST = Math.exp(0.2);

test("Das Mausrad hält am Desktop zwei Rasten vor dem weitesten und drei vor dem nächsten Blick", async ({
  page,
}) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction(
    "((s) => s?.view?.height && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  const breite = () => page.evaluate<number>(`${yard}.view.width`);
  const [eng, weit] = await page.evaluate<[number, number]>(`${yard}.view.zoomGrenzen()`);
  expect(weit / eng).toBeGreaterThan(RAST ** 6);
  await page.mouse.move(640, 360);
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 100);
  await expect.poll(breite).toBeCloseTo(weit / RAST ** 2, 1);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -100);
  await expect.poll(breite).toBeCloseTo(eng * RAST ** 3, 1);
});
