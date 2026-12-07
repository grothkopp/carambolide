import { writeFile } from "node:fs/promises";
import { expect, test, type Page, type TestInfo } from "./deutscher-spieltest";
import { carPointer, collectErrors, pose, pullForRange } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
async function bumperPicture(page: Page, info: TestInfo, name: string) {
  // Put each body in the same clear spot, looking east, with the bank and wheel tracks outside the crop.
  // The tee hint stays out of the picture: it stands still under reduced motion and differs after a restart.
  await page.evaluate(
    `${yard}.car.setPosition(82,104).setRotation(0); ${yard}.children.getByName("karambol-fx").setVisible(false); void 0`,
  );
  await page.evaluate(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  const data = (await page.evaluate(`(() => {
    const s = ${yard}, c=s.cameras.main, view = document.createElement('canvas');
    view.width = 46*c.zoom; view.height = 30*c.zoom;
    view.getContext('2d').drawImage(s.game.canvas,Math.round((s.car.x-22-c.scrollX)*c.zoom),
      Math.round((s.car.y-19-c.scrollY)*c.zoom),view.width,view.height,0,0,view.width,view.height);
    return view.toDataURL();
  })()`)) as string;
  await page.evaluate(`${yard}.children.getByName("karambol-fx").setVisible(true); void 0`);
  await writeFile(info.outputPath(name + ".png"), Buffer.from(data.split(",")[1], "base64"));
  return data;
}

async function shot(page: Page) {
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const point = await carPointer(page, false);
  async function flick(dx: number, dy: number) {
    await point("start");
    await point("move", -dx * scale, -dy * scale);
    await point("end");
    await page.waitForFunction(`${yard}.speed === 0`);
    return pose(page);
  }
  return flick;
}

for (const renderer of ["comic-webgl", "canvas"]) {
  test(`Harte Treffer, liegendes Blech und trockener Busch im ${renderer}`, async ({ page }, info) => {
    const errors = collectErrors(page);
    if (renderer === "canvas")
      await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          return type.includes("webgl")?null:original.call(this,type,...args);
        };`);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/examples/restwert/?bahn=prallhof&grafik=comic");
    await expect(page.locator("canvas")).toHaveAttribute("data-renderer", renderer);
    const intact = await bumperPicture(page, info, "heile Stoßstange");
    const flick = await shot(page);
    const position = (px: number, py: number) =>
      page.evaluate(`${yard}.car.setPosition(${px},${py}); void 0`);
    const stage = () => page.evaluate(`${yard}.wear?.stage`);
    const loose = () =>
      page.evaluate<[number, number, boolean]>(
        `(() => {const b=${yard}.wear.loose; return [b.x,b.y,b.visible]})()`,
      );
    await position(132, 70);
    await flick(0, -24);
    expect(await stage()).toBe(0);
    await position(132, 70);
    const first = await flick(0, -60);
    expect(await stage()).toBe(1);
    await expect(page.locator("#strokes")).toHaveText("2");
    const dent = await bumperPicture(page, info, "Delle");
    expect(dent).not.toBe(intact);
    await position(132, 70);
    const second = await flick(0, -60);
    expect(await stage()).toBe(2);
    expect(second.x).toBeCloseTo(first.x, 3);
    expect(second.y).toBeCloseTo(first.y, 3);
    await expect(page.locator("#strokes")).toHaveText("3");
    const debris = await loose();
    expect(debris[2]).toBe(true);
    expect(debris[0]).toBeCloseTo(132, 0);
    expect(debris[1]).toBeLessThan(56);
    const bare = await bumperPicture(page, info, "ohne Stoßstange");
    expect(bare).not.toBe(dent);
    await position(67, 160);
    await flick(51, 0);
    expect(await page.evaluate(`${yard}.wear.bush.frame.name`)).toBe(129);
    expect(await loose()).toEqual(debris);
    await expect(page.locator("#auftrag")).not.toHaveText("X geräumt.");
    await page.screenshot({ path: info.outputPath("bruch.png") });
    await page.getByRole("button", { name: "Spielmenü" }).click();
    await page.getByRole("button", { name: "Runde neu starten" }).click();
    expect(await stage()).toBe(0);
    expect((await loose())[2]).toBe(false);
    expect(await bumperPicture(page, info, "nach Neustart")).toBe(intact);
    expect(await page.evaluate(`${yard}.wear.bush.frame.name`)).toBe(128);
    await expect(page.locator("#strokes")).toHaveText("0");
    expect(errors).toEqual([]);
  });
}

test("Die gleiche Parklinie bringt mit heiler und verbeulter Stoßstange die gleiche Wertung", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/?bahn=prallhof");
  await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "comic-webgl");
  const flick = await shot(page);
  // This golden line uses the full 90-unit pull available on a 16:10 court.
  const pull = pullForRange(308);
  const dx = pull / Math.hypot(1, 0.46);
  for (const [power, stage] of [
    [24, 0],
    [60, 1],
  ]) {
    await page.evaluate(`${yard}.car.setPosition(132,70); void 0`);
    await flick(0, -power);
    expect(await page.evaluate(`${yard}.wear.stage`)).toBe(stage);
    await page.evaluate(`${yard}.car.setPosition(52,103); void 0`);
    await flick(dx, -0.46 * dx);
    await expect(page.getByRole("status")).toContainText("2 Schnipper");
    await expect(page.locator("#punkteweg")).not.toContainText("über Richtzahl");
    await expect(page.locator("#auftrag")).toHaveText("X abräumen · 250 Punkte");
    await expect(page.locator("#best")).toHaveText("Bestmarke 2");
    await page.getByRole("button", { name: "Noch eine Runde" }).click();
  }
});
