import { expect, test, type Page } from "./deutscher-spieltest";
import { spieleAnfahrt } from "./hofprobe";
import { carPointer, collectErrors, pose, pullForRange, touchShot } from "./spieltest";
import { anlauf } from "./anfahrten";
import courses from "./bahnen.json" with { type: "json" };
import { courseScore } from "./kombo";

const finishes: Record<keyof typeof courses, number[][]> = {
  hof: [[252, -40]],
  prallhof: [
    [153, 34],
    [266, -10],
  ],
  verladeplatz: [
    [255, 0],
    [255, 0],
  ],
  staubtrichter: [
    [160, 42],
    [265, -3],
  ],
  kippwerk: [
    [116, -24],
    [265, 0],
  ],
  palmenlager: [
    [158, 42],
    [262, -27],
  ],
  seilfaehre: [
    [122, 54],
    [202, 54],
    [267, 24],
  ],
  wurzelbogen: [
    [174, 1],
    [267, -9],
  ],
  stauholz: [
    [109, -21],
    [268, -3],
  ],
  kronenwinde: [
    [108, -22],
    [266, 5],
  ],
  raeumhof: [
    [155, -45],
    [257, 25],
  ],
  schlepperkaje: [
    [150, -30],
    [260, 12],
  ],
  schollenpost: [
    [154, 52],
    [260, 0],
  ],
  pressruecken: [
    [100, 0],
    [258, 0],
  ],
  eisbrecher: [
    [106, -23],
    [260, 0],
  ],
  hinterhof: [
    [157, -34],
    [267, 10],
  ],
  lieferfenster: [
    [118, 44],
    [262, 0],
  ],
  // Wanted: from the middle of the straight a strong flick past the police into the yard, then the yard's two.
  wagenschuppen: [
    [70, 13],
    [158, -42],
    [264, 24],
  ],
  flachwagen: [
    [98, 0],
    [262, 0],
  ],
  hochbahn: [
    [106, -16],
    [262, 0],
  ],
};
async function countBanks(page: Page) {
  // Observe the actual impact callback without changing the car or the collision response.
  await page.evaluate(`(() => {
    const s = window.game.scene.getScenes(true)[0], impact = s.wear.impact.bind(s.wear);
    let count = 0;
    s.game.canvas.dataset.banks = "0";
    s.wear.impact = (speed) => {
      s.game.canvas.dataset.banks = String(++count);
      impact(speed);
    };
  })()`);
  return async () => Number(await page.locator("canvas").getAttribute("data-banks"));
}

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
for (const [id, finish] of Object.entries(finishes)) {
  test("Vom langen Abschlag bis zur Abholung: " + id, async ({ page }, info) => {
    test.setTimeout(70000);
    const errors = collectErrors(page);
    await page.goto("/examples/restwert/?bahn=" + id);
    await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
    await page.screenshot({ path: info.outputPath("abschlag.png") });
    const banks = await countBanks(page);
    const approach = await spieleAnfahrt(page, true);
    // A sprint has no corner; switchbacks and the long meander bank twice in each of their two long flicks.
    const sprint = { kippwerk: 0, pressruecken: 0, wagenschuppen: 0 } as Record<string, number>;
    // Dust Bowl takes its second switchback as a banked turn instead of a bank.
    // Root Arch's line runs up the straight cut and needs no bank; Flatcar's maze line stops at each turn and banks
    // once.
    const kehren = {
      staubtrichter: 3,
      eisbrecher: 4,
      lieferfenster: 4,
      wurzelbogen: 0,
      flachwagen: 1,
    } as Record<string, number>;
    expect(await banks()).toBeGreaterThanOrEqual(sprint[id] ?? kehren[id] ?? 2);
    const flick = await touchShot(page);
    const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height*0.6");
    for (const [x, y] of finish) {
      if (id === "lieferfenster" && x > 140) {
        const crossY = baseline + 33;
        // The vans drive towards larger y: leave as one has just passed, with the next still 50 away.
        await page.waitForFunction(
          `((s) => s.city.vanYs.every((vy) => vy - ${crossY} > 36 || ${crossY} - vy > 50))(window.game.scene.getScenes(true)[0])`,
        );
      }
      if (id === "flachwagen" && x > 140) {
        await page.waitForFunction(
          "((s) => !s.city.boxcarAt(s.ground.height * 0.6) && s.city.flatYs.some((y) => Math.abs(y - s.ground.height * 0.6) < 14))(window.game.scene.getScenes(true)[0])",
        );
      }
      await flick(x, baseline + y);
      await page.waitForFunction(
        "((s)=> !(s.jump.latch.moving || s.pit.moving || s.wood.moving || s.ship.moving || s.city.moving))(window.game.scene.getScenes(true)[0])",
      );
    }
    // After the twentieth course the credits roll instead of the result card.
    await expect(
      id === "hochbahn" ? page.locator("#abspann") : page.getByRole("button", { name: "Noch eine Runde" }),
    ).toBeVisible();
    // The authored line earns every star; kurs-messen sets the thresholds from the combo points it reports.
    const course = courses[id as keyof typeof courses];
    const combos = await page.evaluate<number>("window.game.scene.getScenes(true)[0].fx.combo.total");
    info.annotations.push({ type: "kombo", description: `${id} ${combos}` });
    await expect(page.locator("#stern-gold")).not.toHaveClass(/offen/);
    // The same combos in twice the flicks, each extra flick with a fresh bank, stay below the top star.
    expect(courseScore(combos + 50 * course.par, 2 * course.par, course.par)).toBeLessThan(course.sterne[1]);
    await expect(page.locator("#wagenzeiger")).toBeHidden();
    await expect(page.locator("#rundenzahl")).toHaveText(String(approach + finish.length));
    expect(approach + finish.length).toBeLessThanOrEqual(courses[id as keyof typeof courses].par);
    expect(errors).toEqual([]);
  });
}

// Aiming two degrees wide and pulling two percentage points short or long is a real touch variation.
for (const offset of [-1, 1]) {
  test(
    "Prallhof: Auch neben dem Idealwinkel trägt der Drive durch zwei Kehren (" + offset + ")",
    async ({ page }) => {
      await page.goto("/examples/restwert/?bahn=prallhof");
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
      const height = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height");
      const [tee, bend, , exit] = anlauf("prallhof", height).punkte;
      const banks = await countBanks(page);
      const pull = ((pullForRange(497.8) + offset * 0.02 * 87) * 375) / 320;
      const theta = Math.atan2(bend.y - tee.y, bend.x - tee.x) + (offset * 2 * Math.PI) / 180;
      const p = await carPointer(page, true);
      await p("start");
      await p("move", -pull * Math.cos(theta), -pull * Math.sin(theta));
      await p("end");
      await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
      const end = await pose(page);
      expect(await banks()).toBeGreaterThanOrEqual(2);
      expect(Math.hypot(end.x - exit.x, end.y - exit.y)).toBeLessThan(33);
      const frei = await page.locator("#shot-note", { hasText: "KAPUTT!" }).count();
      await expect(page.locator("#strokes")).toHaveText(String(1 - frei));
    },
  );
}
