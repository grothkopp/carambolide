import Phaser from "phaser";
import type { Model } from "./comic-renderer";
import { Nachtwagen, WAGENBILDER, WAGENFELD } from "./nachtwagen";
import { schaden } from "./wagenschaden";
import plan from "./assets/studie/teile.json";
import dunkel from "./assets/studie/teile-dunkel.webp";
import hell from "./assets/studie/teile-hell.webp";
import stadtplan from "./assets/studie/stadt.json";
import stadtDunkel from "./assets/studie/stadt-dunkel.webp";
import stadtHell from "./assets/studie/stadt-hell.webp";
import teileTag from "./assets/studie/teile-tag.webp";
import eisplan from "./assets/studie/eis.json";
import eisTag from "./assets/studie/eis-tag.webp";
import windplan from "./assets/studie/wind.json";
import windTag from "./assets/studie/wind-tag.webp";
import blechplan from "./assets/studie/blech.json";
import blechTag from "./assets/studie/blech-tag.webp";
import teileNachmittag from "./assets/studie/teile-nachmittag.webp";
import windNachmittag from "./assets/studie/wind-nachmittag.webp";
import blechNachmittag from "./assets/studie/blech-nachmittag.webp";
import blechNacht from "./assets/studie/blech-nacht.webp";
import wuestenplan from "./assets/studie/wueste.json";
import wuesteNachmittag from "./assets/studie/wueste-nachmittag.webp";
import type { Licht as Tageslicht } from "./nachtwagen";

// The rendered study's moving things (`werkstatt/nachtrender/figuren.py`): each of the game's models the comic
// layer would draw shows as a rendered sprite instead, the car in its damage and paint, bumper, small props and
// their pieces, scrap, the pigeon, the tow truck. A sprite is two pictures, one in the dark and one under a lamp;
// the lit one lies over the dark one the more, the nearer a light of the rendered street stands. All of them sort
// by where they stand on the ground, together with the pieces of the street that can cover them (`tiefe`).
type Bild = Phaser.GameObjects.Image;
// `bogen`: its frames span this arc of headings (start, width) instead of the full turn; `kipp`: they span this
// much pitch about the model's hinge instead of headings. `ab`: where its ground point lies from the model's origin.
type Teil = {
  x: number;
  y: number;
  feld: number;
  zahl: number;
  spalten: number;
  mass: number;
  fuss: number;
  bogen?: number[];
  kipp?: number[];
  ab?: number[];
};
// px per world unit of every sheet (`figuren.py`).
const DICHTE = plan.dichte;
// A part's frames lie on one of the sets: the props (`teile`), the city's vehicles (`stadt`), the ice yards'
// mechanisms (`eis`), the desert yards' (`wueste`), the windsocks' cloth (`wind`) or what the car loses and the tow
// gate (`blech`, which `blechteile.ts` and `bergetor.ts` place themselves). By night a set has a dark and a lit
// sheet, by day one under that day's sun (`tag`, `nachmittag`), each where it has them at all: the city's vehicles
// never leave the night, the ice world's never its day. Gate and fallen parts are single sprites, which nothing mixes
// by the lamps: their set has one sheet for the night too (`nacht`), halfway between a dark and a lit one.
type Sonne = Exclude<Tageslicht, "nacht">;
type Tagblatt = { key: string; url: string };
type Blatt = {
  teile: Record<string, Teil>;
  keys: readonly string[];
  dunkel?: string;
  hell?: string;
  nacht?: Tagblatt;
  tag?: Tagblatt;
  nachmittag?: Tagblatt;
};
type Licht = readonly number[];
const SAETZE: Blatt[] = [
    {
      teile: plan.teile,
      keys: ["nachtteile-dunkel", "nachtteile-hell"],
      dunkel,
      hell,
      tag: { key: "nachtteile-tag", url: teileTag },
      nachmittag: { key: "nachtteile-nachmittag", url: teileNachmittag },
    },
    {
      teile: stadtplan.teile,
      keys: ["nachtstadt-dunkel", "nachtstadt-hell"],
      dunkel: stadtDunkel,
      hell: stadtHell,
    },
    { teile: eisplan.teile, keys: [], tag: { key: "nachteis-tag", url: eisTag } },
    {
      teile: windplan.teile,
      keys: [],
      tag: { key: "nachtwind-tag", url: windTag },
      nachmittag: { key: "nachtwind-nachmittag", url: windNachmittag },
    },
    {
      teile: blechplan.teile,
      keys: [],
      // `nachtblech-nacht` is the parts' own texture in the paint Night shift (`blechtag.ts`).
      nacht: { key: "nachtblech-halb", url: blechNacht },
      tag: { key: "nachtblech-tag", url: blechTag },
      nachmittag: { key: "nachtblech-nachmittag", url: blechNachmittag },
    },
    {
      teile: wuestenplan.teile,
      keys: [],
      nachmittag: { key: "nachtwueste-nachmittag", url: wuesteNachmittag },
    },
  ],
  TEILE: Record<string, Teil & { blatt: Blatt }> = {},
  WAGEN: Teil = { x: 0, y: 0, feld: WAGENFELD, zahl: 64, spalten: 1, mass: 7.3, fuss: 0.5 },
  M = 1 / 7.3,
  TAU = 2 * Math.PI,
  // Every model's frame names by heading, `<model>:<heading>`.
  NAMEN: Record<string, string[]> = {};
