import { expect, test, type Page } from "@playwright/test";

// A car resting against Logjam's log, flicked at a slant into it, slides along it instead of stopping dead (Stefan,
// 7 December 2026: a flick moved it half a unit and still counted). Head-on it still stops.
test.use({ viewport: { width: 1280, height: 720 } });
const yard = "window.game.scene.getScenes(true)[0]";

async function schnippen(page: Page, grad: number) {
  const c = await page.evaluate<{ x: number; y: number }>(
    `(() => { const s=${yard}, r=window.game.canvas.getBoundingClientRect(), k=r.width/s.view.width; return {x:r.left+(s.car.x-s.view.x)*k, y:r.top+(s.car.y-s.view.y)*k}; })()`,
  );
  const a = (grad * Math.PI) / 180;
  await page.mouse.move(c.x + 2, c.y + 2);
  await page.mouse.down();
  await page.mouse.move(c.x - Math.cos(a) * 90, c.y - Math.sin(a) * 90, { steps: 10 });
  await page.mouse.up();
  await page.waitForFunction(`${yard}.speed === 0`);
}

test("Am Sperrstamm gleitet ein schräger Schnipper am Stamm entlang", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=stauholz");
  await page.waitForFunction(
    "((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  await page.evaluate(
    `(() => { const s=${yard}; s.car.setPosition(125, s.ground.height*0.6).setRotation(0); })()`,
  );
  await page.waitForTimeout(1200);
  await schnippen(page, 0);
  const anStamm = await page.evaluate<{ x: number; y: number }>(`({ x: ${yard}.car.x, y: ${yard}.car.y })`);
  expect(anStamm.x).toBeGreaterThan(135);
  for (const grad of [45, -45]) {
    await page.evaluate(
      `(() => { const s=${yard}; s.car.setPosition(${anStamm.x}, ${anStamm.y}).setRotation(0); })()`,
    );
    await page.waitForTimeout(1200);
    await schnippen(page, grad);
    const nach = await page.evaluate<{ x: number; y: number }>(`({ x: ${yard}.car.x, y: ${yard}.car.y })`);
    expect(Math.hypot(nach.x - anStamm.x, nach.y - anStamm.y)).toBeGreaterThan(5);
  }
});
