import type { Punkt } from "./anfahrten";
import type { Wand } from "./kursrand";
import { carReach } from "./bildraum";
import { zeichneKrone } from "./naturwelt";
import { dachaufbau } from "./stadtlicht";
import { zeichneHaus } from "./stadtwelt";

// A shortcut crosses the land a road winds around. Where its straight `von`-`bis` track meets a bank, a plank
// piece replaces the bank; nothing else marks the way. Piece 1, where the track leaves the road, breaks under a
// hard hit; piece 2, where it rejoins the road, gives way to any car that reaches it. `riegel` closes the land on
// the side the road leaves open, so a car that broke through stays between the banks.
// A passage (`haus` set) runs straight through a building, a clump of trees or a hall between two lanes instead. Both its mouths
// are archways (`tor`): a car that drives in nearly straight vanishes and comes out at the other mouth in the same
// direction, however slowly it went in; one that hits at a slant bounces off like a bank.
export type Spur = {
  von: Punkt;
  bis: Punkt;
  breite: number;
  riegel: Punkt[];
  haus?: Punkt[];
};

const SCHRITT = 2;

function aufSpur(s: Spur, p: Punkt) {
  const dx = s.bis.x - s.von.x,
    dy = s.bis.y - s.von.y,
    laenge = Math.hypot(dx, dy),
    px = p.x - s.von.x,
    py = p.y - s.von.y,
    t = (px * dx + py * dy) / laenge;
  return t >= 0 && t <= laenge && Math.abs(px * dy - py * dx) / laenge <= s.breite / 2;
}

// The runs of a wall that lie on the track or off it, sampled every SCHRITT units.
function laeufe(w: Wand, s: Spur) {
  const n = Math.max(1, Math.ceil(Math.hypot(w.bis.x - w.von.x, w.bis.y - w.von.y) / SCHRITT));
  const an = (t: number) => ({ x: w.von.x + (w.bis.x - w.von.x) * t, y: w.von.y + (w.bis.y - w.von.y) * t });
  const runs: { von: Punkt; bis: Punkt; drauf: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const drauf = aufSpur(s, an((i + 0.5) / n));
    const last = runs.at(-1);
    if (last && last.drauf === drauf) last.bis = an((i + 1) / n);
    else runs.push({ von: an(i / n), bis: an((i + 1) / n), drauf });
  }
  return runs;
}

export function durchstich(waende: Wand[], s: Spur): Wand[] {
  const neu: Wand[] = [];
  const stueck = (p: Punkt) =>
    Math.hypot(p.x - s.von.x, p.y - s.von.y) < Math.hypot(p.x - s.bis.x, p.y - s.bis.y) ? 1 : 2;
  const laenge = Math.hypot(s.bis.x - s.von.x, s.bis.y - s.von.y),
    ux = (s.bis.x - s.von.x) / laenge,
    uy = (s.bis.y - s.von.y) / laenge,
    tiefe = (p: Punkt) => (p.x - s.von.x) * ux + (p.y - s.von.y) * uy;
  // The cut runs of the two banks, near `von` and near `bis`; a passage's mouth leads to the other one.
  const schnitte = waende.flatMap((w) => (w.bande && !w.starttor ? laeufe(w, s).filter((r) => r.drauf) : []));
  const mitte = (n: number) => {
    const eigene = schnitte.filter((r) => stueck(r.von) === n);
    return eigene.reduce((sum, r) => sum + tiefe(r.von) + tiefe(r.bis), 0) / (2 * eigene.length);
  };
  // From the car's centre at the mouth to its centre just clear of the far mouth: the passage and a car length.
  const weit = s.haus ? mitte(2) - mitte(1) + 2 * carReach(1, 0) + 3 : 0;
  const tor = (n: 1 | 2) => (n === 1 ? { ux, uy, weit } : { ux: -ux, uy: -uy, weit });
  for (const w of waende) {
    if (!w.bande || w.starttor) neu.push(w);
    else
      for (const run of laeufe(w, s))
        neu.push({
          ...w,
          von: run.von,
          bis: run.bis,
          ...(run.drauf && (s.haus ? { tor: tor(stueck(run.von)) } : { bruch: stueck(run.von) })),
        });
  }
  for (let i = 1; i < s.riegel.length; i++) neu.push({ von: s.riegel[i - 1], bis: s.riegel[i], bande: true });
  return neu;
}

// The gate colours, and the ice hall, a block seen from the south like the other props: its roof and its front wall
// with one gate; the gate on the far side is hidden behind the roof. `hoehe` is the wall's greatest rise.
const HAUS = {
  stadt: { tinte: "#1d1a24", tor: "#0f0d14" },
  eis: { dach: "#eef6f9", kante: "#cfe2ea", tinte: "#4a3636", wand: "#c4573a", tor: "#2a1f22", hoehe: 13 },
} as const;
type Farbe = typeof HAUS.eis;
type Rechteck = { x: number; y: number; w: number; h: number };

