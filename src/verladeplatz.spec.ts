import { imZielhof } from "./hofprobe";
import { expect, test, type Page } from "./deutscher-spieltest";
import { collectErrors, pointerFor, pose, pullForRange } from "./spieltest";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });
async function yard(page: Page) {
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await imZielhof(page);
  await expect(page.locator("#bahn")).toHaveText("Verladeplatz");
  const start = await pose(page);
  const point = await pointerFor(page, true, 210, 520);
  async function aim(x: number, y: number) {
    const car = await pose(page),
      dx = x - car.x,
      dy = start.y + y - car.y,
      dist = Math.hypot(dx, dy);
    const pull = (pullForRange(dist) * 390) / 320 / dist;
    await point("start");
    await point("move", 210 - dx * pull, 520 - dy * pull);
    await point("end");
  }
  const stopped = () => page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  return { aim, stopped, start };
}
test("Busflanke löst die Rampe, Fehlsprung und Abholung bleiben bis zum Neustart spielbar", async ({
  page,
}, info) => {
  const errors = collectErrors(page);
  const { aim, stopped, start } = await yard(page);
  const note = page.locator("#shot-note");
  const mechanism = () =>
    page.evaluate<{ busY: number; pitch: number }>(`(() => {
    const { bus, deck } = window.game.scene.getScenes(true)[0].jump.latch;
    return { busY: bus.y, pitch: deck.pitch };
  })()`);
  const locked = await mechanism();
  expect(locked.pitch).toBeGreaterThan(0.9);
  await expect(note).toContainText("Busflanke");
  await page.screenshot({ path: info.outputPath("bus-verkeilt.png") });
  await aim(255, 0);
  await stopped();
  const contact = await pose(page);
  expect(contact.x).toBeLessThan(110);
  await expect(note).toContainText("Rampe frei");
  const ready = await mechanism();
  expect(ready.busY).toBeLessThan(locked.busY - 25);
  expect(ready.pitch).toBeCloseTo(0);
  await page.screenshot({ path: info.outputPath("rampe-unten.png") });
  await aim(151, 0);
  await stopped();
  await expect(note).toContainText("Graben");
  expect((await pose(page)).x).toBeCloseTo(contact.x);
  await aim(255, 0);
  await page.waitForFunction("window.game.scene.getScenes(true)[0].car.altitude>10");
  await page.screenshot({ path: info.outputPath("sprung.png") });
  await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeVisible();
  await expect(page.locator("#rundenzahl")).toHaveText("3");
  await page.getByRole("button", { name: "Noch eine Runde" }).click();
  await expect(note).toContainText("Busflanke");
  expect(await mechanism()).toEqual(locked);
  expect((await pose(page)).x).toBeCloseTo(start.x);
  await aim(255, 0);
  await stopped();
  expect((await pose(page)).x).toBeCloseTo(contact.x);
  expect(errors).toEqual([]);
});
test("Der südliche Umweg erreicht das P bei gesperrter Rampe", async ({ page }) => {
  const { aim, stopped } = await yard(page);
  for (const [x, y] of [
    [92, 40],
    [180, 40],
    [255, 0],
  ]) {
    await aim(x, y);
    await stopped();
  }
  await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeVisible();
  await expect(page.locator("#rundenzahl")).toHaveText("3");
  expect(await page.evaluate("window.game.scene.getScenes(true)[0].jump.open")).toBe(false);
});

test("Das stehende Blech sperrt den Seiteneinstieg auch ohne WebGL", async ({ page }) => {
  await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.includes("webgl")?null:original.call(this,type,...args);
    };`);
  const { aim, stopped, start } = await yard(page);
  await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "canvas");
  await aim(105, 40);
  await stopped();
  await aim(105, -25);
  await stopped();
  expect((await pose(page)).y - start.y).toBeGreaterThan(15);
  expect(await page.evaluate("window.game.scene.getScenes(true)[0].jump.latch.moving")).toBe(false);
  await aim(130, 42);
  await stopped();
  await aim(130, 0);
  await stopped();
  await expect(page.locator("#shot-note")).toContainText("Rampe oben");
  expect((await pose(page)).y - start.y).toBeGreaterThanOrEqual(14);
  await page.locator("#spielmenue summary").click();
  await page.locator("#restart").click();
  await aim(255, 0);
  await expect(page.locator("#shot-note")).toContainText("Rampe frei");
  await aim(255, 0);
  await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeVisible();
  await expect(page.locator("#rundenzahl")).toHaveText("2");
});
