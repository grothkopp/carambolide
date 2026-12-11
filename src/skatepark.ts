import type { Punkt } from "./anfahrten";
import { carReach } from "./bildraum";
import { MAX_SPEED } from "./zugpfeil";

// Skatepark elements on an approach (`skatepark.json`, Stefan, 5 December 2026): a banked turn in place of a
// corner's outer bank, a sideways ramp across a straight and a loop on a straight. Each is a bank with a trick
// behind it: a car fast enough and heading in (within KEGEL of `ux`, `uy`) does its trick and comes out at
// `aus`, heading `richtung`, with the speed it would have after rolling that far, so a flick still ends where it
// was aimed. Slower, ramp and loop go wrong in their own ways (`fall`, Stefan, 6 December 2026); a car at a slant
// bounces off as from a bank.
export type Art = "steilkurve" | "rolle" | "looping";
export type Kunst = {
  art: Art;
  ux: number;
  uy: number;
  aus: Punkt;
  richtung: number;
  mindest: number;
  // How far beside the axis through `ueber` the car may come out, so it lands on the road.
  quer: number;
  // The way the car takes, for the picture: entry, the point it bends around, exit.
  ueber: Punkt;
};
export type Element = { art: Art; ein: Punkt; u: Punkt; laenge: number; kunst: Kunst; ecke?: Punkt };
export type Wand = { von: Punkt; bis: Punkt; bande: boolean; kunst?: Kunst; unsichtbar?: true };
type Plan = { kurve?: number; rampe?: number[]; looping?: number[] };

export const KEGEL = Math.cos((40 * Math.PI) / 180);
// The ramp: from `mindest` a clean barrel roll that comes down `flug` past the entry, from `sturz` a roll that falls
// short and tumbles the car over on the ground, from `hopser` a plain hop over the lip; slower bounces off.
const ROLLE = { flug: 74, mindest: 0.55 * MAX_SPEED, sturz: 0.35 * MAX_SPEED, hopser: 0.2 * MAX_SPEED },
  // The banked turn carries the car round on a circle of `radius` from where it meets the wall, then `auslauf`
  // straight on down the next leg.
  KURVE = { mindest: 0.3 * MAX_SPEED, radius: 14, auslauf: 24 };
export { KURVE };
// The loop stands in the middle of its box: a track `spur` wide runs in on the left, climbs a circle of `radius`
// and comes down `versatz` to the right of where it went up, so the way out passes beside the way in. From
// `mindest` the car goes round; from `sturz` it falls off the top onto its roof and lands back before the entry;
// from `zurueck` it climbs a little and rolls back out `rueckweg` the way it came; slower bounces off.
export const LOOP = {
  laenge: 46,
  mindest: 0.5 * MAX_SPEED,
  sturz: 0.3 * MAX_SPEED,
  zurueck: 0.1 * MAX_SPEED,
  rueckweg: 30,
  radius: 19,
  versatz: 24,
  spur: 20,
};
// The ramp twists like a corkscrew: flat where the car drives on, its right edge `hoch` above its left at the lip.
export const RAMPE = { laenge: 34, hoch: 26 };

export const richtung = (a: Punkt, b: Punkt) => {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
};
export const auf = (a: Punkt, u: Punkt, s: number) => ({ x: a.x + u.x * s, y: a.y + u.y * s });

// Whether `p` stands clear of every element and the stretch the car lands on after it: no prop goes there.
export const abseits = (liste: Element[], p: Punkt, breite: number) =>
  liste.every((e) => {
    const t = (p.x - e.ein.x) * e.u.x + (p.y - e.ein.y) * e.u.y,
      quer = Math.abs((p.y - e.ein.y) * e.u.x - (p.x - e.ein.x) * e.u.y);
    return quer > breite || t < -20 || t > Math.hypot(e.kunst.aus.x - e.ein.x, e.kunst.aus.y - e.ein.y) + 20;
  });

// The elements of one course, from its plan in course-local stops: `kurve` a corner, `rampe` and `looping` a leg
// and the fraction along it.
export function elemente(punkte: Punkt[], plan: Plan | undefined, breite: number): Element[] {
  if (!plan) return [];
  const raus = carReach(1, 0) + 3;
  const strecke = ([i, t]: number[]) => {
    const u = richtung(punkte[i], punkte[i + 1]);
    return {
      u,
      ein: auf(punkte[i], u, t * Math.hypot(punkte[i + 1].x - punkte[i].x, punkte[i + 1].y - punkte[i].y)),
    };
  };
  const liste: Element[] = [];
  if (plan.kurve !== undefined) {
    const k = punkte[plan.kurve],
      u = richtung(punkte[plan.kurve - 1], k),
      ab = richtung(k, punkte[plan.kurve + 1]),
      aus = auf(k, ab, breite * 0.7);
    const kunst = {
      art: "steilkurve" as const,
      ux: u.x,
      uy: u.y,
      aus,
      richtung: Math.atan2(ab.y, ab.x),
      quer: 0,
      ...KURVE,
    };
    liste.push({ art: "steilkurve", ein: k, u, laenge: 0, ecke: k, kunst: { ...kunst, ueber: k } });
  }
  for (const [art, stelle] of [
    ["rolle", plan.rampe],
    ["looping", plan.looping],
  ] as const) {
    if (!stelle) continue;
    const { u, ein } = strecke(stelle),
      laenge = art === "rolle" ? 14 : LOOP.laenge,
      weit = art === "rolle" ? ROLLE.flug : LOOP.laenge + raus,
      werte = art === "rolle" ? ROLLE : LOOP;
    const aus = auf(ein, u, weit);
    liste.push({
      art,
      ein,
      u,
      laenge,
      kunst: {
        art,
        ux: u.x,
        uy: u.y,
        aus,
        richtung: Math.atan2(u.y, u.x),
        ueber: auf(ein, u, art === "rolle" ? weit / 2 : LOOP.laenge / 2),
        quer: breite / 2 - 14,
        ...werte,
      },
    });
  }
  return liste;
}

