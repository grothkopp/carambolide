import type { Hofkamera } from "./hofkamera";

type Contact = { x: number; y: number };
type Grip = Contact & { span: number };
type Camera = Pick<Hofkamera, "anchor" | "inspect">;

class MapDrag {
  readonly contacts = new Map<number, Contact>();
  active = false;
  private baseline?: { anchor: ReturnType<Camera["anchor"]>; span: number };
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

  rebase() {
    const grip = this.grip();
    if (!grip) return this.clear();
    this.baseline = { anchor: this.camera.anchor(grip), span: grip.span };
  }

  move() {
    const grip = this.grip();
    if (grip && this.baseline)
      this.camera.inspect(this.baseline.anchor, grip, grip.span / this.baseline.span);
  }

  clear() {
    this.contacts.clear();
    this.active = false;
    this.baseline = undefined;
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

export function bindPan(canvas: HTMLCanvasElement, camera: Camera, abortAim: () => void) {
  const events = new AbortController();
  const options = { capture: true, signal: events.signal };
  const drag = new MapDrag(camera);
  protectInterface(events.signal);
  function point(e: MouseEvent): Contact {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function down(e: PointerEvent) {
    const mousePan = e.pointerType === "mouse" && (e.button === 2 || (e.button === 0 && e.shiftKey));
    if (e.pointerType !== "touch" && !mousePan) return;
    drag.contacts.set(e.pointerId, point(e));
    if (drag.contacts.size === 1 && !mousePan) return;
    drag.active = true;
    abortAim();
    drag.rebase();
    drag.move();
    canvas.setPointerCapture(e.pointerId);
    e.stopImmediatePropagation();
    e.preventDefault();
  }
  function move(e: PointerEvent) {
    if (!drag.contacts.has(e.pointerId)) return;
    drag.contacts.set(e.pointerId, point(e));
    if (!drag.active) return;
    if (e.pointerType === "mouse" || drag.contacts.size >= 2) drag.move();
    e.stopImmediatePropagation();
  }
  function lift(e: PointerEvent) {
    if (!drag.contacts.delete(e.pointerId) || !drag.active) return;
    drag.rebase();
    e.stopImmediatePropagation();
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    abortAim();
    const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
    const at = point(e),
      anchor = camera.anchor(at);
    const step = e.deltaY * scale * (e.ctrlKey ? 0.01 : 0.002);
    camera.inspect(
      anchor,
      { x: at.x - e.deltaX * scale, y: at.y },
      Math.exp(-Math.max(-2, Math.min(2, step))),
    );
  }
  canvas.addEventListener("pointerdown", down, options);
  canvas.addEventListener("pointermove", move, options);
  canvas.addEventListener("pointerup", lift, options);
  canvas.addEventListener("pointercancel", lift, options);
  canvas.addEventListener("lostpointercapture", lift, options);
  canvas.addEventListener("wheel", wheel, { passive: false, signal: events.signal });
  window.addEventListener("blur", () => drag.clear(), options);
  return () => events.abort();
}
