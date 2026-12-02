import { zurQuerlinie } from "./hofprobe";
import { expect, test, type Page } from "@playwright/test";
import { pointerFor, pose } from "./spieltest";

const frame = (page: Page) =>
  page.evaluate(`(() => {
  const {car,view}=window.game.scene.getScenes(true)[0];
  const canvas=window.game.canvas;
  const cam=window.game.scene.getScenes(true)[0].cameras.main;
  const scale=cam.zoom*Math.max(canvas.clientWidth/canvas.width,canvas.clientHeight/canvas.height);
  const [ox,oy]=getComputedStyle(canvas).objectPosition.split(" ").map(parseFloat);
  return {x:(car.x-cam.scrollX)*scale+ox,y:(car.y-cam.scrollY)*scale+oy,width:view.width,power:view.power};
})()`) as Promise<{ x: number; y: number; width: number; power: number }>;

for (const [width, height] of [
  [320, 568],
  [568, 320],
  [960, 600],
  [844, 390],
]) {
  test(
    "Voll aus dem linken und rechten Rand zurückziehen bei " + width + " × " + height,
    async ({ browser }, info) => {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        reducedMotion: "reduce",
      });
      await page.goto("/examples/restwert/?bahn=hof");
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
      const pull = Math.min((width * 90) / 320, height * 0.46);
      const setup = await zurQuerlinie(page, true);
      let point = await pointerFor(page, true, width / 2, height / 2);
      await point("start");
      await point("move", width / 2 + pull + 2, height / 2);
      await point("end");
      for (const direction of [1, -1]) {
        await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
        expect((await pose(page)).x).toBeCloseTo(direction === 1 ? 14 : 306, 0);
        const car = await frame(page);
        const margin = Math.min(car.x, width - car.x, car.y, height - car.y);
        expect(margin).toBeGreaterThanOrEqual(pull + 3);
        point = await pointerFor(page, true, car.x, car.y);
        await point("start");
        await point("move", car.x - direction * (pull + 1), car.y);
        expect((await frame(page)).power).toBeCloseTo(1, 2);
        await page.screenshot({ path: info.outputPath(direction === 1 ? "links.png" : "rechts.png") });
        await point("end");
      }
      await expect(page.locator("#strokes")).toHaveText(String(setup + 3));
      await page.close();
    },
  );
}

test("Ein kräftiger Schnipper hält die Übersicht bis zum Ausrollen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const point = await pointerFor(page, false, 220, 430);
  await point("start");
  await point("move", 153, 430);
  await page.waitForTimeout(600);
  const aim = await frame(page);
  await point("end");
  await page.waitForFunction("((s)=>s.speed > 5 && s.speed < 82)(window.game.scene.getScenes(true)[0])");
  expect((await frame(page)).width).toBeGreaterThan(aim.width * 0.98);
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  await expect.poll(async () => (await frame(page)).width).toBeLessThan(aim.width * 0.75);
});

for (const [width, height] of [
  [320, 568],
  [844, 390],
]) {
  test(
    "Senkrechter Vollauszug an allen vier Kursecken bei " + width + " × " + height,
    async ({ browser }) => {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        reducedMotion: "reduce",
      });
      await page.goto("/examples/restwert/?bahn=hof");
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
      const pull = Math.min((width * 90) / 320, height * 0.46);
      for (const x of [14, 306]) {
        for (const direction of [-1, 1]) {
          await page.evaluate(
            `window.game.scene.getScenes(true)[0].car.setPosition(${x},${direction < 0 ? 20 : 172}); void 0`,
          );
          await page.evaluate(
            () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
          );
          const car = await frame(page);
          expect(Math.min(car.x, width - car.x, car.y, height - car.y)).toBeGreaterThanOrEqual(pull + 3);
          const point = await pointerFor(page, true, car.x, car.y);
          await point("start");
          await point("move", car.x, car.y + direction * (pull + 1));
          expect((await frame(page)).power).toBeCloseTo(1, 2);
          await point("cancel");
        }
      }
      await expect(page.locator("#strokes")).toHaveText("0");
      await page.close();
    },
  );
}
