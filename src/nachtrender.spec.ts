import { expect, test } from "@playwright/test";
import { anlauf } from "./anfahrten";
import { groundAngle } from "./bildraum";
import { collectErrors, pose, touchShot } from "./spieltest";
import { readFileSync } from "node:fs";

// The rendered picture is the game's picture wherever a course has one (Stefan, 6 December 2026): its street and
// yard lie under the game, every model shows as a rendered sprite. `?grafik=comic` keeps the painted picture.
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
type Page = import("@playwright/test").Page;
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";
const bilder = (page: Page) =>
  page.evaluate<{
    kacheln: number;
    vorn: number;
    waende: boolean;
    comic: boolean;
    comicwagen: boolean;
    // The game's own picture of the course, which a course with a rendered one never paints.
    eigenesBild: boolean;
    // The ring at the car: drawn on the ground layer, and how deep that lies.
    ring: { striche: number; tiefe: number };
    spuren: number;
    // `stand` is what the car's picture shows: damage level, paint and heading.
    wagen: { stand: string; x: number; y: number; tiefe: number } | null;
    teile: string[];
    modelle: string[];
  }>(`(() => {
    const s = ${yard}, liste = s.children.list;
    const figuren = liste.filter((o) => o.name === "nachtfigur" && o.visible);
    const w = figuren.find((o) => o.texture.key === "nachtwagen-dunkel");
    return {
      kacheln: liste.filter((o) => /^nachtrender-.*-\\d$/.test(o.texture?.key ?? "")).length,
      vorn: liste.filter((o) => o.name === "nachtvorn").length,
      waende: liste.filter((o) => o.name === "anlauf-waende").some((o) => o.visible),
      comic: liste.some((o) => o.texture?.key === "comic-szene" && o.visible),
      comicwagen: liste.some((o) => ["anlaufwagen", "anlaufstange", "anlaufschatten"].includes(o.name) && o.visible),
      eigenesBild: liste.some((o) => ["anlauf-boden", "anlauf-waende", "hof-kulisse"].includes(o.name)),
      ring: ((b) => ({ striche: b.commandBuffer.length, tiefe: b.depth }))(liste.find((o) => o.name === "karambol-boden")),
      spuren: liste.find((o) => o.texture?.key === "reifenspuren").alpha,
      wagen: w ? { stand: String(w.state), x: w.x, y: w.y, tiefe: w.depth } : null,
      teile: figuren.filter((o) => o.texture.key === "nachtteile-dunkel").map((o) => o.frame.name.split(":")[0]).sort(),
      modelle: s.wear.small.models.map((m) => m.mesh).sort(),
    };
  })()`);
// The sheet's frame for a heading: 64 of them, counted against the clock on the ground.
const richtung = (winkel: number) => (64 + Math.round((groundAngle(winkel) * 64) / (2 * Math.PI))) % 64;
const offen = async (page: Page, zusatz = "") => {
  await page.goto("/examples/restwert/?bahn=hinterhof" + zusatz);
  await page.waitForFunction(bereit);
};

test("Backlot liegt gerendert unter gerenderten Figuren, und die Comic-Ebene ruht", async ({ page }) => {
  const errors = collectErrors(page);
  await offen(page);
  // The picture loads with the game: it is there with the first frame, and the game paints none of its own.
  expect(await bilder(page)).toMatchObject({ kacheln: 6, eigenesBild: false });
  const tee = await pose(page);
  await expect.poll(async () => (await bilder(page)).wagen?.stand).toBe(`0|hof|${richtung(tee.angle)}`);
  const vorher = await bilder(page);
  expect(vorher).toMatchObject({ waende: false, comic: false, comicwagen: false, spuren: 1 });
  expect(Math.hypot(vorher.wagen!.x - tee.x, vorher.wagen!.y - tee.y)).toBeLessThan(1);
  // The ring that waits for the pull lies on the ground, under the car (Stefan, 6 December 2026).
  expect(vorher.ring.striche).toBeGreaterThan(0);
  expect(vorher.ring.tiefe).toBeLessThan(vorher.wagen!.tiefe);
  // Every small prop the comic layer would draw stands there as a sprite of its own model.
  expect(vorher.modelle.length).toBeGreaterThan(10);
  expect(vorher.teile).toEqual(expect.arrayContaining(vorher.modelle));
  // The rendered car goes with the car: a flick along the first straight moves it, and what it wrecks on the way
  // lies there as that model's pieces.
  await (
    await touchShot(page)
  )(tee.x + 60, tee.y);
  const nachher = await bilder(page);
  expect(nachher.wagen!.x).toBeGreaterThan(tee.x + 20);
  expect(nachher.wagen!.stand.split("|")[2]).toBe(String(richtung((await pose(page)).angle)));
  expect(nachher.modelle).not.toEqual(vorher.modelle);
  expect(nachher.teile).toEqual(expect.arrayContaining(nachher.modelle));
  expect(nachher.comicwagen).toBe(false);
  expect(errors).toEqual([]);
});

