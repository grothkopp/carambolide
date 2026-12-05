import type { Punkt } from "./anfahrten";
import type { Wand } from "./kursrand";
import { carReach } from "./bildraum";

// A shortcut crosses the land a road winds around. Where its straight `von`-`bis` track meets a bank, a plank
// piece replaces the bank; nothing else marks the way. Piece 1, where the track leaves the road, breaks under a
// hard hit; piece 2, where it rejoins the road, gives way to any car that reaches it. `riegel` closes the land on
// the side the road leaves open, so a car that broke through stays between the banks.
// A passage (`haus` set) runs straight through a building or thicket between two lanes instead. Both its mouths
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

const HAUS = {
  stadt: { dach: "#3e3a4c", kante: "#56506a", tinte: "#1d1a24", tor: "#0f0d14" },
  dschungel: { dach: "#1f4a30", kante: "#3c7a46", tinte: "#10261a", tor: "#14321f" },
  eis: { dach: "#dcebf2", kante: "#ffffff", tinte: "#6d8ea0", tor: "#8fa9b8" },
} as const;
type Farbe = (typeof HAUS)[keyof typeof HAUS];

function flaeche(g: CanvasRenderingContext2D, punkte: Punkt[], fill: string, linie?: string) {
  g.beginPath();
  punkte.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (!linie) return;
  g.strokeStyle = linie;
  g.lineWidth = 3;
  g.stroke();
}

// A flat roof with units on it, so the slab reads as a building rather than a blank.
function dach(
  g: CanvasRenderingContext2D,
  haus: Punkt[],
  farbe: Farbe,
  an: (t: number, tiefe: number) => Punkt,
) {
  flaeche(g, haus, farbe.dach, farbe.tinte);
  for (let t = 0.08; t < 0.94; t += 0.16) {
    const p = an(t, 12 + ((t * 100) % 9));
    flaeche(
      g,
      [p, { x: p.x + 14, y: p.y }, { x: p.x + 14, y: p.y + 10 }, { x: p.x, y: p.y + 10 }],
      farbe.kante,
      farbe.tinte,
    );
  }
}

// Tree crowns over a thicket, or snow drifts over an ice cave, kept inside its outline.
function kronen(g: CanvasRenderingContext2D, haus: Punkt[], farbe: Farbe) {
  flaeche(g, haus, farbe.tinte);
  g.save();
  g.clip();
  const xs = haus.map((p) => p.x),
    ys = haus.map((p) => p.y);
  let n = 0;
  // Crowns sized to the thinner side, so a narrow hedge still shows leaves rather than its dark outline.
  const gross = Math.max(
    5,
    Math.min(12, Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2.4),
  );
  for (let y = Math.min(...ys) + gross * 0.6; y <= Math.max(...ys); y += gross * 1.15)
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += gross * 1.35, n++) {
      const r = gross + (n % 3) * 1.5;
      g.beginPath();
      g.arc(x + (n % 2) * gross * 0.5, y, r, 0, Math.PI * 2);
      g.fillStyle = farbe.tinte;
      g.fill();
      g.beginPath();
      g.arc(x + (n % 2) * gross * 0.5 - 1, y - 2, r * 0.78, 0, Math.PI * 2);
      g.fillStyle = n % 4 === 0 ? farbe.kante : farbe.dach;
      g.fill();
    }
  g.restore();
}

// The edge of `haus` nearest to `p`, with its direction and the normal pointing into the building.
function kante(haus: Punkt[], p: Punkt) {
  const mitte = {
    x: haus.reduce((sum, q) => sum + q.x, 0) / haus.length,
    y: haus.reduce((sum, q) => sum + q.y, 0) / haus.length,
  };
  let beste = { a: haus[0], ex: 1, ey: 0, nx: 0, ny: 1, abstand: Infinity, t: 0 };
  for (const [i, a] of haus.entries()) {
    const b = haus[(i + 1) % haus.length],
      laenge = Math.hypot(b.x - a.x, b.y - a.y),
      ex = (b.x - a.x) / laenge,
      ey = (b.y - a.y) / laenge,
      t = Math.max(0, Math.min(laenge, (p.x - a.x) * ex + (p.y - a.y) * ey)),
      abstand = Math.hypot(a.x + ex * t - p.x, a.y + ey * t - p.y);
    const seite = Math.sign((mitte.x - a.x) * -ey + (mitte.y - a.y) * ex) || 1;
    if (abstand < beste.abstand) beste = { a, ex, ey, nx: -ey * seite, ny: ex * seite, abstand, t };
  }
  return beste;
}

// The building or thicket a drive-through passes under, with a dark mouth on its nearest edge where the car goes
// in and where it comes out. It is drawn with the banks, above the car.
export function durchfahrtbild(g: CanvasRenderingContext2D, s: Spur | undefined, biom: string) {
  if (!s?.haus) return;
  const farbe = biom === "dschungel" || biom === "eis" ? HAUS[biom] : HAUS.stadt;
  g.save();
  if (biom === "stadt") {
    const k = kante(s.haus, s.haus[0]),
      laenge = Math.hypot(s.haus[1].x - s.haus[0].x, s.haus[1].y - s.haus[0].y);
    dach(g, s.haus, farbe, (t, tiefe) => ({
      x: k.a.x + k.ex * laenge * t + k.nx * tiefe,
      y: k.a.y + k.ey * laenge * t + k.ny * tiefe,
    }));
  } else kronen(g, s.haus, farbe);
  const breite = s.breite / 2 + 3;
  for (const mund of [s.von, s.bis]) {
    const k = kante(s.haus, mund),
      quer = (q: number, tiefe: number) => ({
        x: k.a.x + k.ex * (k.t + q) + k.nx * tiefe,
        y: k.a.y + k.ey * (k.t + q) + k.ny * tiefe,
      });
    flaeche(
      g,
      [quer(-breite, -2), quer(breite, -2), quer(breite, 12), quer(-breite, 12)],
      farbe.tor,
      // A building has a framed gate; between trees or snow it is only a darker gap.
      biom === "stadt" ? farbe.tinte : undefined,
    );
  }
  g.restore();
}
