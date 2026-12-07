// The jungle river's waves for its drift layer (`treibeis.ts`, Stefan, 7 December 2026: the thin moving lines did not
// yet read as flowing water; larger, soft, like waves): a soft dark trough under a soft pale crest, both drawn
// blurred into one frame of `feld` px along x, the way the current runs.
export function welle(g: CanvasRenderingContext2D, z: () => number, x0: number, feld: number) {
  const mitte = x0 + feld / 2,
    lang = feld * (0.42 + z() * 0.06),
    hoch = feld * (0.035 + z() * 0.025),
    bogen = (z() - 0.5) * feld * 0.08;
  g.save();
  g.beginPath();
  g.rect(x0, 0, feld, feld);
  g.clip();
  g.filter = "blur(2px)";
  for (const [dy, dicke, farbe] of [
    [hoch * 1.1, hoch * 1.7, "rgba(24, 34, 14, 0.38)"],
    [-hoch * 0.7, hoch * 0.6, "rgba(255, 244, 214, 0.42)"],
  ] as const) {
    g.fillStyle = farbe;
    g.beginPath();
    g.ellipse(mitte, feld / 2 + dy + bogen, lang, dicke, (z() - 0.5) * 0.1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
