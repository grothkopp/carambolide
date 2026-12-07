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
  args: ["--use-mock-keychain", "--password-store=basic", "--mute-audio"],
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
  const [{ kursrand }, { bandenplan }, sw, { zufall, strassenStil }, { korridorFuer }, courses, { reihe, sperre }, hof, { wuerfel, tafelberg }] = await Promise.all([
    import(R + "kursrand.ts"), import(R + "bandenplan.ts"), import(R + "stadtwelt.ts"), import(R + "anfahrtsbild-gelaende.ts"), import(R + "stadtkorridor.ts"), import(R + "bahnen.json?import"), import(R + "abrissplan.ts"),
    import(R + "hofplan.ts"), import(R + "wuestenfels.ts")]);
  const [{ wasserlauf }, { flussbild }, { requisitenbild }, { eisWelt, dschungelWelt }, { einfahrtFrei, einfahrtPunkt }, { wuestenWelt }] = await Promise.all([
    import(R + "wasserlauf.ts"), import(R + "flussbild.ts"), import(R + "anfahrtsbild-requisiten.ts"), import(R + "naturwelt.ts"), import(R + "anfahrtsbild-marken.ts"),
    import(R + "wuestenwelt.ts")]);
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
  // The desert lays out its own land first (\`wuestenWelt\`, a random stream of its own) and keeps the models off it.
  const wueste = bahn.biom === "wueste" ? wuestenWelt(leinwand, r, { ...info, lauf }) : undefined;
  const requisiten = stadt ? [] : requisitenbild(leinwand, atlas, r, { ...info, lauf, sperren: wueste?.sperren }, z);
  // What each place of the desert holds, told by the radius it asked for, and each thing's shape from the dice
  // the game's drawing rolls (\`wuestenwelt.ts\`, \`wuestenfels.ts\`, \`wuestenschmuck.ts\`).
  const berg = (p, sockel = 0) => {
    const w = wuerfel(p.seed), hoch = p.r * (0.46 + w() * 0.22);
    const form = Array.from({ length: 11 }, (_, i) => ({ a: ((i + w() * 0.5) / 11) * Math.PI * 2, d: 0.8 + w() * 0.28 }));
    // Whether a smaller one stands on it comes late in its dice: counted by how often the drawing fills a plateau.
    let daecher = 0;
    if (!sockel) tafelberg(new Proxy(leinwand, {
      get: (t, k) => (typeof t[k] === "function" ? t[k].bind(t) : t[k]),
      set: (t, k, v) => { daecher += k === "fillStyle" && v === "#f09c73"; t[k] = v; return true; },
    }), p);
    return [{ art: "tafelberg", x: p.x, y: p.y, r: p.r, hoch, sockel, form },
      ...(daecher > 1 ? berg({ x: p.x - p.r * 0.16, y: p.y + p.r * 0.04, r: p.r * 0.44, seed: p.seed + 7 }, hoch) : [])];
  };
  const marke = (t) => {
    // A distance board's number: how far along the course from the gate it stands, in steps of 150.
    // It stands \`aus\` beside the stretch it counts on (\`tafeln\`).
    const q = bahn.punkte, aus = bahn.breite / 2 + 17; let weg = 0, best = [1e9, 0];
    for (let i = q.length - 1; i > 0; i--) {
      const a = q[i], b = q[i - 1], len = Math.hypot(b.x - a.x, b.y - a.y);
      const u = Math.max(0, Math.min(1, ((t.x - a.x) * (b.x - a.x) + (t.y - a.y) * (b.y - a.y)) / len / len));
      const d = Math.hypot(a.x + (b.x - a.x) * u - t.x, a.y + (b.y - a.y) * u - t.y);
      if (Math.abs(d - aus) < best[0]) best = [Math.abs(d - aus), weg + u * len];
      weg += len;
    }
    return String(Math.round(best[1] / 150) * 50);
  };
  const wuestenland = (wueste?.sperren ?? []).flatMap((p) => {
    const w = wuerfel(p.seed);
    if (p.r === 13) return Array.from({ length: 2 + Math.floor(w() * 3) }, () => {
      const x = p.x + (w() - 0.5) * p.r * 1.7, y = p.y + (w() - 0.5) * p.r, hoch = w() < 0.45,
        mass = hoch ? 11 + w() * 9 : 3.6 + w() * 3, k = wuerfel(Math.floor(w() * 1e9));
      return hoch ? { art: "kaktus", x, y, mass, arme: k() < 0.75 ? [0.4, -(0.26 + k() * 0.22)] : [-0.4] }
        : { art: "agave", x, y, mass, blaetter: 7 + Math.floor(k() * 3), dreh: k() * Math.PI * 2 };
    });
    if (p.r === 9 && p.seed === 0) return [{ art: "tafel", x: p.x, y: p.y, text: marke(p) }];
    if ([34, 27, 23].includes(p.r)) return [{ art: "bunker", x: p.x, y: p.y, r: p.r, dreh: wuerfel(p.seed + 1)() * 3,
      punkte: Array.from({ length: 9 }, (_, i) => { const d = p.r * (0.72 + w() * 0.42), a = (i / 9) * Math.PI * 2;
        return { x: p.x + 0.9 + Math.cos(a) * d, y: p.y + 1.1 + Math.sin(a) * d * 0.6 }; }) }];
    if (p.r === 46) { const neigung = 0.16 + w() * 0.14, start = Math.floor(w() * 5);
      return Array.from({ length: 5 }, (_, i) => ({ art: "wrack", x: p.x + (i - 2) * 17, y: p.y + (i - 2) * 4.5, lack: (start + i) % 5, neigung: neigung + w() * 0.1 })); }
    return berg(p);
  });
  const grate = bahn.biom === "eis" ? eisWelt(leinwand, r, { ...info, lauf }, z) : [];
  // The jungle's trees: where each stands, how wide its crown is and which of three greens it has.
  const baeume = bahn.biom === "dschungel" ? dschungelWelt(leinwand, r, { ...info, lauf }, z) : [];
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
    bahn: { punkte: bahn.punkte, links: bahn.links, rechts: bahn.rechts, breite: bahn.breite, tor: bahn.tor, abkuerzung: bahn.abkuerzung, abzweige: bahn.abzweige, skatepark: bahn.skatepark },
    waende, stuecke: bandenplan(waende.filter((w) => !w.bruch && !w.unsichtbar), info),
    bauten, parker, lampen: stadt ? sw.laternenOrte(info) : [],
    biom: bahn.biom, lauf, requisiten, grate, wuestenland, baeume,
    // What stands in the yard: the game's own models, which the picture takes over.
    kulisse: hof.scenery(height, hof.fixtures(height, course), course),
    // The road through the yard to the parking bay, as \`anlaufBoden\` leads it on a course with a backdrop and
    // without a pit: from the gate past the yard's start point. The practice yard's asphalt swings south of the
    // tee, and a desert pit's road runs round its south rim.
    hofweg: { breite: strassenStil(bahn, course).breite, befestigt: strassenStil(bahn, course).dashes, punkte: [...(course.ground === "ground"
      ? [bahn.punkte.at(-2), ...[[-42, 3], [-10, 17], [22, 22], [73, 21], [145, -37]].map(([x, y]) => ({ x, y: height * 0.6 + y }))]
      : [...bahn.punkte.slice(-2), ...("pit" in course
        ? [{ x: 74, y: height * 0.6 + 22 }, { x: "tipper" in course ? 174 : 160, y: height * 0.6 + 44 }]
        : [{ x: course.start[0], y: height * 0.6 + course.start[1] },
          { x: 146, y: height * 0.6 + (course.start[1] + course.park[1]) * 0.35 }])]),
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
