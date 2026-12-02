import { SCHATTEN, TINTE, wuerfel, type Platz } from "./wuestenfels";

type Stift = CanvasRenderingContext2D;
const LACKE = ["#3aa6a0", "#e9b44c", "#d8603f", "#e8e0cf", "#5d7fa8"];
const SCHIEF = [1, 0, -0.7, 0.53, 0, 0] as const;

export function klecks(g: Stift, o: { x: number; y: number; r: number }, z: () => number) {
  const n = 9;
  const p = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2,
      d = o.r * (0.72 + z() * 0.42);
    return { x: o.x + Math.cos(a) * d, y: o.y + Math.sin(a) * d * 0.6 };
  });
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = p[i % n],
      b = p[(i + 1) % n],
      mx = (a.x + b.x) / 2,
      my = (a.y + b.y) / 2;
    if (i) g.quadraticCurveTo(a.x, a.y, mx, my);
    else g.moveTo(mx, my);
  }
  g.closePath();
}

function kaktusPfad(g: Stift, h: number, arme: number[]) {
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -h);
  for (const arm of arme) {
    const seite = Math.sign(arm) * 4.2,
      t = Math.abs(arm);
    g.moveTo(0, -h * t);
    g.lineTo(seite, -h * t);
    g.lineTo(seite, -h * (t + 0.34));
  }
}

export function kaktus(g: Stift, x: number, y: number, h: number, z: () => number) {
  const arme = z() < 0.75 ? [0.4, -(0.26 + z() * 0.22)] : [-0.4];
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  g.translate(x, y);
  g.save();
  g.transform(...SCHIEF);
  g.strokeStyle = SCHATTEN;
  g.lineWidth = 4;
  kaktusPfad(g, h, arme);
  g.stroke();
  g.restore();
  for (const [breite, farbe, dx] of [
    [5.2, "#23382f", 0],
    [3.7, "#3f8058", 0],
    [1.1, "#86bd76", -0.9],
  ] as const) {
    g.save();
    g.translate(dx, 0);
    g.strokeStyle = farbe;
    g.lineWidth = breite;
    kaktusPfad(g, h, arme);
    g.stroke();
    g.restore();
  }
  g.restore();
}

