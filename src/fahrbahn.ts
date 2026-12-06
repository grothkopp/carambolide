import type { Punkt } from "./anfahrten";

type Stift = CanvasRenderingContext2D;

// The pattern tile is drawn at the bake's density, so one of its pixels is not one unit.
export function kies(g: Stift, muster: HTMLCanvasElement) {
  const fuellung = g.createPattern(muster, "repeat")!;
  fuellung.setTransform(new DOMMatrix().scale(256 / muster.width));
  return fuellung;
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

// A road to paint: the main line with round ends, a branch (`ast`) with square ones, whose markings stop `vorn` short
// of where it leaves another road and `hinten` short of its end.
type Weg = { punkte: Punkt[]; breite: number; ast?: { vorn: number; hinten: number } };

// The polyline less `vorn` at its start and `hinten` at its end.
function gekuerzt(punkte: Punkt[], vorn: number, hinten: number) {
  const schnitt = (p: Punkt[], weg: number) => {
    for (let i = 1; i < p.length; i++) {
      const l = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
      if (weg < l) {
        const t = weg / l;
        return [
          { x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, y: p[i - 1].y + (p[i].y - p[i - 1].y) * t },
          ...p.slice(i),
        ];
      }
      weg -= l;
    }
    return p.slice(-1);
  };
  return schnitt([...schnitt(punkte, vorn)].reverse(), hinten).reverse();
}

function markierung(g: Stift, punkte: Punkt[], style: { f: readonly string[]; dashes: boolean }) {
  const { f, dashes } = style;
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
  if (!dashes) return;
  g.setLineDash([5.5, 11.5]);
  g.lineWidth = 0.95;
  g.strokeStyle = f[3];
  g.globalAlpha = 0.78;
  g.stroke(strasse(punkte));
  g.setLineDash([]);
}

// All roads layer by layer, verges first and asphalt over them, so where two roads meet the one's asphalt runs into
// the other's like a junction; the branches' markings start at the other road's edge.
export function fahrstreifen(
  g: Stift,
  wege: Weg[],
  muster: HTMLCanvasElement,
  style: { f: readonly string[]; dashes: boolean },
) {
  const { f, dashes } = style,
    pfade = wege.map((w) => strasse(w.punkte));
  g.save();
  g.lineJoin = "round";
  const ziehen = (plus: number, farbe: string | CanvasPattern, alpha: number) =>
    wege.forEach((w, i) => {
      g.lineCap = w.ast ? "butt" : "round";
      g.lineWidth = w.breite + plus;
      g.strokeStyle = farbe;
      g.globalAlpha = alpha;
      g.stroke(pfade[i]);
    });
  ziehen(14, f[0], 0.33);
  ziehen(8, f[0], 0.65);
  ziehen(0, f[1], 1);
  ziehen(3, kies(g, muster), dashes ? 0.12 : 0.2);
  g.lineCap = "round";
  for (const w of wege) markierung(g, w.ast ? gekuerzt(w.punkte, w.ast.vorn, w.ast.hinten) : w.punkte, style);
  g.restore();
}
