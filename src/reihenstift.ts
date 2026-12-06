export type Stift = CanvasRenderingContext2D;
export const TINTE = "#292331";
// 6 px a unit: at 3 a rendered stand-in for a row (`nachtton.ts`) came out blurred beside the rendered props.
export const ZELLE = { breit: 20, hoch: 24, fuss: 20, pixel: 6 };

export function ast(g: Stift, punkte: number[][], farben: [number, string][]) {
  g.lineCap = g.lineJoin = "round";
  for (const [breite, farbe] of farben) {
    g.strokeStyle = farbe;
    g.lineWidth = breite;
    g.beginPath();
    g.moveTo(punkte[0][0], punkte[0][1]);
    for (const [x, y] of punkte.slice(1)) g.lineTo(x, y);
    g.stroke();
  }
}

export function ball(g: Stift, [x, y, r]: number[], farbe: string, rand = TINTE, flach = 1) {
  g.fillStyle = farbe;
  g.strokeStyle = rand;
  g.lineWidth = 0.7;
  g.beginPath();
  g.ellipse(x, y, r, r * flach, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
}
