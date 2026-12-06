import type { Course } from "./hofplan";
import type { Anlauf, Punkt } from "./anfahrten";
import {
  bodenSpuren,
  einfahrtFrei,
  einfahrtPunkt,
  grubeZeichnen,
  parkFeld,
  startMarke,
} from "./anfahrtsbild-marken";
import { bodenKorridor, type Korridor } from "./stadtkorridor";
import { gemalt } from "./abzweig";

type Stift = CanvasRenderingContext2D;
export type Biom = Anlauf["biom"];
export type Zufall = () => number;
export type Rechteck = { x: number; y: number; w: number; h: number };
const farben = {
  wueste: ["#f1ae72", "#dfa16b", "#f7ba81", "#cd8e63"],
  dschungel: ["#51783f", "#436634", "#628b47", "#38582e"],
  eis: ["#d9eaf0", "#c3dce6", "#eaf5f7", "#9ec1d2"],
  stadt: ["#2d3145", "#242839", "#363b52", "#1e2131"],
};
const weg = {
  wueste: ["#e3a56d", "#eebc82", "#c88d60", "#f7d6a6"],
  dschungel: ["#65763a", "#a47e52", "#755234", "#caa16b"],
  eis: ["#edf6f7", "#b5cad4", "#8daab8", "#dfeef2"],
  stadt: ["#4b536b", "#1c2030", "#131623", "#f0d47e"],
};
const asphalt = ["#c98c63", "#484067", "#383254", "#e3dac8"];

export function strassenStil(bahn: Anlauf, course: Course) {
  const befestigt = !("kulisse" in course) || "tipper" in course;
  const breite = befestigt ? 46 : bahn.biom === "dschungel" ? bahn.breite * 0.58 : bahn.breite * 0.74;
  return {
    f: befestigt ? asphalt : weg[bahn.biom],
    breite,
    dashes: befestigt || bahn.biom === "stadt",
    grund: farben[bahn.biom][0],
  };
}

export function zufall(id: string): Zufall {
  let n = 1597;
  for (const c of id) n = Math.imul(n, 31) + c.charCodeAt(0);
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function platte(g: Stift, x: number, y: number, groesse: number, z: Zufall) {
  const w = groesse * (0.45 + z()),
    h = w * (0.22 + z() * 0.22);
  g.beginPath();
  g.moveTo(x - w, y + 0.1 * h);
  g.lineTo(x - w * 0.4, y - 0.7 * h);
  g.lineTo(x + w * 0.65, y - h);
  g.lineTo(x + w, y - h * 0.33);
  g.lineTo(x, y + 0.3 * h);
  g.closePath();
  g.fill();
}

// The pattern tile is drawn at the bake's density, so one of its pixels is not one unit.
function kies(g: Stift, muster: HTMLCanvasElement) {
  const fuellung = g.createPattern(muster, "repeat")!;
  fuellung.setTransform(new DOMMatrix().scale(256 / muster.width));
  return fuellung;
}

export function umlandMuster(g: Stift, biom: Biom) {
  const feld = 256,
    z = zufall(biom),
    f = farben[biom];
  g.fillStyle = f[0];
  g.fillRect(0, 0, feld, feld);
  bodenSpuren(g, biom, feld, z, f[1]);
  for (let i = 0; i < 680; i++) {
    const x = z() * feld,
      y = z() * feld,
      size = 0.45 + z() * 2.9;
    g.fillStyle = f[1 + Math.floor(z() * 3)];
    platte(g, x, y, size, z);
    if (biom === "dschungel" && i % 4 === 0) {
      const gr = 2 + z() * 2;
      for (let j = 0; j < 3; j++) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (j - 1) * gr, y - gr * z());
        g.lineTo(x + 0.6, y);
        g.fill();
      }
    }
  }
}

function wegzeichen(g: Stift, bahn: Anlauf) {
  startMarke(g, bahn);
  for (let i = 1; i < bahn.punkte.length - 1; i += 2) {
    const p = bahn.punkte[i],
      danach = bahn.punkte[i + 1];
    const a = Math.atan2(danach.y - p.y, danach.x - p.x);
    g.save();
    g.translate(p.x + 14 * Math.cos(a), p.y + 14 * Math.sin(a));
    g.rotate(a);
    g.fillStyle = bahn.biom === "eis" ? "#849eab" : "#826f60";
    g.globalAlpha = 0.73;
    g.beginPath();
    g.moveTo(-2.2, -4);
    g.lineTo(1, -3.6);
    g.lineTo(4.4, 0);
    g.lineTo(0.9, 3.8);
    g.lineTo(-2.2, 3.7);
    g.lineTo(1, 0);
    g.fill();
    g.restore();
  }
}

