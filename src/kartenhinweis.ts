const RICHTUNGEN = [-1, 1] as const;

export function bindMapCue(area: HTMLElement, stops: HTMLElement[], signal: AbortSignal) {
  const marken = RICHTUNGEN.map((dir) => {
    const marke = document.createElement("div");
    marke.className = "karten-mehr " + (dir < 0 ? "oben" : "unten");
    marke.hidden = true;
    marke.setAttribute("aria-hidden", "true");
    area.after(marke);
    signal.addEventListener("abort", () => marke.remove());
    return marke;
  });
  function zeigen() {
    const r = area.getBoundingClientRect();
    for (const [i, dir] of RICHTUNGEN.entries()) {
      const n = stops
        .map((stop) => stop.getBoundingClientRect())
        .filter((s) => (dir < 0 ? s.top < r.top : s.bottom > r.bottom)).length;
      marken[i].hidden = n === 0;
      marken[i].textContent = (dir < 0 ? "▲ " : "▼ ") + n;
    }
  }
  area.addEventListener("scroll", zeigen, { signal, passive: true });
  addEventListener("resize", zeigen, { signal });
  return zeigen;
}