for (const blatt of SAETZE)
  for (const [name, t] of Object.entries(blatt.teile)) {
    TEILE[name] = { ...t, blatt };
    NAMEN[name] = Array.from({ length: t.zahl }, (_, k) => `${name}:${k}`);
  }

// What lies flat on the ground and carries the car: on the ground it sorts under everything that stands.
const FLACH = new Set(["iceFloe", "groundDock180-deck", "groundDock240-deck", "quarryGravel"]);

const ORT = [0, 0];

// The frame for a model's pose: by its heading, of the full turn or of the part's arc, or by its pitch.
function bildfeld(t: Teil, m: Model) {
  const spanne = t.kipp ?? t.bogen,
    wert = (t.kipp ? m.pitch : m.angle) ?? 0;
  if (spanne) {
    const k = Math.round(((wert - spanne[0]) / spanne[1]) * (t.zahl - 1));
    return Math.max(0, Math.min(t.zahl - 1, k));
  }
  return ((Math.round((wert * t.zahl) / TAU) % t.zahl) + t.zahl) % t.zahl;
}

// The day a light is, if it is one: what the game paints itself in a picture's light asks this of `renderlicht`.
export const sonne = (licht?: string): Sonne | undefined =>
  licht === "tag" || licht === "nachmittag" ? licht : undefined;

// The light a rendered picture has, if one shows: gate and fallen parts are rendered in each.
export const bildlicht = (licht?: string): Tageslicht | undefined =>
  licht === "nacht" ? licht : sonne(licht);

// The lights a set may have one sheet in (`Blatt`).
const EINZELN = ["nacht", "tag", "nachmittag"] as const;

// Where a thing standing at ground height y sorts among the others; the fan of the headlights lies at 2.9.
export const tiefe = (y: number) => 3 + (y + 1000) / 20000;
// Where a model sorts: what stands on something, as the car on the tow truck's deck, lies over it.
const rang = (m: Model) => (FLACH.has(m.mesh) && !m.z ? 2.96 : tiefe(m.y) + (m.z ?? 0) * 1e-5);

// How much of a lamp's light reaches a ground point, 1 right under it: the lit street's own falloff.
function schein(x: number, y: number, lichter: readonly Licht[]) {
  let summe = 0;
  for (const l of lichter) {
    const dx = (x - l[0]) * M,
      dy = ((y - l[1]) * M) / 0.78,
      d2 = dx * dx + dy * dy + 18;
    if (d2 < 576) summe += (l[2] * 2.08 * Math.min(1, (24 - Math.sqrt(d2)) / 14)) / (1 + d2 * 0.06);
  }
  return Math.min(1, summe);
}

// A part's one sheet in a light, its frames and how it is drawn, for what places sprites of its own
// (`windsack.ts`, `bergetor.ts`, `blechteile.ts`).
export const tagteil = (name: string, tag: Tageslicht = "tag") => ({
  key: TEILE[name].blatt[tag]!.key,
  namen: NAMEN[name],
  fuss: TEILE[name].fuss,
  skala: 1 / TEILE[name].mass / DICHTE,
  mass: TEILE[name].mass,
});

// The sheets' texture keys in a light, which a rendered picture needs loaded before it shows.
export const figurenblaetter = (licht: Tageslicht) =>
  SAETZE.flatMap((b) => [...(licht === "nacht" ? b.keys : []), b[licht]?.key ?? []].flat());
export function ladeFiguren(load: Phaser.Loader.LoaderPlugin, licht: Tageslicht) {
  for (const b of SAETZE) {
    const tag = b[licht];
    if (tag) load.image(tag.key, tag.url);
    if (licht === "nacht" && b.dunkel && b.hell) load.image(b.keys[0], b.dunkel).image(b.keys[1], b.hell);
  }
}

export class Nachtfiguren {
  lichter: readonly Licht[] = [];
  // The car as it was last drawn, for the light it throws on the ground.
  readonly wagen = { da: false, x: 0, y: 0, winkel: 0 };
  private readonly scene: Phaser.Scene;
  private readonly blaetter: Nachtwagen;
  private readonly paare: Bild[][] = [];
  // The car has a pair to itself, on the two pictures its sheets are painted into.
  private wagenpaar?: Bild[];
  private readonly seil: Phaser.GameObjects.Rectangle;
  private benutzt = 0;
  private licht: Tageslicht;
  private readonly gerahmt = new Set<string>();

  constructor(scene: Phaser.Scene, licht: Tageslicht) {
    this.scene = scene;
    this.licht = licht;
    this.blaetter = new Nachtwagen(scene, licht);
    this.seil = scene.add.rectangle(0, 0, 1, 1, 0x23252b).setOrigin(0, 0.5).setVisible(false);
  }