function strasse(punkte: Punkt[], seite = 0) {
  const mitte = punkte.map((p, i) => {
    const von = punkte[Math.max(i - 1, 0)],
      bis = punkte[Math.min(i + 1, punkte.length - 1)];
    const a = Math.atan2(bis.y - von.y, bis.x - von.x);
    return { x: p.x - seite * Math.sin(a), y: p.y + seite * Math.cos(a) };
  });
  const pfad = new Path2D();
  pfad.moveTo(mitte[0].x, mitte[0].y);
  for (let i = 1; i < mitte.length - 1; i++) {
    const p = mitte[i],
      q = mitte[i + 1],
      a = Math.atan2(q.y - p.y, q.x - p.x);
    const v = mitte[i - 1],
      b = Math.atan2(v.y - p.y, v.x - p.x);
    const d = Math.min(19, Math.hypot(q.x - p.x, q.y - p.y) * 0.3, Math.hypot(v.x - p.x, v.y - p.y) * 0.3);
    pfad.lineTo(p.x + d * Math.cos(b), p.y + d * Math.sin(b));
    pfad.quadraticCurveTo(p.x, p.y, p.x + d * Math.cos(a), p.y + d * Math.sin(a));
  }
  const end = mitte[mitte.length - 1];
  pfad.lineTo(end.x, end.y);
  return pfad;
}

function fahrstreifen(
  g: Stift,
  punkte: Punkt[],
  muster: HTMLCanvasElement,
  style: { f: readonly string[]; breite: number; dashes: boolean },
) {
  const { f, breite, dashes } = style,
    pfad = strasse(punkte);
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";
  for (const [w, farbe, alpha] of [
    [breite + 14, f[0], 0.33],
    [breite + 8, f[0], 0.65],
    [breite, f[1], 1],
  ] as const) {
    g.lineWidth = w;
    g.strokeStyle = farbe;
    g.globalAlpha = alpha;
    g.stroke(pfad);
  }
  g.globalAlpha = dashes ? 0.12 : 0.2;
  g.lineWidth = breite + 3;
  g.strokeStyle = kies(g, muster);
  g.stroke(pfad);
  for (const seite of [-7, 7]) {
    const spur = strasse(punkte, seite);
    g.lineWidth = 2.8;
    g.strokeStyle = f[2];
    g.globalAlpha = dashes ? 0.16 : 0.25;
    g.stroke(spur);
    if (!dashes) {
      g.lineWidth = 0.55;
      g.strokeStyle = f[3];
      g.globalAlpha = 0.8;
      g.stroke(spur);
    }
  }
  if (dashes) {
    g.setLineDash([5.5, 11.5]);
    g.lineWidth = 0.95;
    g.strokeStyle = f[3];
    g.globalAlpha = 0.78;
    g.stroke(pfad);
  }
  g.restore();
}

function hofboden(g: Stift, course: Course, h: number, b: Biom) {
  if (!("kulisse" in course)) return;
  if ("pit" in course) grubeZeichnen(g, course.pit, h, "tipper" in course);
  if ("ice" in course) {
    const [x, y, x2, y2] = course.ice;
    g.fillStyle = "#bad9e0";
    g.beginPath();
    g.roundRect(x, h + y, x2 - x, y2 - y, 5);
    g.fill();
    g.strokeStyle = "#f1faf3";
    g.lineWidth = 0.8;
    for (let i = 8; i < x2 - x - 7; i += 14) {
      const offset = 3 + ((i * 19) % (y2 - y - 6));
      g.beginPath();
      g.moveTo(x + i, h + y + offset);
      g.lineTo(x + i + 7, h + y + offset - 1.6);
      g.stroke();
    }
  }
  const [x, y] = course.park;
  parkFeld(g, x, h + y, b);
}

export function anlaufBoden(
  g: Stift,
  r: Rechteck,
  muster: HTMLCanvasElement,
  {
    bahn,
    course,
    height,
    korridor,
    grund,
  }: { bahn: Anlauf; course: Course; height: number; korridor?: Korridor; grund?: () => void },
) {
  g.fillStyle = kies(g, muster);
  g.fillRect(r.x, r.y, r.w, r.h);
  grund?.();
  const h = height * 0.6,
    park = { x: course.park[0], y: h + course.park[1] };
  const style = strassenStil(bahn, course);
  const weit = Math.max(r.w, r.h) + 220;
  const anfahrt = einfahrtFrei(bahn, height)
    ? [einfahrtPunkt(bahn.punkte, weit), ...bahn.punkte]
    : [...bahn.punkte];
  if (course.ground === "ground") {
    // The inherited practice yard's asphalt meets the west verge 22 units south of the tee.
    anfahrt.pop();
    anfahrt.push(
      { x: -42, y: h + 3 },
      { x: -10, y: h + 17 },
      { x: 22, y: h + 22 },
      { x: 73, y: h + 21 },
      { x: 145, y: h - 37 },
    );
  } else if ("pit" in course) {
    // Route smoothly from the southern entry gate around the south rim of the desert pit to P.
    anfahrt.push({ x: 74, y: h + 22 }, { x: "tipper" in course ? 174 : 160, y: h + 44 });
  } else
    anfahrt.push(
      { x: course.start[0], y: h + course.start[1] },
      { x: 146, y: h + (course.start[1] + course.park[1]) * 0.35 },
    );
  anfahrt.push(park, { x: r.x + r.w + 80, y: park.y });
  fahrstreifen(g, anfahrt, muster, style);
  for (const z of bahn.abzweige)
    fahrstreifen(g, gemalt(z), muster, { ...style, breite: (style.breite * z.breite) / bahn.breite });
  bodenKorridor(g, korridor, r);
  hofboden(g, course, h, bahn.biom);
  wegzeichen(g, bahn);
}
