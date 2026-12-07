import { expect, test } from "./deutscher-spieltest";
import courses from "./bahnen.json" with { type: "json" };
import { imZielhof } from "./hofprobe";
import { carPointer, collectErrors, pose, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

test("Lieferfenster: Lieferwagen stoppt den Schuss, die Lücke trägt bis zur Abholung", async ({
  page,
}, info) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=lieferfenster");
  await imZielhof(page);
  const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height * 0.6");
  const flick = await touchShot(page);
  // Wait for a van approaching the centerline so a straight shot intercepts it.
  await page.waitForFunction(
    "((s) => s.city.vanYs.some((y) => y > s.ground.height * 0.6 - 30 && y < s.ground.height * 0.6 - 4))(window.game.scene.getScenes(true)[0])",
  );
  await flick(262, baseline);
  await expect(page.locator("#shot-note")).toContainText("Lieferwagen getroffen");
  await page.screenshot({ path: info.outputPath("lieferfenster.png") });
  // Now time the gap and park cleanly.
  await page.waitForFunction(
    "((s) => s.city.vanYs.every((y) => Math.abs(y - s.ground.height * 0.6) > 38))(window.game.scene.getScenes(true)[0])",
  );
  await flick(262, baseline);
  await expect(page.locator("#ergebnis")).toBeVisible();
  await expect(page.locator(".ergebnisbild")).toHaveAttribute("data-biome", "stadt");
  expect(errors).toEqual([]);
});

test("Flachwagen: Hoher Güterwagen blockiert, Flachwagen lässt sich überspringen", async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=flachwagen");
  await imZielhof(page);
  const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height * 0.6");
  const flick = await touchShot(page);
  await flick(98, baseline);
  await page.screenshot({ path: info.outputPath("flachwagen.png") });
  // Wait for a flatcar aligned with the ramp and jump cleanly over the rails to P.
  await page.waitForFunction(
    "((s) => !s.city.boxcarAt(s.ground.height * 0.6) && s.city.flatYs.some((y) => Math.abs(y - s.ground.height * 0.6) < 12))(window.game.scene.getScenes(true)[0])",
  );
  await flick(262, baseline);
  await expect(page.locator("#ergebnis")).toBeVisible();
  await expect(page.locator("#auftrag")).toHaveText("X geräumt.");
  expect(errors).toEqual([]);
});

test("Flachwagen: Neben der Rampe führt kein Weg über das Gleis", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=flachwagen");
  await imZielhof(page);
  const row = (await page.evaluate<number>(`${yard}.ground.height * 0.6`)) + 45;
  const flick = await touchShot(page);
  await flick(120, row);
  expect((await pose(page)).x).toBeCloseTo(120, 0);
  for (const x of [205, 157]) {
    await flick(x, row);
    await expect(page.locator("#shot-note")).toContainText(/Hoher Güterwagen|Im Gleisbett/);
    expect((await pose(page)).x).toBeCloseTo(120, 0);
  }
});

test("Lieferfenster: Wer auf der Spur hält, wird ohne Extraschnipper zurückgehupt", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=lieferfenster");
  await imZielhof(page);
  const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
  const flick = await touchShot(page);
  await flick(115, baseline);
  // A van has just passed the crossing, the next one is a good second away.
  const gap = () => page.evaluate(`{ ${yard}.city.elapsed = 560; }`);
  await gap();
  await flick(154, baseline);
  expect((await pose(page)).x).toBeCloseTo(154, 0);
  const strokes = await page.locator("#strokes").textContent();
  await expect(page.locator("#shot-note")).toContainText("Lieferwagen getroffen");
  expect((await pose(page)).x).toBeCloseTo(115, 0);
  await expect(page.locator("#strokes")).toHaveText(strokes!);
  // A nudge from inside the lane leaves no lie there to be sent back to.
  await gap();
  await flick(148, baseline);
  await gap();
  await flick(158, baseline);
  expect((await pose(page)).x).toBeCloseTo(158, 0);
  await expect(page.locator("#shot-note")).toContainText("Lieferwagen getroffen");
  expect((await pose(page)).x).toBeCloseTo(115, 0);
});

