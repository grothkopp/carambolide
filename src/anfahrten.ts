import { carReach } from "./bildraum";
import courses from "./bahnen.json" with { type: "json" };
import linien from "./anfahrtslinien.json" with { type: "json" };
import abkuerzungen from "./abkuerzungen.json" with { type: "json" };
import skateparks from "./skatepark.json" with { type: "json" };
import abzweigplaene from "./abzweige.json" with { type: "json" };
import { elemente } from "./skatepark";
import { GASSE, kreuzung, seitenstrassen, type Kreuzung } from "./polizeiplan";

export type Punkt = { x: number; y: number };
type Biom = "wueste" | "dschungel" | "eis" | "stadt";
type Seite = "west" | "sued";
type Plan = { biom: Biom; seite: Seite; lage: number; breite: number };

const plaene = {
  hof: { biom: "wueste", seite: "west", lage: 0, breite: 82 },
  prallhof: { biom: "wueste", seite: "west", lage: -5, breite: 66 },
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
  lieferfenster: { biom: "stadt", seite: "west", lage: 0, breite: 68 },
  wagenschuppen: { biom: "stadt", seite: "sued", lage: 70, breite: 68 },
  flachwagen: { biom: "stadt", seite: "west", lage: 0, breite: 68 },
  hochbahn: { biom: "stadt", seite: "sued", lage: 68, breite: 66 },
} satisfies Record<keyof typeof linien, Plan>;

function richtung(a: Punkt, b: Punkt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const laenge = Math.hypot(dx, dy);
  return { x: dx / laenge, y: dy / laenge };
}

// A mitred inside corner stays out of the way. The outside face is a flat bank whose normal
// bisects the incoming and reflected rays. Its setback accounts for the nose and half-width
// of the car so a shot down the centre line leaves on the centre of the following leg.
function aussenbande(p: Punkt, an: Punkt, ab: Punkt, versatz: number, platz: number) {
  const seite = Math.sign(versatz),
    halb = Math.abs(versatz);
  const turn = an.x * ab.y - an.y * ab.x;
  if (turn * seite < 0.01) return;
  const n = richtung(ab, an);
  const normal = an.x * n.x + an.y * n.y;
  const quer = Math.abs(an.x * n.y - an.y * n.x);
  const wand = 2 * Math.hypot(n.x, 0.78 * n.y);
  const front = carReach(normal, quer) + wand;
  const schnitt = (front - halb * quer) / normal;
  if (Math.abs(schnitt) > platz) return;
  return [
    { x: p.x + seite * halb * an.y + schnitt * an.x, y: p.y - seite * halb * an.x + schnitt * an.y },
    { x: p.x + seite * halb * ab.y - schnitt * ab.x, y: p.y - seite * halb * ab.x - schnitt * ab.y },
  ];
}

// The tee's banks reach `hinten` behind it; a branch starts on another road and needs none.
function banden(punkte: Punkt[], halb: number, hinten = 24) {
  const gerade = punkte.slice(1).map((p, i) => richtung(punkte[i], p));
  function kante(seite: number) {
    return punkte.flatMap((p, i) => {
      const an = gerade[Math.max(0, i - 1)];
      const ab = gerade[Math.min(i, gerade.length - 1)];
      if (i > 0 && i < gerade.length) {
        const laenge = (q: Punkt) => Math.hypot(q.x - p.x, q.y - p.y);
        const platz = 0.47 * Math.min(laenge(punkte[i - 1]), laenge(punkte[i + 1]));
        const spiegel = aussenbande(p, an, ab, seite * halb, platz);
        if (spiegel) return spiegel;
      }
      const miter = (seite * halb) / (1 + an.x * ab.x + an.y * ab.y);
      const zurueck = i === 0 ? hinten : 0;
      return [
        { x: p.x - zurueck * ab.x + (an.y + ab.y) * miter, y: p.y - zurueck * ab.y - (an.x + ab.x) * miter },
      ];
    });
  }
  return { links: kante(1), rechts: kante(-1) };
}

// The branches of an approach (`abzweige.json`), and the side streets of a police crossing.
function abzweigeVon(id: string, lokal: (p: number[]) => Punkt, polizei: Kreuzung | undefined) {
  const plaene = abzweigplaene as Record<
    string,
    { punkte: number[][]; breite: number; sackgasse?: boolean }[]
  >;
  const abzweige = (plaene[id] ?? []).map((z) => {
    const p = z.punkte.map(lokal);
    return {
      punkte: p,
      breite: z.breite,
      sackgasse: !!z.sackgasse,
      koeder: true,
      ...banden(p, z.breite / 2, 0),
    };
  });
  for (const p of seitenstrassen(polizei))
    abzweige.push({ punkte: p, breite: GASSE, sackgasse: true, koeder: false, ...banden(p, GASSE / 2, 0) });
  return abzweige;
}

export function anlauf(id: string, height: number) {
  if (!Object.hasOwn(plaene, id)) throw new RangeError(`Unbekannte Bahn: ${id}`);
  const schluessel = id as keyof typeof plaene;
  const { seite, lage, breite, biom } = plaene[schluessel];
  const mitte = seite === "west" ? height * 0.6 + lage : lage;
  const tor = { seite, mitte, halb: breite / 2 };
  // Lines end at the local origin heading east. A south gate turns the whole plan north.
  const lokal = ([x, y]: number[]) =>
    seite === "west" ? { x, y: mitte + y } : { x: mitte + y, y: height - x };
  const punkte = linien[schluessel].map(lokal);
  const kurz = (
    abkuerzungen as Record<
      string,
      {
        von: number[];
        bis: number[];
        breite: number;
        riegel: number[][];
        seite: string;
        haus?: number[][];
      }
    >
  )[id];
  const abkuerzung = kurz && {
    von: lokal(kurz.von),
    bis: lokal(kurz.bis),
    breite: kurz.breite,
    riegel: kurz.riegel.map(lokal),
    seite: kurz.seite === "links" ? ("links" as const) : ("rechts" as const),
    haus: kurz.haus?.map(lokal),
  };
  const polizei = kreuzung(id, punkte, breite),
    abzweige = abzweigeVon(id, lokal, polizei);
  const skatepark = elemente(
    punkte,
    (skateparks as Record<string, Parameters<typeof elemente>[1]>)[id],
    breite,
  );
  return {
    punkte,
    ...banden(punkte, tor.halb),
    breite,
    tor,
    par: courses[schluessel].par,
    biom,
    abkuerzung,
    skatepark,
    abzweige,
    polizei,
  };
}

export type Anlauf = ReturnType<typeof anlauf>;
