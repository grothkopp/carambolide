import type { Anlauf, Punkt } from "./anfahrten";
import type { SmallProp } from "./kleinteileplan";
import { imPolygon } from "./wasserlauf";

// Branches off an approach (`abzweige.json`, Stefan, 5 December 2026): narrower roads that leave the main line at
// one of its stops and either rejoin it further on or end in a dead end. Each has banks of its own; where two
// roads meet, the banks that would cross the other road are left out, so the car drives from one into the other.
export type Abzweig = {
  punkte: Punkt[];
  breite: number;
  sackgasse: boolean;
  // A police side street holds no scrap.
  koeder: boolean;
  links: Punkt[];
  rechts: Punkt[];
};
type Wand = { von: Punkt; bis: Punkt; bande: boolean };
export type Strecke = { a: Punkt; b: Punkt; halb: number };

const SCHRITT = 2;

export function segAbstand(p: Punkt, a: Punkt, b: Punkt) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

// Every leg a car can drive, the main line first, each with its half width.
export function strecken(bahn: { punkte: Punkt[]; breite: number; abzweige: Abzweig[] }): Strecke[] {
  const legs = (punkte: Punkt[], breite: number) =>
    punkte.slice(1).map((b, i) => ({ a: punkte[i], b, halb: breite / 2 }));
  return [...legs(bahn.punkte, bahn.breite), ...bahn.abzweige.flatMap((z) => legs(z.punkte, z.breite))];
}

// The shortest way from `p` to any road's centre line, less that road's half width: negative on a road.
export function wegAbstand(p: Punkt, liste: Strecke[]) {
  let nah = Infinity;
  for (const s of liste) nah = Math.min(nah, segAbstand(p, s.a, s.b) - s.halb);
  return nah;
}

// A wall without the runs that lie on another road, sampled every SCHRITT units.
function ausserhalb<W extends Wand>(w: W, drin: (p: Punkt) => boolean): W[] {
  const n = Math.max(1, Math.ceil(Math.hypot(w.bis.x - w.von.x, w.bis.y - w.von.y) / SCHRITT));
  const an = (t: number) => ({ x: w.von.x + (w.bis.x - w.von.x) * t, y: w.von.y + (w.bis.y - w.von.y) * t });
  const runs: W[] = [];
  let offen: W | undefined;
  // A cut run reaches one step into the other road, so the two banks meet without a gap.
  const rein = 1 / n;
  for (let i = 0; i < n; i++) {
    if (drin(an((i + 0.5) / n))) {
      if (offen) offen.bis = an(Math.min(1, i / n + rein));
      offen = undefined;
      continue;
    }
    if (offen) offen.bis = an((i + 1) / n);
    else runs.push((offen = { ...w, von: an(Math.max(0, i / n - (i ? rein : 0))), bis: an((i + 1) / n) }));
  }
  return runs;
}

// The ground between a road's banks.
const flaeche = (z: { links: Punkt[]; rechts: Punkt[] }) => [...z.links, ...[...z.rechts].reverse()];

// The main line's banks open where a branch leaves or joins it; each branch brings its banks, open where they lie on
// another road, between that road's banks, and a dead end is closed across its last stop.
export function abzweigWaende<W extends Wand>(
  waende: W[],
  bahn: { links: Punkt[]; rechts: Punkt[]; abzweige: Abzweig[] },
): W[] {
  if (!bahn.abzweige.length) return waende;
  const flaechen = [flaeche(bahn), ...bahn.abzweige.map(flaeche)];
  const auf = (ausser: number) => (p: Punkt) => flaechen.some((f, j) => j !== ausser && imPolygon(p, f));
  const neu = waende.flatMap((w) => (w.bande ? ausserhalb(w, auf(0)) : [w]));
  for (const [i, z] of bahn.abzweige.entries()) {
    const eigene: Wand[] = [];
    for (const seite of [z.links, z.rechts])
      for (let k = 1; k < seite.length; k++) eigene.push({ von: seite[k - 1], bis: seite[k], bande: true });
    if (z.sackgasse) eigene.push({ von: z.links.at(-1)!, bis: z.rechts.at(-1)!, bande: true });
    for (const w of eigene) neu.push(...(ausserhalb(w, auf(i + 1)) as W[]));
  }
  return neu;
}

const SCHROTT: Record<Anlauf["biom"], SmallProp["mesh"][]> = {
  wueste: ["oilDrum", "roadTyre", "slatBox", "ochreDrum", "roadTyre", "blueDrum"],
  dschungel: ["slatBox", "roadTyre", "ochreDrum", "slatBox", "oilDrum", "roadTyre"],
  eis: ["roadTyre", "blueDrum", "slatBox", "roadTyre", "oilDrum", "slatBox"],
  stadt: ["yardCone", "slatBox", "blueDrum", "yardCone", "roadTyre", "yardCone"],
};

// Scrap that makes a branch worth driving into (Stefan, 6 December 2026): a dead end holds six pieces in a line down
// its last stretch, so one flick down it smashes all six, spells KAPUTT and gets the flick back; a branch that rejoins
// the road holds three in the middle of its last stretch.
export function koeder(bahn: { biom: Anlauf["biom"]; abzweige: Abzweig[] }): SmallProp[] {
  return bahn.abzweige.flatMap((z) => {
    if (!z.koeder) return [];
    const [v, e] = z.punkte.slice(-2),
      l = Math.hypot(e.x - v.x, e.y - v.y),
      u = { x: (e.x - v.x) / l, y: (e.y - v.y) / l },
      zahl = z.sackgasse ? 6 : 3;
    return SCHROTT[bahn.biom].slice(0, zahl).map((mesh, k) => {
      const weg = z.sackgasse ? l - 14 - 9 * k : l / 2 + 12 * (k - 1),
        quer = k % 2 ? 3 : -3;
      return {
        mesh,
        x: v.x + u.x * weg - u.y * quer,
        y: v.y + u.y * weg + u.x * quer,
        size: 7.6,
        angle: k * 1.1,
      };
    });
  });
}
