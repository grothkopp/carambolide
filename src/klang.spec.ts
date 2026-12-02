import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pointerFor, pose, pullForRange } from "./spieltest";

test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

test("Kies, Bande und Schrott spielen bei ihren Treffern; Stummschalten übersteht Neuladen", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  const ready = "window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')";
  await page.waitForFunction(ready);
  const started = await page.evaluateHandle(() => {
    const keys: string[] = [];
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      for (const key of ["kies", "bande", "blech"]) {
        if (this.buffer && this.buffer === window.game.cache.audio.get(key)) keys.push(key);
      }
      play.apply(this, args);
    };
    return keys;
  });
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320,
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, true, x, y);
  async function flick(dx: number, dy: number) {
    await point("start");
    await point("move", x - dx * scale, y - dy * scale);
    await point("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  }
  await flick(0, 0);
  expect(await started.jsonValue()).toEqual([]);
  await flick(32, -42.66667);
  expect(await started.jsonValue()).toEqual(["kies", "bande"]);
  const car = await pose(page);
  const dx = 201 - car.x,
    dy = 108 - car.y,
    range = Math.hypot(dx, dy);
  const pull = pullForRange(range + 3);
  await flick((pull * dx) / range, (pull * dy) / range);
  expect(await started.jsonValue()).toEqual(["kies", "bande", "kies", "blech"]);
  const menu = page.getByRole("button", { name: "Spielmenü" });
  await menu.tap();
  const sound = page.getByRole("button", { name: "Spielton" });
  await sound.tap();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await menu.tap();
  await flick(-18, 0);
  expect(await started.jsonValue()).toEqual(["kies", "bande", "kies", "blech"]);
  await page.reload();
  await page.waitForFunction(ready);
  await menu.tap();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await sound.tap();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("Motor dreht bei kräftigem Schnipper höher, wird beim Ausrollen leiser und stoppt", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320,
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, true, x, y);
  async function launch(dx: number) {
    await point("start");
    await point("move", x - dx * scale, y);
    await point("end");
  }
  const motor = "window.game.sound.get('motor')";
  const read = (): Promise<{ rate: number; volume: number }> =>
    page.evaluate(`(() => {const e=${motor}; return {rate:e.source.playbackRate.value,volume:e.volume};})()`);
  const stopped = `!${motor}.isPlaying && window.game.scene.getScenes(true)[0].speed === 0`;
  await launch(-24);
  // Sample after the audio thread has applied the first gain change on mobile unlock.
  await page.waitForFunction(`${motor}.isPlaying && window.game.sound.context.state === "running" &&
    ${motor}.volume > 0 && ${motor}.volume < 0.25 && ${motor}.source.playbackRate.value > 1`);
  const soft = await read();
  await page.waitForFunction(stopped);
  const looped = page.evaluate(`new Promise(resolve => ${motor}.once("looped", () => resolve(true)))`);
  await launch(65);
  await page.waitForFunction(motor + ".source?.playbackRate.value > 1.8");
  const strong = await read();
  expect(await page.evaluate(motor + ".loop")).toBe(true);
  expect(strong.rate).toBeGreaterThan(soft.rate + 0.45);
  expect(strong.volume).toBeGreaterThan(soft.volume + 0.05);
  await page.waitForFunction(`${motor}.isPlaying && ${motor}.source.playbackRate.value < 1.6`);
  expect((await read()).volume).toBeLessThan(strong.volume);
  await page.waitForFunction(stopped);
  expect(await looped).toBe(true);
  const menu = page.getByRole("button", { name: "Spielmenü" });
  await menu.tap();
  await page.locator("#restart").tap();
  await launch(75);
  await page.waitForFunction(motor + ".isPlaying");
  await menu.tap();
  await page.getByRole("button", { name: "Spielton" }).tap();
  expect(await page.evaluate("window.game.scene.getScenes(true)[0].speed > 0")).toBe(true);
  expect(await page.evaluate(motor + ".isPlaying")).toBe(false);
  await page.waitForFunction(stopped);
});