// A banked turn takes over the corner's outer bank: the walls near the corner on its outer side.
function steilkurve(waende: Wand[], e: Element, breite: number) {
  const k = e.ecke!,
    aus = richtung(k, e.kunst.aus),
    aussen = richtung({ x: 0, y: 0 }, { x: e.u.x - aus.x, y: e.u.y - aus.y });
  for (const w of waende) {
    const m = { x: (w.von.x + w.bis.x) / 2, y: (w.von.y + w.bis.y) / 2 };
    const nah = Math.hypot(m.x - k.x, m.y - k.y) < breite;
    if (w.bande && nah && (m.x - k.x) * aussen.x + (m.y - k.y) * aussen.y > 0)
      Object.assign(w, { kunst: e.kunst, unsichtbar: true });
  }
}

// The banks the elements bring: a ramp's face spans the road, its lip a solid edge, and a loop is a box whose entry face carries the trick.
export function skateWaende<W extends Wand>(waende: W[], liste: Element[], breite: number): W[] {
  const halb = breite / 2 + 2;
  const neu = [...waende];
  for (const e of liste) {
    if (e.ecke) {
      steilkurve(neu, e, breite);
      continue;
    }
    const q = { x: -e.u.y, y: e.u.x },
      a = auf(e.ein, q, -halb),
      b = auf(e.ein, q, halb);
    neu.push({ von: a, bis: b, bande: true, kunst: e.kunst, unsichtbar: true } as W);
    // The ramp's lip is an edge: a car rolling back at it from the landing stops there (Stefan, 11 December 2026).
    if (e.art === "rolle")
      neu.push({
        von: auf(a, e.u, RAMPE.laenge),
        bis: auf(b, e.u, RAMPE.laenge),
        bande: false,
        unsichtbar: true,
      } as W);
    if (e.art !== "looping") continue;
    const c = auf(b, e.u, e.laenge),
      d = auf(a, e.u, e.laenge);
    for (const [von, bis] of [
      [b, c],
      [c, d],
      [d, a],
    ])
      neu.push({ von, bis, bande: true, unsichtbar: true } as W);
  }
  return neu;
}

export type Ausgang = Punkt & { richtung: number };
// How an element goes: the trick, a plain hop over the ramp, a fall (a bail), or back out of the loop.
export type Fall = "kunst" | "hopser" | "sturz" | "zurueck";

export function fall(k: Kunst, impact: number): Fall | undefined {
  if (impact >= k.mindest) return "kunst";
  if (k.art === "rolle")
    return impact >= ROLLE.sturz ? "sturz" : impact >= ROLLE.hopser ? "hopser" : undefined;
  if (k.art === "looping")
    return impact >= LOOP.sturz ? "sturz" : impact >= LOOP.zurueck ? "zurueck" : undefined;
}

// The banked turn's circle from `at`: it starts on the way in and turns by `dreh` onto the next leg; `ende` is the
// point `phi` of the way round (`dreh` at the end).
export function bogen(k: Kunst, at: Punkt, phi?: number) {
  const a0 = Math.atan2(k.uy, k.ux),
    dreh = Math.atan2(Math.sin(k.richtung - a0), Math.cos(k.richtung - a0)),
    s = Math.sign(dreh),
    a1 = a0 + (phi ?? dreh);
  const ende = {
    x: at.x + s * KURVE.radius * (Math.sin(a1) - Math.sin(a0)),
    y: at.y + s * KURVE.radius * (Math.cos(a0) - Math.cos(a1)),
  };
  return { ende, a1, dreh };
}

// Where the car comes out: a banked turn sends it down the next leg; over a ramp it keeps its own heading and line
// and comes down as far past the entry as its fall carries it, `weg` from the contact `at`; out of a loop it comes
// past the exit, or, when it fails, back before the entry, still heading in.
export function ausgang(k: Kunst, at: Punkt, d: Punkt, f: Fall = "kunst"): Ausgang & { weg: number } {
  if (k.art === "steilkurve") {
    const { ende, a1, dreh } = bogen(k, at),
      aus = auf(ende, { x: Math.cos(a1), y: Math.sin(a1) }, KURVE.auslauf);
    return { ...aus, richtung: k.richtung, weg: KURVE.radius * Math.abs(dreh) + KURVE.auslauf };
  }
  const richtung = Math.atan2(d.y, d.x);
  if (k.art === "looping" && f !== "kunst")
    return { ...auf(at, d, f === "zurueck" ? -LOOP.rueckweg : -8), richtung, weg: 0 };
  const kuerzer = f === "hopser" ? ROLLE.flug - RAMPE.laenge - 22 : f === "sturz" ? ROLLE.flug * 0.25 : 0;
  const weg = ((k.aus.x - at.x) * k.ux + (k.aus.y - at.y) * k.uy - kuerzer) / (d.x * k.ux + d.y * k.uy),
    q = { x: -k.uy, y: k.ux },
    ende = auf(at, d, weg),
    seitlich = (ende.x - k.ueber.x) * q.x + (ende.y - k.ueber.y) * q.y,
    zurueck = seitlich - Math.max(-k.quer, Math.min(k.quer, seitlich));
  return { ...auf(ende, q, -zurueck), richtung, weg };
}
