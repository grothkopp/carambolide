import { expect, test } from "vitest";
import linien from "./anfahrtslinien.json" with { type: "json" };
import courses from "./bahnen.json" with { type: "json" };
import worlds from "./welten.json" with { type: "json" };

type Id = keyof typeof linien;
const grad = (a: number[], b: number[]) => Math.atan2(b[1] - a[1], b[0] - a[0]);

// The build form a course's approach line has: the catalogue in GAME.md, in order of precedence.
export function bauform(id: Id) {
  const p = linien[id];
  const turns = p.slice(1, -1).map((q, i) => {
    const d = grad(q, p[i + 2]) - grad(p[i], q);
    return (((d + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * (180 / Math.PI);
  });
  const length = p.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  const start = Math.abs((grad(p[0], p[1]) * 180) / Math.PI);
  const switchbacks = turns.filter(
    (t, i) => Math.abs(t) > 90 && i > 0 && Math.sign(t) !== Math.sign(turns[i - 1]),
  );
  if (turns.length === 0) return "Sprint";
  if (length >= 1000) return "Lang";
  if (switchbacks.length >= 2) return "Zickzack";
  if (turns.length >= 4 && turns.slice(0, -1).every((t) => Math.sign(t) === Math.sign(turns[0])))
    return "Spirale";
  if (start >= 150) return "Kehre";
  if (turns.length <= 3) return "Winkel";
  return "Schikane";
}

test("jede Welt hat fünf Bahnen mit fünf verschiedenen Bauformen", () => {
  for (const world of worlds) {
    const forms = world.bahnen.map((b) => bauform(b.id as Id));
    expect(new Set(forms).size, `${world.name}: ${forms.join(", ")}`).toBe(world.bahnen.length);
  }
});

test("die Richtzahlen liegen zwischen zwei und acht und reichen von Sprint bis Schikane", () => {
  const pars = Object.values(courses).map((c) => c.par);
  expect(Math.min(...pars)).toBeGreaterThanOrEqual(2);
  expect(Math.max(...pars)).toBeLessThanOrEqual(8);
  expect(Math.max(...pars) - Math.min(...pars)).toBeGreaterThanOrEqual(4);
});
