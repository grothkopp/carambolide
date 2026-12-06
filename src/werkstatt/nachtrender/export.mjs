// Night study: writes a course's geometry as the running game computes it, for `szene.py` to build from.
// bun werkstatt/nachtrender/export.mjs <dev server origin> <course id> <out.json> [hoch]
// The course lies differently on an upright phone, where the field is 240 high instead of 180: `hoch` writes that one.
import { chromium } from "playwright";
import { Browser, detectBrowserPlatform, getInstalledBrowsers } from "@puppeteer/browsers";
import { homedir } from "node:os";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
const [base, bahn, out, hoch] = process.argv.slice(2);
const cacheDir = process.env.PUPPETEER_CACHE_DIR ?? join(homedir(), ".cache", "puppeteer");
const chrome = (await getInstalledBrowsers({ cacheDir }))
  .filter((b) => b.browser === Browser.CHROME && b.platform === detectBrowserPlatform())
  .sort((a, b) => a.buildId.localeCompare(b.buildId, "en", { numeric: true }))
  .at(-1);
const browser = await chromium.launch({
  executablePath: chrome?.executablePath,
  args: ["--use-mock-keychain", "--password-store=basic"],
});
const page = await browser.newPage({
  viewport: hoch ? { width: 375, height: 667 } : { width: 1280, height: 800 },
});
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}/examples/restwert/?bahn=${bahn}`);
await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
await page.waitForTimeout(1500);
const data = await page.evaluate(`(async () => {
  const R = "/examples/restwert/";
  const s = window.game.scene.getScenes(true)[0];
  const [{ kursrand }, { bandenplan }, sw, { zufall, strassenStil }, { korridorFuer }, courses, { reihe, sperre }, hof, { wuerfel }] = await Promise.all([
    import(R + "kursrand.ts"), import(R + "bandenplan.ts"), import(R + "stadtwelt.ts"), import(R + "anfahrtsbild-gelaende.ts"), import(R + "stadtkorridor.ts"), import(R + "bahnen.json?import"), import(R + "abrissplan.ts"),
    import(R + "hofplan.ts"), import(R + "wuestenfels.ts")]);
  const [{ wasserlauf }, { flussbild }, { requisitenbild }, { eisWelt }, { einfahrtFrei, einfahrtPunkt }] = await Promise.all([
    import(R + "wasserlauf.ts"), import(R + "flussbild.ts"), import(R + "anfahrtsbild-requisiten.ts"), import(R + "naturwelt.ts"), import(R + "anfahrtsbild-marken.ts")]);
  const id = "${bahn}", height = s.ground.height ?? 180, bahn = s.bahn, course = courses.default[id];
  const torY = height * 0.6 + course.park[1];
  const waende = kursrand(bahn, height, torY);
  const korridor = korridorFuer(course, height);
  const info = { bahn, height, id, torY, korridor, biom: bahn.biom };
  const pts = waende.flatMap((w) => [w.von, w.bis]);
  const r = { x: Math.floor(Math.min(...pts.map((p) => p.x))) - 168, y: Math.floor(Math.min(...pts.map((p) => p.y))) - 210 };
  r.w = Math.ceil(Math.max(...pts.map((p) => p.x))) - r.x + 168; r.h = Math.ceil(Math.max(...pts.map((p) => p.y))) - r.y + 168;
  // No block in the house a passage runs through: \`bauFrei\` only keeps blocks off the road, and the game's
  // own picture draws that house over whatever stands there. Backlot had one, with its roof on the passage.
  const haus = bahn.abkuerzung?.haus ?? [], hx = haus.map((p) => p.x), hy = haus.map((p) => p.y);
  const imHaus = (b) => haus.length > 0 && b.x + b.w / 2 > Math.min(...hx) && b.x - b.w / 2 < Math.max(...hx) &&
    b.y + b.d / 2 > Math.min(...hy) && b.y - b.d / 2 - b.h < Math.max(...hy);
  const stadt = bahn.biom === "stadt";
  const bauten = stadt ? sw.stadtBauten(r, info, zufall(id)).filter((b) => !imHaus(b)) : [];
  // Outside the city the game paints the approach's land itself: its water, the models it places (\`requisitenbild\`)
  // and, on the ice, the pressure ridges. They draw from one random stream in this order, as \`anfahrtsbild.ts\` does.
  const lauf = wasserlauf(id, height, bahn), z = zufall(id), leinwand = document.createElement("canvas").getContext("2d");
  flussbild(leinwand, lauf, bahn.biom, r, z);
  const atlas = [0, 1, 2].filter((i) => s.textures.exists("anlaufrequisiten-" + i)).map((i) => s.textures.get("anlaufrequisiten-" + i).getSourceImage());
  const requisiten = stadt ? [] : requisitenbild(leinwand, atlas, r, { ...info, lauf }, z);
  const grate = bahn.biom === "eis" ? eisWelt(leinwand, r, { ...info, lauf }, z) : [];
  // Parked cars along the kerb, drawn in the same places as \`parker\` in stadtlicht.ts paints them.
  const parker = bauten.flatMap((b) => {
    const z = wuerfel(b.seed + 23), wagen = [];
    for (let x = b.x - b.w / 2 + 2; x + 13 < b.x + b.w / 2; x += 17) {
      if (z() < 0.5) continue;
      wagen.push({ x: x + 6.5, y: b.y + b.d / 2 + 5.6, farbe: Math.floor(z() * 4) });
    }
    return wagen;
  });
  return JSON.parse(JSON.stringify({
    id, height, torY, rect: r,
    bahn: { punkte: bahn.punkte, links: bahn.links, rechts: bahn.rechts, breite: bahn.breite, tor: bahn.tor, abkuerzung: bahn.abkuerzung, abzweige: bahn.abzweige },
    waende, stuecke: bandenplan(waende.filter((w) => !w.bruch && !w.unsichtbar), info),
    bauten, parker, lampen: stadt ? sw.laternenOrte(info) : [],
    biom: bahn.biom, lauf, requisiten, grate,
    // What stands in the yard: the game's own models, which the picture takes over.
    kulisse: hof.scenery(height, hof.fixtures(height, course), course),
    // The road through the yard to the parking bay, as \`anlaufBoden\` leads it on a course with a backdrop and
    // without a pit: from the gate past the yard's start point. The desert's yards lead it differently.
    hofweg: { breite: strassenStil(bahn, course).breite, punkte: [...bahn.punkte.slice(-2),
      { x: course.start[0], y: height * 0.6 + course.start[1] },
      { x: 146, y: height * 0.6 + (course.start[1] + course.park[1]) * 0.35 },
      { x: course.park[0], y: height * 0.6 + course.park[1] }] },
    // The road the car came by, from far outside to the tee, where the tee is open behind (\`anlaufBoden\`).
    einfahrt: einfahrtFrei(bahn, height) ? [einfahrtPunkt(bahn.punkte, 1400), bahn.punkte[0], bahn.punkte[1]] : undefined,
    // What runs through a city yard beside the course: a street, a track, the depot's sidings or a building pit.
    korridor,
    reihe: reihe(bahn), sperre: sperre(bahn), course,
  }));
})()`);
writeFileSync(out, JSON.stringify(data, null, 1));
console.log(
  Object.keys(data),
  "waende",
  data.waende.length,
  "stuecke",
  data.stuecke.length,
  "bauten",
  data.bauten.length,
  "lampen",
  data.lampen.length,
  "kulisse",
  data.kulisse.map((/** @type {{ mesh: string }} */ m) => m.mesh).join(" "),
  "parker",
  data.parker.length,
  JSON.stringify(data.rect),
);
await browser.close();
