import type { Course } from "./hofplan";
import type { Anlauf, Punkt } from "./anfahrten";

type Stift = CanvasRenderingContext2D;
export type Biom = Anlauf["biom"];
export type Zufall = () => number;
export type Rechteck = { x: number; y: number; w: number; h: number };
const farben = {
  wueste: ["#f1ae72", "#dfa16b", "#f7ba81", "#cd8e63"],
  dschungel: ["#7f995b", "#758b53", "#8eaa60", "#6a8853"],
  eis: ["#d9e8ed", "#c5dbe2", "#e7f2f1", "#abc7d4"],
  stadt: ["#9c8b87", "#8c7c78", "#a79289", "#7d7577"],
};
const weg = {
  wueste: ["#ca8d61", "#cc9c76", "#936f59", "#edbc87"],
  dschungel: ["#84915e", "#c1a06c", "#94784e", "#ddbe87"],
  eis: ["#e6f0ed", "#bccbd0", "#aabfc7", "#d7e3e5"],
  stadt: ["#afa198", "#827f83", "#716f77", "#a09a97"],
};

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

export function umlandMuster(g: Stift, biom: Biom) {
  const feld = 256,
    z = zufall(biom),
    f = farben[biom];
  g.fillStyle = f[0];
  g.fillRect(0, 0, feld, feld);
  if (biom === "stadt") {
    g.strokeStyle = f[1];
    g.lineWidth = 0.85;
    for (let i = 0; i < feld; i += 16) {
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(feld, i);
      g.stroke();
    }
    for (let i = 0; i < feld; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, feld);
      g.stroke();
    }
  }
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

const asphalt = ["#b38365", "#50485c", "#3d3748", "#b99972"];
function fahrstreifen(
  g: Stift,
  bahn: Anlauf,
  punkte: Punkt[],
  muster: HTMLCanvasElement,
  befestigt: boolean,
) {
  const f = befestigt ? asphalt : weg[bahn.biom],
    pfad = strasse(punkte),
    breite = befestigt ? 46 : bahn.breite * 0.74;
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
  g.globalAlpha = 0.2;
  g.lineWidth = breite + 3;
  g.strokeStyle = g.createPattern(muster, "repeat")!;
  g.stroke(pfad);
  for (const seite of [-7, 7]) {
    const spur = strasse(punkte, seite);
    g.lineWidth = 2.8;
    g.strokeStyle = f[2];
    g.globalAlpha = 0.25;
    g.stroke(spur);
    g.lineWidth = 0.55;
    g.strokeStyle = f[3];
    g.globalAlpha = 0.8;
    g.stroke(spur);
  }
  if (befestigt) {
    g.setLineDash([2.4, 11]);
    g.lineWidth = 0.85;
    g.strokeStyle = "#ddbd83";
    g.globalAlpha = 0.78;
    g.stroke(pfad);
  }
  g.restore();
}

function hofboden(g: Stift, course: Course, h: number, b: Biom) {
  if (b !== "dschungel" && b !== "eis") return;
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
  g.save();
  g.translate(x, h + y);
  g.fillStyle = "#ffe066";
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      g.fillRect(a * 21 - (a > 0 ? 8 : 0), b * 13, 10, 2);
      g.fillRect(a * 21, b * 13 - (b > 0 ? 5 : 0), 2, 7);
    }
  g.fillRect(-3, -5, 2, 11);
  g.fillRect(-1, -5, 5, 2);
  g.fillRect(2, -3, 2, 3);
  g.fillRect(-1, 0, 5, 2);
  g.restore();
}

export function anlaufBoden(
  g: Stift,
  r: Rechteck,
  muster: HTMLCanvasElement,
  { bahn, course, height }: { bahn: Anlauf; course: Course; height: number },
) {
  g.fillStyle = g.createPattern(muster, "repeat")!;
  g.fillRect(r.x, r.y, r.w, r.h);
  const h = height * 0.6,
    park = { x: course.park[0], y: h + course.park[1] };
  const befestigt = !("kulisse" in course);
  const anfahrt = [...bahn.punkte];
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
  } else
    anfahrt.push(
      { x: course.start[0], y: h + course.start[1] },
      { x: 146, y: h + (course.start[1] + course.park[1]) * 0.35 },
    );
  anfahrt.push(park, { x: r.x + r.w + 80, y: park.y });
  fahrstreifen(g, bahn, anfahrt, muster, befestigt);
  hofboden(g, course, h, bahn.biom);
  wegzeichen(g, bahn);
}
