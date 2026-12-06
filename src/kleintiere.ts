import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { TIERPIXEL, tierTextur } from "./kleintierbild";
import { ARTEN, tierplaetze, type Art } from "./kleintierplan";

type Wagen = { x: number; y: number };
type Tier = {
  art: Art;
  bild: Phaser.GameObjects.Image;
  schatten: Phaser.GameObjects.Ellipse;
  hx: number;
  hy: number;
  x: number;
  y: number;
  zx: number;
  zy: number;
  uhr: number;
  takt: number;
  flieht: boolean;
};
const SCHEU = 44;

export class Kleintiere {
  readonly tiere: Tier[] = [];
  private readonly layer: Phaser.GameObjects.Container;
  private readonly luft: Phaser.GameObjects.Container;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly car: Wagen;
  private z = zufall("tiere");
  constructor(scene: Phaser.Scene, car: Wagen) {
    this.car = car;
    this.layer = scene.add.container(0, 0).setDepth(-0.12).setName("kleintiere");
    this.luft = scene.add.container(0, 0).setDepth(3.4);
    scene.events.on("preupdate", this.step);
    scene.events.once("shutdown", () => scene.events.off("preupdate", this.step));
  }

  place(bahn: Anlauf) {
    const scene = this.layer.scene,
      key = tierTextur(scene);
    this.layer.removeAll(true);
    this.luft.removeAll(true);
    this.tiere.length = 0;
    this.z = zufall("tiere" + bahn.punkte.length);
    for (const [n, art] of ARTEN[bahn.biom].entries()) {
      const oben = art.weise === "kreist" || art.weise === "flattert";
      for (const p of tierplaetze(bahn, art.zahl, oben ? 30 : 14, art.bild + n)) {
        const schatten = scene.add.ellipse(p.x, p.y, 7, 3, 0x292331, oben ? 0.16 : 0.22);
        const bild = scene.add.image(p.x, p.y, key, art.bild + "0").setScale(1 / TIERPIXEL);
        this.layer.add(schatten);
        (oben ? this.luft : this.layer).add(bild);
        const uhr = this.z() * 6;
        this.tiere.push({
          art,
          bild,
          schatten,
          hx: p.x,
          hy: p.y,
          x: p.x,
          y: p.y,
          zx: p.x,
          zy: p.y,
          uhr,
          takt: uhr,
          flieht: false,
        });
      }
    }
    this.step(0, 0);
  }

  private step = (_time: number, dt: number) => {
    const s = this.still.matches ? 0 : dt / 1000;
    for (const tier of this.tiere) {
      tier.uhr += s;
      if (tier.art.weise === "kreist") this.kreist(tier);
      else if (tier.art.weise === "flattert") this.flattert(tier);
      else if (tier.art.weise === "rollt") this.rollt(tier, s);
      else this.huepft(tier, s);
    }
  };

  private zeigt(tier: Tier, hoch: number, winkel: number, schlag: number) {
    tier.bild
      .setPosition(tier.x, tier.y - 0.74 * hoch)
      .setRotation(winkel)
      .setFrame(tier.art.bild + (Math.floor(schlag) % 2 ? "1" : "0"));
    tier.schatten.setPosition(tier.x + 0.3 * hoch, tier.y + 0.12 * hoch);
  }

  private kreist(tier: Tier) {
    const { tempo, hoehe, weite } = tier.art,
      a = tier.uhr * tempo + tier.takt;
    tier.x = tier.hx + weite * Math.cos(a);
    tier.y = tier.hy + 0.78 * weite * Math.sin(a);
    this.zeigt(tier, hoehe, Math.atan2(0.78 * Math.cos(a), -Math.sin(a)), tier.uhr * 2.2 * (1 + tempo));
  }

  private flattert(tier: Tier) {
    const { tempo, hoehe, weite } = tier.art,
      a = tier.uhr * tempo + tier.takt;
    const x = tier.hx + weite * (Math.sin(a) + 0.5 * Math.sin(2.3 * a)),
      y = tier.hy + 0.6 * weite * Math.sin(1.7 * a + 1);
    const winkel = Math.atan2(y - tier.y, x - tier.x);
    tier.x = x;
    tier.y = y;
    this.zeigt(tier, hoehe + Math.sin(3 * a), winkel, tier.uhr * 9);
  }

