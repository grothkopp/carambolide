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
  wueste: ["#c18a61", "#ddb084", "#d4a47b", "#ebbe91"],
  dschungel: ["#a39164", "#cfae7b", "#b69a70", "#dec290"],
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

function linie(g: Stift, p: Punkt[], breite: number, farbe: string) {
  g.strokeStyle = farbe;
  g.lineWidth = breite;
  g.beginPath();
  g.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y);
  g.stroke();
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

function gewasser(g: Stift, r: Rechteck, biom: Biom, z: Zufall) {
  if (biom === "stadt") return;
  const p: Punkt[] = [];
  let y = r.y + r.h * (0.16 + 0.2 * z());
  for (let x = r.x - 70; x < r.x + r.w + 75; x += 38) {
    p.push({ x, y });
    y += (z() - 0.46) * 48;
  }
  const palette = {
    wueste: ["#dc9c6a", "#e9ab75", "#f4b77a"],
    dschungel: ["#9ca870", "#b0a574", "#478e83"],
    eis: ["#c0d8e2", "#89b6ca", "#559bb1"],
  }[biom];
  const b = biom === "wueste" ? 14 : 25;
  g.lineJoin = "round";
  for (let i = 0; i < 3; i++) linie(g, p, b + 10 - i * 5, palette[i]);
  if (biom === "wueste") return;
  for (let i = 1; i < p.length; i++)
    for (let j = 0; j < 6; j++) {
      const t = z(),
        x = p[i - 1].x + t * (p[i].x - p[i - 1].x),
        v = p[i - 1].y + t * (p[i].y - p[i - 1].y) + (z() - 0.5) * b * 0.7;
      g.fillStyle = biom === "eis" ? "#d9eef0" : "#75aba0";
      platte(g, x, v, 1.3 + z() * (biom === "eis" ? 5 : 3), z);
    }
}

function spur(g: Stift, bahn: Anlauf, farbe: string) {
  g.strokeStyle = farbe;
  g.lineWidth = 0.59;
  g.lineJoin = "round";
  for (const s of [-1, 1]) {
    g.beginPath();
    for (let i = 0; i < bahn.links.length; i++) {
      const l = bahn.links[i],
        r = bahn.rechts[i],
        t = 0.5 + s * 0.085,
        x = l.x + (r.x - l.x) * t,
        y = l.y + (r.y - l.y) * t;
      if (i === 0) g.moveTo(x, y);
      else {
        const p = bahn.punkte[i - 1],
          q = bahn.punkte[i];
        g.quadraticCurveTo(x - (q.x - p.x) * 0.18, y - (q.y - p.y) * 0.18, x, y);
      }
    }
    g.stroke();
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

export function anlaufBoden(g: Stift, r: Rechteck, bahn: Anlauf, muster: HTMLCanvasElement, z: Zufall) {
  const f = weg[bahn.biom];
  g.fillStyle = g.createPattern(muster, "repeat")!;
  g.fillRect(r.x, r.y, r.w, r.h);
  gewasser(g, r, bahn.biom, z);
  const rand = [...bahn.links, ...[...bahn.rechts].reverse()];
  g.save();
  g.beginPath();
  g.moveTo(rand[0].x, rand[0].y);
  for (const p of rand.slice(1)) g.lineTo(p.x, p.y);
  g.closePath();
  g.fillStyle = f[1];
  g.fill();
  g.clip();
  g.strokeStyle = f[0];
  g.lineWidth = 7.6;
  g.stroke();
  for (let i = 0; i < (r.w * r.h) / 58; i++) {
    const x = r.x + z() * r.w,
      y = r.y + z() * r.h;
    g.fillStyle = f[2 + (i % 2)];
    platte(g, x, y, 0.3 + z() * 1.7, z);
  }
  g.globalAlpha = 0.54;
  spur(g, bahn, f[2]);
  g.globalAlpha = 1;
  wegzeichen(g, bahn);
  g.restore();
}
