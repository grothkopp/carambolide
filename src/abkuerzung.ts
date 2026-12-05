import type { Punkt } from "./anfahrten";
import type { Wand } from "./kursrand";

// A shortcut crosses the land a road winds around. Where its straight `von`-`bis` track meets a bank, a plank
// piece replaces the bank and breaks under a hard hit; nothing else marks the way. `riegel` closes the land on
// the side the road leaves open, so a car that broke through stays between the banks.
export type Spur = { von: Punkt; bis: Punkt; breite: number; riegel: Punkt[] };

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
  for (const w of waende) {
    if (!w.bande || w.starttor) neu.push(w);
    else
      for (const run of laeufe(w, s))
        neu.push({ ...w, von: run.von, bis: run.bis, ...(run.drauf && { bruch: true }) });
  }
  for (let i = 1; i < s.riegel.length; i++) neu.push({ von: s.riegel[i - 1], bis: s.riegel[i], bande: true });
  return neu;
}
