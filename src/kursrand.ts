import type { Anlauf, Punkt } from "./anfahrten";
import { RAND, UMLAND, WIDTH } from "./bildraum";
import type { Fixture } from "./hofplan";
import { durchstich } from "./abkuerzung";
import { skateWaende, type Kunst } from "./skatepark";
import { abzweigWaende } from "./abzweig";

export type Wand = {
  von: Punkt;
  bis: Punkt;
  bande: boolean;
  torfluegel?: true;
  starttor?: true;
  bruch?: 1 | 2;
  tor?: { ux: number; uy: number; weit: number };
  kunst?: Kunst;
  unsichtbar?: true;
};
const point = (x: number, y: number) => ({ x, y });
export const TORHALBE = 36;
export function kursrand(bahn: Anlauf, h: number, torY: number) {
  const walls: Wand[] = [];
  function line(points: Punkt[], bande: boolean) {
    for (let i = 1; i < points.length; i++) walls.push({ von: points[i - 1], bis: points[i], bande });
  }
  line(bahn.links, true);
  line(bahn.rechts, true);
  walls.push({ von: bahn.links[0], bis: bahn.rechts[0], bande: true, starttor: true });
  const { seite, mitte, halb } = bahn.tor;
  const nw = point(0, 0),
    ne = point(WIDTH, 0),
    se = point(WIDTH, h),
    sw = point(0, h);
  const nord = point(WIDTH, torY - TORHALBE),
    mitteTor = point(WIDTH, torY),
    sued = point(WIDTH, torY + TORHALBE);
  walls.push(
    { von: nord, bis: mitteTor, bande: false, torfluegel: true },
    { von: mitteTor, bis: sued, bande: false, torfluegel: true },
  );
  if (seite === "west") {
    line([point(0, mitte - halb), nw, ne, nord], false);
    line([sued, se, sw, point(0, mitte + halb)], false);
  } else {
    line([point(mitte - halb, h), sw, nw, ne, nord], false);
    line([sued, se, point(mitte + halb, h)], false);
  }
  const mitAbkuerzung = bahn.abkuerzung ? durchstich(walls, bahn.abkuerzung) : walls;
  return abzweigWaende(skateWaende(mitAbkuerzung, bahn.skatepark, bahn.breite), bahn);
}

// Match the renderer’s 0.78 foreshortening. Both the art and these contact faces use the same endpoints.
export function wandKoerper(wall: Wand): Fixture {
  const dx = wall.bis.x - wall.von.x,
    dy = (wall.bis.y - wall.von.y) / 0.78;
  return {
    mesh: wall.torfluegel ? "bergetor" : "kursrand",
    x: (wall.von.x + wall.bis.x) / 2,
    y: (wall.von.y + wall.bis.y) / 2,
    size: 1,
    length: Math.hypot(dx, dy),
    width: 4,
    angle: Math.atan2(-dy, dx),
    bank: wall.bande,
    ...(wall.bruch && { bruch: wall.bruch }),
    ...(wall.tor && { tor: wall.tor }),
    ...(wall.kunst && { kunst: wall.kunst }),
  };
}

export function ausdehnung(bahn: Anlauf, h: number) {
  const p = [...bahn.links, ...bahn.rechts, point(0, 0), point(WIDTH, h)];
  return {
    left: Math.min(...p.map((v) => v.x)) - 2 * RAND,
    right: Math.max(...p.map((v) => v.x)) + RAND,
    top: Math.min(...p.map((v) => v.y)) - UMLAND,
    bottom: Math.max(...p.map((v) => v.y)) + UMLAND,
  };
}

export function streugut(bahn: Anlauf) {
  const mesh = { wueste: "oilDrum", dschungel: "slatBox", eis: "roadTyre", stadt: "yardCone" } as const;
  // No props where a skatepark element stands or the car lands after it.
  const frei = (x: number, y: number) =>
    bahn.skatepark.every((e) => {
      const t = (x - e.ein.x) * e.u.x + (y - e.ein.y) * e.u.y,
        quer = Math.abs((y - e.ein.y) * e.u.x - (x - e.ein.x) * e.u.y);
      return (
        quer > bahn.breite || t < -20 || t > Math.hypot(e.kunst.aus.x - e.ein.x, e.kunst.aus.y - e.ein.y) + 20
      );
    });
  // Scrap as bait at the end of a dead end: worth points, but the way back costs a flick.
  const koeder = bahn.abzweige
    .filter((z) => z.sackgasse)
    .flatMap((z) => {
      const e = z.punkte.at(-1)!,
        v = z.punkte.at(-2)!,
        l = Math.hypot(e.x - v.x, e.y - v.y),
        u = { x: (e.x - v.x) / l, y: (e.y - v.y) / l };
      return [0, 1, 2].map((k) => ({
        mesh: k === 1 ? ("roadTyre" as const) : mesh[bahn.biom],
        x: e.x - u.x * (16 + 13 * k) - u.y * (k - 1) * 9,
        y: e.y - u.y * (16 + 13 * k) + u.x * (k - 1) * 9,
        size: 7.8,
        angle: k * 0.9,
      }));
    });
  const strasse = bahn.punkte.slice(1).flatMap((b, i) => {
    const a = bahn.punkte[i],
      dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    const berth = (i % 2 === 0 ? 1 : -1) * bahn.breite * 0.29;
    const x = (a.x + b.x) / 2 - (dy / len) * berth,
      y = (a.y + b.y) / 2 + (dx / len) * berth;
    if (!frei(x, y)) return [];
    return [
      { mesh: mesh[bahn.biom], x, y, size: 7.8, angle: Math.atan2(-dy, dx) },
      {
        mesh: i % 2 === 0 ? ("roadTyre" as const) : ("slatBox" as const),
        x: x + (dx / len) * 10,
        y: y + (dy / len) * 10,
        size: 7,
        angle: i * 0.74,
      },
    ];
  });
  return [...strasse, ...koeder];
}
