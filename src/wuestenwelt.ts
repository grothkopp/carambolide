import type { Anlauf } from "./anfahrten";
import { zufall, type Rechteck } from "./anfahrtsbild-gelaende";
import { segAbstand } from "./abzweig";
import { baumFrei } from "./naturwelt";
import type { Wasserlauf } from "./wasserlauf";
import { tafelberg, wuerfel, type Platz } from "./wuestenfels";
import { abschlagreihe, agave, bunker, kaktus, klecks, tafel } from "./wuestenschmuck";

type Stift = CanvasRenderingContext2D;
type Info = { bahn: Anlauf; height: number; id: string; torY: number; lauf?: Wasserlauf };
type Ding = { y: number; mal: () => void };
const TOENE = ["rgba(205, 128, 84, 0.42)", "rgba(250, 205, 150, 0.5)", "rgba(222, 143, 96, 0.4)"];

function toene(g: Stift, r: Rechteck, height: number, z: () => number) {
  for (let i = 0; i < 30; i++) {
    const rad = 50 + z() * 120,
      x = r.x + rad * 1.15 + z() * (r.w - rad * 2.3),
      y = r.y + rad * 0.7 + z() * (r.h - rad * 1.4);
    if (x + rad > -50 && x - rad < 370 && y + rad * 0.7 > -50 && y - rad * 0.7 < height + 50) continue;
    g.fillStyle = TOENE[i % TOENE.length];
    klecks(g, { x, y, r: rad }, z);
    g.fill();
  }
}

function gewaechs(g: Stift, p: Platz): Ding[] {
  const z = wuerfel(p.seed),
    dinge: Ding[] = [];
  for (let i = 0; i < 2 + Math.floor(z() * 3); i++) {
    const x = p.x + (z() - 0.5) * p.r * 1.7,
      y = p.y + (z() - 0.5) * p.r,
      hoch = z() < 0.45,
      mass = hoch ? 11 + z() * 9 : 3.6 + z() * 3,
      seed = Math.floor(z() * 1e9);
    dinge.push({ y, mal: () => (hoch ? kaktus : agave)(g, x, y, mass, wuerfel(seed)) });
  }
  return dinge;
}

function tafeln(info: Info, frei: (x: number, y: number, radius: number) => boolean) {
  const p = info.bahn.punkte,
    aus = info.bahn.breite / 2 + 17,
    stellen: { x: number; y: number; text: string }[] = [];
  let weg = 0,
    marke = 150;
  for (let i = p.length - 1; i > 0; i--) {
    const a = p[i],
      b = p[i - 1],
      len = Math.hypot(b.x - a.x, b.y - a.y);
    for (; marke < weg + len; marke += 150) {
      const t = (marke - weg) / len;
      const ort = [1, -1]
        .map((s) => ({
          x: a.x + (b.x - a.x) * t - (s * aus * (b.y - a.y)) / len,
          y: a.y + (b.y - a.y) * t + (s * aus * (b.x - a.x)) / len,
        }))
        .find((o) => frei(o.x, o.y, 6));
      if (ort) stellen.push({ ...ort, text: String(marke / 3) });
    }
    weg += len;
  }
  return stellen;
}

// The desert around the club: table mountains, raked bunkers, a driving range and distance boards.
// Off a shortcut's way across the land: on Loading Yard a cactus stood in its middle (Stefan, 7 December 2026).
function abseits(info: Info, x: number, y: number, radius: number) {
  const k = info.bahn.abkuerzung;
  return !k || segAbstand({ x, y }, k.von, k.bis) > k.breite / 2 + radius + 4;
}

export function wuestenWelt(g: Stift, r: Rechteck, info: Info) {
  const z = zufall(info.id + "-wueste"),
    belegt: Platz[] = [],
    dinge: Ding[] = [];
  const frei = (x: number, y: number, radius: number) =>
    abseits(info, x, y, radius) &&
    x - radius > r.x + 6 &&
    x + radius < r.x + r.w - 6 &&
    y - radius * 1.7 > r.y + 6 &&
    y + radius < r.y + r.h - 6 &&
    baumFrei(x, y, radius, info, []) &&
    belegt.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + radius + 4);
  function platz(radius: number, mal: (p: Platz) => Ding[] | void) {
    for (let i = 0; i < 60; i++) {
      const x = r.x + z() * r.w,
        y = r.y + z() * r.h;
      if (!frei(x, y, radius)) continue;
      const p = { x, y, r: radius, seed: Math.floor(z() * 1e9) };
      belegt.push(p);
      dinge.push(...(mal(p) ?? []));
      return;
    }
  }
  const einzeln = (zeichne: (g: Stift, p: Platz) => void) => (p: Platz) => [
    { y: p.y, mal: () => zeichne(g, p) },
  ];
  for (const radius of [78, 60, 46, 38, 30]) platz(radius + z() * 10, einzeln(tafelberg));
  platz(46, einzeln(abschlagreihe));
  for (const radius of [34, 27, 23]) platz(radius, einzeln(bunker));
  for (const t of tafeln(info, frei)) {
    belegt.push({ x: t.x, y: t.y, r: 9, seed: 0 });
    dinge.push({ y: t.y, mal: () => tafel(g, t.x, t.y, t.text) });
  }
  for (let i = 0; i < (r.w * r.h) / 16000; i++) platz(13, (p) => gewaechs(g, p));
  return {
    sperren: belegt,
    grund: () => toene(g, r, info.height, zufall(info.id + "-sand")),
    zeichnen() {
      dinge.sort((a, b) => a.y - b.y);
      for (const d of dinge) d.mal();
    },
  };
}
