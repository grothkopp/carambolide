import type { Anlauf, Punkt } from "./anfahrten";
import courses from "./bahnen.json" with { type: "json" };
import type { Course } from "./hofplan";

type Schnitt = { mitte: number; halb: number };
export type Wasserlauf = { ufer: Punkt[]; bruecken: Punkt[][] };

function streifen(senkrecht: boolean, profil: (t: number) => Schnitt, passpunkte: number[] = []) {
  const links: Punkt[] = [],
    rechts: Punkt[] = [];
  const stationen = new Set([-8192, 8192, ...passpunkte]);
  for (let t = -1536; t <= 1536; t += 12) stationen.add(t);
  for (const t of [...stationen].sort((a, b) => a - b)) {
    const { mitte, halb } = profil(t);
    const punkt = (offset: number) => (senkrecht ? { x: mitte + offset, y: t } : { x: t, y: mitte + offset });
    links.push(punkt(-halb));
    rechts.push(punkt(halb));
  }
  return [...links, ...rechts.reverse()];
}

function becken(course: Course) {
  if ("rinne" in course) {
    const [x, y, halb, tiefe] = course.rinne;
    return { x, halb, nord: y - tiefe, sued: y + tiefe };
  }
  if ("holz" in course && course.holz === "kronenwinde") return { x: 168, halb: 23, nord: -40, sued: 32 };
  if ("ramp" in course && course.ground === "groundPressruecken") {
    const { lip, far, ditch } = course.ramp;
    return { x: (lip + far) / 2, halb: (far - lip) / 2, nord: -ditch, sued: ditch };
  }
}

function flussarm(b: NonNullable<ReturnType<typeof becken>>, basis: number) {
  const nord = basis + b.nord,
    sued = basis + b.sued;
  // Parallel quay faces match the moving deck. Upstream and downstream the banks taper into bends.
  return streifen(
    true,
    (y) => {
      const d = y < nord ? y - nord : Math.max(0, y - sued);
      const frei = Math.min(1, Math.abs(d) / 78);
      return {
        mitte: b.x + frei * (22 * Math.sin(d / 61) + 10 * Math.sin(d / 114)),
        halb: b.halb * (1 - 0.38 * frei),
      };
    },
    [nord, sued],
  );
}

// 0 up to 0, 1 from 1 on, smooth between.
function sanft(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

function uferprofil(id: string, x: number): Schnitt {
  // West of the yard the stream runs 100 units further north, clear of the approach's bends, and turns south to the
  // yard only past the last of them; east of the yard it keeps off the tow road (Stefan, 7 December 2026: the road
  // ran through the river).
  if (id === "stauholz")
    return {
      mitte:
        -52 +
        14 * Math.sin((x - 128) / 54) -
        8 * Math.cos(x / 31) -
        100 * sanft((-20 - x) / 130) -
        35 * sanft((x - 300) / 80),
      halb: 17,
    };
  if (id === "palmenlager") return { mitte: -133 + 13 * Math.sin(x / 71) + 7 * Math.sin(x / 27), halb: 21 };
  if (id === "wurzelbogen") return { mitte: -85 + 10 * Math.sin(x / 36) + 7 * Math.cos(x / 57), halb: 8 };
  if (id === "raeumhof")
    return { mitte: -122 + 12 * Math.sin((x - 122) / 38) + 8 * Math.cos(x / 24), halb: 7 };
  return { mitte: -147 + 12 * Math.sin(x / 48 - 147) + 8 * Math.cos(x / 35), halb: 9 };
}

function steg(x1: number, x2: number, y1: number, y2: number) {
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

export function wasserlauf(id: string, height: number, bahn: Anlauf): Wasserlauf | undefined {
  if (bahn.biom !== "dschungel" && bahn.biom !== "eis") return;
  const course = courses[id as keyof typeof courses],
    basis = height * 0.6;
  const b = becken(course);
  const ufer = b
    ? flussarm(b, basis)
    : streifen(false, (x) => {
        const querschnitt = uferprofil(id, x);
        return { mitte: basis + querschnitt.mitte, halb: querschnitt.halb };
      });
  const bruecken = [[...bahn.links, ...[...bahn.rechts].reverse()]];
  if (b) bruecken.push(steg(b.x - b.halb - 12, b.x + b.halb + 12, basis + b.sued, basis + b.sued + 27));
  // The recovery road can also cross an arm of the river beyond the playable yard.
  bruecken.push(steg(course.park[0] + 22, 8192, basis + course.park[1] - 36, basis + course.park[1] + 36));
  return { ufer, bruecken };
}

export function imPolygon(p: Punkt, ring: Punkt[]) {
  let innen = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j];
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y)) innen = !innen;
  }
  return innen;
}

export function freiesWasser(lauf: Wasserlauf | undefined, p: Punkt) {
  return !!lauf && imPolygon(p, lauf.ufer) && !lauf.bruecken.some((steg) => imPolygon(p, steg));
}
