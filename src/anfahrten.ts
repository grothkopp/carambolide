import courses from "./bahnen.json" with { type: "json" };
import linien from "./anfahrtslinien.json" with { type: "json" };

export type Punkt = { x: number; y: number };
type Biom = "wueste" | "dschungel" | "eis" | "stadt";
type Seite = "west" | "sued";
type Plan = { biom: Biom; seite: Seite; lage: number; breite: number };

const plaene = {
  hof: { biom: "wueste", seite: "west", lage: 8, breite: 82 },
  prallhof: { biom: "wueste", seite: "west", lage: 5, breite: 66 },
  verladeplatz: { biom: "wueste", seite: "west", lage: 0, breite: 70 },
  staubtrichter: { biom: "wueste", seite: "sued", lage: 73, breite: 74 },
  kippwerk: { biom: "wueste", seite: "sued", lage: 74, breite: 66 },
  palmenlager: { biom: "dschungel", seite: "west", lage: 22, breite: 72 },
  seilfaehre: { biom: "dschungel", seite: "west", lage: -18, breite: 70 },
  wurzelbogen: { biom: "dschungel", seite: "sued", lage: 78, breite: 68 },
  stauholz: { biom: "dschungel", seite: "west", lage: -1, breite: 70 },
  kronenwinde: { biom: "dschungel", seite: "west", lage: 3, breite: 64 },
  raeumhof: { biom: "eis", seite: "west", lage: -17, breite: 68 },
  schlepperkaje: { biom: "eis", seite: "sued", lage: 74, breite: 76 },
  schollenpost: { biom: "eis", seite: "sued", lage: 68, breite: 68 },
  pressruecken: { biom: "eis", seite: "west", lage: 0, breite: 66 },
  eisbrecher: { biom: "eis", seite: "west", lage: -1, breite: 72 },
  hinterhof: { biom: "stadt", seite: "sued", lage: 73, breite: 64 },
} satisfies Record<keyof typeof linien, Plan>;

function richtung(a: Punkt, b: Punkt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const laenge = Math.hypot(dx, dy);
  return { x: dx / laenge, y: dy / laenge };
}

function banden(punkte: Punkt[], halb: number) {
  const gerade = punkte.slice(1).map((p, i) => richtung(punkte[i], p));
  const links: Punkt[] = [];
  const rechts: Punkt[] = [];
  for (const [i, p] of punkte.entries()) {
    const an = gerade[Math.max(0, i - 1)];
    const ab = gerade[Math.min(i, gerade.length - 1)];
    // Intersection of the two parallel offsets. Each face stays exactly halb from its segment.
    const miter = halb / (1 + an.x * ab.x + an.y * ab.y);
    const nx = (an.y + ab.y) * miter;
    const ny = -(an.x + ab.x) * miter;
    // Leave room for the car to turn at the tee, including its rear bumper.
    const hinten = i === 0 ? 24 : 0;
    const x = p.x - hinten * ab.x;
    const y = p.y - hinten * ab.y;
    links.push({ x: x + nx, y: y + ny });
    rechts.push({ x: x - nx, y: y - ny });
  }
  return { links, rechts };
}

export function anlauf(id: string, height: number) {
  if (!Object.hasOwn(plaene, id)) throw new RangeError(`Unbekannte Bahn: ${id}`);
  const schluessel = id as keyof typeof plaene;
  const { seite, lage, breite, biom } = plaene[schluessel];
  const mitte = seite === "west" ? height * 0.6 + lage : lage;
  const tor = { seite, mitte, halb: breite / 2 };
  // Lines end at the local origin heading east. A south gate turns the whole plan north.
  const punkte = linien[schluessel].map(([x, y]) =>
    seite === "west" ? { x, y: mitte + y } : { x: mitte + y, y: height - x },
  );
  return { punkte, ...banden(punkte, tor.halb), breite, tor, par: courses[schluessel].par, biom };
}

export type Anlauf = ReturnType<typeof anlauf>;
