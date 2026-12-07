import type Phaser from "phaser";

// A tyre track on a painted desert map (Stefan, 7 December 2026, of three samples the one with ridge, shadow and
// tread, fainter on the dirt road): the tyre presses the sand, so its track is a shade darker, and what it pushed
// out lies as a pale ridge on both sides, which swells and thins along the track and throws a short shadow to the
// lower right, as everything on the map does. On asphalt the tyre takes the dust along instead: a faint clean band,
// with a little sand strewn beside it and no ridge. Whether a wheel runs on asphalt comes from the road's middle
// line, as the game's own ground painting leads it (`strassenlinie`): `kurseinrichtung.ts` announces it as `strasse`
// with every course, with the road's half width, and without points where the road is dirt.
// How strong a shot's track shows by its age: stronger than tyre wear, since each part of it is faint by itself.
export const SAND_OPACITY = [0.62, 0.4, 0.23, 0.12];
const BAND = 2.2, // the track's width in units
  WULST = [0.6, 1.1], // a ridge's width, from and to
  SCHRITT = 2, // units between two changes of the ridge
  WELLE = 5, // units over which the ridge swells and thins
  SCHATTEN = 0.7, // how far its shadow falls east and south
  RAEDER = [-5, 5],
  // Pressed earth, the ridge's pale sand, its shadow, and the dark of swept asphalt: for lines and for a canvas.
  ERDE = 0x542c16,
  HELL = 0xf6d6aa,
  DUNKEL = 0x693c23,
  STAUB = 0x281a14,
  [ERDE_, HELL_, DUNKEL_, STAUB_] = [ERDE, HELL, DUNKEL, STAUB].map(
    (f) => "#" + f.toString(16).padStart(6, "0"),
  ),
  // On sand: the track's alpha, a ridge's at its fullest and its shadow's. On asphalt: the band's and the sand's.
  SAND = { bahn: 0.55, wulst: 0.8, schatten: 0.7, profil: 0.2 },
  ASPHALT = { bahn: 0.33, wulst: 0.3 };

// A wheel's arc where the car turns on the spot after a bank: pressed sand only.
export const SAND_BOGEN = { breit: BAND, farbe: ERDE_, alpha: SAND.bahn };

// Smooth noise along a track, 0 to 1: a hashed value every `WELLE` units, blended between.
function wert(i: number) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function rausch(weg: number) {
  const t = weg / WELLE,
    i = Math.floor(t),
    f = t - i;
  return wert(i) + (wert(i + 1) - wert(i)) * f * f * (3 - 2 * f);
}

type Punkt = { x: number; y: number };

export class Sandspur {
  private strasse: Punkt[] = [];
  private halb = 0;
  // Spinning wheels dig deeper: up to here along the track a shot started.
  tief = 0;

  constructor(scene: Phaser.Scene) {
    const lesen = (linie: Punkt[], halb: number) => {
      this.strasse = linie;
      this.halb = halb;
    };
    scene.events.on("strasse", lesen);
    scene.events.once("shutdown", () => scene.events.off("strasse", lesen));
  }

