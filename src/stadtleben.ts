import type Phaser from "phaser";
import { zufall } from "./anfahrtsbild-gelaende";
import { DICHTE, notiz } from "./nachtkarte";

// Life in a painted night map (Stefan, 7 December 2026: light behind single windows going off and on, so the
// painted city does not look dead). The map shows every lit window lit; `werkstatt/nachtrender/leben.py` cuts a
// picture of each one dark from the map itself, and this fades it in over the window and out again, each window on
// a slow clock of its own. One street lamp of a map flickers (Stefan: one that does not light too much of the road,
// rendered once on and once off): the map's picture around it without that lamp lies over the map while the lamp is
// out, and the sprites near it lose its light. Under reduced motion all of it stays as the map paints it.
const AN = [20, 90], // seconds a window stays lit, from and to
  AUS = [6, 30],
  BLENDE = 0.35, // seconds a light takes to go off or on
  ANFANGS_AUS = 0.25, // the share of windows that start dark
  // The lamp, in ms: how long it burns between two fits, how long a flick is dark and lit, and how long it stays
  // out when a fit ends dark, which one in four does.
  RUHE = [5000, 14000],
  ZUCKEN = [3, 7],
  DUNKEL = [40, 130],
  HELL = [30, 220],
  WEG = [700, 2400];

type Leben = NonNullable<NonNullable<ReturnType<typeof notiz>>["leben"]>;
// `rest`: ms until it switches.
type Fenster = { bild: Phaser.GameObjects.Image; dunkel: boolean; rest: number };

export class Stadtleben {
  private readonly scene: Phaser.Scene;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  private fenster: Fenster[] = [];
  private z = zufall("stadtleben");
  private lampe?: Phaser.GameObjects.Image;
  // The picture's lights with the flickering one's strength as it is now, for the sprites.
  private lichter?: number[][];
  private licht = 0;
  private rest = 0;
  private zucken = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.events.on("preupdate", this.leben);
    scene.events.once("shutdown", () => scene.events.off("preupdate", this.leben));
  }

  private dauer(dunkel: boolean) {
    const spanne = dunkel ? AUS : AN;
    return (spanne[0] + this.z() * (spanne[1] - spanne[0])) * 1000;
  }

  private aus(spanne: number[]) {
    return spanne[0] + this.z() * (spanne[1] - spanne[0]);
  }

  private raeumen() {
    for (const f of this.fenster) f.bild.destroy();
    this.fenster = [];
    this.lampe?.destroy();
    this.lampe = this.lichter = undefined;
  }

  // One picture per lit window of the map, each showing that window dark.
  private fensterbilder(blatt: Phaser.Textures.Texture, leben: Leben, dichte: number) {
    const [breit, hoch] = leben.feld;
    for (const [i, [x, y]] of leben.fenster.entries()) {
      if (!blatt.has(String(i)))
        blatt.add(i, 0, (i % leben.spalten) * breit, Math.floor(i / leben.spalten) * hoch, breit, hoch);
      const dunkel = this.z() < ANFANGS_AUS;
      this.fenster.push({
        bild: this.scene.add
          .image(x, y, blatt, i)
          .setOrigin(0)
          .setScale(1 / dichte)
          .setDepth(-1.39)
          .setAlpha(dunkel ? 1 : 0)
          .setName("fensteraus"),
        dunkel,
        // Spread over the first span, so the windows do not all switch at once.
        rest: this.z() * this.dauer(dunkel),
      });
    }
  }

  // The windows and the lamp of a picture's notes over its map, or none. Returns the picture's lights where one of
  // them flickers.
  zeigen(id?: string) {
    this.raeumen();
    const plan = id === undefined ? undefined : notiz(id),
      leben = plan?.leben,
      key = `nachtrender-${id}-leben`;
    if (!leben || !this.scene.textures.exists(key) || this.still.matches) return;
    const dichte = plan.karte.dichte ?? DICHTE;
    this.z = zufall("stadtleben" + id);
    this.fensterbilder(this.scene.textures.get(key), leben, dichte);
    if (!leben.lampe || !this.scene.textures.exists(`nachtrender-${id}-lampe`)) return;
    this.lampe = this.scene.add
      .image(leben.lampe.x, leben.lampe.y, `nachtrender-${id}-lampe`)
      .setOrigin(0)
      .setScale(1 / dichte)
      .setDepth(-1.38)
      .setAlpha(0)
      .setName("lampeaus");
    this.lichter = plan.lichter.map((l) => [...l]);
    this.licht = leben.lampe.licht;
    this.rest = this.aus(RUHE);
    this.zucken = 0;
    return this.lichter;
  }

  // The lamp burns, then has a fit of quick flicks, and now and then stays out for a moment after one.
  private flackern(delta: number) {
    const lampe = this.lampe!;
    this.rest -= delta;
    if (this.rest > 0) return;
    const erlischt = lampe.alpha === 0;
    if (erlischt && this.zucken === 0) this.zucken = Math.round(this.aus(ZUCKEN));
    if (!erlischt) this.zucken--;
    lampe.setAlpha(erlischt ? 1 : 0);
    this.lichter![this.licht][2] = erlischt ? 0 : 1;
    if (erlischt) this.rest = this.zucken === 1 && this.z() < 0.25 ? this.aus(WEG) : this.aus(DUNKEL);
    else this.rest = this.zucken === 0 ? this.aus(RUHE) : this.aus(HELL);
  }

  private leben = (_zeit: number, delta: number) => {
    if (this.lampe) this.flackern(delta);
    const schritt = delta / (BLENDE * 1000);
    for (let i = 0; i < this.fenster.length; i++) {
      const f = this.fenster[i];
      f.rest -= delta;
      if (f.rest <= 0) {
        f.dunkel = !f.dunkel;
        f.rest = this.dauer(f.dunkel);
      }
      const ziel = f.dunkel ? 1 : 0,
        a = f.bild.alpha;
      if (a !== ziel) f.bild.setAlpha(ziel > a ? Math.min(1, a + schritt) : Math.max(0, a - schritt));
    }
  };
}
