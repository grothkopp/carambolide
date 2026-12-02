import { fmt, onLanguage, setText } from "./sprache";

const STORAGE_KEY = "carambolide:pull-anywhere";

export function readPullAnywhere(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export type DragAnchor = {
  x: number;
  y: number;
  heading: number;
  carX: number;
  carY: number;
  curX: number;
  curY: number;
};

export function createDrag(
  clientX: number,
  clientY: number,
  heading: number,
  carAt: { x: number; y: number },
): DragAnchor {
  return { x: clientX, y: clientY, heading, carX: carAt.x, carY: carAt.y, curX: clientX, curY: clientY };
}

export function syncDragAnchor(drag: DragAnchor, carAt: { x: number; y: number }) {
  drag.x += carAt.x - drag.carX;
  drag.y += carAt.y - drag.carY;
  drag.carX = carAt.x;
  drag.carY = carAt.y;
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
