import type { Stueck } from "./bandenplan";
import { Bau, type Stadtdaten } from "./stadtbau";
import type { Haus } from "./stadtlicht";

// What stands in the live city, piece by piece as `werkstatt/nachtrender/szene.py` builds it for the render.
const HOCH = Math.sin(Math.acos(0.78)),
  M = 1 / 7.3,
  LAMPE = 4.25;

function boden(b: Bau, d: Stadtdaten) {
  const r = d.rect,
    weit = 60;
  b.flaeche(
    "pflaster",
    [
      { x: r.x - weit, y: r.y - weit },
      { x: r.x + r.w + weit, y: r.y - weit },
      { x: r.x + r.w + weit, y: r.y + r.h + weit },
      { x: r.x - weit, y: r.y + r.h + weit },
    ],
    0,
  );
  b.flaeche("asphalt", d.strasse, 0.012);
  b.box("asphalt", [160, d.height / 2], [1, 0], [320, d.height], [0, 0.012]);
  if (d.gasse) {
    const { von, bis, breite } = d.gasse,
      weg = [bis.x - von.x, bis.y - von.y];
    b.box(
      "asphalt",
      [(von.x + bis.x) / 2, (von.y + bis.y) / 2],
      weg,
      [Math.hypot(...weg), breite],
      [0, 0.014],
    );
  }
  // The centre line: dashes down the middle of the road.
  for (let i = 0; i < d.mitte.length - 1; i++) {
    const a = d.mitte[i],
      weg = [d.mitte[i + 1].x - a.x, d.mitte[i + 1].y - a.y],
      lang = Math.hypot(...weg);
    for (let t = 10; t + 9 < lang - 6; t += 22)
      b.box(
        "strich",
        [a.x + (weg[0] / lang) * (t + 4.5), a.y + (weg[1] / lang) * (t + 4.5)],
        weg,
        [9, 1.1],
        [0.013, 0.016],
      );
  }
}

type Teil = (b: Bau, s: Stueck, m: number[], u: number[]) => void;

// A barrier with a foot and a narrower top: plastic in red and white, or concrete with a yellow mark.
const barriere: Teil = (b, s, m, u) => {
  const farbe = s.art === "block" ? "beton" : s.nr % 2 ? "rot" : "weiss";
  b.box(farbe, m, u, [s.laenge - 0.5, 4.4], [0, 0.31, 0, 0.22]);
  b.box(farbe, m, u, [s.laenge - 0.8, 2.8], [0.31, 0.81, 0, 0.47]);
  if (s.art === "block" && s.nr % 3 === 0) b.box("gelb", m, u, [2.2, 3.2], [0.34, 0.74, 0, 0.45]);
};

// Posts with a steel rail and a reflector, or with a chain.
const gelaender: Teil = (b, s, m, u) => {
  for (const e of [-0.47, 0.47])
    b.box("stahl", [m[0] + u[0] * s.laenge * e, m[1] + u[1] * s.laenge * e], u, [0.7, 0.9], [0, 0.72]);
  if (s.art === "kette") return b.box("dunkelstahl", m, u, [s.laenge, 0.3], [0.5, 0.56]);
  b.box("stahl", m, u, [s.laenge, 0.9], [0.42, 0.7, 0.7]);
  b.box("reflektor", m, u, [0.9, 0.25], [0.5, 0.62, 1.25]);
};

const TEILE: Record<string, Teil> = {
  sperre: barriere,
  block: barriere,
  planke: gelaender,
  kette: gelaender,
  bretter(b, s, m, u) {
    b.box("holz", m, u, [s.laenge - 0.3, 0.6], [0.05, 1.5]);
    b.box("holz", m, u, [0.9, 0.9], [0, 1.6]);
  },
  ziegel(b, s, m, u) {
    b.box("ziegel", m, u, [s.laenge, 2.2], [0, 1.4]);
    b.box("beton", m, u, [s.laenge, 2.8], [1.4, 1.5]);
  },
  bauzaun(b, s, m, u) {
    b.box("stahl", m, u, [s.laenge - 0.6, 0.25], [0.25, 1.7]);
    b.box("beton", m, u, [3, 1.6], [0, 0.14]);
  },
};

