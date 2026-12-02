import type { Anlauf, Punkt } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { einfahrtFrei, einfahrtPunkt, segAbstand } from "./anfahrtsbild-marken";
import { stueckbild } from "./bandenbild";
import { HOF, wegNah, type Gelaende } from "./bandenplan";
import { WIDTH } from "./bildraum";
import * as bau from "./hofbauten";
import { eisband, felsband, saumstueck, urwald } from "./hofnatur";
import { blockiertKorridor, kreuztWand } from "./stadtkorridor";
import { imPolygon, type Wasserlauf } from "./wasserlauf";

export type Hofgelaende = Gelaende & { torY: number; lauf?: Wasserlauf };
type Stift = CanvasRenderingContext2D;
type Zufall = () => number;
type Maler = { breit: [number, number]; mal: (g: Stift, o: bau.Bau) => void };

// What may stand along a yard's north edge. Each course leans on one of its biome's kinds.
const REIHEN: Record<Anlauf["biom"], Maler[]> = {
  wueste: [
    { breit: [34, 58], mal: (g, o) => bau.halle(g, o, bau.HALLEN.wueste) },
    { breit: [27, 81], mal: (g, o) => bau.container(g, o, bau.KISTEN.wueste) },
    { breit: [30, 62], mal: bau.schrottwand },
    { breit: [44, 92], mal: felsband },
  ],
  dschungel: [
    { breit: [44, 96], mal: urwald },
    { breit: [25, 38], mal: bau.holzpolter },
    { breit: [30, 46], mal: (g, o) => bau.halle(g, o, bau.HALLEN.dschungel) },
  ],
  eis: [
    { breit: [22, 36], mal: (g, o) => bau.halle(g, o, bau.HALLEN.eis) },
    { breit: [27, 81], mal: (g, o) => bau.container(g, o, bau.KISTEN.eis) },
    { breit: [40, 90], mal: eisband },
  ],
  stadt: [
    { breit: [38, 64], mal: bau.hinterhaus },
    { breit: [32, 62], mal: (g, o) => bau.halle(g, o, bau.HALLEN.stadt) },
    { breit: [36, 66], mal: bau.plakatwand },
    { breit: [27, 54], mal: (g, o) => bau.container(g, o, bau.KISTEN.stadt) },
  ],
};

// Roads, the tee entry, the tow gate, crossing traffic and open water stay clear of scenery.
function gesperrt(info: Hofgelaende, p: Punkt, rand: number) {
  const { bahn, height, korridor, lauf, torY } = info,
    weit = bahn.breite / 2 + rand;
  if (wegNah(p, bahn) < weit) return true;
  if (einfahrtFrei(bahn, height) && segAbstand(p, bahn.punkte[0], einfahrtPunkt(bahn.punkte, 1400)) < weit)
    return true;
  if (p.x > WIDTH - 8 && Math.abs(p.y - torY) < 44 + rand) return true;
  return blockiertKorridor(korridor, p.x, p.y, rand) || (!!lauf && imPolygon(p, lauf.ufer));
}

function zaun(g: Stift, info: Hofgelaende, z: Zufall, belegt: [number, number][]) {
  const arten = HOF[info.biom],
    art = arten[Math.floor(z() * arten.length)],
    n = Math.round(WIDTH / 14),
    laenge = WIDTH / n;
  for (let i = 0; i < n; i++) {
    const x = i * laenge,
      nass = [-6, -14, -22].some((y) => !!info.lauf && imPolygon({ x: x + laenge / 2, y }, info.lauf.ufer));
    if (kreuztWand(info.korridor, x + laenge / 2, 0)) continue;
    if (belegt.some(([von, bis]) => x >= von - 2 && x + laenge <= bis + 2)) continue;
    const kai = nass && info.biom === "eis" ? "poller" : art;
    stueckbild(
      g,
      { x, y: 0, a: 0, laenge, nr: i, art: kai, bande: false, seite: 1, anfang: false },
      info.biom,
    );
  }
}

function nordreihe(info: Hofgelaende, z: Zufall) {
  const liste = REIHEN[info.biom],
    haupt = liste[Math.floor(z() * liste.length)],
    bauten: (bau.Bau & { mal: Maler["mal"] })[] = [];
  for (let x = -9 - z() * 5; x < WIDTH + 4;) {
    const m = z() < 0.55 ? haupt : liste[Math.floor(z() * liste.length)],
      w = Math.min(m.breit[0] + z() * (m.breit[1] - m.breit[0]), WIDTH + 13 - x),
      seed = Math.floor(z() * 1e9);
    let frei = w > m.breit[0] * 0.6;
    for (let u = x; frei && u <= x + w; u += 4)
      frei = !gesperrt(info, { x: u, y: -3 }, 3) && !gesperrt(info, { x: u, y: -13 }, 3);
    if (frei) bauten.push({ x, w, seed, mal: m.mal });
    x += frei ? w + (z() < 0.3 ? 2 + z() * 6 : 0.6) : 10;
  }
  return bauten;
}

function saum(g: Stift, info: Hofgelaende, z: Zufall) {
  const h = info.height,
    stellen: { x: number; y: number; s: number }[] = [];
  for (let x = 4; x < WIDTH; x += 9 + z() * 28) stellen.push({ x, y: h + 4.5 + z() * 5, s: z() });
  for (let y = 8; y < h; y += 12 + z() * 30) {
    stellen.push({ x: -4.5 - z() * 5, y, s: z() });
    stellen.push({ x: WIDTH + 4.5 + z() * 5, y: y + z() * 6, s: z() });
  }
  for (const x of [-6, WIDTH + 6]) stellen.push({ x, y: h + 6.5, s: 1.7 });
  stellen.sort((p, q) => p.y - q.y);
  for (const p of stellen) if (!gesperrt(info, p, 5)) saumstueck(g, info.biom, p, z);
}

// Everything that softens the yard's rectangle from outside. It lies under the live models.
export function hofkulisse(g: Stift, info: Hofgelaende) {
  const z = zufall(info.id + "-hof");
  const bauten = nordreihe(info, z);
  zaun(
    g,
    info,
    z,
    bauten.map((o) => [o.x, o.x + o.w]),
  );
  for (const o of bauten) o.mal(g, o);
  saum(g, info, z);
}
