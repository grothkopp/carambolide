import type Phaser from "phaser";
import type { Punkt } from "./anfahrten";
import { carReach } from "./bildraum";
import { MAX_SPEED } from "./zugpfeil";

// Skatepark elements on an approach (`skatepark.json`, Stefan, 5 December 2026): a banked turn in place of a
// corner's outer bank, a sideways ramp across a straight and a loop on a straight. Each is a bank with a trick
// behind it: a car fast enough and heading in (within KEGEL of `ux`, `uy`) does its trick and comes out at
// `aus`, heading `richtung`, with the speed it would have after rolling that far, so a flick still ends where it
// was aimed; a slower car or one at a slant bounces off as from a bank.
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
const ROLLE = { flug: 74, mindest: 0.3 * MAX_SPEED },
  LOOP = { laenge: 46, mindest: 0.5 * MAX_SPEED },
  KURVE = { mindest: 0.3 * MAX_SPEED };

export const richtung = (a: Punkt, b: Punkt) => {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
};
export const auf = (a: Punkt, u: Punkt, s: number) => ({ x: a.x + u.x * s, y: a.y + u.y * s });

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
        ueber: auf(ein, u, weit / 2),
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
    if (w.bande && nah && (m.x - k.x) * aussen.x + (m.y - k.y) * aussen.y > 0) w.kunst = e.kunst;
  }
}

// The banks the elements bring: a ramp's face spans the road, and a loop is a box whose entry face carries the trick.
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

type Ausgang = Punkt & { richtung: number };

// Where the car comes out: a banked turn sends it down the next leg; over a ramp or through a loop it keeps its own
// heading and line and comes down as far past the entry as the element's exit lies, `weg` from the contact `at`.
export function ausgang(k: Kunst, at: Punkt, d: Punkt): Ausgang & { weg: number } {
  if (k.art === "steilkurve")
    return { ...k.aus, richtung: k.richtung, weg: Math.hypot(k.aus.x - at.x, k.aus.y - at.y) };
  const weg = ((k.aus.x - at.x) * k.ux + (k.aus.y - at.y) * k.uy) / (d.x * k.ux + d.y * k.uy),
    q = { x: -k.uy, y: k.ux },
    ende = auf(at, d, weg),
    seitlich = (ende.x - k.ueber.x) * q.x + (ende.y - k.ueber.y) * q.y,
    zurueck = seitlich - Math.max(-k.quer, Math.min(k.quer, seitlich));
  return { ...auf(ende, q, -zurueck), richtung: Math.atan2(d.y, d.x), weg };
}

// The way the car takes through its trick, for the picture while the world holds: position, height, heading and
// roll (1 upright, −1 on its roof) at `s` from 0 to 1.
export function bahnpunkt(k: Kunst, von: Punkt, aus: Ausgang, s: number) {
  const bezier = (a: number, b: number, c: number) => (1 - s) ** 2 * a + 2 * (1 - s) * s * b + s * s * c;
  if (k.art === "steilkurve") {
    const x = bezier(von.x, k.ueber.x, aus.x),
      y = bezier(von.y, k.ueber.y, aus.y),
      dx = 2 * (1 - s) * (k.ueber.x - von.x) + 2 * s * (aus.x - k.ueber.x),
      dy = 2 * (1 - s) * (k.ueber.y - von.y) + 2 * s * (aus.y - k.ueber.y);
    return {
      x,
      y,
      hoehe: 6 * Math.sin(Math.PI * s),
      winkel: Math.atan2(dy, dx),
      rolle: 1 - 0.3 * Math.sin(Math.PI * s),
    };
  }
  const weit = Math.hypot(aus.x - von.x, aus.y - von.y),
    d = { x: Math.cos(aus.richtung), y: Math.sin(aus.richtung) };
  if (k.art === "rolle") {
    const p = auf(von, d, weit * s);
    return {
      ...p,
      hoehe: 26 * Math.sin(Math.PI * s),
      winkel: aus.richtung,
      rolle: Math.cos(2 * Math.PI * s),
    };
  }
  // A loop seen from above: the car runs ahead, climbs, comes back over itself on its roof and runs out ahead.
  const phi = 2 * Math.PI * s,
    r = LOOP.laenge * 0.6;
  const p = auf(von, d, weit * s + r * 0.7 * Math.sin(phi));
  const kopfueber = Math.cos(phi) < 0;
  return {
    ...p,
    hoehe: r * (1 - Math.cos(phi)),
    winkel: aus.richtung + (kopfueber ? Math.PI : 0),
    rolle: kopfueber ? -1 : 1,
  };
}

// How long the world holds while the trick plays, in ms.
export const DAUER: Record<Art, number> = { steilkurve: 420, rolle: 650, looping: 1000 };

// The car's stand-in while the world holds: it takes the trick's way with height and roll.
export function kunstfahrt(
  scene: Phaser.Scene,
  bild: { key: string; frame: (winkel: number) => number; scale: number },
  k: Kunst,
  [von, aus]: [Punkt, Ausgang],
) {
  const sprite = scene.add.image(von.x, von.y, bild.key).setDepth(3.05);
  const schatten = scene.add.ellipse(von.x, von.y, 31, 13, 0x413332, 0.31).setDepth(2.9);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: DAUER[k.art],
    onUpdate: (tween) => {
      const p = bahnpunkt(k, von, aus, tween.getValue() ?? 0);
      sprite
        .setPosition(p.x, p.y - p.hoehe)
        .setFrame(bild.frame(p.winkel))
        .setScale(bild.scale, bild.scale * p.rolle);
      schatten.setPosition(p.x + 3, p.y + 2).setScale(1 - p.hoehe / 80);
    },
    onComplete: () => {
      sprite.destroy();
      schatten.destroy();
    },
  });
}
