import { expect, test, type Page } from "@playwright/test";
import { collectErrors, pointerFor, pose, sampleRoad } from "./spieltest";

test.use({ reducedMotion: "reduce" });

const truck = "window.game.scene.getScenes(true)[0].children.getByName('abschlepper')";

async function watchPickup(page: Page, screenshot: string) {
  await expect(page.getByRole("status")).toHaveText("Der Abschlepper kommt.");
  const waiting = await pose(page);
  await page.waitForFunction(truck + ".visible && " + truck + ".x > 80");
  expect((await pose(page)).x).toBeCloseTo(waiting.x, 1);
  await page.waitForFunction(`(() => {
    const truck = ${truck};
    const car = window.game.scene.getScenes(true)[0].children.getByName("wagen");
    return truck.visible && truck.x > 40 && Math.abs(truck.x - car.x) < 1 && truck.y - car.y > 4.8;
  })()`);
  await page.screenshot({ path: screenshot });
}

async function dragBackdrop(page: Page, touch: boolean, y: number) {
  const pointer = await pointerFor(page, touch, 4, y);
  await pointer("start");
  await pointer("move", 30, y);
  await pointer("end");
}

for (const [width, height, touch] of [
  [960, 600, false],
  [375, 667, true],
  [568, 320, true],
  [667, 375, true],
] as const) {
  test.describe(`Abschlepper mit ${touch ? "Finger" : "Maus"} bei ${width} × ${height}`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: touch,
    });
    test("Parkfeld überrollen, anhalten, abgeholt werden und neu starten", async ({ page }, info) => {
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/?bahn=hof");
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
      const start = await pose(page);
      const heap = () =>
        page.evaluate(
          "window.game.scene.getScenes(true)[0].children.getByName('blechhaufen').list.map(p=>[p.x,p.y,p.angle])",
        );
      const intact = await heap();
      const cleanSand = await sampleRoad(page, start.y, start.x + 30);
      const box = (await page.locator("canvas").boundingBox())!;
      const scale = box.width / 320,
        x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const point = await pointerFor(page, touch, x, y);
      const launch = async (dx: number, dy: number) => {
        await point("start");
        await point("move", x - dx * scale, y - dy * scale);
        await point("end");
        await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
      };
      const replay = page.getByRole("button", { name: "Noch eine Runde" });
      await launch(58, 0);
      expect(await heap()).not.toEqual(intact);
      await launch(0, -42);
      expect((await pose(page)).y).toBeLessThan(start.y - 56);
      await expect(replay).toBeHidden();
      expect(await page.evaluate(truck + ".visible")).toBe(false);
      await page.screenshot({ path: info.outputPath("parkfeld.png") });
      await launch(0, 32);
      await watchPickup(page, info.outputPath("aufgeladen.png"));
      await expect(page.getByRole("status")).toContainText("3 Schnipper");
      await expect(replay).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("status")).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath("abgeholt.png") });
      expect(await page.evaluate(truck + ".visible")).toBe(false);
      const parked = await pose(page);
      expect(parked.x).toBeGreaterThan(320);
      await dragBackdrop(page, touch, box.height / 2);
      expect(await pose(page)).toEqual(parked);
      await expect(page.locator("#strokes")).toHaveText("3");
      if (touch) await replay.tap();
      else await replay.click();
      await expect(page.locator("#strokes")).toHaveText("0");
      expect(await pose(page)).toEqual(start);
      expect(await heap()).toEqual(intact);
      expect(await sampleRoad(page, start.y, start.x + 30)).toEqual(cleanSand);
      await expect(replay).toBeHidden();
      await launch(58, 0);
      expect(await heap()).not.toEqual(intact);
      await expect(page.locator("#strokes")).toHaveText("1");
      expect(errors).toEqual([]);
    });
  });
}

for (const renderer of ["comic-webgl", "canvas"]) {
  test(
    "Der beladene Abschlepper fährt über den sichtbaren rechten Rand in " + renderer,
    async ({ page }, info) => {
      await page.setViewportSize({ width: 375, height: 667 });
      if (renderer === "canvas") {
        await page.addInitScript(`const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type,...args) {return type.includes("webgl") ? null : get.call(this,type,...args)}`);
      }
      await page.goto("/examples/restwert/?bahn=hof");
      await expect(page.locator("canvas")).toHaveAttribute("data-renderer", renderer);
      // Pause on the way out once the loaded car has crossed the old edge of the yard.
      await page.evaluate(`(() => {
      const scene = window.game.scene.getScenes(true)[0], {car,zone} = scene;
      car.setPosition(zone.paint.x, zone.paint.y);
      scene.settle();
      const freeze = () => {
        if (car.x <= 340) return;
        scene.events.off("postupdate",freeze);
        zone.pickup.pause();
      };
      scene.events.on("postupdate",freeze);
    })()`);
      await page.waitForFunction("window.game.scene.getScenes(true)[0].zone.pickup?.isPaused()");
      await page.screenshot({ path: info.outputPath("abfahrt-im-umland.png") });
      if (renderer === "comic-webgl") {
        const pixels = await page.evaluate(`(() => {
        const s=window.game.scene.getScenes(true)[0], layer=s.textures.get("comic-szene");
        const scale=s.game.canvas.width/320;
        const inset=(layer.canvas.width-s.game.canvas.width)/2;
        const row=layer.context.getImageData(inset+324*scale, Math.round((s.car.y-13)*scale), 22*scale, 25*scale);
        return row.data.filter((v,i)=>i%4===3 && v>150).length;
      })()`);
        expect(pixels).toBeGreaterThan(40);
      }
      await page.evaluate("window.game.scene.getScenes(true)[0].zone.pickup.resume(); void 0");
      await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeVisible();
      const clearance = await page.evaluate<number>(`(() => {
      const {view,zone}=window.game.scene.getScenes(true)[0];
      return zone.truck.getBounds().left - (view.x+view.width);
    })()`);
      expect(clearance).toBeGreaterThanOrEqual(0);
    },
  );
}

test("Beim Abfahren bewegt sich der Wagen auf der Ladefläche auch im Bildschirmbild", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/examples/restwert/?bahn=hof");
  await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "comic-webgl");
  const distance = await page.evaluate<number>(`(async () => {
    const s=window.game.scene.getScenes(true)[0], {car, zone}=s;
    car.setPosition(zone.paint.x,zone.paint.y);
    s.settle();
    let loaded, screenX;
    return new Promise(resolve => {
      const sample=() => {
        if (!zone.pickup || zone.pickup.progress < .7) return;
        const x=(car.x-s.view.x)*s.game.canvas.clientWidth/s.view.width;
        if (loaded===undefined) {loaded=car.x; screenX=x;}
        if (car.x-loaded < 12) return;
        s.events.off("postupdate",sample);
        resolve(x-screenX);
      };
      s.events.on("postupdate",sample);
    });
  })()`);
  expect(distance).toBeGreaterThan(12);
});
