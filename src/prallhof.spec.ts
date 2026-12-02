import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pointerFor, pose, pullForRange } from "./spieltest";

for (const touch of [false, true])
  test.describe(touch ? "Prallhof mit Finger" : "Prallhof mit Maus", () => {
    test.use({
      viewport: touch ? { width: 375, height: 667 } : { width: 960, height: 600 },
      hasTouch: touch,
    });
    test("Bahnwechsel, Umweg, Bande und getrennte Rekorde", async ({ page }, info) => {
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/?bahn=hof");
      await imZielhof(page);
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.car");
      const box = (await page.locator("canvas").boundingBox())!;
      const scale = box.width / 320,
        x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const point = await pointerFor(page, touch, x, y);
      async function flick(dx: number, dy: number, distance = Math.hypot(dx, dy)) {
        const pull = pullForRange(distance),
          length = Math.hypot(dx, dy);
        await point("start");
        await point("move", x - (dx / length) * pull * scale, y - (dy / length) * pull * scale);
        await point("end");
        await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
      }
      await flick(144, -40);
      await page
        .getByRole("button", { name: /Nächste Bahn · Prallhof/, exact: true })
        .click({ timeout: 5000 });
      await expect(page.locator("#best")).toBeHidden();
      const start = await pose(page);
      await page.screenshot({ path: info.outputPath("prallhof.png") });
      // A straight shot at P must be stopped by the wreck.
      await flick(214, -5);
      expect((await pose(page)).x).toBeLessThan(140);
      await page.getByRole("button", { name: "Spielmenü" }).click();
      await page.getByRole("button", { name: "Runde neu starten" }).click();
      expect((await pose(page)).x).toBe(start.x);
      await flick(101, 39);
      const turn = await pose(page);
      await flick(266 - turn.x, start.y - 5 - turn.y);
      await expect(page.getByRole("status")).toContainText("2 Schnipper");
      await expect(page.locator("#stern-auftrag")).toContainText("★ Auftragsstern");
      await expect(page.locator("#best")).toHaveText("Bestmarke 2");
      await page.getByRole("button", { name: "Noch eine Runde" }).click();
      await flick(1, -0.46, 308);
      await expect(page.getByRole("status")).toContainText("1 Schnipper");
      await expect(page.locator("#best")).toHaveText("Bestmarke 1");
      await page.getByRole("button", { name: /Nächste Bahn · Verladeplatz/, exact: true }).click();
      await expect(page.locator("#best")).toBeHidden();
      expect((await pose(page)).x).toBe(68);
      await page.getByRole("button", { name: "Spielmenü" }).click();
      await expect(page.locator("#letzte")).toBeHidden();
      expect(errors).toEqual([]);
    });
  });
