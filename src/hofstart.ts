import type { Anlauf } from "./anfahrten";
import type { Bahnwahl } from "./bahnwahl";
import { nachtglanz } from "./nachtglanz";
import { nachtrender } from "./nachtrender";
import { livelicht } from "./livelicht";
import { mischkarte, mischladen } from "./mischkarte";
import { liveszene, stadtdaten } from "./liveszene";
import type { Hofkamera } from "./hofkamera";
import { bindPan } from "./kartenblick";
import { setupLanguage } from "./sprache";
import { bindMenu } from "./menue";
import { bindPullMode, isNearCar } from "./steuerung";
import "@fontsource/bangers/latin-400.css";
import Phaser from "phaser";
import { WIDTH, DETAIL, canvasHeight, fieldHeight } from "./bildraum";

export const portrait = matchMedia("(orientation: portrait)");
export const orientationHeight = () => (portrait.matches ? 240 : 180);

export function resizeYard(scene: Phaser.Scene, strokes: number, abort: () => void, place: () => void) {
  abort();
  if (strokes > 0 || fieldHeight(scene) === orientationHeight()) return;
  scene.scale.setGameSize(WIDTH * DETAIL, canvasHeight(orientationHeight()));
  place();
}

// A restarted graphics process empties every baked canvas, and Chrome then copies no WebGL picture into a 2D
// canvas for the rest of the page's life. Course, stars and settings survive a reload. The wait keeps a graphics
// process that fails again and again from reloading without pause.
function reloadAfterGraphicsLoss() {
  setTimeout(() => location.reload(), Math.max(0, 5000 - performance.now()));
}

export function startGame(scene: typeof Phaser.Scene) {
  setupLanguage();
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "yard",
    input: { mouse: false, touch: false, keyboard: false },
    width: WIDTH * DETAIL,
    height: canvasHeight(orientationHeight()),
    pixelArt: false,
    backgroundColor: "#ad805e",
    scale: { mode: Phaser.Scale.NONE },
    scene,
    callbacks: {
      postBoot: (game) => game.canvas.addEventListener("contextrestored", reloadAfterGraphicsLoss),
    },
  });
}

type YardControls = {
  bahn: Anlauf;
  view: Hofkamera;
  car: { x: number; y: number };
  selection: Bahnwahl;
  menu: HTMLDetailsElement;
  begin: (e: PointerEvent) => void;
  move: (e: PointerEvent) => void;
  end: (e: PointerEvent) => void;
  cancel: (e: PointerEvent) => void;
  abort: () => void;
  restart: () => void;
  resize: () => void;
  onPullMode: (read: () => boolean) => void;
};

export function bindYard(scene: Phaser.Scene, controls: YardControls) {
  Object.assign(window, { game: scene.game });
  // The night studies (`nachtglanz.ts`, `nachtrender.ts`) are opt-in by URL.
  const grafik = new URLSearchParams(location.search).get("grafik");
  if (grafik === "nacht")
    nachtglanz(scene, () => ({ bahn: controls.bahn, course: controls.selection.course }));
  if (grafik === "render") nachtrender(scene, () => controls.selection.courseId);
  if (grafik === "misch") {
    const kurs = () => ({
        id: controls.selection.courseId,
        bahn: controls.bahn,
        course: controls.selection.course,
      }),
      neu = livelicht(scene, (gl) => mischkarte(gl, scene, kurs()));
    if (neu) mischladen(scene, neu);
  }
  if (grafik === "live")
    livelicht(scene, (gl) => {
      const { courseId, course } = controls.selection,
        daten = stadtdaten(courseId, controls.bahn, course, fieldHeight(scene));
      return daten && liveszene(gl, daten);
    });
  document.querySelector("main")!.inert = false;
  const canvas = scene.game.canvas;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const pullAnywhere = bindPullMode(controls.menu, listeners.signal);
  controls.onPullMode(pullAnywhere);
  const unbindPan = bindPan(canvas, controls.view, controls.abort, {
    pullAnywhere,
    nearCar: (pt) => isNearCar(canvas, controls.view, controls.car, pt),
    blocked: () => controls.menu.open,
  });
  const unbindMenu = bindMenu(controls.menu, controls.restart, controls.abort);
  const unbindCourses = controls.selection.bind(controls.restart);
  document.querySelector<HTMLElement>("#ladebild")!.hidden = true;
  document.querySelector<HTMLButtonElement>("#replay")!.addEventListener("click", controls.restart, options);
  canvas.addEventListener("pointerdown", controls.begin, options);
  canvas.addEventListener("pointermove", controls.move, options);
  canvas.addEventListener("pointerup", controls.end, options);
  canvas.addEventListener("lostpointercapture", controls.cancel, options);
  canvas.addEventListener("pointercancel", controls.cancel, options);
  window.addEventListener("blur", controls.abort, options);
  portrait.addEventListener("change", controls.resize, options);
  scene.events.once("shutdown", () => {
    unbindPan();
    unbindMenu();
    unbindCourses();
    listeners.abort();
  });
}
