import type { Punkt } from "./anfahrten";
import { auf, richtung, type Element } from "./skatepark";

// The skatepark elements as drawn on the approach walls' canvas: concrete, plywood and steel coping.
const BETON = "#c9c2b4",
  KANTE = "#7d7468",
  TINTE = "#292331",
  STAHL = "#8d97a3";

function band(g: CanvasRenderingContext2D, punkte: Punkt[], breite: number, farbe: string) {
  g.beginPath();
  punkte.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.lineWidth = breite;
  g.strokeStyle = farbe;
  g.stroke();
}

function steilkurveBild(g: CanvasRenderingContext2D, e: Element, breite: number) {
  const k = e.ecke!,
    aus = richtung(k, e.kunst.aus),
    vor = auf(k, e.u, -breite * 0.7),
    weg = auf(k, aus, breite * 0.7),
    aussen = richtung({ x: 0, y: 0 }, { x: e.u.x - aus.x, y: e.u.y - aus.y });
  // Concentric bands from the floor up the outer wall, the coping along the top.
  for (const [schicht, farbe] of [
    [0.5, KANTE],
    [0.42, BETON],
    [0.3, "#d8d2c5"],
    [0.18, BETON],
  ] as const) {
    const mitte = auf(k, aussen, breite * schicht);
    const kurve: Punkt[] = [];
    for (let s = 0; s <= 1.0001; s += 0.1) {
      kurve.push({
        x: (1 - s) ** 2 * vor.x + 2 * (1 - s) * s * mitte.x + s * s * weg.x,
        y: (1 - s) ** 2 * vor.y + 2 * (1 - s) * s * mitte.y + s * s * weg.y,
      });
    }
    band(g, kurve, breite * 0.2, farbe);
  }
  const rand = auf(k, aussen, breite * 0.62);
  band(g, [auf(rand, e.u, -breite * 0.3), rand, auf(rand, aus, breite * 0.3)], 3, STAHL);
}

function rampeBild(g: CanvasRenderingContext2D, e: Element, breite: number) {
  const q = { x: -e.u.y, y: e.u.x },
    halb = breite / 2 - 4;
  // A kicker that rises to one side, so the car leaves it rolling over.
  const ecken = [auf(auf(e.ein, q, -halb), e.u, 0), auf(auf(e.ein, q, halb), e.u, 0)];
  const hoch = [auf(auf(e.ein, q, halb), e.u, 22), auf(auf(e.ein, q, -halb), e.u, 12)];
  g.beginPath();
  [...ecken, ...hoch].forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fillStyle = "#b9874f";
  g.fill();
  g.lineWidth = 1.6;
  g.strokeStyle = TINTE;
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = "#8b5f34";
  for (let t = 0.2; t < 1; t += 0.2) {
    g.beginPath();
    const a = auf(auf(e.ein, q, -halb + 2 * halb * t), e.u, 0);
    g.moveTo(a.x, a.y);
    const b = auf(a, e.u, 12 + 10 * t);
    g.lineTo(b.x, b.y);
    g.stroke();
  }
  band(g, hoch, 2.4, STAHL);
}

function loopingBild(g: CanvasRenderingContext2D, e: Element, breite: number) {
  const ende = auf(e.ein, e.u, e.laenge),
    mitte = auf(e.ein, e.u, e.laenge / 2),
    r = e.laenge / 2;
  // The floor runs through, the hoop stands on it and rises up the screen, its shadow on the ground.
  band(g, [e.ein, ende], breite * 0.62, BETON);
  g.fillStyle = "rgba(41, 35, 49, 0.28)";
  g.beginPath();
  g.ellipse(mitte.x + 6, mitte.y + 3, r * 1.05, r * 0.4, 0, 0, Math.PI * 2);
  g.fill();
  const oben = { x: mitte.x, y: mitte.y - r * 0.95 };
  for (const seite of [-1, 1])
    band(
      g,
      [
        { x: mitte.x + seite * r, y: mitte.y },
        { x: oben.x + seite * r, y: oben.y },
      ],
      5,
      KANTE,
    );
  for (const [breiteRing, farbe] of [
    [11, TINTE],
    [8, KANTE],
    [5, "#ddd6c8"],
  ] as const) {
    g.beginPath();
    g.ellipse(oben.x, oben.y, r, r * 0.95, 0, 0, Math.PI * 2);
    g.lineWidth = breiteRing;
    g.strokeStyle = farbe;
    g.stroke();
  }
  g.beginPath();
  g.ellipse(oben.x, oben.y, r - 1.5, r * 0.95 - 1.5, 0, Math.PI * 1.1, Math.PI * 1.6);
  g.lineWidth = 1.4;
  g.strokeStyle = STAHL;
  g.stroke();
}

// The elements on the approach walls' canvas, above the road and below the car.
export function skateparkBild(g: CanvasRenderingContext2D, liste: Element[], breite: number) {
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const e of liste)
    if (e.art === "steilkurve") steilkurveBild(g, e, breite);
    else if (e.art === "rolle") rampeBild(g, e, breite);
    else loopingBild(g, e, breite);
  g.restore();
}
