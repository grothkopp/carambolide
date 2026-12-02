import type Phaser from "phaser";
import type { Punkt } from "./anfahrten";
import type { Biom, Rechteck, Zufall } from "./anfahrtsbild-gelaende";
import type { Wasserlauf } from "./wasserlauf";

const toene = {
  dschungel: { saum: "#ada076", rand: "#437f73", wasser: "#32796f", licht: "#80b5a0", steg: "#a78359" },
  eis: { saum: "#dceff0", rand: "#78abc1", wasser: "#416e89", licht: "#a0c9d6", steg: "#8f999c" },
};

function polygon(ring: Punkt[]) {
  const weg = new Path2D();
  weg.moveTo(ring[0].x, ring[0].y);
  for (const p of ring.slice(1)) weg.lineTo(p.x, p.y);
  weg.closePath();
  return weg;
}

export function fernwasser(scene: Phaser.Scene, biom: Biom, lauf?: Wasserlauf) {
  if (!lauf || biom === "wueste" || biom === "stadt") return;
  const g = scene.add.graphics().setDepth(-2.6);
  const f = toene[biom];
  const hex = (farbe: string) => parseInt(farbe.slice(1), 16);
  g.beginPath().moveTo(lauf.ufer[0].x, lauf.ufer[0].y);
  for (const p of lauf.ufer.slice(1)) g.lineTo(p.x, p.y);
  g.closePath().lineStyle(4.5, hex(f.saum)).strokePath().fillStyle(hex(f.wasser)).fillPath();
  return g;
}

function wellen(g: CanvasRenderingContext2D, lauf: Wasserlauf, z: Zufall) {
  // Sampling along the bank follows the whole stream regardless of its compass direction.
  const stations = lauf.ufer.length / 2;
  for (let i = 0; i < stations; i++) {
    const p = lauf.ufer[i],
      q = lauf.ufer[lauf.ufer.length - 1 - i];
    for (let j = 0; j < 4; j++) {
      const t = z(),
        x = p.x + (q.x - p.x) * t + z() * 3,
        y = p.y + (q.y - p.y) * t + z() * 3;
      g.globalAlpha = 0.2 + 0.5 * z();
      g.beginPath();
      g.ellipse(x, y, 1 + z() * 4, 0.26 + z() * 0.5, -0.13, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function stegsaum(lauf: Wasserlauf) {
  const stegmaske = new Path2D();
  const n = lauf.ufer.length / 2;
  for (let i = 0; i < n; i++) {
    const p = lauf.ufer[i],
      q = lauf.ufer[lauf.ufer.length - 1 - i];
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const x = p.x + ((p.x - q.x) * 2.5) / d,
      y = p.y + ((p.y - q.y) * 2.5) / d;
    if (i === 0) stegmaske.moveTo(x, y);
    else stegmaske.lineTo(x, y);
  }
  for (let i = n - 1; i >= 0; i--) {
    const p = lauf.ufer[i],
      q = lauf.ufer[lauf.ufer.length - 1 - i];
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    stegmaske.lineTo(q.x + ((q.x - p.x) * 2.5) / d, q.y + ((q.y - p.y) * 2.5) / d);
  }
  stegmaske.closePath();
  return stegmaske;
}

export function flussbild(
  g: CanvasRenderingContext2D,
  lauf: Wasserlauf | undefined,
  biom: Biom,
  r: Rechteck,
  z: Zufall,
) {
  if (!lauf || biom === "wueste" || biom === "stadt") return;
  const f = toene[biom],
    ufer = polygon(lauf.ufer);
  g.save();
  g.lineJoin = "round";
  g.strokeStyle = f.saum;
  g.lineWidth = 5;
  g.stroke(ufer);
  g.fillStyle = f.wasser;
  g.fill(ufer);
  g.save();
  g.clip(ufer);
  g.strokeStyle = f.rand;
  g.lineWidth = 6;
  g.stroke(ufer);
  g.fillStyle = f.licht;
  wellen(g, lauf, z);
  g.restore();
  // Let the deck reach across the narrow rim of exposed bank at each approach.
  g.clip(stegsaum(lauf));
  for (const steg of lauf.bruecken) {
    const deck = polygon(steg);
    g.save();
    g.clip(deck);
    g.fillStyle = f.steg;
    g.fillRect(r.x, r.y, r.w, r.h);
    g.lineWidth = 0.7;
    for (let x = Math.floor(r.x / 4) * 4; x < r.x + r.w + 10; x += 4) {
      g.strokeStyle = x % 12 === 0 ? "#585b57" : "#6e7168";
      g.beginPath();
      g.moveTo(x, r.y);
      g.lineTo(x, r.y + r.h);
      g.stroke();
      g.fillStyle = "#c6bda1";
      g.fillRect(x + 0.55, r.y, 0.44, r.h);
    }
    g.strokeStyle = "#54564d";
    g.lineWidth = 2;
    g.stroke(deck);
    g.restore();
  }
  g.restore();
}