test("Unter der Hochbahn: Baugrube fängt den Wagen, X senkt die Rampe zum P", async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hochbahn");
  await imZielhof(page);
  const baseline = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height * 0.6");
  const flick = await touchShot(page);
  await flick(200, baseline);
  await expect(page.locator("#shot-note")).toContainText("In der Baugrube");
  await flick(106, baseline - 16);
  await page.waitForFunction("((s) => !s.city.moving)(window.game.scene.getScenes(true)[0])");
  await expect(page.locator("#shot-note")).toContainText("Rampe unten");
  await page.screenshot({ path: info.outputPath("hochbahn-bruecke.png") });
  await flick(262, baseline);
  // The twentieth course ends in the credits instead of the result card.
  await expect(page.locator("#abspann")).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [id, x, dy, note] of [
  ["hochbahn", 165, -24, "In der Baugrube · neuer Anlauf"],
  ["kronenwinde", 175, -30, "Im Wasser · neuer Anlauf"],
] as const)
  test(`Neben der gesenkten Brücke schickt ${id} niemanden mehr zum X`, async ({ page }) => {
    await page.goto("/examples/restwert/?bahn=" + id);
    await imZielhof(page);
    const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
    const flick = await touchShot(page);
    const [tx, ty] = courses[id].target;
    await flick(tx, baseline + ty);
    await expect(page.locator("#shot-note")).toContainText(/(Rampe|Brücke) unten/);
    await flick(x, baseline + dy);
    await expect(page.locator("#shot-note")).toHaveText(note);
  });

test("Ziellinie erscheint beim Zielen, Clubrunde überlebt Neuladen", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/");
  await page.locator("#clubrunde-start").tap();
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  await expect(page.locator("#clubrunde-stand")).toContainText("1/3");
  await page.reload();
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height > 0");
  await expect(page.locator("#clubrunde-stand")).toContainText("1/3");
  const p = await carPointer(page, true);
  await p("start");
  await p("move", -45, 0);
  const sightVisible = await page.evaluate<boolean>(
    "window.game.scene.getScenes(true)[0].children.getByName('ziellinie').visible",
  );
  expect(sightVisible).toBe(true);
  await p("cancel");
  const after = await pose(page);
  expect(after.aiming).toBe(false);
  expect(errors).toEqual([]);
});

// A flatcar comes only now and then, after two to five boxcars, not every other wagon (Stefan, 7 December 2026: so
// the jump wants a look up the line first).
test("Flachwagen: Flache Wagen kommen unregelmäßig zwischen mehreren hohen", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=flachwagen");
  await imZielhof(page);
  const hohe = await page.evaluate<number[]>(`(() => {
    const c = ${yard}.city, wagen = [...c.boxYs.map((y) => [y, 1]), ...c.flatYs.map((y) => [y, 0])].sort((a, b) => a[0] - b[0]);
    const zahlen = [];
    let n = 0;
    for (const [, hoch] of wagen) if (hoch) n++; else { zahlen.push(n); n = 0; }
    return zahlen.slice(1);
  })()`);
  expect(hohe.length).toBeGreaterThan(3);
  expect(Math.min(...hohe)).toBeGreaterThanOrEqual(2);
  expect(new Set(hohe).size).toBeGreaterThan(1);
});

// The vans come in a few close behind one another, then a gap of its own length (Stefan, 7 December 2026).
test("Lieferfenster: Lieferwagen fahren in Pulks mit unterschiedlich langen Lücken", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=lieferfenster");
  await imZielhof(page);
  const abstaende = await page.evaluate<number[]>(`(() => {
    const ys = [...${yard}.city.vanYs].sort((a, b) => a - b);
    return ys.slice(1).map((y, i) => Math.round(y - ys[i]));
  })()`);
  const pulk = abstaende.filter((d) => d < 60),
    luecken = abstaende.filter((d) => d >= 60);
  expect(pulk.length).toBeGreaterThan(3);
  expect(new Set(luecken).size).toBeGreaterThan(3);
});

// Round after round, no van or wagon jumps on the screen: the line wraps only far off the course.
for (const bahn of ["lieferfenster", "flachwagen"])
  test(`${bahn}: Verkehr läuft ohne Sprung durch den Umlauf`, async ({ page }) => {
    await page.goto(`/examples/restwert/?bahn=${bahn}`);
    await imZielhof(page);
    const sprung = await page.evaluate<number>(`(() => {
      const s = ${yard}, c = s.city, lage = () => [...c.vanYs, ...c.boxYs, ...c.flatYs];
      const sichtbar = (y) => y > -400 && y < s.ground.height + 400;
      c.elapsed = 0;
      c.tick(0);
      let vorher = lage(), groesster = 0;
      for (let n = 0; n < 2000; n++) {
        c.tick(40);
        const jetzt = lage();
        jetzt.forEach((y, i) => {
          if (sichtbar(y) || sichtbar(vorher[i])) groesster = Math.max(groesster, Math.abs(y - vorher[i]));
        });
        vorher = jetzt;
      }
      return groesster;
    })()`);
    expect(sprung).toBeLessThan(5);
  });
