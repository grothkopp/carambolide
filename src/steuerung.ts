import { fmt, onLanguage, setText } from "./sprache";
import { fullPullPixels } from "./zugpfeil";

const STORAGE_KEY = "carambolide:pull-anywhere";

export function readPullAnywhere(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

// `raus` once the finger has left the cancel zone around where it pressed, `abbruch` while it is back inside it,
// `seit` when it last came back in or swept across it. `letzt` is the last pull outside the zone (t, dx, dy),
// `vorher` that pull as it stood then. `px`, `py`: where the hand was at its last event.
export type DragAnchor = {
  x: number;
  y: number;
  heading: number;
  framed: boolean;
  raus: boolean;
  abbruch: boolean;
  seit: number;
  letzt: number[];
  vorher: number[];
  px: number;
  py: number;
};

export function createDrag(x: number, y: number, heading: number, framed: boolean): DragAnchor {
  return {
    x,
    y,
    heading,
    framed,
    raus: false,
    abbruch: false,
    seit: -1e9,
    letzt: [0, 0, 0],
    vorher: [0, 0, 0],
    px: x,
    py: y,
  };
}

// A finger that went out and comes back within ABBRUCH CSS px of where it pressed, about a fingertip, cancels the
// flick: no pull, a red ring at the car and a note (Stefan, 6 December 2026). Until it has left that zone once, a
// short pull still putts.
const ABBRUCH = 32;
const notiz = () => document.querySelector<HTMLElement>("#shot-note");
// How near the hand's way since its last event passed where it pressed: a fast swing can cross the whole zone
// between two events and never land inside it.
function vorbei(drag: DragAnchor, clientX: number, clientY: number) {
  const vx = clientX - drag.px,
    vy = clientY - drag.py,
    t = Math.max(
      0,
      Math.min(1, ((drag.x - drag.px) * vx + (drag.y - drag.py) * vy) / (vx * vx + vy * vy || 1)),
    );
  return Math.hypot(drag.px + vx * t - drag.x, drag.py + vy * t - drag.y);
}

function abbruchPruefen(drag: DragAnchor, clientX: number, clientY: number) {
  const weg = Math.hypot(clientX - drag.x, clientY - drag.y),
    quer = drag.raus && !drag.abbruch && weg > ABBRUCH && vorbei(drag, clientX, clientY) <= ABBRUCH;
  drag.px = clientX;
  drag.py = clientY;
  if (weg > ABBRUCH) drag.raus = true;
  const abbruch = drag.raus && weg <= ABBRUCH,
    note = notiz();
  if (abbruch !== drag.abbruch && note) setText(note, abbruch ? "Loslassen bricht ab" : "");
  if ((abbruch && !drag.abbruch) || quer) {
    drag.seit = performance.now();
    drag.vorher[0] = drag.letzt[0];
    drag.vorher[1] = drag.letzt[1];
    drag.vorher[2] = drag.letzt[2];
  }
  drag.abbruch = abbruch;
}

// A mouse flick often lets go as the hand swings forward, like a slingshot: the last moves before the release run
// back into or across the cancel zone (Stefan, 7 December 2026: on the desktop a flick sometimes snapped back and
// did not go, most often when flicking the car away from a bank quickly). A mouse released within SCHWUNG ms of
// swinging into or across that zone takes the pull it had just before: across it, the pull at the release points
// the other way and sent the car into the bank. A hand that rested in the zone still cancels. A finger lifts without
// that swing, so a touch keeps the plain rule.
const SCHWUNG = 140;
function ausholung(drag: DragAnchor, dx: number, dy: number) {
  const jetzt = performance.now();
  if (jetzt - drag.seit < SCHWUNG && drag.seit - drag.vorher[0] < SCHWUNG)
    return { dx: drag.vorher[1], dy: drag.vorher[2] };
  return drag.abbruch ? { dx: 0, dy: 0 } : { dx, dy };
}

// After the finger lets go or the gesture breaks off: no cancel pending, and its note gone.
export function abbruchVorbei(drag: DragAnchor) {
  const note = notiz();
  if (drag.abbruch && note) setText(note, "");
  drag.abbruch = false;
}

// The ring at the car: red while letting go would cancel, else the grab ring where it is wanted.
export const ringAm = (drag: DragAnchor, griff: boolean) => (drag.abbruch ? "abbruch" : griff && "griff");

// The pull is the finger's own travel from where it pressed, so a finger that holds still holds its aim.
// In a view the player framed, an edge can leave less room than a full pull: the travel then counts for more.
// `schleuder`: a mouse letting go, which may swing forward as it does (`ausholung`).
export function pullVector(
  drag: DragAnchor,
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement,
  schleuder = false,
) {
  const pull = gezogen(drag, clientX, clientY, canvas);
  if (schleuder) return ausholung(drag, pull.dx, pull.dy);
  if (!drag.abbruch) {
    drag.letzt[0] = performance.now();
    drag.letzt[1] = pull.dx;
    drag.letzt[2] = pull.dy;
  }
  return pull;
}

function gezogen(drag: DragAnchor, clientX: number, clientY: number, canvas: HTMLCanvasElement) {
  abbruchPruefen(drag, clientX, clientY);
  if (drag.abbruch) return { dx: 0, dy: 0 };
  const dx = drag.x - clientX,
    dy = drag.y - clientY,
    travel = Math.hypot(dx, dy);
  if (!drag.framed || !travel) return { dx, dy };
  const rect = canvas.getBoundingClientRect(),
    clear = Math.min(8, rect.height * 0.02);
  const roomX = dx > 0 ? drag.x - rect.left - clear : rect.right - clear - drag.x,
    roomY = dy > 0 ? drag.y - rect.top - clear : rect.bottom - clear - drag.y;
  const room = Math.min(
    dx ? (roomX * travel) / Math.abs(dx) : Infinity,
    dy ? (roomY * travel) / Math.abs(dy) : Infinity,
  );
  const gain = Math.max(1, Math.min(4, fullPullPixels(rect.width, rect.height) / Math.max(1, room)));
  return { dx: dx * gain, dy: dy * gain };
}

export function isNearCar(
  canvas: HTMLCanvasElement,
  view: { x: number; y: number; width: number },
  car: { x: number; y: number },
  point: { x: number; y: number },
): boolean {
  if (!canvas.clientWidth || !view.width) return false;
  const scale = canvas.clientWidth / view.width;
  const radius = Math.max(58, 30 * scale);
  return Math.hypot(point.x - (car.x - view.x) * scale, point.y - (car.y - view.y) * scale) <= radius;
}

export function bindPullMode(menu: HTMLDetailsElement, signal: AbortSignal) {
  let anywhere = readPullAnywhere();
  const toggle = menu.querySelector<HTMLButtonElement>("#zugmodus")!;
  const touchHelp = menu.querySelector<HTMLElement>(".hilfe-touch")!;
  const mouseHelp = menu.querySelector<HTMLElement>(".hilfe-maus")!;
  const render = () => {
    toggle.setAttribute("aria-pressed", String(anywhere));
    setText(toggle, () =>
      anywhere
        ? fmt("Überall ziehen: An", "Pull anywhere: On")
        : fmt("Überall ziehen: Aus", "Pull anywhere: Off"),
    );
    setText(touchHelp, () =>
      anywhere
        ? fmt(
            "Überall ziehen zum Schnippen. Zwei Finger verschieben die Karte, spreizen zum Zoomen.",
            "Drag anywhere to flick. Two fingers to pan, pinch to zoom.",
          )
        : fmt(
            "Am Wagen ziehen zum Schnippen. Sonst mit einem Finger schieben, mit zwei Fingern zoomen.",
            "Drag from the car to flick. Drag elsewhere to pan, pinch to zoom.",
          ),
    );
    setText(mouseHelp, () =>
      anywhere
        ? fmt(
            "Überall ziehen zum Schnippen. Rechts- oder Umschalt-Ziehen verschiebt die Karte, Mausrad zoomt.",
            "Drag anywhere to flick. Right-drag or Shift-drag to pan, scroll to zoom.",
          )
        : fmt(
            "Am Wagen ziehen zum Schnippen. Sonst ziehen zum Verschieben, Mausrad zum Zoomen.",
            "Drag from the car to flick. Drag elsewhere to pan, scroll to zoom.",
          ),
    );
  };
  toggle.addEventListener(
    "click",
    () => {
      anywhere = !anywhere;
      try {
        localStorage.setItem(STORAGE_KEY, anywhere ? "1" : "0");
      } catch {
        // Keep the live setting when storage is unavailable.
      }
      render();
    },
    { signal },
  );
  onLanguage(render, signal);
  render();
  return () => anywhere;
}

// A mouse that loses the capture mid-pull keeps its flick (Stefan, 11 December 2026: his desktop Chrome took it and
// the flick broke off): released already, it flicks now; still held, its release flicks, heard on the window (`bindYard` in `hofstart.ts`).
export const griffVerloren = (e: PointerEvent) =>
  e.type === "lostpointercapture" && e.pointerType === "mouse";
