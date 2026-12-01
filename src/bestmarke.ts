const KEY = "restwert:hof:bestmarke";

export class SessionBest {
  private best = Infinity;

  private readonly label: HTMLElement;

  constructor(label: HTMLElement) {
    this.label = label;
    try {
      const saved = Number(sessionStorage.getItem(KEY));
      if (Number.isSafeInteger(saved) && saved > 0) this.show(saved);
    } catch {
      // The current page still keeps its best between rounds if storage is blocked.
    }
  }

  finish(strokes: number) {
    if (strokes >= this.best) return false;
    const improved = Number.isFinite(this.best);
    this.show(strokes);
    try {
      sessionStorage.setItem(KEY, String(strokes));
    } catch {
      // A blocked write does not affect the score already shown.
    }
    return improved;
  }

  private show(strokes: number) {
    this.best = strokes;
    this.label.textContent = `Bestmarke ${strokes}`;
    this.label.hidden = false;
  }
}
