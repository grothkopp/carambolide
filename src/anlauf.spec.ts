import { expect, test } from "./deutscher-spieltest";
import { spieleAnfahrt } from "./hofprobe";
import { collectErrors, pointerFor, pose, touchShot } from "./spieltest";
import courses from "./bahnen.json" with { type: "json" };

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
};
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
for (const [id, finish] of Object.entries(finishes)) {
  test("Vom langen Abschlag bis zur Abholung: " + id, async ({ page }, info) => {
    test.setTimeout(70000);
    const errors = collectErrors(page);
    await page.goto("/examples/restwert/?bahn=" + id);
    await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
    await page.screenshot({ path: info.outputPath("abschlag.png") });
    const approach = await spieleAnfahrt(page, true);
    const flick = await touchShot(page);
    const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height*0.6");
    for (const [x, y] of finish) {
      await flick(x, baseline + y);
      await page.waitForFunction(
        "((s)=> !(s.jump.latch.moving || s.pit.moving || s.wood.moving || s.ship.moving))(window.game.scene.getScenes(true)[0])",
      );
    }
    await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeVisible();
    await expect(page.locator("#rundenzahl")).toHaveText(String(approach + finish.length));
    expect(approach + finish.length).toBeLessThanOrEqual(courses[id as keyof typeof courses].par);
    expect(errors).toEqual([]);
  });
}

test("Ein einziger Prallhof-Schnipper nutzt mehrere Banden der Spitzkehre", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=prallhof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const tee = await pose(page);
  // Observe actual contact notifications while sending one normal pointer gesture.
  await page.evaluate(`(() => {
    const s=window.game.scene.getScenes(true)[0], impact=s.wear.impact.bind(s.wear);
    s.game.canvas.dataset.treffer="0";
    s.wear.impact=(speed)=>{s.game.canvas.dataset.treffer=String(Number(s.game.canvas.dataset.treffer)+1);impact(speed)};
  })()`);
  const power = ((3 + 87 * Math.sqrt(320 / 360)) * 375) / 320;
  const angle = (304 * Math.PI) / 180;
  const p = await pointerFor(page, true, 185, 334);
  await p("start");
  await p("move", 185 - power * Math.cos(angle), 334 - power * Math.sin(angle));
  await p("end");
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  const end = await pose(page);
  expect(Number(await page.locator("canvas").getAttribute("data-treffer"))).toBeGreaterThanOrEqual(2);
  expect(Math.hypot(end.x - tee.x, end.y - tee.y)).toBeGreaterThan(170);
  await expect(page.locator("#strokes")).toHaveText("1");
});