test("Der gerenderte Wagen trägt den gewählten Lack und die Schadensstufe", async ({ page }) => {
  // How red and how blue the car's picture is, over all of the car.
  const farbe = () =>
    page.evaluate<number>(`(() => {
      const bild = ${yard}.textures.get("nachtwagen-dunkel").getSourceImage();
      const d = bild.getContext("2d").getImageData(0, 0, bild.width, bild.height).data;
      let r = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; b += d[i + 2]; }
      return r / b;
    })()`);
  await offen(page);
  await expect.poll(async () => (await bilder(page)).wagen?.stand).toMatch(/^0\|hof\|/);
  const tuerkis = await farbe();
  await page.evaluate(() => localStorage.setItem("restwert:lack", "post"));
  await offen(page);
  await expect.poll(async () => (await bilder(page)).wagen?.stand).toMatch(/^0\|post\|/);
  // The bodywork was rendered white and is yellow now: much redder against its blue than the teal car.
  expect(await farbe()).toBeGreaterThan(tuerkis * 1.5);

  const height = await page.evaluate<number>(`${yard}.ground.height`);
  const [tee, bend] = anlauf("hinterhof", height).punkte;
  const quer = { x: -(bend.y - tee.y), y: bend.x - tee.x },
    lang = Math.hypot(quer.x, quer.y);
  const flick = await touchShot(page);
  let beulen = 0;
  for (let i = 0; i < 6 && beulen < 2; i++) {
    const { x, y } = await pose(page);
    await flick(x + (400 * quer.x) / lang, y + (400 * quer.y) / lang);
    beulen = await page.evaluate<number>(`${yard}.wear.beulen`);
  }
  expect(beulen).toBeGreaterThanOrEqual(2);
  // A level's sheets are fetched when the car reaches it; until they are there it keeps the level below. The
  // picture then shows that level in the paint and at the heading the car came to rest in.
  const { angle } = await pose(page);
  await expect.poll(async () => (await bilder(page)).wagen?.stand).toBe(`${beulen}|post|${richtung(angle)}`);
});

// The city's e-scooters looked flat beside the rendered props (Stefan, 6 December 2026): while the rendered street
// shows, their sheet holds the rendered scooters, and without it the painted ones.
const roller = (page: Page) =>
  page.evaluate<number>(`(() => {
    const t = ${yard}.textures, bild = t.get("kaputtreihe-stadt").getSourceImage();
    if (!t.exists("nachtreihe-stadt")) return -1;
    const v = document.createElement("canvas");
    v.width = bild.width;
    v.height = bild.height;
    const g = v.getContext("2d");
    g.drawImage(t.get("nachtreihe-stadt").getSourceImage(), 0, 0, v.width, v.height);
    const a = g.getImageData(0, 0, v.width, v.height).data, b = bild.getContext("2d").getImageData(0, 0, v.width, v.height).data;
    let abstand = 0;
    for (let i = 0; i < a.length; i++) abstand += Math.abs(a[i] - b[i]);
    return abstand / a.length;
  })()`);

test("Die Roller der Stadt sind gerenderte Bilder, solange die gerenderte Straße liegt", async ({ page }) => {
  await offen(page);
  await expect.poll(() => roller(page)).toBeLessThan(1);
  // With the painted picture the rendered scooters do not even load.
  await offen(page, "&grafik=comic");
  expect(await roller(page)).toBe(-1);
});

test("Mit grafik=comic und auf Bahnen ohne gerendertes Bild bleibt das Bild des Spiels", async ({ page }) => {
  await offen(page, "&grafik=comic");
  expect(await bilder(page)).toMatchObject({
    kacheln: 0,
    vorn: 0,
    waende: true,
    comic: true,
    eigenesBild: true,
    ring: { striche: 0 },
    spuren: 0,
    wagen: null,
  });
  await page.goto("/examples/restwert/?bahn=palmenlager");
  await page.waitForFunction(bereit);
  await page.waitForTimeout(1500);
  expect(await bilder(page)).toMatchObject({ kacheln: 0, vorn: 0, comic: true, wagen: null });
});

const STADT = ["hinterhof", "lieferfenster", "wagenschuppen", "flachwagen", "hochbahn"],
  EIS = ["raeumhof", "schlepperkaje", "schollenpost", "pressruecken", "eisbrecher"],
  WUESTE = ["hof", "prallhof", "verladeplatz", "staubtrichter", "kippwerk"];

// Every city, ice and desert course opens on its own picture, there with the first frame (Stefan, 6 December 2026: the comic street
// showed for a moment first), and the game paints none of its own.
for (const [format, viewport] of [
  ["hoch", { width: 375, height: 667 }],
  ["quer", { width: 667, height: 375 }],
] as const)
  test.describe(`im Format ${format}`, () => {
    test.use({ viewport });
    for (const bahn of [...STADT, ...EIS, ...WUESTE])
      test(`liegt auf ${bahn} das Bild ab dem ersten Bild unter der Bahn`, async ({ page }) => {
        const errors = collectErrors(page),
          { karte } = JSON.parse(
            readFileSync(new URL(`./assets/studie/${bahn}-nacht-${format}.json`, import.meta.url), "utf8"),
          ) as { karte: { spalten: number; zeilen: number } };
        await page.goto(`/examples/restwert/?bahn=${bahn}`);
        await page.waitForFunction(bereit);
        expect(await bilder(page)).toMatchObject({
          kacheln: karte.spalten * karte.zeilen,
          comic: false,
          eigenesBild: false,
        });
        expect(errors).toEqual([]);
      });
  });

