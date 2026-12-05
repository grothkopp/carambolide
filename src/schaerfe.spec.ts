import { expect, test } from "@playwright/test";

const scene = "window.game.scene.getScenes(true)[0]";
const ready = `((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])`;
const bake = `(() => {
  const s = ${scene}, tiles = s.children.getAll("name", "anlauf-boden");
  return {
    tiles: tiles.length,
    perUnit: 1 / tiles[0].scaleX,
    longest: Math.max(...tiles.map((o) => Math.max(o.texture.source[0].width, o.texture.source[0].height))),
    carFrame: s.textures.get("anlaufwagen").get(0).width,
    bumperPerUnit: s.textures.get("anlaufblech").get(0).width / 32,
    words: Math.min(...s.fx.bursts.map((b) => b.text.style.resolution)),
  };
})()`;

// A magenta sheet under the ground shows wherever two tiles leave a gap or blend their edges.
const watch = `(() => {
  const game = window.game, s = ${scene}, m = s.cameras.main.matrixCombined;
  s.add.rectangle(0, 0, 9000, 9000, 0xff00ff).setDepth(-1.6);
  const tiles = s.children.getAll("name", "anlauf-boden"), g = game.canvas.getContext("2d");
  const left = Math.min(...tiles.map((o) => o.x)), top = Math.min(...tiles.map((o) => o.y));
  const look = () => {
    const run = { zoom: s.cameras.main.zoom, strips: 0, magenta: 0 };
    const count = (x, y, w, h) => {
      if (w <= 0 || h <= 0) return;
      const d = g.getImageData(x, y, w, h).data;
      run.strips++;
      for (let i = 0; i < d.length; i += 4) if (d[i] - d[i + 1] > 60 && d[i + 2] - d[i + 1] > 60) run.magenta++;
    };
    for (const o of tiles) {
      const x = Math.round(m.a * o.x + m.e), y = Math.round(m.d * o.y + m.f);
      const w = Math.round(m.a * (o.x + o.displayWidth) + m.e) - x, h = Math.round(m.d * (o.y + o.displayHeight) + m.f) - y;
      const x0 = Math.max(0, x), y0 = Math.max(0, y);
      const x1 = Math.min(game.canvas.width, x + w), y1 = Math.min(game.canvas.height, y + h);
      if (o.x > left && x > 0 && x < game.canvas.width) count(x - 1, y0, 2, y1 - y0);
      if (o.y > top && y > 0 && y < game.canvas.height) count(x0, y - 1, x1 - x0, 2);
    }
    return run;
  };
  window.seamLook = () => new Promise((done) => game.events.once("postrender", () => done(look())));
})()`;

test("A wide window bakes the approach at four pixels per unit in tiles that meet without a seam", async ({
  page,
}) => {
  await page.goto("/examples/restwert/?bahn=kippwerk");
  await page.waitForFunction(ready);
  const picture = await page.evaluate<{ tiles: number; longest: number }>(bake);
  expect(picture).toMatchObject({ perUnit: 4, carFrame: 192, bumperPerUnit: 4, words: 8 });
  expect(picture.tiles).toBeGreaterThan(1);
  expect(picture.longest).toBeLessThanOrEqual(2048);
  await page.evaluate(watch);
  await page.mouse.move(640, 360);
  const seen = { strips: 0, magenta: 0, zooms: new Set<number>() };
  for (let step = 0; step < 6; step++) {
    await page.mouse.wheel(0, 110);
    const look = await page.evaluate<{ zoom: number; strips: number; magenta: number }>("window.seamLook()");
    seen.strips += look.strips;
    seen.magenta += look.magenta;
    seen.zooms.add(look.zoom);
  }
  expect(seen.zooms.size).toBeGreaterThan(3);
  expect(seen.strips).toBeGreaterThan(3);
  expect(seen.magenta).toBe(0);
});

// The ground stays light on a phone; the car and bumper the camera zooms in on keep the fine sheets.
test("A phone keeps the approach in one texture at two pixels per unit or less, the car at four", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/examples/restwert/?bahn=kippwerk");
  await page.waitForFunction(ready);
  const picture = await page.evaluate<{ perUnit: number; longest: number }>(bake);
  expect(picture).toMatchObject({ tiles: 1, carFrame: 192, bumperPerUnit: 4, words: 4 });
  expect(picture.perUnit).toBeLessThanOrEqual(2);
  expect(picture.longest).toBeLessThanOrEqual(2048);
});
