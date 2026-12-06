import type { Punkt } from "./anfahrten";
import type { Stueck } from "./bandenplan";
import type { Haus } from "./stadtlicht";

// The city of the live studies as triangles: what `werkstatt/nachtrender/szene.py` builds in Blender, built here
// from the same data. Space is the shaders' (`RAUM` in livelicht-glsl.ts): metres, x right, y down the screen along
// the ground stretched by 1 / 0.78, z up. A vertex is position, normal and material: 7 numbers.
export const M = 1 / 7.3,
  STAUCH = 0.78,
  STOFFE = [
    "asphalt",
    "pflaster",
    "beton",
    "rot",
    "weiss",
    "stahl",
    "dunkelstahl",
    "gelb",
    "holz",
    "ziegel",
    "wand",
    "dach",
    "birne",
    "strich",
    "neon",
    "laden",
    "reflektor",
  ] as const;
type Stoff = (typeof STOFFE)[number];
type V3 = [number, number, number];
export type Rechteck = { x: number; y: number; w: number; h: number };
export type Stadtdaten = {
  rect: Rechteck;
  height: number;
  strasse: Punkt[];
  mitte: Punkt[];
  gasse?: { von: Punkt; bis: Punkt; breite: number; haus: Punkt[] };
  stuecke: Stueck[];
  bauten: Haus[];
  lampen: Punkt[];
};

const ECKEN = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ],
  SEITEN = [
    [0, 1, 2, 3],
    [7, 6, 5, 4],
    [0, 4, 5, 1],
    [1, 5, 6, 2],
    [2, 6, 7, 3],
    [3, 7, 4, 0],
  ];

// Ear clipping: the indices of a simple polygon's triangles.
export function dreiecke(p: Punkt[]) {
  const rest = p.map((_, i) => i),
    out: number[] = [],
    flaeche = p.reduce((s, a, i) => s + a.x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * a.y, 0),
    dreh = Math.sign(flaeche) || 1,
    kreuz = (a: Punkt, b: Punkt, c: Punkt) => ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) * dreh;
  let schutz = p.length * p.length;
  while (rest.length > 3 && schutz-- > 0)
    for (let i = 0; i < rest.length; i++) {
      const [a, b, c] = [-1, 0, 1].map((d) => rest[(i + d + rest.length) % rest.length]);
      if (kreuz(p[a], p[b], p[c]) <= 0) continue;
      const innen = rest.some(
        (j) =>
          j !== a &&
          j !== b &&
          j !== c &&
          kreuz(p[a], p[b], p[j]) >= 0 &&
          kreuz(p[b], p[c], p[j]) >= 0 &&
          kreuz(p[c], p[a], p[j]) >= 0,
      );
      if (innen) continue;
      out.push(a, b, c);
      rest.splice(i, 1);
      break;
    }
  return [...out, ...rest];
}

export class Bau {
  readonly daten: number[] = [];

  private dreieck(stoff: Stoff, a: V3, b: V3, c: V3, aussen?: V3) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      l = Math.hypot(...n) || 1,
      // The normal points away from the box's middle, or up for flat ground.
      weg = aussen
        ? Math.sign(n[0] * aussen[0] + n[1] * aussen[1] + n[2] * aussen[2]) || 1
        : Math.sign(n[2]) || 1,
      nr = STOFFE.indexOf(stoff);
    for (const p of [a, b, c])
      this.daten.push(...p, (n[0] / l) * weg, (n[1] / l) * weg, (n[2] / l) * weg, nr);
  }

  flaeche(stoff: Stoff, punkte: Punkt[], z: number) {
    const ecken = punkte.map((p): V3 => [p.x * M, (p.y * M) / STAUCH, z]),
      nr = dreiecke(punkte);
    for (let i = 0; i < nr.length; i += 3)
      this.dreieck(stoff, ecken[nr[i]], ecken[nr[i + 1]], ecken[nr[i + 2]]);
  }

  // A box along a ground direction: `mitte` and `mass` (length, width) in game units on the ground; `hoch` is its
  // bottom and top in metres, then how far it stands to the side and how much its top narrows.
  box(stoff: Stoff, mitte: number[], laengs: number[], mass: number[], hoch: number[]) {
    const [z0, z1, quer = 0, fase = 0] = hoch;
    const l = Math.hypot(laengs[0], laengs[1]) || 1,
      [ux, uy] = [laengs[0] / l, laengs[1] / l],
      u = [ux * M, (uy * M) / STAUCH],
      v = [-uy * M, (ux * M) / STAUCH],
      c = [mitte[0] * M + v[0] * quer, (mitte[1] * M) / STAUCH + v[1] * quer],
      ecken: V3[] = [];
    for (const [z, s] of [
      [z0, 1],
      [z1, 1 - fase],
    ])
      for (const [a, b] of ECKEN)
        ecken.push([
          c[0] + (u[0] * a * mass[0]) / 2 + (v[0] * b * mass[1] * s) / 2,
          c[1] + (u[1] * a * mass[0]) / 2 + (v[1] * b * mass[1] * s) / 2,
          z,
        ]);
    const kern = [c[0], c[1], (z0 + z1) / 2];
    for (const q of SEITEN) {
      const m = q.reduce((s, i) => s.map((w, k) => w + ecken[i][k] / 4), [0, 0, 0]),
        aussen: V3 = [m[0] - kern[0], m[1] - kern[1], m[2] - kern[2]];
      this.dreieck(stoff, ecken[q[0]], ecken[q[1]], ecken[q[2]], aussen);
      this.dreieck(stoff, ecken[q[0]], ecken[q[2]], ecken[q[3]], aussen);
    }
  }
}
