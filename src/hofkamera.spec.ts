import { expect, test, type Page } from "./deutscher-spieltest";
import { carPointer, pointerFor, pose } from "./spieltest";
import { fullPullPixels } from "./zugpfeil";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const view = (page: Page) =>
  page.evaluate(`(() => {
    const {view} = window.game.scene.getScenes(true)[0];
    return { x: view.x, y: view.y, width: view.width, height: view.height };
  })()`) as Promise<{ x: number; y: number; width: number; height: number }>;

test("Vom Parkplatz zum Start, vom kurzen Putt zur ganzen Bahn", async ({ page }, info) => {
  await page.goto("/examples/restwert/?bahn=prallhof");
  const marker = page.locator("#parkzeiger");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  const goal = await view(page);
  expect(goal.x + goal.width).toBeGreaterThan(266);
  expect(goal.x).toBeGreaterThan(52);
  await expect(marker).toBeHidden();
  await page.screenshot({ path: info.outputPath("parkbucht.png") });
  const tee = await pose(page);
  await expect
    .poll(async () => {
      const v = await view(page);
      return tee.x - v.x;
    })
    .toBeGreaterThan(30);
  const close = await view(page);
  await expect(marker).toBeVisible();
  const car = await pose(page);
  const point = await carPointer(page, true);
  await point("start");
  await point("move", -12, 0);
  await expect.poll(async () => (await view(page)).width).toBeGreaterThan(close.width);
  expect((await view(page)).width).toBeLessThan(close.width * 1.05);
  await page.screenshot({ path: info.outputPath("putt.png") });
  await point("move", -64, 0);
  await expect.poll(async () => (await view(page)).width).toBeGreaterThan(205);
  expect((await view(page)).width).toBeLessThan(305);
  await point("move", -115, 0);
  await expect.poll(async () => (await view(page)).width).toBeGreaterThan(319);
  await expect(marker).toBeVisible();
  await page.screenshot({ path: info.outputPath("vollauszug.png") });
  expect((await pose(page)).x).toBe(car.x);
  await point("cancel");
  await expect.poll(async () => (await view(page)).width).toBeCloseTo(close.width, 1);
  await expect(page.locator("#strokes")).toHaveText("0");
  await page.getByRole("button", { name: "Spielmenü" }).click();
  await page.getByRole("button", { name: "Runde neu starten" }).click();
  await expect(marker).toBeHidden();
  await page.waitForFunction(
    "((s) => s?.view?.height && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  await point("start");
  await point("move", -66, 0);
  await point("end");
  await expect(page.locator("#strokes")).toHaveText("1");
  await expect
    .poll(async () => Math.hypot((await pose(page)).x - car.x, (await pose(page)).y - car.y))
    .toBeGreaterThan(10);
});

test("Zwei Finger verschieben die Karte und der nächste Schnipper holt den Wagen weich zurück", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("carambolide:pull-anywhere", "1"));
  await page.goto("/examples/restwert/?bahn=prallhof");
  await page.waitForFunction(
    "((s) => s?.view?.height && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  const home = await view(page);
  const cdp = await page.context().newCDPSession(page);
  const points = [
    { x: 294, y: 450, id: 1 },
    { x: 322, y: 490, id: 2 },
  ];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points.slice(0, 1) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points });
  for (const p of points) {
    p.x -= 218;
    p.y -= 70;
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const far = await view(page);
  expect(far.x).toBeGreaterThan(home.x + 55);
  expect(far.y).toBeGreaterThan(home.y + 15);
  await expect(page.locator("#strokes")).toHaveText("0");
  const flick = await pointerFor(page, true, 211, 340);
  await flick("start");
  await flick("move", 199, 340);
  expect((await view(page)).x).toBeGreaterThan(home.x + 6);
  // A gentle pull stays gentle: the view comes back until the car has room for a full pull, not to the wide shot.
  const room = fullPullPixels(390, 844) + 10;
  const carLeft = () =>
    page.evaluate<number>("((s) => s.view.screenOf(s.car).x)(window.game.scene.getScenes(true)[0])");
  expect(await carLeft()).toBeLessThan(room - 30);
  await expect.poll(carLeft).toBeGreaterThan(room - 1);
  expect((await view(page)).x).toBeLessThan(far.x - 30);
  await flick("end");
  await expect(page.locator("#strokes")).toHaveText("1");
});

