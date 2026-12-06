import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pose, touchShot, unlockAll } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
// Played from the yard, every trip is far under par: 500 per flick saved earns all three stars, except where a
// skatepark line sets the gold above a yard trip: Dust Bowl (2,250 of 4,000) and Tipper Works (1,900 of 2,000).
const trips = [
  { name: "Übungshof", start: 0, route: [[252, -40]], stars: 3 },
  {
    name: "Prallhof",
    start: -5,
    route: [
      [153, 34],
      [266, -10],
    ],
    stars: 3,
  },
  {
    name: "Verladeplatz",
    start: 0,
    route: [
      [255, 0],
      [255, 0],
    ],
    stars: 3,
  },
  {
    name: "Staubtrichter",
    start: 0,
    route: [
      [160, 42],
      [265, -3],
    ],
    stars: 2,
  },
  {
    name: "Kippwerk",
    start: 0,
    route: [
      [116, -24],
      [265, 0],
    ],
    stars: 2,
  },
];
for (const trip of trips) {
  test(
    trip.name + " über die Wüstenkarte spielen und zum gespeicherten Halt zurückkehren",
    async ({ page }, info) => {
      const errors = collectErrors(page);
      await unlockAll(page);
      await page.goto("/examples/restwert/");
      await imZielhof(page);
      await page.getByRole("button", { name: "Welten", exact: true }).tap();
      const atlas = page.locator("#weltatlas");
      await atlas.getByRole("button", { name: trip.name, exact: true }).tap();
      await expect(atlas.locator(".atlas-start")).toBeEnabled({ timeout: 2000 });
      await atlas.locator(".atlas-start").tap();
      await expect(page.locator("#bahn")).toHaveText(trip.name);
      const start = await pose(page),
        baseline = start.y - trip.start;
      const flick = await touchShot(page);
      await flick(start.x + 10, start.y);
      await page.locator("#spielmenue summary").tap();
      await page.locator("#restart").tap();
      expect((await pose(page)).x).toBe(start.x);
      await expect(page.locator("#strokes")).toHaveText("0");
      await page.screenshot({ path: info.outputPath("abschlag.png") });
      for (const [x, y] of trip.route) {
        await flick(x, baseline + y);
        if (trip.name === "Verladeplatz" && (await pose(page)).x < 110)
          await expect(page.locator("#shot-note")).toContainText("Rampe frei");
        if (trip.name === "Kippwerk" && x === 116)
          await expect(page.locator("#shot-note")).toContainText("Senke gefüllt");
      }
      if (trip.name === "Staubtrichter")
        await expect(page.locator("#wechsel")).toHaveText("Nächste Bahn · Kippwerk");
      await expect(page.locator("#rundenzahl")).toHaveText(String(trip.route.length));
      await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).tap();
      await expect(atlas).toBeVisible({ timeout: 2000 });
      await expect(atlas.locator(".welt-titel")).toHaveText("Wüste");
      await expect(atlas.locator("h3")).toHaveText(trip.name);
      await expect(atlas.locator(".atlas-wertung")).toContainText("★ " + trip.stars + " / 3");
      await expect(atlas.locator(".atlas-wertung")).toContainText(/Bestwert [\d.]+/);
      expect(errors).toEqual([]);
    },
  );
}

for (const canvas of [false, true])
  test("Senke, Schüttung und freier Umweg " + (canvas ? "im Canvas" : "in 3D"), async ({ page }, info) => {
    if (canvas)
      await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){ return type.includes("webgl")?null:original.call(this,type,...args); };`);
    for (const id of ["staubtrichter", "kippwerk"]) {
      await page.goto("/examples/restwert/?bahn=" + id);
      await imZielhof(page);
      await expect(page.locator("#bahn")).toHaveText(id === "kippwerk" ? "Kippwerk" : "Staubtrichter", {
        timeout: 2000,
      });
      await expect(page.locator("canvas")).toHaveAttribute(
        "data-renderer",
        canvas ? "canvas" : "comic-webgl",
      );
      const start = await pose(page);
      const flick = await touchShot(page);
      await flick(265, start.y);
      await expect(page.locator("#shot-note")).toContainText(id === "kippwerk" ? "Senke" : "Staubtrichter");
      expect((await pose(page)).x).toBe(start.x);
      if (id === "kippwerk") {
        await flick(116, start.y - 24);
        await expect(page.locator("#shot-note")).toContainText("Senke gefüllt");
        if (canvas) {
          const imageFrame = () =>
            page.evaluate("window.game.scene.getScenes(true)[0].children.getByName('schuettung').frame.name");
          await expect.poll(imageFrame).toBe(8);
        } else {
          const pitch = await page.evaluate("window.game.scene.getScenes(true)[0].pit.models[0].pitch");
          expect(pitch).toBeGreaterThan(0.9);
        }
        await page.screenshot({ path: info.outputPath("kiesweg.png") });
        await flick(265, start.y);
        await expect(page.locator("#ergebnis")).toBeVisible();
        await page.locator("#replay").tap();
        await flick(265, start.y);
        expect((await pose(page)).x).toBe(start.x);
        await flick(164, start.y + 44);
        await flick(265, start.y);
        await expect(page.locator("#ergebnis")).toBeVisible();
        await expect(page.locator("#auftrag")).toHaveText("X abräumen · 250 Punkte");
      }
    }
  });
