import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carScreen, collectErrors, pointerFor, pose, touchShot } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

test("Weltatlas wechselt per Pfeile, Wischgeste und Tastatur ohne Dropdown", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/");
  await page.getByRole("button", { name: "Welten", exact: true }).tap();
  const atlas = page.locator("#weltatlas");
  await expect(atlas.getByRole("combobox")).toHaveCount(0);
  await expect(atlas.locator(".welt-titel")).toHaveText("Wüste");
  await expect(atlas.locator(".welt-links")).toBeHidden();
  await expect(atlas.locator(".welt-rechts")).toContainText("Dschungel");

  await atlas.locator(".welt-rechts").tap();
  await expect(atlas.locator(".welt-titel")).toHaveText("Dschungel");
  await expect(atlas.locator(".welt-links")).toContainText("Wüste");
  await expect(atlas.locator(".welt-rechts")).toContainText("Eis");

  const cdp = await page.context().newCDPSession(page);
  const frame = (await atlas.locator(".kartenfenster").boundingBox())!;
  const sy = frame.y + frame.height / 2;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: frame.x + frame.width * 0.8, y: sy }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: frame.x + frame.width * 0.2, y: sy }],
  });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(atlas.locator(".welt-titel")).toHaveText("Eis");

  await page.keyboard.press("ArrowRight");
  await expect(atlas.locator(".welt-titel")).toHaveText("Stadt");
  await expect(atlas.locator(".welt-rechts")).toBeHidden();
  await expect(atlas.locator(".welt-links")).toContainText("Eis");
  expect(errors).toEqual([]);
});

test("Am Wagen ziehen schnippt, abseits verschiebt die Karte, Option im Menü schaltet um", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  const getView = () =>
    page.evaluate(
      `(() => { const { view } = window.game.scene.getScenes(true)[0]; return { x: view.x, y: view.y }; })()`,
    ) as Promise<{ x: number; y: number }>;

  const car = await carScreen(page);
  const farX = car.x > 180 ? 40 : 320;
  const farY = car.y > 330 ? 130 : 540;
  const beforePan = await getView();
  const pan = await pointerFor(page, true, farX, farY);
  await pan("start");
  await pan("move", farX - 60, farY - 50);
  await pan("end");
  const afterPan = await getView();
  expect(Math.hypot(afterPan.x - beforePan.x, afterPan.y - beforePan.y)).toBeGreaterThan(10);
  await expect(page.locator("#strokes")).toHaveText("0");

  // Pull near the car (slightly offset within the generous grab zone) launches a shot.
  const carNow = await carScreen(page);
  const startPose = await pose(page);
  const grab = await pointerFor(page, true, carNow.x + 24, carNow.y - 16);
  await grab("start");
  await grab("move", carNow.x - 24, carNow.y - 16);
  await grab("end");
  await expect(page.locator("#strokes")).toHaveText("1");
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  expect((await pose(page)).x).toBeGreaterThan(startPose.x + 15);

  // Enable opt-in "Pull anywhere" toggle in the game menu and verify persistence across reload.
  await page.locator("#spielmenue summary").tap();
  const toggle = page.locator("#zugmodus");
  await expect(toggle).toHaveText("Überall ziehen: Aus");
  await toggle.tap();
  await expect(toggle).toHaveText("Überall ziehen: An");
  await page.reload();
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  await page.locator("#spielmenue summary").tap();
  await expect(page.locator("#zugmodus")).toHaveText("Überall ziehen: An");
  await page.keyboard.press("Escape");

  const carAfter = await carScreen(page);
  const anywhereX = carAfter.x > 180 ? 50 : 310;
  const anywhereY = carAfter.y > 330 ? 150 : 520;
  const pull = await pointerFor(page, true, anywhereX, anywhereY);
  await pull("start");
  await pull("move", anywhereX - 45, anywhereY);
  await pull("end");
  await expect(page.locator("#strokes")).toHaveText("1");
  expect(errors).toEqual([]);
});