test("Auf dem Desktop erkunden Rechtsziehen, Umschalt-Linksziehen und Mausrad denselben Hof", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  const home = await view(page);
  await page.mouse.move(450, 290);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(550, 210);
  await page.mouse.up({ button: "right" });
  const far = await view(page);
  expect(far.x).toBeLessThan(home.x - 20);
  expect(far.y).toBeGreaterThan(home.y + 15);
  await page.keyboard.down("Shift");
  await page.mouse.down();
  await page.mouse.move(490, 210);
  await page.mouse.up();
  await page.keyboard.up("Shift");
  expect((await view(page)).x).toBeGreaterThan(far.x + 15);
  const before = await view(page);
  await page.mouse.wheel(0, -180);
  await expect.poll(async () => (await view(page)).width).toBeLessThan(before.width * 0.75);
  const zoomed = await view(page);
  expect(zoomed.x + (zoomed.width * 490) / 960).toBeCloseTo(before.x + (before.width * 490) / 960);
  expect(zoomed.y + (zoomed.height * 210) / 600).toBeCloseTo(before.y + (before.height * 210) / 600);
  await page.mouse.wheel(0, 180);
  await expect.poll(async () => (await view(page)).width).toBeCloseTo(before.width);
  await expect(page.locator("#strokes")).toHaveText("0");
});

test("Eine Pinch-Geste zoomt und schiebt denselben Kartenpunkt ohne Schnipper", async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem("carambolide:pull-anywhere", "1"));
  await page.goto("/examples/restwert/?bahn=prallhof");
  await page.waitForFunction(
    "((s) => s?.view?.height && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  const cdp = await page.context().newCDPSession(page);
  const pair = (x: number, y: number, span: number) => [
    { x: x - span / 2, y, id: 1 },
    { x: x + span / 2, y, id: 2 },
  ];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pair(160, 410, 80) });
  const home = await view(page);
  const anchor = { x: home.x + (home.width * 160) / 390, y: home.y + (home.height * 410) / 844 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pair(190, 425, 160) });
  let current = await view(page);
  expect(current.width).toBeCloseTo(home.width / 2);
  expect(current.x + (current.width * 190) / 390).toBeCloseTo(anchor.x);
  expect(current.y + (current.height * 425) / 844).toBeCloseTo(anchor.y);
  await page.screenshot({ path: info.outputPath("nahansicht.png") });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pair(165, 400, 40) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  current = await view(page);
  expect(current.width).toBeCloseTo(home.width * 2);
  expect(current.x + (current.width * 165) / 390).toBeCloseTo(anchor.x);
  await page.screenshot({ path: info.outputPath("uebersicht.png") });
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
  await expect(page.locator("#strokes")).toHaveText("0");
  const flick = await pointerFor(page, true, 211, 340);
  await flick("start");
  await flick("move", 205, 340);
  await expect.poll(async () => (await view(page)).width).toBeGreaterThan(home.width * 1.9);
  await flick("end");
  await expect(page.locator("#strokes")).toHaveText("1");
});

test("Ziehen über die Bahntafel markiert keinen Text und die Bahn bleibt anwählbar", async ({ page }) => {
  await page.goto("/examples/restwert/");
  const title = page.locator("#clubtitel");
  await expect(title).toBeVisible();
  const box = (await title.boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
  await page.locator("#abschlag").tap();
  await expect(page.locator("#clubhaus")).toBeHidden();
  await expect(page.getByRole("button", { name: "Spielmenü" })).toBeVisible();
});