  asphalt(x: number, y: number) {
    const q = this.strasse;
    for (let i = 1; i < q.length; i++) {
      const a = q[i - 1],
        dx = q[i].x - a.x,
        dy = q[i].y - a.y,
        t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - a.x - t * dx, y - a.y - t * dy) < this.halb) return true;
    }
    return false;
  }

  // How full the ridge is at `weg` along a wheel's track: 0.35 to 1 on sand, and on asphalt mostly nothing.
  private fuelle(weg: number, rad: number, hart: boolean) {
    const n = rausch(weg + rad * 37);
    return hart ? Math.max(0, 1.6 * n - 0.6) : 0.35 + 0.65 * n;
  }

  // Into a canvas whose x axis runs along the car from `ursprung`: the stretch from `von` to `bis`.
  zeichnen(ctx: CanvasRenderingContext2D, ursprung: Punkt, winkel: number, von: number, bis: number) {
    const { tief } = this,
      c = Math.cos(winkel),
      s = Math.sin(winkel),
      // The shadow's fall in the canvas's turned frame.
      sx = SCHATTEN * (c + s),
      sy = SCHATTEN * (c - s);
    for (let a = von; a < bis; a += SCHRITT) {
      const lang = Math.min(SCHRITT, bis - a);
      for (const rad of RAEDER) {
        const hart = this.asphalt(ursprung.x + c * a - s * rad, ursprung.y + s * a + c * rad),
          voll = this.fuelle(a, rad, hart),
          breit = WULST[0] + (WULST[1] - WULST[0]) * voll,
          halb = BAND / 2 + (a < tief ? 0.5 : 0);
        ctx.globalAlpha = hart ? ASPHALT.bahn : a < tief ? SAND.bahn + 0.14 : SAND.bahn;
        ctx.fillStyle = hart ? STAUB_ : ERDE_;
        ctx.fillRect(a, rad - halb, lang, halb * 2);
        if (!hart) {
          ctx.globalAlpha = SAND.profil;
          ctx.fillRect(a + 0.75, rad - halb + 0.2, 0.5, halb * 2 - 0.4);
        }
        ctx.globalAlpha = voll * (hart ? ASPHALT.wulst : SAND.wulst);
        ctx.fillStyle = HELL_;
        ctx.fillRect(a, rad - halb - breit, lang, breit);
        ctx.fillRect(a, rad + halb, lang, breit);
        if (hart) continue;
        // Under what is drawn already, so that no later stretch's shadow lies on an earlier one's ridge.
        ctx.globalCompositeOperation = "destination-over";
        ctx.globalAlpha = SAND.schatten;
        ctx.fillStyle = DUNKEL_;
        ctx.fillRect(a + sx, rad - halb - breit + sy, lang, breit);
        ctx.fillRect(a + sx, rad + halb + sy, lang, breit);
        ctx.globalCompositeOperation = "source-over";
      }
    }
    ctx.globalAlpha = 1;
  }

  // The same along the approach, as lines: a stretch of a track that starts at x, y towards `winkel`. The shadows
  // go to a drawing of their own, under the tracks.
  linien(
    spur: Phaser.GameObjects.Graphics,
    schatten: Phaser.GameObjects.Graphics,
    spurstueck: { x: number; y: number; winkel: number; von: number; bis: number },
  ) {
    const { von, bis } = spurstueck,
      start = spurstueck,
      dx = Math.cos(spurstueck.winkel),
      dy = Math.sin(spurstueck.winkel);
    for (const rad of RAEDER) {
      const ax = start.x - dy * rad,
        ay = start.y + dx * rad,
        hart = this.asphalt(ax + dx * von, ay + dy * von),
        voll = this.fuelle(von, rad, hart),
        breit = WULST[0] + (WULST[1] - WULST[0]) * voll,
        aus = BAND / 2 + breit / 2;
      spur.lineStyle(BAND, hart ? STAUB : ERDE, hart ? ASPHALT.bahn : SAND.bahn);
      spur.lineBetween(ax + dx * von, ay + dy * von, ax + dx * bis, ay + dy * bis);
      spur.lineStyle(breit, HELL, voll * (hart ? ASPHALT.wulst : SAND.wulst));
      for (let seite = -1; seite <= 1; seite += 2) {
        const bx = ax - dy * aus * seite,
          by = ay + dx * aus * seite;
        spur.lineBetween(bx + dx * von, by + dy * von, bx + dx * bis, by + dy * bis);
        // Only the ridge on the track's south-east side throws its shadow on open sand.
        if (hart || (dx - dy) * seite < 0) continue;
        schatten.lineStyle(breit, DUNKEL, SAND.schatten);
        schatten.lineBetween(
          bx + dx * von + SCHATTEN,
          by + dy * von + SCHATTEN,
          bx + dx * bis + SCHATTEN,
          by + dy * bis + SCHATTEN,
        );
      }
    }
  }
}
