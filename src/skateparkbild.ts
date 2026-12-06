import type { Punkt } from "./anfahrten";
import { loopingBild } from "./loopingbild";
import { flaeche, hoch, HOCH, KANTE, linie, STAHL, TINTE } from "./skatestift";
import { auf, RAMPE, richtung, type Element } from "./skatepark";

// Corners cut three times over: a polyline turned into a smooth curve.
function glatt(punkte: Punkt[]) {
  let p = punkte;
  for (let n = 0; n < 3; n++)
    p = [
      p[0],
      ...p.slice(1).flatMap((b, i) => [
        { x: 0.75 * p[i].x + 0.25 * b.x, y: 0.75 * p[i].y + 0.25 * b.y },
        { x: 0.25 * p[i].x + 0.75 * b.x, y: 0.25 * p[i].y + 0.75 * b.y },
      ]),
      p[p.length - 1],
    ];
  return p;
}

type Seiten = { links: Punkt[]; rechts: Punkt[] };

// The banked turn is the corner's outer bank, curved: its coping follows the bank from a little before the corner's
// flat face to a little after it, and the concrete slopes down from it onto the road.
function steilkurveBild(g: CanvasRenderingContext2D, e: Element, seiten: Seiten, breite: number) {
  const k = e.ecke!,
    ab = richtung(k, e.kunst.aus),
    aussen = e.u.x * ab.y - e.u.y * ab.x > 0 ? seiten.links : seiten.rechts,
    nah = aussen.filter((p) => Math.hypot(p.x - k.x, p.y - k.y) < breite * 0.8),
    rand = glatt([
      auf(nah[0], e.u, -breite * 0.6),
      nah[0],
      nah[nah.length - 1],
      auf(nah[nah.length - 1], ab, breite * 0.6),
    ]);
  const n = rand.length - 1;
  const fuss = rand.map((p, i) => {
    const t = richtung(rand[Math.max(0, i - 1)], rand[Math.min(n, i + 1)]),
      innen = (k.x - p.x) * -t.y + (k.y - p.y) * t.x > 0 ? 1 : -1,
      dicke = Math.sin((Math.PI * i) / n) ** 0.6;
    return { ...auf(p, { x: -t.y, y: t.x }, innen * 17 * dicke), h: 8 * dicke };
  });
  // From the toe on the road (0) to the coping (1), raised along a curve so the face reads as a bowl.
  const an = (i: number, t: number) =>
    hoch(
      { x: fuss[i].x + (rand[i].x - fuss[i].x) * t, y: fuss[i].y + (rand[i].y - fuss[i].y) * t },
      fuss[i].h * t * t,
    );
  flaeche(g, [...rand, ...[...rand].reverse().map((p, i) => hoch(p, fuss[n - i].h))], KANTE);
  const lagen = ["#ddd7ca", "#d1cabc", "#c4bcad", "#b5ad9e"];
  lagen.forEach((farbe, j) => {
    const unten = rand.map((_, i) => an(i, j / 4)),
      oben = rand.map((_, i) => an(i, (j + 1) / 4));
    flaeche(g, [...unten, ...oben.reverse()], farbe);
  });
  linie(g, fuss, 1, "rgba(41, 35, 49, 0.35)");
  const kante = rand.map((_, i) => an(i, 1));
  linie(g, kante, 3.4, TINTE);
  linie(g, kante, 2, STAHL);
}

// Height lifts the ramp a little to the left as well as up the screen, so its twist shows on a leg that runs up the
// screen too, where height and length would point the same way (Stefan, 6 December 2026, on Tipper Works).
const SCHRAEG = 0.35;

// The barrel-roll ramp twists like a corkscrew: level with the road where the car drives on, one edge rising well
// above the other towards the lip. The high edge is the one facing the viewer, so its side shows as a wedge that
// grows towards the lip, and the deck darkens strip by strip as it tilts.
function rampeBild(g: CanvasRenderingContext2D, e: Element, breite: number) {
  const q = { x: -e.u.y, y: e.u.x },
    halb = breite / 2 - 5,
    hohe = q.x * SCHRAEG + q.y > 0 ? 1 : -1;
  const boden = (s: number, t: number) => auf(auf(e.ein, e.u, s * RAMPE.laenge), q, t * halb),
    hoehe = (s: number, t: number) => RAMPE.hoch * s ** 1.4 * ((hohe * t + 1) / 2) + 1.5 * s,
    oben = (s: number, t: number) => {
      const p = boden(s, t),
        h = hoehe(s, t);
      return { x: p.x - h * SCHRAEG, y: p.y - h * HOCH };
    },
    schatten = (s: number, t: number) => {
      const p = boden(s, t),
        h = hoehe(s, t);
      return { x: p.x + h * 0.7, y: p.y + h * 0.35 };
    };
  const laengs = [0, 0.2, 0.4, 0.6, 0.8, 1],
    quer = [-1, -0.5, 0, 0.5, 1],
    rueck = <T>(a: T[]) => [...a].reverse();
  const umriss = (f: (s: number, t: number) => Punkt) => [
    ...laengs.map((s) => f(s, -1)),
    ...quer.map((t) => f(1, t)),
    ...rueck(laengs).map((s) => f(s, 1)),
  ];
  flaeche(g, umriss(schatten), "rgba(41, 35, 49, 0.28)");
  flaeche(
    g,
    [...laengs.map((s) => boden(s, hohe)), ...rueck(laengs).map((s) => oben(s, hohe))],
    "#6e4a2a",
    1.4,
  );
  flaeche(g, [...quer.map((t) => boden(1, t)), ...rueck(quer).map((t) => oben(1, t))], "#5d3e24", 1.4);
  for (const s of [0.55, 1]) linie(g, [boden(s, hohe), oben(s, hohe)], 1.8, TINTE);
  const deck = ["#d29a5c", "#c58d52", "#b98149", "#ab7541", "#9d6a3a"];
  laengs.slice(1).forEach((s, i) => {
    const vor = laengs[i];
    flaeche(g, [oben(vor, -1), oben(s, -1), oben(s, 1), oben(vor, 1)], deck[i]);
  });
  for (let s = 0.1; s < 0.99; s += 0.1) linie(g, [oben(s, -1), oben(s, 1)], 0.8, "#7d5430");
  linie(g, [...umriss(oben), oben(0, 1), oben(0, -1), oben(0.02, -1)], 1.6, TINTE);
  linie(
    g,
    quer.map((t) => oben(1, t)),
    2.6,
    STAHL,
  );
  linie(
    g,
    quer.map((t) => oben(0, t)),
    1.6,
    STAHL,
  );
}

// The elements on the approach walls' canvas, above the road and below the car.
export function skateparkBild(
  g: CanvasRenderingContext2D,
  bahn: Seiten & { skatepark: Element[]; breite: number },
) {
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const e of bahn.skatepark)
    if (e.art === "steilkurve") steilkurveBild(g, e, bahn, bahn.breite);
    else if (e.art === "rolle") rampeBild(g, e, bahn.breite);
    else loopingBild(g, e, bahn.breite);
  g.restore();
}