// The ice world stands in an overcast day (Stefan, 6 December 2026): its sprites come from the day sheets, the car
// throws no light on the ground, and what moves in its yards shows as a sprite too.
test("Die Eiswelt liegt im Tageslicht, mit Scholle und Eisbrecher-Bug als Bildern", async ({ page }) => {
  const tag = () =>
    page.evaluate<{ blaetter: string[]; kegel: boolean; teile: string[] }>(`(() => {
      const liste = ${yard}.children.list, figuren = liste.filter((o) => o.name === "nachtfigur" && o.visible);
      return {
        blaetter: [...new Set(figuren.map((o) => o.texture.key))].sort(),
        kegel: liste.some((o) => o.texture?.key === "nachtkegel" && o.visible),
        teile: figuren.map((o) => String(o.frame.name).split(":")[0]),
      };
    })()`);
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=schollenpost");
  await page.waitForFunction(bereit);
  await expect
    .poll(async () => (await tag()).blaetter)
    .toEqual(["nachteis-tag", "nachtteile-tag", "nachtwagen-dunkel", "nachtwagen-hell"]);
  expect(await tag()).toMatchObject({ kegel: false, teile: expect.arrayContaining(["iceFloe"]) });
  await page.goto("/examples/restwert/?bahn=eisbrecher");
  await page.waitForFunction(bereit);
  await expect.poll(async () => (await tag()).teile).toEqual(expect.arrayContaining(["breakerBow"]));
  expect(errors).toEqual([]);
});

// An upright phone has a field 240 units high, and the whole approach lies 60 units further down: it has its own
// picture, or the street would sit beside the road the car drives on (Stefan, 6 December 2026).
for (const [name, viewport, hoehe] of [
  ["hoch", { width: 375, height: 667 }, 240],
  ["quer", { width: 667, height: 375 }, 180],
] as const)
  test.describe(`im Format ${name}`, () => {
    test.use({ viewport });
    test("liegt das Bild für dieses Format unter der Bahn und reicht über sie hinaus", async ({ page }) => {
      await offen(page);
      await expect.poll(async () => (await bilder(page)).kacheln).toBe(6);
      const lage = await page.evaluate<{
        feld: number;
        keys: string[];
        rand: number[];
        bahn: number[];
      }>(`(() => {
        const s = ${yard}, k = s.children.list.filter((o) => /^nachtrender-.*-\\d$/.test(o.texture?.key ?? ""));
        const xs = s.bahn.punkte.map((p) => p.x), ys = s.bahn.punkte.map((p) => p.y);
        return {
          feld: s.ground.height,
          keys: k.map((o) => o.texture.key),
          rand: [Math.min(...k.map((o) => o.x)), Math.min(...k.map((o) => o.y)),
            Math.max(...k.map((o) => o.x + o.displayWidth)), Math.max(...k.map((o) => o.y + o.displayHeight))],
          bahn: [Math.min(...xs), Math.min(...ys, 0), Math.max(...xs, 320), Math.max(...ys)],
        };
      })()`);
      expect(lage.feld).toBe(hoehe);
      expect(lage.keys.every((key) => key.includes(name))).toBe(true);
      // At least 150 units of picture on every side of the course and its yard.
      expect(lage.rand[0]).toBeLessThanOrEqual(lage.bahn[0] - 150);
      expect(lage.rand[1]).toBeLessThanOrEqual(lage.bahn[1] - 150);
      expect(lage.rand[2]).toBeGreaterThanOrEqual(lage.bahn[2] + 150);
      expect(lage.rand[3]).toBeGreaterThanOrEqual(lage.bahn[3] + 150);
    });

    // The yard's models are part of the picture and cut out of it once more: a piece lies over a car that stands
    // behind its foot and under one that stands in front of it.
    test("verdeckt ein Hofmodell den Wagen dahinter und nicht den davor", async ({ page }) => {
      await offen(page);
      await expect.poll(async () => (await bilder(page)).vorn).toBe(8);
      const stueck = await page.evaluate<{ x: number; fuss: number; tiefe: number }>(`(() => {
        const v = ${yard}.children.list.find((o) => o.name === "nachtvorn");
        return { x: v.x + v.displayWidth / 2, fuss: v.y + v.displayHeight, tiefe: v.depth };
      })()`);
      const tiefeBei = async (y: number) => {
        await page.evaluate(`void ${yard}.car.setPosition(${stueck.x}, ${y})`);
        await expect.poll(async () => Math.abs((await bilder(page)).wagen!.y - y)).toBeLessThan(0.5);
        return (await bilder(page)).wagen!.tiefe;
      };
      expect(await tiefeBei(stueck.fuss - 22)).toBeLessThan(stueck.tiefe);
      expect(await tiefeBei(stueck.fuss + 12)).toBeGreaterThan(stueck.tiefe);
    });
  });
