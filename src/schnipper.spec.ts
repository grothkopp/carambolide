import { expect, test, type Page } from "@playwright/test";

type Pose = { x: number; y: number; angle: number; aiming: boolean };

async function pose(page: Page): Promise<Pose> {
  return page.evaluate(`(() => {
    const scene = window.game.scene.getScenes(true)[0];
    const car = scene.children.getByName("wagen");
    return { x: car.x, y: car.y, angle: car.rotation, aiming: scene.children.getByName("zugpfeil").visible };
  })()`);
}

async function pointerFor(page: Page, touch: boolean, x: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  return async function point(type: "start" | "move" | "end" | "cancel", px = x, py = y) {
    if (touch) {
      const types = {
        start: "touchStart",
        move: "touchMove",
        end: "touchEnd",
        cancel: "touchCancel",
      } as const;
      await cdp.send("Input.dispatchTouchEvent", {
        type: types[type],
        touchPoints: type === "end" || type === "cancel" ? [] : [{ x: px, y: py }],
      });
    } else if (type === "end") await page.mouse.up();
    else {
      await page.mouse.move(px, py);
      if (type === "start") await page.mouse.down();
    }
  };
}

for (const touch of [false, true]) {
  test(`Schnipper mit ${touch ? "Finger" : "Maus"}: zielen, ausrollen und erneut starten`, async ({
    browser,
  }, info) => {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto("/examples/restwert/");
    await page.waitForFunction(
      "window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')",
      undefined,
      { timeout: 4000 },
    );
    const box = (await page.locator("canvas").boundingBox())!;
    const scale = box.width / 320;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const point = await pointerFor(page, touch, x, y);
    const start = await pose(page);
    await point("start");
    await point("end");
    expect(await pose(page)).toEqual(start);
    if (touch) {
      await point("start");
      await point("move", x - 15 * scale, y);
      await point("cancel");
      expect(await pose(page)).toEqual(start);
    }
    await point("start");
    await point("move", x - 25 * scale, y + 25 * scale);
    const aim = await pose(page);
    expect(aim.aiming).toBe(true);
    expect(aim.angle).toBeCloseTo(-Math.PI / 4, 1);
    expect(aim.x).toBe(start.x);
    await page.screenshot({ path: info.outputPath("zielen.png") });
    await point("end");
    await expect.poll(async () => (await pose(page)).x).toBeGreaterThan(start.x + 8);
    await page.waitForTimeout(1400);
    const stop = await pose(page);
    expect(stop.aiming).toBe(false);
    expect(Math.abs(stop.x - start.x + (stop.y - start.y))).toBeLessThan(2);
    await page.waitForTimeout(150);
    expect(await pose(page)).toEqual(stop);
    await point("start");
    await point("move", x + 22 * scale, y);
    await point("end");
    await expect.poll(async () => (await pose(page)).x).toBeLessThan(stop.x - 3);
    expect(errors).toEqual([]);
    await page.close();
  });
}
