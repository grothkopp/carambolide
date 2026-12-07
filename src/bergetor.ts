import type Phaser from "phaser";
import { WIDTH } from "./bildraum";
import type { Fixture } from "./hofplan";
import { TORHALBE } from "./kursrand";
import { bildlicht, tagteil, tiefe } from "./nachtfiguren";

// Two sliding steel leaves travel along the inside of the service-yard fence.
function leaf(scene: Phaser.Scene) {
  const panel = scene.add.graphics().setDepth(2.74);
  const end = TORHALBE / 2;
  panel.fillStyle(0x513e37).fillRect(-2, -end, 4, TORHALBE);
  panel.fillStyle(0x95774e).fillRect(-2.2, -end - 3, 3.8, TORHALBE);
  panel.fillStyle(0xd0b27a).fillRect(-2.3, -end - 3, 1, TORHALBE);
  for (let y = -end; y < end - 3; y += 7) {
    panel.fillStyle(0x39464a).fillTriangle(-1.4, y, 1.6, y + 2, 1.6, y + 5);
    panel.fillTriangle(-1.4, y, 1.6, y + 5, -1.4, y + 3);
  }
  return panel.setName("torfluegel");
}

function post(scene: Phaser.Scene, y: number) {
  const g = scene.add.graphics().setDepth(2.78);
  g.fillStyle(0x403b35).fillRect(-3, y - 2, 6, 4);
  g.fillStyle(0x536060).fillRect(-2.5, y - 7, 5, 6);
  g.fillStyle(0xb7b9a2).fillRect(-2.5, y - 8, 5, 2);
  return g;
}

export class Bergetor {
  private readonly panels: Phaser.GameObjects.Graphics[];
  private readonly posts: Phaser.GameObjects.Graphics[];
  // On a rendered picture the gate is rendered too (`figuren.py blech`), in the picture's light: two leaves and
  // two posts, which stand where the drawing would and sort among the sprites.
  private bilder: Phaser.GameObjects.Image[] = [];
  private tag = false;
  private fixtures: Fixture[] = [];
  private y = 0;
  private lift = -1;

  constructor(scene: Phaser.Scene) {
    this.panels = [leaf(scene), leaf(scene)];
    this.posts = [post(scene, -TORHALBE), post(scene, TORHALBE)];
    scene.events.on("renderlicht", this.beleuchten);
    scene.events.once("shutdown", () => scene.events.off("renderlicht", this.beleuchten));
  }

  private beleuchten = (licht?: string) => {
    const tag = bildlicht(licht);
    this.tag = !!tag;
    for (const g of [...this.panels, ...this.posts]) g.setVisible(!this.tag);
    // Its leaves and posts from the sheet in that light.
    for (const [i, name] of (tag ? ["torfluegel", "torfluegel", "torpfosten", "torpfosten"] : []).entries()) {
      const t = tagteil(name, tag);
      (this.bilder[i] ??= this.panels[0].scene.add
        .image(0, 0, t.key, t.namen[0])
        .setOrigin(0.5, t.fuss)
        .setScale(t.skala * t.mass)
        .setName("torbild")).setTexture(t.key, t.namen[0]);
    }
    for (const bild of this.bilder) bild.setVisible(this.tag);
    this.stellen();
  };

  private stellen() {
    if (!this.tag) return;
    for (const [i, bild] of this.bilder.entries()) {
      const y = i < 2 ? this.panels[i].y : this.y + (i === 2 ? -1 : 1) * TORHALBE;
      bild.setPosition(WIDTH, y).setDepth(tiefe(y));
    }
  }

  place(y: number, objects: Fixture[]) {
    this.y = y;
    this.fixtures = objects.filter((o) => o.mesh === "bergetor").sort((a, b) => a.y - b.y);
    for (const p of this.posts) p.setPosition(WIDTH, y);
    this.lift = -1;
    this.slide(0);
    this.stellen();
  }

  slide(open: number) {
    if (this.lift === open) return;
    this.lift = open;
    for (const [i, fixture] of this.fixtures.entries()) {
      fixture.y = this.y + (i === 0 ? -1 : 1) * (0.5 + open) * TORHALBE;
      this.panels[i].setPosition(WIDTH, fixture.y);
    }
    this.stellen();
  }
}
