import { GROSS } from "./bildraum";
import type { Hofkamera } from "./hofkamera";
import { radBreite } from "./hofkamera-zug";

type Contact = { x: number; y: number };
type Grip = Contact & { span: number };
type Camera = Pick<Hofkamera, "anchor" | "inspect" | "skip" | "zoomGrenzen">;
// A finger rarely lifts where it landed: a press that moves less than this is a tap, never a pan.
const SLACK = 8;
export type PanOptions = {
  pullAnywhere: () => boolean;
  nearCar: (point: Contact) => boolean;
  blocked: () => boolean;
};

class MapDrag {
  readonly contacts = new Map<number, Contact>();
  active = false;
  private baseline?: { anchor: ReturnType<Camera["anchor"]>; span: number };
  private rest?: Contact;
  private readonly camera: Camera;
  constructor(camera: Camera) {
    this.camera = camera;
  }

  private grip(): Grip | undefined {
    const [a, b] = this.contacts.values();
    if (!a) return;
    if (!b) return { ...a, span: 1 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(2, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  rebase(resting = false) {
    const grip = this.grip();
    if (!grip) return this.clear();
    this.baseline = { anchor: this.camera.anchor(grip), span: grip.span };
    this.rest = resting ? grip : undefined;
  }

  move() {
    const grip = this.grip();
    if (!grip || !this.baseline) return;
    if (this.rest && Math.hypot(grip.x - this.rest.x, grip.y - this.rest.y) < SLACK) return;
    this.rest = undefined;
    this.camera.inspect(this.baseline.anchor, grip, grip.span / this.baseline.span);
  }

  clear() {
    this.contacts.clear();
    this.active = false;
    this.baseline = this.rest = undefined;
  }
}

function protectInterface(signal: AbortSignal) {
  const prevent = (event: Event) => event.preventDefault();
  for (const name of [
    "selectstart",
    "dragstart",
    "contextmenu",
    "gesturestart",
    "gesturechange",
    "gestureend",
  ]) {
    document.addEventListener(name, prevent, { passive: false, signal });
  }
}

function pointerKind(e: PointerEvent) {
  const mouseAlt = e.pointerType === "mouse" && (e.button === 2 || (e.button === 0 && e.shiftKey));
  const primary = e.pointerType === "touch" || (e.pointerType === "mouse" && e.button === 0);
  return { mouseAlt, primary };
}

function zoomWheel(canvas: HTMLCanvasElement, camera: Camera, abortAim: () => void, e: WheelEvent) {
  e.preventDefault();
  abortAim();
  const rect = canvas.getBoundingClientRect();
  const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
  const step = e.deltaY * scale * (e.ctrlKey ? 0.01 : 0.002),
    anchor = camera.anchor(at),
    faktor = Math.exp(-Math.max(-2, Math.min(2, step)));
  // On the desktop the wheel stops short of the map's limits (`radBreite`).
  const width = GROSS
    ? radBreite(anchor.width / faktor, anchor.width, camera.zoomGrenzen())
    : anchor.width / faktor;
  camera.inspect(anchor, { x: at.x - e.deltaX * scale, y: at.y }, anchor.width / width);
}

export function bindPan(canvas: HTMLCanvasElement, camera: Camera, abortAim: () => void, opts: PanOptions) {
  const events = new AbortController();
  const options = { capture: true, signal: events.signal };
  const drag = new MapDrag(camera);
  protectInterface(events.signal);
  const point = (e: MouseEvent): Contact => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const offCar = (at: Contact) => drag.contacts.size === 0 && !opts.pullAnywhere() && !opts.nearCar(at);
  function down(e: PointerEvent) {
    if (opts.blocked()) return;
    const { mouseAlt, primary } = pointerKind(e);
    if (!primary && !mouseAlt) return;
    const at = point(e);
    const singlePan = !mouseAlt && offCar(at);
    if (singlePan && camera.skip()) return;
    drag.contacts.set(e.pointerId, at);
    if (drag.contacts.size === 1 && !mouseAlt && !singlePan) return;
    drag.active = true;
    abortAim();
    drag.rebase(singlePan);
    drag.move();
    canvas.setPointerCapture(e.pointerId);
    e.stopImmediatePropagation();
    e.preventDefault();
  }
  function move(e: PointerEvent) {
    const at = point(e);
    if (!drag.contacts.has(e.pointerId)) {
      if (e.pointerType === "mouse" && !drag.active)
        canvas.style.cursor = opts.pullAnywhere() || opts.nearCar(at) ? "grab" : "move";
      return;
    }
    drag.contacts.set(e.pointerId, at);
    if (!drag.active) return;
    drag.move();
    e.stopImmediatePropagation();
  }
  function lift(e: PointerEvent) {
    if (!drag.contacts.delete(e.pointerId) || !drag.active) return;
    drag.rebase();
    e.stopImmediatePropagation();
  }
  canvas.addEventListener("pointerdown", down, options);
  canvas.addEventListener("pointermove", move, options);
  canvas.addEventListener("pointerup", lift, options);
  canvas.addEventListener("pointercancel", lift, options);
  canvas.addEventListener("lostpointercapture", lift, options);
  canvas.addEventListener("wheel", (e) => zoomWheel(canvas, camera, abortAim, e), {
    passive: false,
    signal: events.signal,
  });
  window.addEventListener("blur", () => drag.clear(), options);
  return () => events.abort();
}
