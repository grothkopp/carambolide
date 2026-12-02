import type { Anlauf, Punkt } from "./anfahrten";
import type { SmallProp } from "./kleinteileplan";

const SPERRGUT = {
  wueste: ["oilDrum", "roadTyre", "slatBox", "ochreDrum", "roadTyre", "blueDrum"],
  stadt: ["yardCone", "slatBox", "blueDrum", "yardCone", "roadTyre", "yardCone"],
} as const;

function strecke(bahn: Anlauf, i: number) {
  const a = bahn.punkte[i],
    b = bahn.punkte[i + 1],
    laenge = Math.hypot(b.x - a.x, b.y - a.y);
  return { a, laenge, dx: (b.x - a.x) / laenge, dy: (b.y - a.y) / laenge };
}

function innen(p: Punkt, rand: Punkt[]) {
  let drin = false;
  for (let i = 0, j = rand.length - 1; i < rand.length; j = i++) {
    const a = rand[i],
      b = rand[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) drin = !drin;
  }
  return drin;
}

export const korridor = (bahn: Anlauf) => [...bahn.links, ...[...bahn.rechts].reverse()];

const frei = (p: Punkt, rand: Punkt[]) =>
  [-6, 6].every((d) => innen({ x: p.x + d, y: p.y }, rand) && innen({ x: p.x, y: p.y + d }, rand));

export function sperre(bahn: Anlauf): SmallProp[] {
  if (bahn.biom !== "wueste" && bahn.biom !== "stadt") return [];
  const s = strecke(bahn, 0),
    weit = Math.max(34, 0.32 * s.laenge);
  return SPERRGUT[bahn.biom].map((mesh, i) => {
    const quer = (i - 2.5) * 0.15 * bahn.breite,
      vor = weit + (i % 2 ? 2.5 : -1.5);
    return {
      mesh,
      x: s.a.x + s.dx * vor - s.dy * quer,
      y: s.a.y + s.dy * vor + s.dx * quer,
      size: 7.6,
      angle: i * 1.1,
    };
  });
}

function pfosten(bahn: Anlauf, s: ReturnType<typeof strecke>, seite: number, mitte: number) {
  const quer = seite * 0.24 * bahn.breite;
  return Array.from({ length: 6 }, (_, n) => {
    const vor = mitte * s.laenge + (n - 2.5) * 9;
    return { x: s.a.x + s.dx * vor - s.dy * quer, y: s.a.y + s.dy * vor + s.dx * quer };
  });
}

export function reihe(bahn: Anlauf): Punkt[] {
  const rand = korridor(bahn),
    letzte = bahn.punkte.length - 2;
  const wahl = bahn.punkte
    .slice(0, -1)
    .map((_, i) => ({ i, ...strecke(bahn, i) }))
    .filter((s) => s.i > 0 && s.i < letzte)
    .sort((a, b) => b.laenge - a.laenge);
  const versuche = [...wahl, { i: 0, ...strecke(bahn, 0) }].flatMap((s) =>
    (s.i % 2 === 0 ? [-1, 1] : [1, -1]).flatMap((seite) =>
      [0.5, 0.62, 0.38, 0.72].map((mitte) => pfosten(bahn, s, seite, mitte)),
    ),
  );
  return versuche.find((reihe) => reihe.every((p) => frei(p, rand))) ?? [];
}

export function schneise(bahn: Anlauf) {
  if (bahn.biom !== "dschungel" && bahn.biom !== "eis") return [];
  const stationen: (Punkt & { dx: number; dy: number })[] = [];
  let weg = 0;
  for (let i = 0; i < bahn.punkte.length - 1 && weg < 116; i++) {
    const s = strecke(bahn, i);
    for (let t = (5 - (weg % 5)) % 5; t < s.laenge && weg + t < 116; t += 5)
      if (weg + t >= 30) stationen.push({ x: s.a.x + s.dx * t, y: s.a.y + s.dy * t, dx: s.dx, dy: s.dy });
    weg += s.laenge;
  }
  return stationen;
}
