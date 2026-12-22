import { expect, test } from "@playwright/test";
import { collectErrors, geladen, tierabstand } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";

// The desert stands in its afternoon (Stefan, 7 December 2026: light L2,
// `werkstatt/nachtrender/stil/wueste-l2-nachmittag.jpg`): its sprites come from the sheets rendered under that sun, and what moves in its
// yards shows as a sprite, the loading yard's deck and the tipper's skip by their pitch. The skatepark elements stand
// in the picture (Stefan, 7 December 2026), so the game paints no layer of its own for them.
test("Die Wüste liegt im Nachmittagslicht, mit Bus, Rampe und Kipper als Bildern", async ({ page }) => {
  const tag = () =>
    page.evaluate<{ blaetter: string[]; kegel: boolean; bilder: string[]; skatepark: boolean }>(`(() => {
      const liste = ${yard}.children.list, figuren = liste.filter((o) => o.name === "nachtfigur" && o.visible);
      return {
        blaetter: [...new Set(figuren.map((o) => o.texture.key))].sort(),
        kegel: liste.some((o) => o.texture?.key === "nachtkegel" && o.visible),
        bilder: figuren.map((o) => String(o.frame.name)),
        skatepark: liste.some((o) => o.name === "anlauf-skatepark" && o.visible),
      };
    })()`);
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await page.waitForFunction(bereit);
  await expect
    .poll(async () => (await tag()).blaetter)
    .toEqual(["nachtteile-nachmittag", "nachtwagen-dunkel", "nachtwagen-hell", "nachtwueste-nachmittag"]);
  // The bus holds the deck up: both stand in their first pose.
  expect(await tag()).toMatchObject({
    kegel: false,
    skatepark: false,
    bilder: expect.arrayContaining(["bus:7", "groundDock240-deck:0"]),
  });
  // Knocked away, the bus has slipped through its arc and the deck lies down.
  await page.evaluate(`${yard}.jump.latch.moving = true`);
  await expect
    .poll(async () => (await tag()).bilder)
    .toEqual(expect.arrayContaining(["bus:0", "groundDock240-deck:5"]));
  await page.goto("/examples/restwert/?bahn=kippwerk");
  await page.waitForFunction(bereit);
  await expect
    .poll(async () => (await tag()).bilder)
    .toEqual(expect.arrayContaining(["tipperBed:0", "quarryGravel:0", expect.stringMatching(/^chock:/)]));
  expect((await tag()).skatepark).toBe(false);
  await page.evaluate(`${yard}.pit.release()`);
  await expect.poll(async () => (await tag()).bilder).toContain("tipperBed:5");
  expect(errors).toEqual([]);
});

// The raised deck leans on the bus in front of it, so it reads as a ramp propped on the bus (Stefan, 7 December 2026:
// under the bus it lay in the bus's shadow and could not be made out); once it has fallen it lies under everything.
test("Die aufgestellte Rampe steht vor dem Bus, die gefallene liegt unter allem", async ({ page }) => {
  const tiefe = () =>
    page.evaluate<{ bus: number; deck: number; deckbild: string }>(`(() => {
      const figuren = ${yard}.children.list.filter((o) => o.name === "nachtfigur" && o.visible),
        bild = (name) => figuren.find((o) => String(o.frame.name).startsWith(name + ":"));
      const bus = bild("bus"), deck = bild("groundDock240-deck");
      return { bus: bus?.depth ?? -1, deck: deck?.depth ?? -1, deckbild: String(deck?.frame.name) };
    })()`);
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await page.waitForFunction(bereit);
  await expect.poll(async () => (await tiefe()).deck).toBeGreaterThan(0);
  const oben = await tiefe();
  expect(oben.deck).toBeGreaterThan(oben.bus);
  await page.evaluate(`${yard}.jump.latch.moving = true`);
  await expect.poll(async () => (await tiefe()).deckbild).toBe("groundDock240-deck:5");
  const unten = await tiefe();
  expect(unten.deck).toBeLessThan(unten.bus);
});

// Without WebGL the comic layer never runs, and the sprites of a rendered picture are drawn from its models: the
// drums and tyres of a course would stand in the way unseen. So such a browser keeps the game's own picture.
test("Ohne WebGL bleibt das Bild des Spiels, mit seinen Requisiten", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(`const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.includes("webgl") ? null : original.call(this, type, ...args);
    };`);
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction(bereit);
  await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "canvas");
  await page.waitForTimeout(1500);
  expect(
    await page.evaluate(`(() => {
      const liste = ${yard}.children.list;
      return {
        kacheln: liste.filter((o) => /^nachtrender-/.test(o.texture?.key ?? "")).length,
        waende: liste.some((o) => o.name === "anlauf-waende" && o.visible),
        requisiten: liste.some((o) => o.name === "kleinteile" && o.visible),
      };
    })()`),
  ).toEqual({ kacheln: 0, waende: true, requisiten: true });
  expect(errors).toEqual([]);
});

// The desert's lizards, vultures and tumbleweeds are rendered pictures while the painted map shows (Stefan,
// 7 December 2026), and with the game's own picture the drawn ones.
test("Eidechse, Geier und Steppenläufer sind gerenderte Bilder, solange die gemalte Karte liegt", async ({
  page,
}) => {
  const tiere = () =>
    tierabstand(page, "nachmittagkleintiere", ["echse0", "echse1", "geier0", "geier1", "ballen0"]);
  await page.goto("/examples/restwert/?bahn=staubtrichter");
  await page.waitForFunction(bereit);
  await expect.poll(async () => geladen(await tiere())).toBeLessThan(1);
  await page.goto("/examples/restwert/?bahn=staubtrichter&grafik=comic");
  await page.waitForFunction(bereit);
  expect(await tiere()).toBe(-1);
});

// The loop's near half is a cut-out piece over the stunt's car (depth 3.05), so the car goes behind it (Stefan,
// 7 December 2026: split the loop in two, so the car is covered where it should be).
test("Der vordere Bogen des Loopings liegt über dem Wagen im Stunt", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=prallhof");
  await page.waitForFunction(bereit);
  const bogen = () =>
    page.evaluate<number[]>(`(() => {
      const s = ${yard}, e = s.bahn.skatepark[0], x = e.ein.x + e.u.x * 23, y = e.ein.y + e.u.y * 23 - 20;
      return s.children.list
        .filter((o) => o.name === "nachtvorn" && o.x <= x && o.x + o.displayWidth >= x && o.y <= y && o.y + o.displayHeight >= y)
        .map((o) => o.depth);
    })()`);
  await expect.poll(async () => (await bogen()).length).toBeGreaterThan(0);
  expect(Math.max(...(await bogen()))).toBeGreaterThan(3.05);
  expect(
    await page.evaluate(
      `${yard}.children.list.some((o) => (o.name === "anlauf-oben" || o.name === "anlauf-skatepark") && o.visible)`,
    ),
  ).toBe(false);
});