// One piece of a bank in its material, as the game plans it; anything else is a low concrete kerb.
function stueck(b: Bau, s: Stueck) {
  const u = [Math.cos(s.a), Math.sin(s.a)],
    m = [s.x + (u[0] * s.laenge) / 2, s.y + (u[1] * s.laenge) / 2],
    teil = TEILE[s.art];
  if (teil) teil(b, s, m, u);
  else b.box("beton", m, u, [s.laenge, 3.2], [0, s.art === "sockel" ? 0.3 : 0.5, 0, 0.15]);
}

// A seeded sequence for what stands on a roof.
function folge(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

// A block: its body, a gravel roof inside a parapet, and roof clutter. Its windows are the shader's.
function haus(b: Bau, h: Haus, nr: number) {
  const hoch = (h.h * M) / HOCH,
    z = folge(h.seed),
    ost = [1, 0];
  b.box("wand", [h.x, h.y], ost, [h.w, h.d], [0, hoch]);
  b.box("dach", [h.x, h.y], ost, [h.w - 3, h.d - 3], [hoch, hoch + 0.02]);
  for (const [sx, sy, lw, ld] of [
    [0, -h.d / 2 + 0.8, h.w, 1.6],
    [0, h.d / 2 - 0.8, h.w, 1.6],
    [-h.w / 2 + 0.8, 0, 1.6, h.d],
    [h.w / 2 - 0.8, 0, 1.6, h.d],
  ])
    b.box("beton", [h.x + sx, h.y + sy], ost, [lw, ld], [hoch, hoch + 0.45]);
  for (let i = 0; i < 2 + Math.floor(z() * 3); i++)
    b.box(
      z() < 0.5 ? "stahl" : "beton",
      [h.x + (z() - 0.5) * 0.6 * h.w, h.y + (z() - 0.5) * 0.5 * h.d],
      ost,
      [3 + z() * 6, 3 + z() * 3],
      [hoch, hoch + 0.4 + z() * 0.8],
    );
  const vorn = h.y + h.d / 2;
  if (h.stil % 3 === 0 && h.w > 44) {
    b.box("laden", [h.x, vorn + 0.2], ost, [h.w * 0.66, 0.3], [0.4, 2]);
    b.box("wand", [h.x, vorn + 1.6], ost, [h.w * 0.66 + 3, 3], [2.25, 2.4]);
  } else if ((h.seed + nr) % 2 === 0)
    b.box("neon", [h.x + (z() - 0.5) * 0.3 * h.w, vorn + 0.5], ost, [h.w * 0.45, 0.5], [2.7, 3]);
}

export function stadtszene(d: Stadtdaten) {
  const b = new Bau();
  boden(b, d);
  for (const s of d.stuecke) stueck(b, s);
  for (const [i, h] of d.bauten.entries()) haus(b, h, i);
  if (d.gasse) {
    // The block the passage runs through: a roof over it, and a body on either side of the way.
    const xs = d.gasse.haus.map((p) => p.x),
      ys = d.gasse.haus.map((p) => p.y),
      [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    b.box("wand", [(x0 + x1) / 2, (y0 + y1) / 2], [1, 0], [x1 - x0, y1 - y0], [2.6, 7.5]);
    for (const x of [x0 + 6, x1 - 6]) b.box("wand", [x, (y0 + y1) / 2], [1, 0], [12, y1 - y0], [0, 2.6]);
  }
  for (const l of d.lampen) {
    const ort = [l.x, l.y],
      ost = [1, 0];
    b.box("dunkelstahl", ort, ost, [1, 1], [0, 4.7]);
    b.box("dunkelstahl", ort, ost, [2.2, 2.2], [0, 0.5]);
    b.box("dunkelstahl", ort, ost, [3.4, 2.8], [4.7, 4.84]);
    b.box("birne", ort, ost, [2.4, 2], [4.42, 4.7]);
  }
  return { ecken: new Float32Array(b.daten), lampen: d.lampen.map((l) => [l.x, l.y, LAMPE]) };
}
