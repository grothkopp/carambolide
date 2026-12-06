import type Phaser from "phaser";
import type { Punkt } from "./anfahrten";
import { auf, bogen, KURVE, LOOP, type Art, type Ausgang, type Fall, type Kunst } from "./skatepark";
import { HOCH } from "./skatestift";

// The car's stand-in while the world holds through a skatepark element: its way with height and heading at `s` from
// 0 to 1, for each way the element can go. `quer` squashes the car across its heading, a roll (−1 on its roof),
// `laengs` along it, a pitch, as up the loop; `sicht` hides it where the loop's track is between it and the viewer.
type Bahnpunkt = Punkt & { hoehe: number; winkel: number; quer: number; laengs: number; sicht: number };
const punkt = (p: Punkt, hoehe: number, winkel: number, mehr: Partial<Bahnpunkt> = {}): Bahnpunkt => ({
  x: p.x,
  y: p.y,
  hoehe,
  winkel,
  quer: 1,
  laengs: 1,
  sicht: 1,
  ...mehr,
});
const zwischen = (a: Punkt, b: Punkt, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

// Up the banked wall and round its circle, then straight on: the car turns one way only, by as much as the corner.
function kurvenpunkt(k: Kunst, von: Punkt, s: number): Bahnpunkt {
  const { dreh } = bogen(k, von),
    rund = KURVE.radius * Math.abs(dreh),
    { ende: ziel } = bogen(k, von),
    weg = s * (rund + KURVE.auslauf),
    { ende, a1 } = bogen(k, von, (dreh * Math.min(weg, rund)) / rund),
    p = weg > rund ? auf(ziel, { x: Math.cos(k.richtung), y: Math.sin(k.richtung) }, weg - rund) : ende,
    hang = Math.sin(Math.PI * Math.min(1, weg / rund));
  return punkt(p, 7 * hang, a1, { quer: 1 - 0.35 * hang });
}

// Over the ramp: a clean roll in the air, a hop, or a roll that falls short and tumbles the car over on the ground
// until it stands on its wheels again.
function rollpunkt(von: Punkt, aus: Ausgang, s: number, f: Fall): Bahnpunkt {
  const p = zwischen(von, aus, s),
    winkel = aus.richtung;
  if (f === "hopser") return punkt(p, 9 * Math.sin(Math.PI * s), winkel);
  if (f === "kunst") return punkt(p, 26 * Math.sin(Math.PI * s), winkel, { quer: Math.cos(2 * Math.PI * s) });
  const flug = s < 0.55,
    hoehe = flug
      ? 20 * Math.sin((Math.PI * s) / 0.55)
      : 6 * Math.abs(Math.sin((Math.PI * (s - 0.55)) / 0.25)) * (1 - s);
  return punkt(p, hoehe, winkel, { quer: Math.cos(2 * Math.PI * s) });
}

// The loop as drawn: the point `phi` of the way round from its foot on the left track.
function amLoop(k: Kunst, phi: number) {
  const u = { x: k.ux, y: k.uy },
    q = { x: -k.uy, y: k.ux },
    r = LOOP.radius;
  const p = auf(auf(k.ueber, u, r * Math.sin(phi)), q, LOOP.versatz * (phi / (2 * Math.PI) - 0.5));
  return { ...p, hoehe: r * (1 - Math.cos(phi)) };
}

// On the loop the car is seen where the track's driving face looks towards the viewer, as the drawing shades it, and
// hidden under the track elsewhere, at the top above all.
const sichtbar = (k: Kunst, phi: number) =>
  Math.max(0, Math.min(1, 0.5 + 4 * (Math.cos(phi) - Math.sin(phi) * k.uy)));
// The stand-in `phi` of the way round the loop: pitched with the track, under it where the viewer cannot see.
const imLoop = (k: Kunst, phi: number, winkel: number) => {
  const p = amLoop(k, phi);
  return punkt(p, p.hoehe, winkel, { laengs: Math.cos(phi), sicht: sichtbar(k, phi) });
};

// When the stand-in reaches the loop's foot, when it is as high as it gets, and how far round that is.
const PHASEN: Record<Fall, [number, number, number]> = {
  kunst: [0.25, 0.75, 2 * Math.PI],
  sturz: [0.3, 0.6, 0.85 * Math.PI],
  zurueck: [0.3, 0.5, 0.4 * Math.PI],
  hopser: [0.3, 0.5, 0.4 * Math.PI],
};

// After the highest point: out along the right track, back down and out the way in, or off the top onto the roof,
// one bounce and over onto the wheels.
function abgang(k: Kunst, aus: Ausgang, t: number, f: Fall): Bahnpunkt {
  const winkel = aus.richtung,
    hoch = PHASEN[f][2];
  if (f === "kunst") return punkt(zwischen(amLoop(k, 2 * Math.PI), aus, t), 0, winkel);
  if (f !== "sturz")
    return t < 0.4
      ? imLoop(k, hoch * (1 - t / 0.4), winkel)
      : punkt(zwischen(amLoop(k, 0), aus, (t - 0.4) / 0.6), 0, winkel);
  const oberst = amLoop(k, hoch),
    hoehe =
      t < 0.4
        ? oberst.hoehe * (1 - (t / 0.4) ** 2)
        : 8 * Math.abs(Math.sin((Math.PI * (t - 0.4)) / 0.35)) * (1 - t);
  // It drops out from under the track, so it shows as it falls.
  return punkt(zwischen(oberst, aus, t), hoehe, winkel, {
    quer: -Math.cos(Math.PI * Math.min(1, Math.max(0, (t - 0.45) / 0.4))),
    sicht: Math.min(1, t / 0.25),
  });
}

// Through the loop: in along its left track, round the circle, out along its right track. Too slow for the top it
// falls off onto its roof, bounces once and lands on its wheels before the entry; slower still it climbs a little
// and rolls back out the way it came, still facing in.
function looppunkt(k: Kunst, von: Punkt, aus: Ausgang, s: number, f: Fall): Bahnpunkt {
  const winkel = aus.richtung,
    [ein, oben, hoch] = PHASEN[f];
  if (s < ein) return punkt(zwischen(von, amLoop(k, 0), s / ein), 0, winkel);
  if (s >= oben) return abgang(k, aus, (s - oben) / (1 - oben), f);
  return imLoop(k, (hoch * (s - ein)) / (oben - ein), winkel);
}

export function bahnpunkt(k: Kunst, von: Punkt, aus: Ausgang, s: number, f: Fall = "kunst"): Bahnpunkt {
  if (k.art === "steilkurve") return kurvenpunkt(k, von, s);
  if (k.art === "rolle") return rollpunkt(von, aus, s, f);
  return looppunkt(k, von, aus, s, f);
}

// How long the world holds while the element plays, in ms.
const DAUER: Record<Art, number> = { steilkurve: 420, rolle: 650, looping: 1000 };
export const dauer = (art: Art, f: Fall) =>
  f === "hopser" ? 420 : f === "sturz" ? 1100 : f === "zurueck" ? 900 : DAUER[art];

// The car's stand-in while the world holds: it takes the element's way with height and roll. The picture sits in a
// holder turned to the heading and turned back itself, so the holder's scale squashes the car along or across its
// heading on any leg (a squash of the picture alone read as a somersault on a leg up the screen).
export function kunstfahrt(
  scene: Phaser.Scene,
  bild: { key: string; frame: (winkel: number) => number; scale: number },
  k: Kunst,
  [von, aus, f]: [Punkt, Ausgang, Fall],
) {
  const wagen = scene.add.image(0, 0, bild.key).setScale(bild.scale);
  const halter = scene.add.container(von.x, von.y, [wagen]).setDepth(3.05);
  const schatten = scene.add.ellipse(von.x, von.y, 31, 13, 0x413332, 0.31).setDepth(2.9);
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: dauer(k.art, f),
    onUpdate: (tween) => {
      const p = bahnpunkt(k, von, aus, tween.getValue() ?? 0, f);
      wagen.setFrame(bild.frame(p.winkel)).setRotation(-p.winkel);
      halter
        .setPosition(p.x, p.y - p.hoehe * HOCH)
        .setRotation(p.winkel)
        .setScale(p.laengs || 0.01, p.quer || 0.01)
        .setAlpha(p.sicht);
      schatten.setPosition(p.x + 3, p.y + 2).setScale(Math.max(0.3, 1 - p.hoehe / 80));
    },
    onComplete: () => {
      halter.destroy();
      schatten.destroy();
    },
  });
}
