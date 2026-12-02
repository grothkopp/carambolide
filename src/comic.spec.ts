import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pointerFor, pose } from "./spieltest";

test("Der Wüstencomic dreht das gerenderte Wagenmodell beim Zielen und stellt es beim Abbruch zurück", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hof");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-renderer", "comic-webgl");
  await imZielhof(page);
  // Capture the car at its fixed world position after Phaser has drawn the new pose.
  const layer = () =>
    page.evaluate<string>(`(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const scene = window.game.scene.getScenes(true)[0];
    const source = scene.textures.get("comic-szene").canvas;
    const scale = scene.game.canvas.width / 320;
    const left = (source.width - scene.game.canvas.width) / 2 + (scene.car.x - 24) * scale;
    const top = (scene.car.y + 9 - 24) * scale;
    const crop = document.createElement("canvas");
    crop.width = crop.height = 48 * scale;
    crop.getContext("2d").drawImage(source, -left, -top);
    return crop.toDataURL();
  })()`);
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
  await page.goto("/examples/restwert/?bahn=hof");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-renderer", "canvas");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, false, x, y);
  await point("start");
  const start = await pose(page);
  await point("move", x - box.width * 0.1, y);
  await point("end");
  await expect(page.locator("#strokes")).toHaveText("1");
  await expect.poll(async () => (await pose(page)).x).toBeGreaterThan(start.x + 12);
});

test("Das Dach des Busses verdeckt den Wagen im gemeinsamen Tiefenpuffer", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "comic-webgl");
  const [free, covered] = (await page.evaluate(`(async () => {
    const scene = window.game.scene.getScenes(true)[0];
    const bus = scene.objects.find(o => o.mesh === "bus");
    const car = scene.car;
    const {canvas, context} = scene.textures.get("comic-szene");
    const frame = async (x,y) => {
      car.setPosition(x,y);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return context.getImageData(0,0,canvas.width,canvas.height).data;
    };
    const empty = await frame(-200,bus.y);
    const changed = pixels => {
      let count = 0;
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+1] > pixels[i]*1.3 && pixels[i+2] > pixels[i]*1.2 && Math.abs(pixels[i+1]-empty[i+1])>25) count++;
      }
      return count;
    };
    return [changed(await frame(108,bus.y-35)),changed(await frame(bus.x-12,bus.y-4))];
  })()`)) as number[];
  expect(free).toBeGreaterThan(100);
  expect(covered).toBeLessThan(free * 0.65);
});

test("Das Buswrack stoppt den Wagen und lässt ihn wieder wegfahren", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-renderer", "comic-webgl");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2,
    scale = box.width / 320;
  const point = await pointerFor(page, false, x, y);
  const roll = async (dx: number, dy: number) => {
    await point("start");
    await point("move", x - dx * scale, y - dy * scale);
    await point("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
    return pose(page);
  };
  await imZielhof(page);
  const contact = await roll(75, 25);
  expect(contact.x).toBeGreaterThan(150);
  expect(contact.x).toBeLessThan(183);
  const blocked = await roll(75, 25);
  expect(Math.hypot(contact.x - blocked.x, contact.y - blocked.y)).toBeLessThan(1);
  const clear = await roll(-28, -9);
  expect(clear.x).toBeLessThan(contact.x - 12);
  await expect(page.locator("#strokes")).toHaveText("3");
});
