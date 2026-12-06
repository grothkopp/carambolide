import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carPointer, collectErrors, pose, pullForRange } from "./spieltest";

test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });
// Each kind of hit has several recordings (TREFFER in hofklang.ts); the tests count the kind.
const TREFFER: Record<string, string[]> = {
  kies: ["kies"],
  bande: ["bande", "klonk", "rumms"],
  blech: ["blech", "schrott1", "schrott2", "schrott3"],
  crash: ["crash", "stoss", "glas"],
};

test("Kies, Bande und Schrott spielen bei ihren Treffern; Stummschalten übersteht Neuladen", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  const ready = "window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')";
  await page.waitForFunction(ready);
  const started = await page.evaluateHandle((kinds) => {
    const keys: string[] = [];
    const play = Object.getOwnPropertyDescriptor(AudioBufferSourceNode.prototype, "start")!.value as (
      this: AudioBufferSourceNode,
      ...args: (number | undefined)[]
    ) => void;
    AudioBufferSourceNode.prototype.start = function (...args) {
      for (const [kind, files] of Object.entries(kinds))
        for (const key of files)
          if (this.buffer && this.buffer === window.game.cache.audio.get(key)) keys.push(kind);
      play.apply(this, args);
    };
    return keys;
  }, TREFFER);
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const point = await carPointer(page, true);
  async function flick(dx: number, dy: number) {
    await point("start");
    await point("move", -dx * scale, -dy * scale);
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

// The engine runs all the time: it idles at rest, revs up with the flick by its strength, and stops only while the
// sound is off (Stefan, 6 December 2026).
test("Motor blubbert im Leerlauf, dreht beim Schnipper je nach Stärke auf und schweigt nur ohne Ton", async ({
  page,
}) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const revs = await page.evaluateHandle(() => {
    const list: { volume: number; rate: number }[] = [];
    const sound = window.game.sound as unknown as { play: (key: string, config?: object) => boolean };
    const play = sound.play.bind(sound);
    sound.play = (key, config) => {
      if (key === "aufdrehen") list.push(config as { volume: number; rate: number });
      return play(key, config);
    };
    return list;
  });
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const point = await carPointer(page, true);
  async function launch(dx: number) {
    await point("start");
    await point("move", -dx * scale, 0);
    await point("end");
  }
  const motor = "window.game.sound.get('motor')";
  const read = (): Promise<{ rate: number; volume: number }> =>
    page.evaluate(`(() => {const e=${motor}; return {rate:e.source.playbackRate.value,volume:e.volume};})()`);
  const idle = `${motor}.isPlaying && window.game.sound.context.state === "running" &&
    window.game.scene.getScenes(true)[0].speed === 0 && ${motor}.source.playbackRate.value === 1`;
  await launch(-24);
  await page.waitForFunction(idle);
  const leerlauf = await read();
  // Loud enough to be heard under the radio, still well below a rev (Stefan, 6 December 2026).
  expect(leerlauf.volume).toBeGreaterThan(0.25);
  expect(leerlauf.volume).toBeLessThan(0.4);
  const looped = page.evaluate(`new Promise(resolve => ${motor}.once("looped", () => resolve(true)))`);
  await launch(65);
  await page.waitForFunction(motor + ".source?.playbackRate.value > 1.5");
  const strong = await read();
  expect(await page.evaluate(motor + ".loop")).toBe(true);
  expect(strong.volume).toBeGreaterThan(leerlauf.volume + 0.2);
  await page.waitForFunction(idle);
  expect(await read()).toEqual(leerlauf);
  expect(await looped).toBe(true);
  const [soft, hard] = await revs.jsonValue();
  expect(hard.volume).toBeGreaterThan(soft.volume + 0.2);
  expect(hard.rate).toBeGreaterThan(soft.rate);
  const menu = page.getByRole("button", { name: "Spielmenü" });
  await menu.tap();
  await page.locator("#restart").tap();
  await launch(75);
  await menu.tap();
  await page.getByRole("button", { name: "Spielton" }).tap();
  expect(await page.evaluate("window.game.scene.getScenes(true)[0].speed > 0")).toBe(true);
  expect(await page.evaluate(motor + ".isPlaying")).toBe(false);
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  expect(await page.evaluate(motor + ".isPlaying")).toBe(false);
});