function flaeche(g: CanvasRenderingContext2D, punkte: Punkt[], fill: string, linie?: string) {
  g.beginPath();
  punkte.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (!linie) return;
  g.strokeStyle = linie;
  g.lineWidth = 2;
  g.stroke();
}

const ecken = (r: Rechteck) => [
  { x: r.x, y: r.y },
  { x: r.x + r.w, y: r.y },
  { x: r.x + r.w, y: r.y + r.h },
  { x: r.x, y: r.y + r.h },
];

function rahmen(haus: Punkt[]): Rechteck {
  const xs = haus.map((p) => p.x),
    ys = haus.map((p) => p.y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

// A snowy gable roof along the longer side.
function satteldach(g: CanvasRenderingContext2D, r: Rechteck, farbe: Farbe) {
  flaeche(g, ecken(r), farbe.dach, farbe.tinte);
  g.fillStyle = farbe.kante;
  g.fillRect(r.x + 1, r.y + r.h / 2, r.w - 2, r.h / 2 - 1);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(r.x + 2, r.y + r.h / 2);
  g.lineTo(r.x + r.w - 2, r.y + r.h / 2);
  g.stroke();
}

// The hall's front wall of red planks.
function wand(g: CanvasRenderingContext2D, r: Rechteck, farbe: Farbe) {
  flaeche(g, ecken(r), farbe.wand, farbe.tinte);
  g.strokeStyle = "#a54630";
  g.lineWidth = 1;
  for (let x = r.x + 4; x < r.x + r.w; x += 5) {
    g.beginPath();
    g.moveTo(x, r.y + 2);
    g.lineTo(x, r.y + r.h);
    g.stroke();
  }
}

// A gate in the front wall, round at the top, as wide as the passage.
function tor(
  g: CanvasRenderingContext2D,
  { x, boden, breite, hoch }: Record<"x" | "boden" | "breite" | "hoch", number>,
  farbe: { tinte: string; tor: string },
) {
  const halb = breite / 2;
  g.beginPath();
  g.moveTo(x - halb, boden);
  g.lineTo(x - halb, boden - hoch + halb * 0.6);
  g.quadraticCurveTo(x, boden - hoch - halb * 0.4, x + halb, boden - hoch + halb * 0.6);
  g.lineTo(x + halb, boden);
  g.closePath();
  g.fillStyle = farbe.tor;
  g.fill();
  g.strokeStyle = farbe.tinte;
  g.lineWidth = 1.5;
  g.stroke();
}

// A city block like the others in the street, standing wholly on the footprint, so its roof keeps off the lane
// behind it.
function stadthaus(g: CanvasRenderingContext2D, r: Rechteck) {
  const hoch = Math.min(26, r.h * 0.4),
    d = r.h - hoch;
  const haus = { x: r.x + r.w / 2, y: r.y + hoch + d / 2, w: r.w, d, h: hoch, stil: 1, seed: 4127 };
  zeichneHaus(g, haus);
  dachaufbau(g, haus);
  return hoch;
}

// A few trees over the footprint; the way under them is not drawn.
function baumgruppe(g: CanvasRenderingContext2D, r: Rechteck) {
  const rad = r.h * 0.5,
    n = Math.ceil(r.w / rad);
  const kronen = Array.from({ length: n }, (_, i) => ({
    x: r.x + (r.w * (i + 0.5)) / n,
    y: r.y + r.h / 2 + (i % 2 ? -1.5 : 1.5),
    r: rad * (i % 2 ? 0.92 : 1),
    farb: i % 3,
    seed: 911 + i * 7,
  }));
  for (const k of kronen.sort((a, b) => a.y - b.y)) zeichneKrone(g, k);
}

// What a passage runs through, standing on its footprint `haus`: a city block, a few trees or an ice hall. It is
// drawn with the banks, above the car, so a car inside goes out of sight. Only the southern gate shows.
export function durchfahrtbild(g: CanvasRenderingContext2D, s: Spur | undefined, biom: string) {
  if (!s?.haus) return;
  const r = rahmen(s.haus),
    vorn = s.von.y > s.bis.y ? s.von : s.bis,
    torAn = (hoch: number, farbe: { tinte: string; tor: string }) =>
      tor(g, { x: vorn.x, boden: r.y + r.h, breite: s.breite + 4, hoch }, farbe);
  g.save();
  if (biom === "dschungel") baumgruppe(g, r);
  else if (biom === "eis") {
    const farbe = HAUS.eis,
      hoch = Math.min(farbe.hoehe, r.h * 0.4);
    // Wall and roof share the footprint, the wall along its south edge, so the roof keeps off the lane behind.
    wand(g, { x: r.x, y: r.y + r.h - hoch, w: r.w, h: hoch }, farbe);
    torAn(hoch * 0.75, farbe);
    satteldach(g, { ...r, h: r.h - hoch }, farbe);
  } else torAn(stadthaus(g, r) * 0.8, HAUS.stadt);
  g.restore();
}
