import type { Punkt } from "./anfahrten";
import type { Wand } from "./kursrand";

// A shortcut crosses the land a road winds around. Where its straight `von`-`bis` track meets a bank, a plank
// piece replaces the bank; nothing else marks the way. Piece 1, where the track leaves the road, breaks under a
// hard hit; piece 2, where it rejoins the road, gives way to any car that reaches it. `riegel` closes the land on
// the side the road leaves open, so a car that broke through stays between the banks.
// A drive-through (`aus` set) puts an archway in the bank instead: a car that enters it vanishes and rolls out
// at `aus`, heading for `ziel`, however slowly it went in. `haus` is the building or thicket it passes under.
export type Spur = {
  von: Punkt;
  bis: Punkt;
  breite: number;
  riegel: Punkt[];
  aus?: Punkt;
  ziel?: Punkt;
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
  const tor = s.aus && s.ziel && { ...s.aus, heading: Math.atan2(s.ziel.y - s.aus.y, s.ziel.x - s.aus.x) };
  const stueck = (p: Punkt) =>
    Math.hypot(p.x - s.von.x, p.y - s.von.y) < Math.hypot(p.x - s.bis.x, p.y - s.bis.y) ? 1 : 2;
  for (const w of waende) {
    if (!w.bande || w.starttor) neu.push(w);
    else
      for (const run of laeufe(w, s))
        neu.push({
          ...w,
          von: run.von,
          bis: run.bis,
          ...(run.drauf && (tor ? { tor } : { bruch: stueck(run.von) })),
        });
  }
  for (let i = 1; i < s.riegel.length; i++) neu.push({ von: s.riegel[i - 1], bis: s.riegel[i], bande: true });
  return neu;
}

const HAUS = {
  stadt: { dach: "#3e3a4c", kante: "#56506a", tinte: "#1d1a24", tor: "#0f0d14" },
  dschungel: { dach: "#1f4a30", kante: "#3c7a46", tinte: "#10261a", tor: "#08140c" },
} as const;

// The building or thicket a drive-through passes under, with a dark archway where the car goes in and where it
// comes out. It is drawn with the banks, above the car.
export function durchfahrtbild(g: CanvasRenderingContext2D, s: Spur | undefined, biom: string) {
  if (!s?.haus || !s.aus) return;
  const farbe = biom === "dschungel" ? HAUS.dschungel : HAUS.stadt;
  const flaeche = (punkte: Punkt[], fill: string, linie?: string) => {
    g.beginPath();
    punkte.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (linie) {
      g.strokeStyle = linie;
      g.lineWidth = 3;
      g.stroke();
    }
  };
  g.save();
  flaeche(s.haus, farbe.dach, farbe.tinte);
  const [a, b] = s.haus;
  g.strokeStyle = farbe.kante;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(a.x + 4, a.y + 4);
  g.lineTo(b.x - 4, b.y + 4);
  g.stroke();
  // Rooftop units every so often, so the slab reads as a building rather than a blank.
  const [, , c] = s.haus;
  for (let x = a.x + 26; x < b.x - 20; x += 46) {
    const y = a.y + 14 + ((x * 7) % 11);
    flaeche(
      [
        { x, y },
        { x: x + 14, y },
        { x: x + 14, y: y + 10 },
        { x, y: y + 10 },
      ],
      farbe.kante,
      farbe.tinte,
    );
    if (y + 26 < c.y) {
      g.fillStyle = farbe.tinte;
      g.fillRect(x + 3, y + 18, 8, 3);
    }
  }
  // Each archway is a dark mouth on the building's edge, as wide as the gap in the bank.
  const breite = Math.hypot(s.bis.x - s.von.x, s.bis.y - s.von.y) / 2 + 3;
  for (const mitte of [{ x: (s.von.x + s.bis.x) / 2, y: (s.von.y + s.bis.y) / 2 }, s.aus]) {
    const x = mitte.x,
      y = Math.max(a.y, Math.min(mitte.y, a.y));
    flaeche(
      [
        { x: x - breite, y },
        { x: x + breite, y },
        { x: x + breite, y: y + 12 },
        { x: x - breite, y: y + 12 },
      ],
      farbe.tor,
      farbe.tinte,
    );
  }
  g.restore();
}
