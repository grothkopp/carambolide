import { expect, test } from "@playwright/test";
import { collectErrors } from "./spieltest";

// The night study is opt-in: `?grafik=nacht` lays a second canvas over a city course and leaves every other
// course, and the game without the parameter, as they are.
test("Mit grafik=nacht liegt auf einer Stadtbahn das Nachtbild über dem Spiel", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hinterhof&grafik=nacht");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const blatt = page.locator("#nachtglanz");
  await expect(blatt).toBeVisible();
  // It is as large as the game's canvas, lets every pointer through, and has drawn a frame that is not empty.
  expect(await blatt.evaluate((c: HTMLCanvasElement) => [c.width, c.height])).toEqual(
    await page.evaluate(() => [window.game.canvas.width, window.game.canvas.height]),
  );
  expect(await blatt.evaluate((c) => getComputedStyle(c).pointerEvents)).toBe("none");
  const hell = await blatt.evaluate(
    (c: HTMLCanvasElement) =>
      new Promise<number>((fertig) =>
        requestAnimationFrame(() => {
          const probe = document.createElement("canvas").getContext("2d")!;
          probe.canvas.width = probe.canvas.height = 32;
          probe.drawImage(c, 0, 0, 32, 32);
          fertig(probe.getImageData(0, 0, 32, 32).data.reduce((sum, v) => sum + v, 0));
        }),
      ),
  );
  expect(hell).toBeGreaterThan(32 * 32 * 255);
  expect(errors).toEqual([]);
});

test("Ohne den Parameter und außerhalb der Stadt bleibt das Bild des Spiels", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hinterhof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await expect(page.locator("#nachtglanz")).toHaveCount(0);
  await page.goto("/examples/restwert/?bahn=hof&grafik=nacht");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await expect(page.locator("#nachtglanz")).toBeHidden();
});
