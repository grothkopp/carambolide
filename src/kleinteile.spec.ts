import { expect, test, type Page } from "./deutscher-spieltest";
import { collectErrors, pose } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
async function drive(page: Page, startX = 260, dy = 33, heading = 1) {
  await page.evaluate(`${yard}.car.setPosition(${startX}, ${yard}.ground.height * 0.6 + ${dy}); void 0`);
  const box = (await page.locator("canvas").boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - (heading * box.width * 60) / 320, y);
  await page.mouse.up();
  await page.waitForFunction(`${yard}.speed === 0`);
}

async function blueDrumPixels(page: Page) {
  return page.evaluate<number>(`(async () => {
    const scene = ${yard}, h = scene.ground.height * 0.6;
    scene.car.setPosition(260, h + 33);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const canvas = scene.game.canvas, cam = scene.cameras.main;
    const pixels = canvas.getContext("2d").getImageData(
      Math.floor((296 - cam.scrollX) * cam.zoom), Math.floor((h + 16 - cam.scrollY) * cam.zoom),
      Math.round(5 * cam.zoom), Math.round(9 * cam.zoom)).data;
    let count = 0;
    for (let i=0; i<pixels.length; i+=4) if (pixels[i+1] - pixels[i] > 15 && pixels[i+2] - pixels[i] > 8) count++;
    return count;
  })()`);
}

for (const renderer of ["comic-webgl", "canvas"]) {
  test(`Wüstenfässer geben den Weg frei, hinterlassen Deckel und werden wieder aufgebaut · ${renderer}`, async ({
    page,
  }) => {
    const errors = collectErrors(page);
    if (renderer === "canvas")
      await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.includes("webgl")?null:original.call(this,type,...args)}`);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 960, height: 600 });
    await page.goto("/examples/restwert/?bahn=hof");
    await expect(page.locator("canvas")).toHaveAttribute("data-renderer", renderer);
    const before = await blueDrumPixels(page);
    await drive(page);
    expect((await pose(page)).x).toBeGreaterThan(300);
    const lids = () => page.evaluate<number>(`${yard}.wear.small.models.filter(m=>m.mesh==="oilLid").length`);
    expect(await lids()).toBe(3);
    await page.waitForFunction(`${yard}.wear.small.flying.length === 0`);
    const fragments = () =>
      page.evaluate<number[][]>(`${yard}.wear.small.models.filter(m=>m.mesh==="oilLid").map(m=>[m.x,m.y])`);
    const settled = await fragments();
    expect(before).toBeGreaterThan(10);
    expect(await blueDrumPixels(page)).toBeLessThan(before * 0.25);
    expect(settled.every(([x]) => x > 300)).toBe(true);
    await drive(page);
    expect(await fragments()).toEqual(settled);
    await expect(page.locator("#strokes")).toHaveText("2");
    await expect(page.locator("#auftrag")).not.toHaveText("X geräumt.");
    await page.getByRole("button", { name: "Spielmenü" }).click();
    await page.getByRole("button", { name: "Runde neu starten" }).click();
    expect(await lids()).toBe(0);
    expect(await blueDrumPixels(page)).toBeGreaterThan(10);
    expect(await page.evaluate(`${yard}.wear.small.models.some(m=>m.mesh==="oilDrum" && m.x===294)`)).toBe(
      true,
    );
    await drive(page);
    expect(await lids()).toBe(3);
    expect(errors).toEqual([]);
  });
}

for (const [id, label, startX, dy, heading, fragment, count] of [
  ["hof", "Pylonen", 246, -25, 1, "coneTip", 2],
  ["hof", "Reifen", 61, -44, -1, "tyreStrip", 4],
  ["hinterhof", "Transportkisten", 40, 35, 1, "looseSlat", 3],
] as const) {
  test(`${label} bleiben bei der Vorbeifahrt stehen und brechen bei Kontakt`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/examples/restwert/?bahn=" + id);
    await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "comic-webgl");
    const bits = () =>
      page.evaluate<number>(`${yard}.wear.small.models.filter(m => m.mesh === "${fragment}").length`);
    await drive(page, startX, dy + 22, heading);
    expect(await bits()).toBe(0);
    await drive(page, startX, dy, heading);
    expect(await bits()).toBe(count);
  });
}