  private rollt(tier: Tier, s: number) {
    const { tempo, hoehe } = tier.art;
    tier.x += tempo * s * (0.6 + 0.4 * Math.sin(tier.uhr * 0.7 + tier.takt));
    tier.y += 0.25 * tempo * s * Math.sin(tier.uhr * 0.4 + tier.takt);
    if (tier.x > tier.hx + 190) tier.x = tier.hx - 190;
    this.zeigt(tier, hoehe * Math.abs(Math.sin(tier.uhr * 4)), tier.uhr * tempo * 0.16, 0);
  }

  private ziel(tier: Tier, x: number, y: number, flieht: boolean) {
    tier.zx = x;
    tier.zy = y;
    tier.flieht = flieht;
    tier.takt = Math.hypot(x - tier.x, y - tier.y);
  }

  private huepft(tier: Tier, s: number) {
    const dx = tier.x - this.car.x,
      dy = tier.y - this.car.y,
      nah = Math.hypot(dx, dy);
    if (!tier.flieht && nah < SCHEU && s > 0)
      this.ziel(tier, tier.x + (dx / nah) * 62, tier.y + (dy / nah) * 48, true);
    else if (tier.uhr > 0 && Math.hypot(tier.zx - tier.x, tier.zy - tier.y) < 0.5) this.rastet(tier, nah);
    const rest = Math.hypot(tier.zx - tier.x, tier.zy - tier.y);
    if (rest > 0.5) {
      const schritt = Math.min(rest, tier.art.tempo * (tier.flieht ? 3.2 : 1) * s);
      tier.x += ((tier.zx - tier.x) / rest) * schritt;
      tier.y += ((tier.zy - tier.y) / rest) * schritt;
    }
    this.haltung(tier, rest > 0.5, tier.takt > 1 ? 1 - rest / tier.takt : 1);
  }

  private haltung(tier: Tier, laeuft: boolean, weg: number) {
    const { flucht, hoehe } = tier.art,
      kurs = laeuft ? Math.atan2(tier.zy - tier.y, tier.zx - tier.x) : tier.bild.rotation;
    if (flucht === "auf") return this.taube(tier, laeuft && tier.flieht, weg, kurs);
    if (flucht === "fort") {
      tier.bild.setAlpha(tier.flieht ? 1 - weg : 1);
      return this.zeigt(tier, 0, kurs, laeuft ? tier.uhr * 9 : 0);
    }
    const hoch = hoehe * Math.abs(Math.sin(weg * tier.takt * 0.35));
    tier.bild.setFlipX(tier.zx < tier.x - 0.5);
    this.zeigt(tier, hoch, 0, hoch > 1 ? 1 : 0);
  }

  private taube(tier: Tier, auf: boolean, weg: number, kurs: number) {
    tier.bild.setFlipX(!auf && tier.zx < tier.x - 0.5);
    this.zeigt(tier, auf ? 16 * Math.sin(Math.PI * weg) : 0, auf ? kurs : 0, 0);
    if (auf) tier.bild.setFrame(Math.floor(tier.uhr * 12) % 2 ? "taubenflug1" : "taubenflug0");
    else if (Math.sin(tier.uhr * 2.3 + tier.hx) > 0.55) tier.bild.setFrame("taube1");
  }

  private rastet(tier: Tier, nah: number) {
    if (tier.flieht && nah < 2.4 * SCHEU) return;
    const heim = tier.flieht || this.z() < 0.3,
      a = this.z() * 6.3,
      r = tier.art.weite * (0.4 + this.z());
    tier.uhr = -(0.6 + 2.6 * this.z());
    if (heim) this.ziel(tier, tier.hx, tier.hy, false);
    else this.ziel(tier, tier.hx + r * Math.cos(a), tier.hy + 0.78 * r * Math.sin(a), false);
  }
}
