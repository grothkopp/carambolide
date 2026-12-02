export type Stift = CanvasRenderingContext2D;
export type Ecke = [number, number];
// One piece of edge in its own frame: u runs along it, v across it and z up, which the camera shows as north.
export type Blick = {
  g: Stift;
  a: number;
  c: number;
  s: number;
  k: number;
  l: number;
  nr: number;
  seite: number;
  bande: boolean;
};
export type Form = { u0: number; u1: number; r: number; z1: number; z0?: number; v?: number };
export type Toene = readonly [decke: string, seite: string, stirn: string];
type Ort = readonly [u: number, v: number, z: number];

export function flaeche(g: Stift, farbe: string, ecken: Ecke[]) {
  g.fillStyle = farbe;
  g.beginPath();
  g.moveTo(...ecken[0]);
  for (const e of ecken.slice(1)) g.lineTo(...e);
  g.closePath();
  g.fill();
}

export function strich(g: Stift, farbe: string, breite: number, a: Ecke, b: Ecke) {
  g.strokeStyle = farbe;
  g.lineWidth = breite;
  g.beginPath();
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
}

export const rausch = (n: number, i = 0) => {
  const x = Math.sin(n * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export const ort = (b: Blick, u: number, v: number, z: number): Ecke => [u - b.s * z, v - b.c * z];

export function linie(b: Blick, von: Ort, bis: Ort, farbe: string, breite: number) {
  strich(b.g, farbe, breite, ort(b, ...von), ort(b, ...bis));
}

export function kasten(b: Blick, f: Form, t: Toene) {
  const { u0, u1, r, z1 } = f,
    z0 = f.z0 ?? 0,
    v = f.v ?? 0,
    kante = v + b.k * r,
    ende = b.s > 0 ? u1 : u0;
  flaeche(b.g, t[1], [
    ort(b, u0, kante, z0),
    ort(b, u1, kante, z0),
    ort(b, u1, kante, z1),
    ort(b, u0, kante, z1),
  ]);
  flaeche(b.g, t[2], [
    ort(b, ende, v - r, z0),
    ort(b, ende, v + r, z0),
    ort(b, ende, v + r, z1),
    ort(b, ende, v - r, z1),
  ]);
  flaeche(b.g, t[0], [
    ort(b, u0, v - r, z1),
    ort(b, u1, v - r, z1),
    ort(b, u1, v + r, z1),
    ort(b, u0, v + r, z1),
  ]);
}

// Paint stations from the far end of the piece to the near one so each covers the one behind it.
export function reihe(b: Blick, schritt: number, mal: (u: number, i: number, w: number) => void) {
  const n = Math.max(1, Math.round(b.l / schritt)),
    w = b.l / n;
  for (let j = 0; j < n; j++) {
    const i = b.s > 0 ? j : n - 1 - j;
    mal(i * w, i, w);
  }
}

// Upright things keep the screen's axes whatever way the edge runs.
export function stelle(b: Blick, p: Ort, mal: (g: Stift) => void) {
  b.g.save();
  b.g.translate(...ort(b, ...p));
  b.g.rotate(-b.a);
  mal(b.g);
  b.g.restore();
}

export function schatten(b: Blick, r: number, hoch: number) {
  const x = 0.8 * hoch * b.c + 0.36 * hoch * b.s,
    y = -0.8 * hoch * b.s + 0.36 * hoch * b.c;
  strich(b.g, "rgba(40,34,44,.2)", 2 * r + 1, [x, y], [b.l + x, y]);
}

export function oval(g: Stift, farbe: string, x: number, y: number, r: [number, number]) {
  g.fillStyle = farbe;
  g.beginPath();
  g.ellipse(x, y, r[0], r[1], 0, 0, Math.PI * 2);
  g.fill();
}
