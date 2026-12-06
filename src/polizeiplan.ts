import type { Punkt } from "./anfahrten";
import plaene from "./polizei.json" with { type: "json" };

// Where a police car waits across an approach (quest 41, Stefan, 6 December 2026): `polizei.json` names the leg
// and the fraction along it. `u` runs along the approach, `q` to its right, where the police waits.
export type Kreuzung = { p: Punkt; u: Punkt; q: Punkt; halb: number };

// The two side streets reach SEITE from the crossing's middle and are GASSE wide: the police waits in the right one,
// ends in the left one, and a rammed car is shoved down it.
export const SEITE = 100,
  GASSE = 40;

export function kreuzung(id: string, punkte: Punkt[], breite: number): Kreuzung | undefined {
  const plan = (plaene as Record<string, number[]>)[id];
  if (!plan) return;
  const [i, t] = plan,
    a = punkte[i],
    b = punkte[i + 1],
    l = Math.hypot(b.x - a.x, b.y - a.y),
    u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  return {
    p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
    u,
    q: { x: -u.y, y: u.x },
    halb: breite / 2,
  };
}

// The side streets as branch lines, from the crossing's middle out to either side.
export const seitenstrassen = (k: Kreuzung | undefined) =>
  k ? [1, -1].map((s) => [k.p, { x: k.p.x + k.q.x * s * SEITE, y: k.p.y + k.q.y * s * SEITE }]) : [];
