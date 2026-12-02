import type { Anlauf } from "./anfahrten";

type Biom = Anlauf["biom"];
type Zufall = () => number;
type Stift = CanvasRenderingContext2D;

export function bodenSpuren(g: Stift, biom: Biom, feld: number, z: Zufall, linie: string) {
  if (biom === "stadt") {
    g.strokeStyle = linie;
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
    g.fillStyle = "rgba(41, 35, 49, 0.24)";
    for (const [mx, my] of [
      [48, 80],
      [176, 208],
    ]) {
      g.beginPath();
      g.arc(mx, my, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }
  if (biom !== "wueste" && biom !== "eis") return;
  g.strokeStyle = biom === "eis" ? "rgba(116, 162, 180, 0.35)" : "rgba(150, 96, 62, 0.22)";
  g.lineWidth = 0.7;
  for (let i = 0; i < 16; i++) {
    const cx = z() * feld,
      cy = z() * feld,
      a = z() * Math.PI;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 10);
    g.lineTo(cx + Math.cos(a + 0.5) * 24, cy + Math.sin(a + 0.5) * 16);
    g.stroke();
  }
}

export function startMarke(g: Stift, bahn: Anlauf) {
  const [tee, next] = bahn.punkte;
  const teeAngle = Math.atan2(next.y - tee.y, next.x - tee.x);
  g.save();
  g.translate(tee.x, tee.y);
  g.rotate(teeAngle);
  g.fillStyle = "rgba(41, 35, 49, 0.55)";
  g.fillRect(-15, -13, 4, 26);
  g.fillStyle = "#ffdf78";
  g.fillRect(-14, -12, 2.2, 24);
  for (const sy of [-12, 10]) {
    g.fillStyle = "#292331";
    g.fillRect(-15, sy - 1, 9, 4);
    g.fillStyle = "#fff1cf";
    g.fillRect(-14, sy, 7, 2);
  }
  g.restore();
}

export function parkFeld(g: Stift, x: number, y: number, biom: Biom) {
  g.save();
  g.translate(x, y);
  g.fillStyle = biom === "eis" ? "rgba(41, 35, 49, 0.24)" : "rgba(41, 35, 49, 0.14)";
  g.beginPath();
  g.roundRect(-23, -15, 46, 30, 3);
  g.fill();
  for (const [fill, pad] of [
    ["#292331", 1.2],
    ["#ffe066", 0],
  ] as const) {
    g.fillStyle = fill;
    for (const a of [-1, 1])
      for (const s of [-1, 1]) {
        g.fillRect(a * 21 - (a > 0 ? 8 : 0) - pad, s * 13 - pad, 10 + 2 * pad, 2 + 2 * pad);
        g.fillRect(a * 21 - pad, s * 13 - (s > 0 ? 5 : 0) - pad, 2 + 2 * pad, 7 + 2 * pad);
      }
    g.fillRect(-3 - pad, -5 - pad, 2 + 2 * pad, 11 + 2 * pad);
    g.fillRect(-1 - pad, -5 - pad, 5 + 2 * pad, 2 + 2 * pad);
    g.fillRect(2 - pad, -3 - pad, 2 + 2 * pad, 3 + 2 * pad);
    g.fillRect(-1 - pad, -pad, 5 + 2 * pad, 2 + 2 * pad);
  }
  g.restore();
}
