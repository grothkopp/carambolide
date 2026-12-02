import { imZielhof } from "./hofprobe";
import { expect, test, type Page } from "./deutscher-spieltest";
import { collectErrors, pose, selectWorld, touchShot, unlockAll } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const trips = [
  { name: "Schlepperkaje", start: 17, via: [150, -30], park: [260, 12] },
  { name: "Schollenpost", start: 0, via: [154, 52], park: [260, 0] },
  { name: "Pressrücken", start: 0, via: [100, 0], park: [258, 0] },
  { name: "Eisbrecher", start: 0, via: [106, -23], park: [260, 0] },
];

for (const trip of trips) {
  test(trip.name + " vom Packeiskai über das X zur Abholung und zurück", async ({ page }, info) => {
    const errors = collectErrors(page);
    await unlockAll(page);
    await page.goto("/examples/restwert/");
    await imZielhof(page);
    await page.getByRole("button", { name: "Welten", exact: true }).tap();
    const atlas = page.locator("#weltatlas");
    await selectWorld(atlas, "Eis");
    await atlas.getByRole("button", { name: trip.name, exact: true }).tap();
    await expect(atlas.locator(".atlas-start")).toBeEnabled({ timeout: 2000 });
    await atlas.locator(".atlas-start").tap();
    await expect(page.locator("#bahn")).toHaveText(trip.name);
    const h = (await pose(page)).y - trip.start;
    const flick = await touchShot(page);
    await page.screenshot({ path: info.outputPath("abschlag.png") });
    await flick(trip.via[0], h + trip.via[1]);
    if (trip.name === "Eisbrecher") await expect(page.locator("#shot-note")).toContainText("Fahrrinne frei");
    await flick(trip.park[0], h + trip.park[1]);
    await expect(page.locator("#rundenzahl")).toHaveText("2");
    await expect(page.locator("#stern-auftrag")).toHaveAccessibleName(/verdient/);
    await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).tap();
    await expect(atlas.locator("h3")).toHaveText(trip.name);
    await expect(atlas.locator(".atlas-wertung")).toContainText("Bestmarke 2");
    expect(errors).toEqual([]);
  });
}

async function restart(page: Page) {
  await page.locator("#spielmenue summary").tap();
  await page.locator("#restart").tap();
}

test("Die Poller stoßen den Wagen ab, die Eisplatte trägt den Sprung über den Riss", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=schlepperkaje");
  await imZielhof(page);
  await expect(page.locator("#bahn")).toHaveText("Schlepperkaje");
  const h = (await pose(page)).y - 17;
  const flick = await touchShot(page);
  await flick(243, h - 117);
  const banked = await pose(page);
  expect(banked.angle).toBeGreaterThan(0.35);
  expect(banked.y).toBeGreaterThan(h - 45);
  await page.goto("/examples/restwert/?bahn=pressruecken");
  await imZielhof(page);
  await expect(page.locator("#bahn")).toHaveText("Pressrücken");
  const from = await pose(page);
  await flick(158, h);
  await expect(page.locator("#shot-note")).toContainText("Graben");
  expect((await pose(page)).x).toBeCloseTo(from.x);
  const flying = page.waitForFunction("window.game.scene.getScenes(true)[0].car.altitude > 10");
  await Promise.all([flying, flick(258, h)]);
  await expect(page.locator("#rundenzahl")).toHaveText("2");
});

for (const canvas of [false, true])
  test(
    "Der Eisbrecher gibt nach dem Lösen die gesperrte Fahrrinne frei, " + (canvas ? "Canvas" : "3D"),
    async ({ page }, info) => {
      if (canvas)
        await page.addInitScript(
          `const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(type,...args) {return type.includes("webgl")?null:original.call(this,type,...args)}`,
        );
      await page.goto("/examples/restwert/?bahn=eisbrecher");
      await imZielhof(page);
      await expect(page.locator("#bahn")).toHaveText("Eisbrecher");
      await expect(page.locator("canvas")).toHaveAttribute(
        "data-renderer",
        canvas ? "canvas" : "comic-webgl",
      );
      const start = await pose(page),
        flick = await touchShot(page);
      await flick(260, start.y);
      const blocked = await pose(page);
      expect(blocked.x).toBeLessThan(150);
      await restart(page);
      await page.screenshot({ path: info.outputPath("bug-fest.png") });
      await flick(106, start.y - 23);
      await expect(page.locator("#shot-note")).toContainText("Fahrrinne frei");
      await page.screenshot({ path: info.outputPath("bug-frei.png") });
      await flick(260, start.y);
      await expect(page.locator("#rundenzahl")).toHaveText("2");
      await page.getByRole("button", { name: "Noch eine Runde" }).tap();
      await flick(260, start.y);
      expect((await pose(page)).x).toBeCloseTo(blocked.x);
    },
  );
test("Die Postscholle trägt den ruhenden Wagen zum zweiten Anleger", async ({ page }, info) => {
  await page.goto("/examples/restwert/?bahn=schollenpost");
  await imZielhof(page);
  await expect(page.locator("#bahn")).toHaveText("Schollenpost");
  const h = (await pose(page)).y;
  const flick = await touchShot(page);
  const dock = (side: number) =>
    page.waitForFunction(
      (y) => {
        const scene = window.game.scene.getScenes(true)[0];
        const deck = scene.children.getByName("pendeldeck") as import("phaser").GameObjects.Image;
        return Math.abs(deck.y - y) < 0.1;
      },
      h + side * 22,
      { timeout: 8500 },
    );
  await dock(1);
  await flick(157, h - 22);
  await expect(page.locator("#shot-note")).toContainText("Wasser");
  await dock(-1);
  await flick(157, h - 22);
  expect((await pose(page)).x).toBeCloseTo(157, 0);
  await dock(1);
  expect((await pose(page)).y).toBeCloseTo(h + 22, 0);
  await page.screenshot({ path: info.outputPath("schollenfahrt.png") });
  await flick(260, h);
  await expect(page.locator("#rundenzahl")).toHaveText("3");
});

test("Der Schneehase hinterlässt beim Landen paarige Abdrücke bis zum Neustart", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=schlepperkaje");
  await imZielhof(page);
  await expect(page.locator("#bahn")).toHaveText("Schlepperkaje");
  const from = await pose(page),
    flick = await touchShot(page);
  const alpha = () =>
    page.evaluate(
      ({ x, y }) => {
        const scene = window.game.scene.getScenes(true)[0];
        const canvas = scene.textures.get("reifenspuren").getSourceImage() as HTMLCanvasElement;
        const ctx = canvas.getContext("2d")!;
        return [-1, 1].map(
          (s) =>
            ctx.getImageData(Math.round(2 * (x - s * 1.35)), Math.round(2 * (y + s * 1.6)), 1, 1).data[3],
        );
      },
      { x: from.x + 42 + 80 / 3, y: from.y - 7 + 56 / 3 },
    );
  expect(await alpha()).toEqual([0, 0]);
  await flick(from.x + 62, from.y);
  await expect.poll(async () => (await alpha()).every((a) => a > 50)).toBe(true);
  await restart(page);
  await expect.poll(alpha).toEqual([0, 0]);
});
