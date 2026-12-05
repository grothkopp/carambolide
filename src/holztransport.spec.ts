import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pose, selectWorld, touchShot, unlockAll } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const trips = [
  // From the yard in two flicks, far under par: all three stars.
  { name: "Wurzelbogen", start: 8, via: [174, 1], park: [267, -9], stars: 3 },
  { name: "Stauholz", start: -1, via: [109, -21], park: [268, -3], stars: 3 },
  { name: "Kronenwinde", start: 3, via: [108, -22], park: [266, 5], stars: 3 },
];
for (const trip of trips) {
  test(trip.name + " über den Holzweg in zwei Zügen abschließen", async ({ page }, info) => {
    const errors = collectErrors(page);
    await unlockAll(page);
    await page.goto("/examples/restwert/");
    await imZielhof(page);
    await page.getByRole("button", { name: "Welten", exact: true }).tap();
    const atlas = page.locator("#weltatlas");
    await selectWorld(atlas, "Dschungel");
    await atlas.getByRole("button", { name: trip.name, exact: true }).tap();
    await expect(atlas.locator(".atlas-start")).toBeEnabled({ timeout: 1500 });
    await atlas.locator(".atlas-start").tap();
    await expect(page.locator("#bahn")).toHaveText(trip.name);
    const h = (await pose(page)).y - trip.start;
    const flick = await touchShot(page);
    await page.screenshot({ path: info.outputPath("abschlag.png") });
    await flick(trip.via[0], h + trip.via[1]);
    if (trip.name !== "Wurzelbogen") {
      await expect(page.locator("#shot-note")).toContainText(
        trip.name === "Stauholz" ? "Bucht frei" : "Brücke unten",
      );
      await page.screenshot({ path: info.outputPath("offen.png") });
    }
    await flick(trip.park[0], h + trip.park[1]);
    await expect(page.locator("#rundenzahl")).toHaveText("2");
    await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).tap();
    await expect(atlas.locator("h3")).toHaveText(trip.name);
    await expect(atlas.locator(".atlas-wertung")).toContainText(`★ ${trip.stars} / 3`);
    expect(errors).toEqual([]);
  });
}

for (const canvas of [false, true]) {
  test(
    "Holzsperren, Neustart und südlicher Uferweg " + (canvas ? "im Canvas" : "in 3D"),
    async ({ page }, info) => {
      if (canvas)
        await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){ return type.includes("webgl")?null:original.call(this,type,...args); };`);
      const errors = collectErrors(page);
      for (const trip of trips.slice(1)) {
        await page.goto("/examples/restwert/?bahn=" + trip.name.toLowerCase());
        await imZielhof(page);
        await expect(page.locator("#bahn")).toHaveText(trip.name);
        await expect(page.locator("canvas")).toHaveAttribute(
          "data-renderer",
          canvas ? "canvas" : "comic-webgl",
        );
        const start = await pose(page),
          h = start.y - trip.start,
          flick = await touchShot(page);
        const blocked = async () => {
          await flick(trip.park[0], h + trip.park[1]);
          if (trip.name === "Stauholz") {
            const from = await pose(page);
            expect(from.x).toBeGreaterThan(start.x + 50);
            expect(from.x).toBeLessThan(162);
          } else {
            await expect(page.locator("#shot-note")).toContainText("Im Seitenarm");
            expect((await pose(page)).x).toBe(start.x);
          }
        };
        const reset = async () => {
          await page.locator("#spielmenue summary").tap();
          await page.locator("#restart").tap();
          await expect(page.locator("#strokes")).toHaveText("0");
        };
        await blocked();
        await reset();
        await flick(trip.via[0], h + trip.via[1]);
        await expect(page.locator("#shot-note")).toContainText(
          trip.name === "Stauholz" ? "Bucht frei" : "Brücke unten",
        );
        await page.screenshot({ path: info.outputPath(trip.name + "-offen.png") });
        await flick(trip.park[0], h + trip.park[1]);
        await expect(page.locator("#rundenzahl")).toHaveText("2");
        await page.locator("#replay").tap();
        await blocked();
        if (trip.name === "Kronenwinde") {
          await reset();
          for (const [x, y] of [[133, 44], [205, 43], trip.park]) await flick(x, h + y);
          await expect(page.locator("#rundenzahl")).toHaveText("3");
          await expect(page.locator("#auftrag")).toHaveText("X abräumen · 250 Punkte");
        }
      }
      expect(errors).toEqual([]);
    },
  );
}
