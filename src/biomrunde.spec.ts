import { imZielhof } from "./hofprobe";
import courses from "./bahnen.json" with { type: "json" };
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pose, selectWorld, touchShot, unlockFor } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
// From the yard far under par, the course earns all three stars on top of the one the unlock gave before it.
const trips = [
  {
    world: "Dschungel",
    id: "palmenlager",
    name: "Palmenlager",
    start: 22,
    via: [158, 42],
    park: [262, -27],
    total: 4,
  },
  { world: "Eis", id: "raeumhof", name: "Räumhof", start: -23, via: [155, -45], park: [257, 25], total: 4 },
  {
    world: "Stadt",
    id: "hinterhof",
    name: "Hinterhof",
    start: 26,
    via: [157, -34],
    park: [267, 10],
    total: 4,
  },
];

for (const trip of trips) {
  test(trip.name + " vom Weltatlas über das X zur Abholung und zurück", async ({ page }, info) => {
    const errors = collectErrors(page);
    await unlockFor(page, trip.id);
    await page.goto("/examples/restwert/");
    await imZielhof(page);
    await page.getByRole("button", { name: "Welten", exact: true }).tap();
    const atlas = page.locator("#weltatlas");
    await selectWorld(atlas, trip.world);
    await atlas.getByRole("button", { name: "Bahn spielen" }).tap({ timeout: 2500 });
    await expect(page).toHaveURL(new RegExp("bahn=" + trip.id));
    await expect(page.locator("#bahn")).toHaveText(trip.name);
    await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "comic-webgl");
    await page.screenshot({ path: info.outputPath(trip.id + ".png") });
    const h = (await pose(page)).y - trip.start;
    const flick = await touchShot(page);
    for (const [x, y] of [trip.via, trip.park]) await flick(x, h + y);
    await expect(page.locator("#rundenzahl")).toHaveText("2");
    await expect(page.locator("#auftrag")).toHaveText("X geräumt.");
    await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).tap();
    await expect(atlas).toBeVisible();
    await expect(atlas.locator("h3")).toHaveText(trip.name);
    await expect(atlas.locator(".atlas-wertung")).toContainText(/Bestwert [\d.]+/);
    await atlas.getByRole("button", { name: "Zurück zur Bahntafel" }).tap();
    await expect(page.locator(".gesamt")).toContainText(`${trip.total} / ${Object.keys(courses).length * 3}`);
    expect(errors).toEqual([]);
  });
}

test("Auf dem blauen Eis trägt derselbe Schnipper weiter als auf festem Schnee", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=raeumhof");
  await imZielhof(page);
  await expect(page.locator("#bahn")).toHaveText("Räumhof");
  const baseline = (await pose(page)).y + 23;
  const flick = await touchShot(page);
  await flick(68, baseline + 32);
  const from = await pose(page);
  await flick(from.x + 75, from.y);
  const icy = (await pose(page)).x - from.x;
  await page.locator("#spielmenue summary").tap();
  await page.locator("#restart").tap();
  const fresh = await pose(page);
  await flick(fresh.x + 75, fresh.y);
  const dry = (await pose(page)).x - fresh.x;
  expect(dry).toBeCloseTo(75, 0);
  expect(icy).toBeGreaterThan(dry + 40);
});
