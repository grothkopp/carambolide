import type { Punkt } from "./anfahrten";
import { auf, LOOP, type Element } from "./skatepark";
import { flaeche, hoch, HOCH, linie, STAHL, TINTE } from "./skatestift";

// A point of the loop's track: `a` along the element, `c` to its right, `h` up, and `licht` above 0 where the
// driving face looks towards the viewer (below 0 the viewer sees the track's underside).
type Stelle = { a: number; c: number; h: number; licht: number };
// `oben`: a piece of track whose underside faces the viewer, drawn on the layer above the car, so a car on the
// track behind it is hidden (Stefan, 6 December 2026).
type Stueck = { ecken: Punkt[]; tiefe: number; farbe: string; schiene: boolean; oben?: boolean };

// How much of the loop's driving face at `phi` looks towards the viewer, from 1 to −1 (its underside), on a loop
// whose way in runs `uy` down the screen. Pieces under DECKT lie on the layer above the car.
export const loopLicht = (phi: number, uy: number) => Math.cos(phi) - Math.sin(phi) * uy;
export const DECKT = 0.5;

function stellen(u: Punkt): Stelle[] {
  const r = LOOP.radius,
    a0 = LOOP.laenge / 2,
    v = LOOP.versatz / 2,
    liste: Stelle[] = [];
  for (let a = -2; a < a0; a += 5) liste.push({ a, c: -v, h: 0, licht: 1 });
  for (let i = 0; i <= 40; i++) {
    const phi = (i / 40) * 2 * Math.PI;
    liste.push({
      a: a0 + r * Math.sin(phi),
      c: -v + (2 * v * i) / 40,
      h: r * (1 - Math.cos(phi)),
      licht: loopLicht(phi, u.y),
    });
  }
  for (let a = a0 + 5; a <= LOOP.laenge + 4; a += 5) liste.push({ a, c: v, h: 0, licht: 1 });
  return liste;
}

const farbe = (licht: number) =>
  licht > 0.5 ? "#e4ded2" : licht > 0 ? "#cdc6b8" : licht > -0.5 ? "#857c70" : "#6b6358";

// Steel posts under the loop's sides, two at its front and two at its back.
function pfosten(boden: (a: number, c: number) => Punkt): Stueck[] {
  const r = LOOP.radius,
    a0 = LOOP.laenge / 2,
    v = LOOP.versatz / 2,
    w = LOOP.spur / 2,
    stuecke: Stueck[] = [];
  for (const phi of [Math.PI / 2, (3 * Math.PI) / 2])
    for (const seite of [-1, 1]) {
      const s = {
          a: a0 + r * Math.sin(phi),
          c: -v + (v * phi) / Math.PI + seite * (w + 1.5),
          h: r,
          licht: 0,
        },
        fuss = boden(s.a, s.c);
      stuecke.push({
        ecken: [
          hoch(fuss, 0),
          hoch(fuss, s.h),
          { ...hoch(fuss, s.h), x: fuss.x + 2.4 },
          { ...fuss, x: fuss.x + 2.4 },
        ],
        tiefe: fuss.y + 0.5,
        farbe: STAHL,
        schiene: false,
      });
    }
  return stuecke;
}

// A vertical loop standing on the road: a concrete apron funnels the whole road onto its track, the track climbs a
// full circle and comes down beside where it went up, onto a second apron that spreads back to the road. Track
// pieces and posts are drawn far to near, so the near half of the circle hides what lies behind it; the pieces
// that cover the car go on `oben`, the layer above it.
export function loopingBild(
  g: CanvasRenderingContext2D,
  e: Element,
  breite: number,
  oben: CanvasRenderingContext2D = g,
) {
  const q = { x: -e.u.y, y: e.u.x },
    w = LOOP.spur / 2,
    rand = breite / 2 - 4,
    boden = (a: number, c: number) => auf(auf(e.ein, e.u, a), q, c),
    ort = (s: Stelle, d: number) => hoch(boden(s.a, s.c + d), s.h);
  const liste = stellen(e.u),
    r = LOOP.radius,
    a0 = LOOP.laenge / 2;
  linie(
    g,
    liste.map((s) => {
      const p = boden(s.a, s.c);
      return { x: p.x + s.h * 0.6, y: p.y + s.h * 0.3 };
    }),
    LOOP.spur,
    "rgba(41, 35, 49, 0.2)",
  );
  // Concrete pads across the whole road where the track starts and where it ends.
  const platte = (von: number, bis: number) =>
    flaeche(g, [boden(von, -rand), boden(von, rand), boden(bis, rand), boden(bis, -rand)], "#d6cfc1");
  platte(-10, a0 - r + 2);
  platte(a0 + r - 2, LOOP.laenge + 12);
  const stuecke: Stueck[] = liste.slice(1).map((s, i) => {
    const vor = liste[i],
      mitte = boden((s.a + vor.a) / 2, (s.c + vor.c) / 2);
    return {
      ecken: [ort(vor, -w), ort(vor, w), ort(s, w), ort(s, -w)],
      tiefe: mitte.y + ((s.h + vor.h) / 2) * HOCH,
      farbe: farbe((s.licht + vor.licht) / 2),
      schiene: true,
      // Also the pieces that face the viewer only a little, so the nose of a car going in is covered too.
      oben: (s.licht + vor.licht) / 2 < DECKT,
    };
  });
  stuecke.push(...pfosten(boden));
  stuecke.sort((a, b) => a.tiefe - b.tiefe);
  for (const s of stuecke) {
    const ziel = s.oben ? oben : g;
    flaeche(ziel, s.ecken, s.farbe);
    if (!s.schiene) continue;
    linie(ziel, [s.ecken[0], s.ecken[3]], 1.3, TINTE);
    linie(ziel, [s.ecken[1], s.ecken[2]], 1.3, TINTE);
  }
}
