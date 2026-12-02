import { spieleAnfahrt } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carPointer, pointerFor, pose } from "./spieltest";

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

test("Spielmenü startet während der Fahrt und der Abholung neu", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const start = await pose(page);
  const menu = page.getByRole("button", { name: "Spielmenü" });
  const reset = page.getByRole("button", { name: "Runde neu starten" });
  await expect(menu).toBeInViewport({ ratio: 1, timeout: 2000 });
  await expect(reset).toBeHidden();
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(reset).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Tab");
  await expect(reset).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(reset).toBeHidden();
  await expect(menu).toBeFocused();

  const box = (await page.locator("canvas").boundingBox())!;
  const point = await carPointer(page, true);
  async function flick(dx: number, dy: number) {
    await point("start");
    await point("move", -(dx * box.width) / 320, -(dy * box.width) / 320);
    await point("end");
  }
  await menu.tap();
  const dismiss = await pointerFor(page, true, box.x + 40, box.y + box.height * 0.85);
  await dismiss("start");
  await dismiss("move", box.x + 22, box.y + box.height * 0.85);
  await dismiss("end");
  await expect(reset).toBeHidden();
  await expect(page.locator("#strokes")).toHaveText("0");
  await flick(65, 0);
  await expect(page.locator("#strokes")).toHaveText("1");
  await menu.tap();
  await reset.tap();
  await expect(reset).toBeHidden();
  await expect(page.locator("#strokes")).toHaveText("0");
  const stopped = "window.game.scene.getScenes(true)[0].speed === 0";
  expect(await page.evaluate(stopped)).toBe(true);
  expect(await pose(page)).toEqual(start);
  await expect(page.locator("#best")).toBeHidden();
  const approach = await spieleAnfahrt(page, true);
  for (const [dx, dy] of [
    [58, 0],
    [0, -42],
    [0, 32],
  ]) {
    await flick(dx, dy);
    await page.waitForFunction(stopped);
  }
  await expect(page.getByRole("status")).toHaveText("Der Abschlepper kommt.");
  await menu.tap();
  await reset.tap();
  await expect(page.locator("#best")).toHaveText(`Bestmarke ${approach + 3}`);
  const truck = "window.game.scene.getScenes(true)[0].children.getByName('abschlepper')";
  expect(await page.evaluate(truck + ".visible")).toBe(false);
  await page.waitForFunction("window.game.scene.getScenes(true)[0].tweens.getTweens().length === 0");
  expect(await pose(page)).toEqual(start);
  await expect(page.getByRole("status")).toBeEmpty();
  await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeHidden();
});
