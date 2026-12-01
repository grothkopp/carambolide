type Contact = { x: number; y: number };

export function bindPan(
  canvas: HTMLCanvasElement,
  pan: (dx: number, dy: number) => void,
  abortAim: () => void,
) {
  const events = new AbortController();
  const options = { capture: true, signal: events.signal };
  const contacts = new Map<number, Contact>();
  let inspecting = false;
  function reset() {
    contacts.clear();
    inspecting = false;
  }
  function down(e: PointerEvent) {
    const mousePan = e.pointerType === "mouse" && (e.button === 2 || (e.button === 0 && e.shiftKey));
    if (e.pointerType !== "touch" && !mousePan) return;
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (contacts.size === 1 && !mousePan) return;
    inspecting = true;
    abortAim();
    pan(0, 0);
    canvas.setPointerCapture(e.pointerId);
    e.stopImmediatePropagation();
    e.preventDefault();
  }
  canvas.addEventListener("pointerdown", down, options);
  function move(e: PointerEvent) {
    const last = contacts.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x,
      dy = e.clientY - last.y;
    last.x = e.clientX;
    last.y = e.clientY;
    if (!inspecting) return;
    // Each finger contributes its share of the centroid shift. The last finger only releases the gesture.
    if (e.pointerType === "mouse" || contacts.size >= 2) pan(dx / contacts.size, dy / contacts.size);
    e.stopImmediatePropagation();
  }
  canvas.addEventListener("pointermove", move, options);
  function lift(e: PointerEvent) {
    if (!contacts.delete(e.pointerId) || !inspecting) return;
    e.stopImmediatePropagation();
    if (!contacts.size) inspecting = false;
  }
  canvas.addEventListener("pointerup", lift, options);
  canvas.addEventListener("pointercancel", lift, options);
  canvas.addEventListener("lostpointercapture", lift, options);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), options);
  function wheel(e: WheelEvent) {
    if (e.ctrlKey) return;
    e.preventDefault();
    abortAim();
    const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
    pan(-e.deltaX * scale, -e.deltaY * scale);
  }
  canvas.addEventListener("wheel", wheel, { passive: false, signal: events.signal });
  window.addEventListener("blur", reset, options);
  return () => events.abort();
}
