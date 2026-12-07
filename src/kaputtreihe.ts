import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { reihe } from "./abrissplan";
import { reihenTextur } from "./reihenbild";
import { ZELLE } from "./reihenstift";

type Pfosten = { x: number; y: number; bild: Phaser.GameObjects.Image; heil: boolean };

// In the desert one more of the row's cacti stands in the middle of a shortcut's way, to plough through on the way
// across (Stefan, 7 December 2026: in place of the painted cactus that stood there).
function wegkaktus(bahn: Anlauf) {
  const k = bahn.abkuerzung;
  return bahn.biom === "wueste" && k ? [{ x: (k.von.x + k.bis.x) / 2, y: (k.von.y + k.bis.y) / 2 }] : [];
}

export class Kaputtreihe {
  readonly layer: Phaser.GameObjects.Container;
  readonly pfosten: Pfosten[] = [];
  weich = true;
  private key = "";
  constructor(scene: Phaser.Scene) {
    this.layer = scene.add.container(0, 0).setDepth(-0.15).setName("kaputtreihe");
  }

  get heil() {
    return this.pfosten.filter((p) => p.heil).length;
  }

  private bild(x: number, y: number, frame: number) {
    const bild = this.layer.scene.add
      .image(x, y, this.key, frame)
      .setOrigin(0.5, ZELLE.fuss / ZELLE.hoch)
      .setScale(1 / ZELLE.pixel);
    this.layer.add(bild);
    return bild;
  }

  place(bahn: Anlauf) {
    this.layer.scene.tweens.killTweensOf(this.layer.list);
    this.layer.removeAll(true);
    this.key = reihenTextur(this.layer.scene, bahn.biom);
    this.weich = bahn.biom !== "stadt";
    this.pfosten.length = 0;
    for (const { x, y } of [...reihe(bahn), ...wegkaktus(bahn)].sort((a, b) => a.y - b.y))
      this.pfosten.push({ x, y, bild: this.bild(x, y, 0), heil: true });
  }

  cross(x: number, y: number, toX: number, toY: number, speed: number) {
    const weg = Math.hypot(toX - x, toY - y);
    if (!weg) return 0;
    const dx = (toX - x) / weg,
      dy = (toY - y) / weg;
    let zahl = 0;
    for (const p of this.pfosten) {
      const along = (p.x - x) * dx + (p.y - y) * dy,
        across = (p.y - y) * dx - (p.x - x) * dy;
      if (!p.heil || along < -13 || along > weg + 13 || Math.abs(across) > 8.5) continue;
      p.heil = false;
      p.bild.setFrame(1);
      zahl++;
      this.fliegt(p, dx, dy, Math.sign(across) || 1, 0.5 + Math.min(1, speed / 320));
    }
    return zahl;
  }

  private fliegt(p: Pfosten, dx: number, dy: number, seite: number, wucht: number) {
    for (const n of [0, 1]) {
      const vor = wucht * (13 + 9 * n),
        quer = wucht * seite * (n ? -9 : 7);
      const teil = this.bild(p.x, p.y, 2 + n);
      this.layer.scene.tweens.add({
        targets: teil,
        x: p.x + dx * vor - dy * quer,
        y: p.y + dy * vor + dx * quer,
        angle: seite * (n ? -160 : 110) * wucht,
        duration: 380 + 90 * n,
        ease: "Cubic.Out",
      });
    }
  }
}