test("Level schalten sich erst nach Abschluss der vorherigen Bahn frei", async ({ page }) => {
  await page.goto("/examples/restwert/");
  const board = page.locator("#clubhaus");
  await expect(board.locator("#abschlag")).toBeEnabled();
  await board.locator('[data-course="prallhof"]').tap();
  await expect(board.locator("#abschlag")).toBeDisabled();
  await expect(board.locator("#abschlag")).toHaveText("Gesperrt");
  await expect(board.locator(".rekord")).toHaveText("Gesperrt · erst Übungshof");

  await page.locator("#atlas-oeffnen").tap();
  const atlas = page.locator("#weltatlas");
  await atlas.getByRole("button", { name: "Prallhof", exact: true }).tap();
  await expect(atlas.locator(".atlas-start")).toBeDisabled();
  await expect(atlas.locator(".atlas-start")).toHaveText("Erst Übungshof abschließen");

  await atlas.getByRole("button", { name: "Übungshof", exact: true }).tap();
  await expect(atlas.locator(".atlas-start")).toBeEnabled();
  await atlas.locator(".atlas-start").tap();
  await imZielhof(page);
  const tee = await pose(page);
  await (
    await touchShot(page)
  )(252, tee.y - 40);
  await expect(page.locator("#ergebnis")).toBeVisible();
  await page.locator("#club-ergebnis").tap();
  await atlas.getByRole("button", { name: "Prallhof", exact: true }).tap();
  await expect(atlas.locator(".atlas-start")).toBeEnabled();
  await atlas.getByRole("button", { name: "Verladeplatz", exact: true }).tap();
  await expect(atlas.locator(".atlas-start")).toBeDisabled();
});

test("Nach der letzten Bahn erscheint das Finale und führt ins Menü statt im Kreis", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hochbahn");
  await imZielhof(page);
  const start = await pose(page);
  const flick = await touchShot(page);
  await flick(106, start.y - 16);
  await expect(page.locator("#shot-note")).toContainText("Rampe unten");
  await flick(262, start.y);
  // The credits roll instead of the result card; their board leads back to the worlds.
  const credits = page.locator("#abspann");
  await expect(credits).toBeVisible();
  await credits.getByRole("button", { name: "Überspringen" }).tap();
  await expect(credits.locator(".abspann-tafel")).toContainText("Alle Bahnen geschafft!");
  await credits.getByRole("button", { name: "Zurück zu den Welten" }).tap();
  await expect(page.locator("#weltatlas")).toBeVisible();
  await expect(page.locator("#weltatlas .welt-titel")).toHaveText("Stadt");
  await expect(page.locator("#weltatlas h3")).toHaveText("Unter der Hochbahn");
  expect(errors).toEqual([]);
});

test("Beim Ziehen bleibt der Wagen als Zoom-Fokuspunkt fix, manueller Rauszoom bleibt erhalten und Vollauszug gelingt auch am Rand", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=prallhof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  const getView = () =>
    page.evaluate(
      `(() => { const { view } = window.game.scene.getScenes(true)[0]; return { x: view.x, y: view.y, width: view.width, power: view.power }; })()`,
    ) as Promise<{ x: number; y: number; width: number; power: number }>;

  // 1. Pulling from standard view zooms out while keeping the car's screen pixel position pinned.
  const baseView = await getView();
  const pinStart = await carScreen(page);
  const pull = await pointerFor(page, true, pinStart.x, pinStart.y);
  await pull("start");
  await pull("move", pinStart.x - 50, pinStart.y);
  await expect.poll(async () => (await getView()).width).toBeGreaterThan(baseView.width + 20);
  const midPin = await carScreen(page);
  expect(Math.hypot(midPin.x - pinStart.x, midPin.y - pinStart.y)).toBeLessThan(1.5);
  await pull("move", pinStart.x - 108, pinStart.y);
  await expect.poll(async () => (await getView()).width).toBeGreaterThan(310);
  const fullPin = await carScreen(page);
  expect(Math.hypot(fullPin.x - pinStart.x, fullPin.y - pinStart.y)).toBeLessThan(1.5);
  expect((await getView()).power).toBeCloseTo(1, 2);
  await pull("cancel");

  // 2. Manual zoom-out via wheel stays preserved on gentle pull and only zooms further out on strong pull.
  const carCenter = await carScreen(page);
  await page.mouse.move(carCenter.x, carCenter.y);
  await page.mouse.wheel(0, 260);
  await expect.poll(async () => (await getView()).width).toBeGreaterThan(baseView.width * 1.25);
  const zoomedW = (await getView()).width;
  const carZoomed = await carScreen(page);
  const gentle = await pointerFor(page, true, carZoomed.x, carZoomed.y);
  await gentle("start");
  await gentle("move", carZoomed.x - 18, carZoomed.y);
  await page.waitForTimeout(150);
  expect((await getView()).width).toBeGreaterThanOrEqual(zoomedW - 1);
  await gentle("move", carZoomed.x - 108, carZoomed.y);
  await expect.poll(async () => (await getView()).width).toBeGreaterThan(Math.max(zoomedW, 310));
  await gentle("cancel");
  await expect.poll(async () => (await getView()).width).toBeCloseTo(zoomedW, 0);

  // 3. Even after panning the car close to the left screen edge, dragging left still reaches 100% power.
  const carBeforeEdge = await carScreen(page);
  const panStart = { x: 320, y: 120 };
  const pan = await pointerFor(page, true, panStart.x, panStart.y);
  await pan("start");
  await pan("move", panStart.x - (carBeforeEdge.x - 42), panStart.y);
  await pan("end");
  const edgeCar = await carScreen(page);
  expect(edgeCar.x).toBeLessThan(70);
  const edgePull = await pointerFor(page, true, edgeCar.x, edgeCar.y);
  await edgePull("start");
  await edgePull("move", 4, edgeCar.y);
  await expect.poll(async () => (await getView()).power).toBeGreaterThan(0.95);
  await edgePull("cancel");
  expect(errors).toEqual([]);
});

