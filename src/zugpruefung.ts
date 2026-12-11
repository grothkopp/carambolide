import type Phaser from "phaser";
import { busyMechanisms, type YardParts } from "./hofablauf";
import { isNearCar, type DragAnchor } from "./steuerung";

// `?zug=pruefen` lists the last presses on screen, for a flick that sometimes does nothing (Stefan, 7 December 2026:
// on the desktop a quick flick away from a bank or the log did nothing, and it could not be reproduced here): whether
// the game took the press and, if not, why; how far the hand pulled; the strength, a pending cancel, the launch
// speed, and how far the car got.
type Hof = YardParts & {
  pointer: number | null;
  speed: number;
  strokes: number;
  finished: boolean;
  menu: HTMLDetailsElement;
  drag: DragAnchor;
  pullAnywhere: () => boolean;
};
type Zug = { zeit: string; zeilen: string[] };

class Zugpruefung {
  private readonly hof: Hof;
  private readonly canvas: HTMLCanvasElement;
  private readonly tafel = document.createElement("pre");
  private readonly liste: Zug[] = [];
  private jetzt?: Zug;
  private von = { x: 0, y: 0 };
  private weit = 0;

  constructor(scene: Phaser.Scene) {
    this.hof = scene as unknown as Hof;
    this.canvas = scene.game.canvas;
    this.tafel.id = "zugpruefung";
    this.tafel.style.cssText =
      "position:fixed;left:4px;top:60px;z-index:99;margin:0;padding:6px;font:11px/1.3 monospace;" +
      "color:#e8ffd0;background:#000c;pointer-events:none;white-space:pre";
    document.body.append(this.tafel);
    this.zeigen();
  }

  private zeigen() {
    this.tafel.textContent =
      this.liste.map((z) => `${z.zeit}  ${z.zeilen.join("  ")}`).join("\n") || "Noch kein Druck";
  }

  dazu(text: string) {
    this.jetzt?.zeilen.push(text);
    this.zeigen();
  }

  // Why the game would refuse a press now, in the order `begin` in main.ts asks.
  private grund(e: PointerEvent) {
    const h = this.hof,
      r = this.canvas.getBoundingClientRect(),
      nah = isNearCar(this.canvas, h.view, h.car, { x: e.clientX - r.left, y: e.clientY - r.top });
    if (h.menu.open) return "Menü offen";
    if (busyMechanisms(h)) return "Mechanismus läuft";
    if (h.finished) return "Bahn fertig";
    if (h.speed > 0) return `Wagen rollt noch (${h.speed.toFixed(1)})`;
    if (h.pointer !== null) return "ein Zug läuft schon";
    return !nah && !h.pullAnywhere() ? "nicht am Wagen" : "?";
  }

  druck = (e: PointerEvent) => {
    this.von = { x: e.clientX, y: e.clientY };
    this.weit = 0;
    const ziel = e.target as HTMLElement;
    this.jetzt = {
      zeit: new Date().toLocaleTimeString(),
      zeilen: [
        `${e.pointerType} Taste ${e.button}`,
        ziel === this.canvas ? "auf dem Spiel" : `auf ${ziel.tagName} ${ziel.id}`,
      ],
    };
    this.liste.unshift(this.jetzt);
    this.liste.length = Math.min(this.liste.length, 8);
    const grund = this.grund(e);
    setTimeout(() => this.dazu(this.hof.pointer === e.pointerId ? "angenommen" : `abgewiesen: ${grund}`));
  };

  zug = (e: PointerEvent) => {
    this.weit = Math.max(this.weit, Math.hypot(e.clientX - this.von.x, e.clientY - this.von.y));
  };

  los = (e: PointerEvent) => {
    const h = this.hof;
    if (h.pointer !== e.pointerId) return;
    const vorher = h.strokes,
      abbruch = h.drag.abbruch,
      start = { x: h.car.x, y: h.car.y },
      zuletzt = Math.hypot(e.clientX - this.von.x, e.clientY - this.von.y);
    setTimeout(() => {
      this.dazu(`gezogen ${Math.round(this.weit)} px, zuletzt ${Math.round(zuletzt)}`);
      this.dazu(`Stärke ${h.view.power.toFixed(2)}${abbruch ? " ABBRUCH" : ""}`);
      if (h.strokes === vorher) return this.dazu("kein Schnipper");
      this.dazu(`Schnipper, Tempo ${h.speed.toFixed(0)}`);
      for (const ms of [150, 600])
        setTimeout(
          () => this.dazu(`${ms} ms: ${Math.hypot(h.car.x - start.x, h.car.y - start.y).toFixed(1)} weit`),
          ms,
        );
    });
  };

  entfernen() {
    this.tafel.remove();
  }
}

export function zugPruefen(scene: Phaser.Scene) {
  if (new URLSearchParams(location.search).get("zug") !== "pruefen") return;
  const p = new Zugpruefung(scene),
    hof = scene as unknown as Hof,
    signal = new AbortController(),
    optionen = { capture: true, signal: signal.signal };
  document.addEventListener("pointerdown", p.druck, optionen);
  document.addEventListener("pointermove", p.zug, optionen);
  document.addEventListener("pointerup", p.los, optionen);
  for (const art of ["lostpointercapture", "pointercancel"])
    scene.game.canvas.addEventListener(
      art,
      (e) => {
        const z = e as PointerEvent,
          unter = document.elementFromPoint(z.clientX, z.clientY);
        if (hof.pointer === null) return;
        p.dazu(`${art}, Tasten ${z.buttons}, bei ${Math.round(z.clientX)},${Math.round(z.clientY)}`);
        p.dazu(
          `Fenster ${innerWidth}×${innerHeight}, darunter ${unter ? unter.tagName + " " + unter.id : "nichts"}`,
        );
        if (!document.hasFocus()) p.dazu("ohne Fokus");
        const vorher = hof.strokes;
        setTimeout(() => hof.strokes > vorher && p.dazu("trotzdem geschnippt"));
      },
      optionen,
    );
  window.addEventListener(
    "blur",
    () => hof.pointer !== null && p.dazu("Fenster verliert den Fokus"),
    optionen,
  );
  scene.events.once("shutdown", () => {
    signal.abort();
    p.entfernen();
  });
}