export function agave(g: Stift, x: number, y: number, s: number, z: () => number) {
  const n = 7 + Math.floor(z() * 3),
    dreh = z() * Math.PI * 2;
  g.save();
  g.translate(x, y);
  g.fillStyle = SCHATTEN;
  g.beginPath();
  g.ellipse(s * 0.3, s * 0.25, s, s * 0.55, 0, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 0.6;
  g.strokeStyle = "#2f5a41";
  for (let i = 0; i < n; i++) {
    const a = dreh + (i / n) * Math.PI * 2,
      l = s * (0.75 + z() * 0.4);
    g.fillStyle = i % 2 ? "#6ea673" : "#93c487";
    g.beginPath();
    g.moveTo(Math.cos(a - 0.5) * s * 0.22, Math.sin(a - 0.5) * s * 0.16);
    g.lineTo(Math.cos(a) * l, Math.sin(a) * l * 0.62);
    g.lineTo(Math.cos(a + 0.5) * s * 0.22, Math.sin(a + 0.5) * s * 0.16);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function harke(g: Stift, x: number, y: number) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.42);
  g.strokeStyle = "#6f4a33";
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(15, 0);
  g.moveTo(15, -3.2);
  g.lineTo(15, 3.2);
  for (let t = -3; t <= 3; t += 1.5) {
    g.moveTo(15, t);
    g.lineTo(17, t);
  }
  g.stroke();
  g.restore();
}

// A raked sand trap: the country club keeps its bunkers tidy between the wrecks.
export function bunker(g: Stift, b: Platz) {
  const z = wuerfel(b.seed + 1),
    dreh = z() * 3,
    c = Math.cos(dreh),
    s = Math.sin(dreh);
  g.save();
  klecks(g, { x: b.x, y: b.y, r: b.r + 2.4 }, wuerfel(b.seed));
  g.fillStyle = "#c98759";
  g.fill();
  klecks(g, { x: b.x + 0.9, y: b.y + 1.1, r: b.r }, wuerfel(b.seed));
  g.fillStyle = "#f9d4a2";
  g.fill();
  g.clip();
  g.strokeStyle = "#e9b27e";
  g.lineWidth = 0.75;
  for (let d = -b.r; d <= b.r; d += 2.7) {
    g.beginPath();
    for (let t = -b.r * 1.2; t <= b.r * 1.2; t += 5) {
      const w = d + Math.sin(t * 0.11 + d * 0.3) * 1.1;
      g.lineTo(b.x + c * t - s * w, b.y + s * t + c * w);
    }
    g.stroke();
  }
  g.restore();
  harke(g, b.x + b.r * 0.72, b.y + b.r * 0.2);
}

export function tafel(g: Stift, x: number, y: number, text: string) {
  g.save();
  g.translate(x, y);
  g.save();
  g.transform(...SCHIEF);
  g.fillStyle = SCHATTEN;
  g.fillRect(-8.5, -16, 17, 16);
  g.restore();
  g.fillStyle = "#5b4638";
  g.fillRect(-6.2, -8, 1.5, 8);
  g.fillRect(4.7, -8, 1.5, 8);
  g.fillStyle = "#f3e3c2";
  g.strokeStyle = TINTE;
  g.lineWidth = 0.8;
  g.beginPath();
  g.roundRect(-8.5, -16.5, 17, 9.6, 1.6);
  g.fill();
  g.stroke();
  g.fillStyle = "#d8603f";
  g.fillRect(-8.1, -9, 16.2, 1.7);
  g.fillStyle = "#3a2630";
  g.font = "800 6.6px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 0, -12.6);
  g.restore();
}

function wrack(g: Stift, x: number, y: number, lack: string, neigung: number) {
  g.save();
  g.translate(x, y);
  g.save();
  g.transform(...SCHIEF);
  g.rotate(neigung);
  g.fillStyle = SCHATTEN;
  g.fillRect(-5.5, -23, 13.8, 23);
  g.restore();
  g.rotate(neigung);
  g.lineWidth = 0.8;
  g.strokeStyle = TINTE;
  for (const farbe of [lack, "rgba(45, 25, 45, 0.4)"]) {
    g.fillStyle = farbe;
    g.fillRect(5.5, -21, 2.8, 21);
  }
  g.strokeRect(5.5, -21, 2.8, 21);
  g.fillStyle = "#2b2530";
  g.beginPath();
  g.ellipse(7.7, -14.5, 1.7, 3.1, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = lack;
  g.fillRect(-5.5, -22, 11, 22);
  g.strokeRect(-5.5, -22, 11, 22);
  g.fillStyle = "rgba(255, 255, 255, 0.24)";
  g.fillRect(-4.6, -21, 9.2, 6);
  g.fillStyle = "#2c3b4a";
  g.fillRect(-4.2, -13.5, 8.4, 6);
  g.fillStyle = "rgba(255, 255, 255, 0.34)";
  g.fillRect(-3.4, -12.7, 2.4, 1);
  g.fillStyle = "#c9c2b4";
  g.fillRect(-6.2, -23.4, 12.4, 1.7);
  g.strokeRect(-6.2, -23.4, 12.4, 1.7);
  g.fillStyle = "#c73a32";
  g.fillRect(-5, -21.5, 2.3, 1.3);
  g.fillRect(2.7, -21.5, 2.3, 1.3);
  g.restore();
  g.fillStyle = "#f7c592";
  g.beginPath();
  g.ellipse(x + 1.6, y + 0.6, 10.5, 3.5, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#cf9365";
  g.lineWidth = 0.7;
  g.beginPath();
  g.ellipse(x + 1.6, y + 0.6, 10.5, 3.5, 0, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
}

// The driving range: five retired cars planted nose-down as distance markers.
export function abschlagreihe(g: Stift, p: Platz) {
  const z = wuerfel(p.seed),
    neigung = 0.16 + z() * 0.14,
    start = Math.floor(z() * LACKE.length);
  for (let i = 0; i < 5; i++)
    wrack(g, p.x + (i - 2) * 17, p.y + (i - 2) * 4.5, LACKE[(start + i) % LACKE.length], neigung + z() * 0.1);
}
