import { expect, test } from "@playwright/test";
import { collectErrors, pointerFor } from "./spieltest";

test("Der Wüstencomic dreht das gerenderte Wagenmodell beim Zielen und stellt es beim Abbruch zurück", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-renderer", "comic-webgl");
  const layer = () =>
    page.evaluate(`window.game.textures.get("comic-fahrzeuge").canvas.toDataURL()`) as Promise<string>;
  await page.waitForFunction(
    `window.game.textures.get("comic-fahrzeuge").context.getImageData(0,0,window.game.canvas.width,window.game.canvas.height).data.some((n,i)=>i%4===3 && n>0)`,
  );
  const start = await layer();
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, false, x, y);
  await point("start");
  await point("move", x, y + box.width / 8);
  await expect.poll(async () => (await layer()) !== start).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect.poll(async () => (await layer()) === start).toBe(true);
  await point("end");
  await expect(page.locator("#strokes")).toHaveText("0");
  expect(errors).toEqual([]);
});

test("Ohne WebGL bleibt die Bahn per Canvas spielbar", async ({ page }) => {
  await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.includes("webgl")?null:original.call(this,type,...args);
    };`);
  await page.goto("/examples/restwert/");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-renderer", "canvas");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, false, x, y);
  await point("start");
  await point("move", x - box.width * 0.1, y);
  await point("end");
  await expect(page.locator("#strokes")).toHaveText("1");
  await page.waitForFunction(`window.game.scene.getScenes(true)[0].children.getByName("wagen").x>120`);
});
