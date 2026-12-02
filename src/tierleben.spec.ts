import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { pointerFor, pose } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
for (const [id, species] of [
  ["hof", "lizard"],
  ["palmenlager", "kingfisher"],
  ["raeumhof", "hare"],
  ["hinterhof", "pigeon"],
]) {
  test(
    "Ein Schnipper scheucht " + species + " auf, ein Neustart bringt das Tier zurück",
    async ({ page }) => {
      await page.goto("/examples/restwert/?bahn=" + id);
      await imZielhof(page);
      await expect(page.locator("#ladebild")).toBeHidden();
      const scene = "window.game.scene.getScenes(true)[0]";
      const animal = scene + ".children.getByName('wildtier')";
      const row = ["lizard", "kingfisher", "hare", "pigeon"].indexOf(species);
      await expect
        .poll(async () => Math.floor(Number(await page.evaluate(animal + ".list[1].frame.name")) / 8))
        .toBe(row);
      const start = await pose(page);
      const x = await page.evaluate<number>(animal + ".x");
      const touch = await pointerFor(page, true, 180, 400);
      await touch("start");
      await touch("move", 180 - ((3 + 87 * Math.sqrt(30 / 360)) * 375) / 320, 400);
      await touch("end");
      await expect.poll(() => page.evaluate<number>(animal + ".x")).toBeGreaterThan(x + 25);
      await page.waitForFunction(scene + ".speed===0");
      expect((await pose(page)).x - start.x).toBeCloseTo(30, 0);
      await expect(page.locator("#strokes")).toHaveText("1");
      await page.locator("#spielmenue summary").tap();
      await page.locator("#restart").tap();
      expect(await page.evaluate<number>(animal + ".x")).toBe(x);
      await expect(page.locator("#strokes")).toHaveText("0");
    },
  );
}

test("Ohne WebGL hüpft der Schneehase im Canvas vor der Motorhaube weg", async ({ page }) => {
  await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.includes("webgl")?null:original.call(this,type,...args);
    };`);
  await page.goto("/examples/restwert/?bahn=raeumhof");
  await imZielhof(page);
  await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "canvas");
  const hare = "window.game.scene.getScenes(true)[0].children.getByName('wildtier')";
  await expect.poll(() => page.evaluate(hare + ".alpha")).toBe(1);
  const x = await page.evaluate<number>(hare + ".x");
  const touch = await pointerFor(page, true, 180, 400);
  await touch("start");
  await touch("move", 145, 400);
  await touch("end");
  await expect.poll(() => page.evaluate<number>(hare + ".x")).toBeGreaterThan(x + 25);
});
