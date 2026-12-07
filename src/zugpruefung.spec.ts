import { expect, test } from "@playwright/test";

// `?zug=pruefen` names each press: taken or refused and why, the pull, the strength and whether a flick went.
test.use({ viewport: { width: 1280, height: 720 } });
const yard = "window.game.scene.getScenes(true)[0]";

test("Die Zugprüfung nennt angenommene und abgewiesene Drücke", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof&zug=pruefen");
  await page.waitForFunction(
    "((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  const tafel = page.locator("#zugpruefung");
  await expect(tafel).toHaveText("Noch kein Druck");
  const c = await page.evaluate<{ x: number; y: number }>(
    `(() => { const s=${yard}, r=window.game.canvas.getBoundingClientRect(), k=r.width/s.view.width; return {x:r.left+(s.car.x-s.view.x)*k, y:r.top+(s.car.y-s.view.y)*k}; })()`,
  );
  await page.mouse.click(c.x + 300, c.y + 200);
  await expect(tafel).toContainText("abgewiesen: nicht am Wagen");
  await page.mouse.move(c.x + 2, c.y + 2);
  await page.mouse.down();
  await page.mouse.move(c.x - 120, c.y, { steps: 6 });
  await page.mouse.up();
  await expect(tafel).toContainText("angenommen");
  await expect(tafel).toContainText(/Schnipper, Tempo \d+/);
  await expect(tafel).toContainText(/600 ms: \d+/);
});
