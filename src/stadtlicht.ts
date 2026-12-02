import { wuerfel } from "./wuestenfels";

type Stift = CanvasRenderingContext2D;
export type Haus = { x: number; y: number; w: number; d: number; h: number; stil: number; seed: number };
const LAEDEN = [
  { text: "SPÄTI", farbe: "#59d4e8" },
  { text: "IMBISS", farbe: "#ff6b8b" },
  { text: "KIOSK", farbe: "#ffd166" },
  { text: "24 h", farbe: "#7dffb0" },
  { text: "PIZZA", farbe: "#ff9a52" },
];
const NEON = [
  { text: "HOTEL", farbe: "#ff6b8b" },
  { text: "GARAGE", farbe: "#59d4e8" },
  { text: "DEPOT 7", farbe: "#ffd166" },
  { text: "KINO", farbe: "#c59bff" },
  { text: "FRACHT", farbe: "#7dffb0" },
];
const BLECH = ["#3d4a66", "#5b3b4a", "#3f5a50", "#6a6258"];
const SCHRIFT = "px system-ui, sans-serif";

function wahl<T>(liste: T[], z: () => number) {
  return liste[Math.floor(z() * liste.length)];
}

function laden(b: Haus) {
  const z = wuerfel(b.seed + 3);
  return z() < 0.5 && b.w > 44 ? wahl(LAEDEN, z) : undefined;
}

export function gehweg(g: Stift, b: Haus) {
  g.fillStyle = "#3a4059";
  g.strokeStyle = "#5a6283";
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(b.x - b.w / 2 - 8, b.y - b.d / 2 - 8, b.w + 16, b.d + 16, 4);
  g.fill();
  g.stroke();
}

// A late shop throws its light across the kerb onto the street.
export function lichtfleck(g: Stift, b: Haus) {
  const l = laden(b);
  if (!l) return;
  const left = b.x - b.w / 2,
    front = b.y + b.d / 2,
    grad = g.createLinearGradient(0, front, 0, front + 26);
  grad.addColorStop(0, l.farbe + "78");
  grad.addColorStop(1, l.farbe + "00");
  g.save();
  g.globalCompositeOperation = "lighter";
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(left + 4, front);
  g.lineTo(left + b.w - 8, front);
  g.lineTo(left + b.w + 5, front + 26);
  g.lineTo(left - 9, front + 26);
  g.closePath();
  g.fill();
  g.restore();
}

function leuchtschrift(g: Stift, text: string, farbe: string, ort: { x: number; y: number; size: number }) {
  g.shadowColor = farbe;
  g.shadowBlur = 7;
  g.fillStyle = farbe;
  g.font = `800 ${ort.size}${SCHRIFT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, ort.x, ort.y);
  g.shadowBlur = 0;
}

export function ladenfront(g: Stift, b: Haus) {
  const l = laden(b);
  if (!l) return;
  const left = b.x - b.w / 2 + 4,
    front = b.y + b.d / 2,
    breit = b.w - 14;
  g.save();
  g.fillStyle = "#11131f";
  g.fillRect(left - 1, front - 17, breit + 2, 17);
  g.fillStyle = l.farbe;
  g.fillRect(left, front - 8.5, breit, 7.5);
  g.fillStyle = "rgba(255, 255, 255, 0.5)";
  g.fillRect(left + 1, front - 7.6, breit - 2, 2.2);
  g.fillStyle = "#11131f";
  for (let i = 1; i < 3; i++) g.fillRect(left + (breit * i) / 3, front - 8.5, 1, 7.5);
  leuchtschrift(g, l.text, l.farbe, { x: left + breit / 2, y: front - 12.6, size: 6 });
  g.restore();
}

function wassertank(g: Stift, x: number, y: number) {
  g.fillStyle = "rgba(10, 11, 20, 0.42)";
  g.beginPath();
  g.ellipse(x + 2.6, y + 2, 6, 4.6, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#59493f";
  g.strokeStyle = "#8a7361";
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x, y, 5.4, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#74604f";
  g.beginPath();
  g.arc(x - 1.2, y - 1.2, 2.5, 0, Math.PI * 2);
  g.fill();
}

export function dachaufbau(g: Stift, b: Haus) {
  const z = wuerfel(b.seed + 11),
    left = b.x - b.w / 2,
    roofY = b.y - b.d / 2 - b.h;
  g.save();
  if (z() < 0.55) {
    const w = 9 + z() * 8,
      x = left + b.w * 0.42 + z() * (b.w * 0.3 - 4),
      y = roofY + b.d * 0.26 + z() * b.d * 0.2;
    g.shadowColor = "#ffd98a";
    g.shadowBlur = 9;
    g.fillStyle = "#ffe2a0";
    g.fillRect(x, y, w, 5.5);
    g.shadowBlur = 0;
    g.fillStyle = "#11131f";
    g.fillRect(x + w / 2 - 0.4, y, 0.8, 5.5);
  }
  if (b.h > 50 && b.w > 52 && z() < 0.8) {
    const n = wahl(NEON, z),
      y = roofY + b.d - 12;
    g.fillStyle = "#0e101a";
    g.fillRect(left + 5, y, b.w - 10, 10.5);
    g.strokeStyle = n.farbe;
    g.lineWidth = 0.8;
    g.strokeRect(left + 6.3, y + 1.3, b.w - 12.6, 7.9);
    leuchtschrift(g, n.text, n.farbe, { x: b.x, y: y + 5.5, size: 6.4 });
  } else if (z() < 0.55) wassertank(g, left + b.w - 13, roofY + b.d - 11);
  g.restore();
}

export function parker(g: Stift, b: Haus) {
  const z = wuerfel(b.seed + 23),
    y = b.y + b.d / 2 + 2.4;
  for (let x = b.x - b.w / 2 + 2; x + 13 < b.x + b.w / 2; x += 17) {
    if (z() < 0.5) continue;
    g.fillStyle = "rgba(10, 11, 20, 0.42)";
    g.fillRect(x + 1.3, y + 1.1, 13, 6.4);
    g.fillStyle = wahl(BLECH, z);
    g.beginPath();
    g.roundRect(x, y, 13, 6.4, 1.8);
    g.fill();
    g.fillStyle = "#1a1d2b";
    g.fillRect(x + 3.4, y + 0.7, 5.8, 5);
    g.fillStyle = "rgba(255, 255, 255, 0.16)";
    g.fillRect(x + 4.7, y + 0.7, 3, 5);
    g.fillStyle = "#ff5a4d";
    g.fillRect(x, y + 0.6, 0.9, 1.3);
    g.fillRect(x, y + 4.5, 0.9, 1.3);
  }
}