  // The course's light: its sheets for the car and the props.
  setzeLicht(licht: Tageslicht) {
    this.licht = licht;
    this.blaetter.setzeLicht(licht);
  }

  // Every model's frames on every sheet that has loaded, once.
  fertig() {
    for (const [name, t] of Object.entries(TEILE))
      for (const key of [...t.blatt.keys, ...EINZELN.map((licht) => t.blatt[licht]?.key ?? "")]) {
        if (!this.scene.textures.exists(key) || this.gerahmt.has(key + name)) continue;
        this.gerahmt.add(key + name);
        const textur = this.scene.textures.get(key);
        for (let k = 0; k < t.zahl; k++)
          textur.add(
            NAMEN[name][k],
            0,
            t.x + (k % t.spalten) * t.feld,
            t.y + Math.floor(k / t.spalten) * t.feld,
            t.feld,
            t.feld,
          );
      }
  }

  private neuesPaar() {
    return [0, 1].map(() => this.scene.add.image(0, 0, "nachtteile-dunkel").setName("nachtfigur"));
  }

  private stelle(m: Model, t: Teil, paar: Bild[], keys: readonly string[], frame: string | number) {
    const ab = t.ab ?? ORT,
      x = m.x + ab[0],
      y = m.y + ab[1] - 0.74 * (m.z ?? 0),
      skala = m.size / t.mass / DICHTE,
      tief = rang(m);
    for (let i = 0; i < 2; i++) {
      const bild = paar[i];
      if (bild.texture.key !== keys[i] || bild.frame.name !== frame) bild.setTexture(keys[i], frame);
      // A floe that ferries the car is stretched to the ferry's width.
      bild
        .setOrigin(0.5, t.fuss)
        .setPosition(x, y)
        .setScale(skala * (m.stretch ?? 1), skala)
        .setVisible(true);
      if (bild.depth !== tief + i * 1e-6) bild.setDepth(tief + i * 1e-6);
    }
    paar[1].setAlpha(schein(m.x, m.y, this.lichter));
  }

  private fahre(m: Model, winkel: number) {
    const richtung = ((Math.round((winkel * WAGEN.zahl) / TAU) % WAGEN.zahl) + WAGEN.zahl) % WAGEN.zahl;
    if (!this.blaetter.male(schaden.stufe, richtung)) return;
    this.wagenpaar ??= this.neuesPaar();
    this.stelle(m, WAGEN, this.wagenpaar, WAGENBILDER, "__BASE");
    // For tests: what the car's picture shows.
    this.wagenpaar[0].setState(this.blaetter.stand);
    this.wagen.da = true;
    this.wagen.x = m.x;
    this.wagen.y = m.y - 0.74 * (m.z ?? 0);
    this.wagen.winkel = winkel;
  }

  // The tow truck's cable: a line from its winch along the model's heading, which the view foreshortens.
  private spanne(m: Model) {
    const dx = Math.cos(m.angle ?? 0) * (m.stretch ?? 1),
      dy = -0.78 * Math.sin(m.angle ?? 0) * (m.stretch ?? 1);
    this.seil
      .setPosition(m.x, m.y - 0.74 * (m.z ?? 0))
      .setRotation(Math.atan2(dy, dx))
      .setDisplaySize(Math.max(1, Math.hypot(dx, dy)), 0.8)
      .setDepth(tiefe(m.y) + 2e-6)
      .setVisible(true);
  }

  // A set's sheets in the course's light, if it has any there.
  private blatt(b: Blatt) {
    const tag = b[this.licht];
    if (this.licht !== "nacht") return tag && [tag.key, tag.key];
    return b.keys.length ? b.keys : undefined;
  }

  private zeige(m: Model) {
    const winkel = m.angle ?? 0;
    // The tow truck's cable and the icebreaker's mooring line are lines.
    if (m.mesh === "wire" || m.mesh === "mooringLine") return this.spanne(m);
    if (m.mesh === "car") return this.fahre(m, winkel);
    const t = TEILE[m.mesh],
      keys = t && this.blatt(t.blatt);
    if (!keys) return;
    const k = bildfeld(t, m);
    this.stelle(m, t, (this.paare[this.benutzt++] ??= this.neuesPaar()), keys, NAMEN[m.mesh][k]);
  }

  zeichnen = (modelle: Model[]) => {
    this.benutzt = 0;
    this.wagen.da = false;
    this.seil.setVisible(false);
    for (const m of modelle) if (m.size > 0) this.zeige(m);
    if (!this.wagen.da && this.wagenpaar) for (const bild of this.wagenpaar) bild.setVisible(false);
    for (let n = this.benutzt; n < this.paare.length; n++)
      for (const bild of this.paare[n]) bild.setVisible(false);
  };

  aus() {
    for (const paar of this.paare) for (const bild of paar) bild.setVisible(false);
    if (this.wagenpaar) for (const bild of this.wagenpaar) bild.setVisible(false);
    this.wagen.da = false;
    this.seil.setVisible(false);
  }
}