test.describe("auf dem kleinsten Handy", () => {
  test.use({ viewport: { width: 320, height: 568 } });
  // A neighbour's name had shortened to one letter and dots, and the world's "15" stood alone on a line (blind
  // review, 6 December 2026).
  test("Im Atlas ist kein Weltname abgeschnitten und die Sternzahl bleibt zusammen", async ({ page }) => {
    await page.goto("/examples/restwert/");
    await page.getByRole("button", { name: "Welten", exact: true }).tap();
    const atlas = page.locator("#weltatlas");
    await atlas.locator(".welt-rechts").tap();
    await expect(atlas.locator(".welt-links")).toContainText("Wüste");
    for (const pfeil of [".welt-links", ".welt-rechts"]) {
      const { breit, voll, knopf } = await atlas.locator(pfeil).evaluate((b) => {
        const name = b.querySelector("span")!;
        return { breit: name.clientWidth, voll: name.scrollWidth, knopf: b.getBoundingClientRect().width };
      });
      // Either the whole name shows, or only the arrow does.
      expect(breit <= 1 || voll <= breit).toBe(true);
      expect(knopf).toBeGreaterThanOrEqual(44);
    }
    expect(await atlas.locator(".weltort").textContent()).toMatch(/★\u00a0\d+\u00a0\/\u00a015$/);
  });
  for (const sprache of ["de", "en"])
    test(`Eine gewählte gesperrte Bahn bleibt lesbar und die Tafel verdeckt keinen Halt (${sprache})`, async ({
      page,
    }) => {
      await page.addInitScript((l) => localStorage.setItem("carambolet:language", l), sprache);
      await page.goto("/examples/restwert/");
      const board = page.locator("#clubhaus");
      await expect(board.locator("#abschlag")).toBeEnabled();
      const lage = () =>
        board.evaluate((b) => {
          const hell = (farbe: string) => {
            const [r, g, bl] = farbe
              .match(/[\d.]+/g)!
              .slice(0, 3)
              .map((v) =>
                Number(v) / 255 <= 0.03928 ? Number(v) / 3294.6 : ((Number(v) / 255 + 0.055) / 1.055) ** 2.4,
              );
            return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
          };
          const schild = getComputedStyle(b.querySelector('[data-course="prallhof"] span')!),
            [dunkel, licht] = [hell(schild.color), hell(schild.backgroundColor)].sort((x, y) => x - y);
          return {
            kontrast: (licht + 0.05) / (dunkel + 0.05),
            tafel: b.querySelector("#bahninfo")!.getBoundingClientRect().top,
            ersterHalt: b.querySelector('[data-course="hof"] span')!.getBoundingClientRect().bottom,
          };
        });
      await expect.poll(async () => (await lage()).tafel).toBeGreaterThan(0);
      const offen = await lage();
      await board.locator('[data-course="prallhof"]').tap();
      await expect(board.locator("#abschlag")).toBeDisabled();
      const gesperrt = await lage();
      expect(gesperrt.kontrast).toBeGreaterThanOrEqual(4.5);
      expect(gesperrt.tafel).toBe(offen.tafel);
      expect(gesperrt.ersterHalt).toBeLessThanOrEqual(gesperrt.tafel);
    });
});
