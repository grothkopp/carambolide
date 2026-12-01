export class SessionBest {
  private readonly last = new Map<string, string>();
  private readonly previous = document.querySelector<HTMLElement>("#letzte")!;
  private readonly scores = new Map<string, number>();
  private id = "";
  private get key() {
    return "restwert:" + this.id + ":bestmarke";
  }
  private best = Infinity;

  private readonly label: HTMLElement;

  constructor(label: HTMLElement) {
    this.label = label;
  }

  select(id: string) {
    this.id = id;
    let result = this.last.get(id) ?? "";
    try {
      result ||= sessionStorage.getItem("restwert:" + id + ":letzte") ?? "";
    } catch {
      /* Per-tab storage may be blocked. */
    }
    this.previous.textContent = result;
    this.previous.hidden = !result;
    this.label.hidden = true;
    this.best = Infinity;
    const cached = this.scores.get(this.key);
    if (cached !== undefined) {
      this.show(cached);
      return;
    }
    try {
      const saved = Number(sessionStorage.getItem(this.key));
      if (Number.isSafeInteger(saved) && saved > 0) this.show(saved);
    } catch {
      // The current page still keeps its best between rounds if storage is blocked.
    }
  }

  finish(strokes: number, star: boolean) {
    const result = "Letzte Runde · " + strokes + " Schnipper" + (star ? " ★" : "");
    const id = this.id;
    this.last.set(id, result);
    this.previous.textContent = result;
    this.previous.hidden = false;
    try {
      sessionStorage.setItem("restwert:" + id + ":letzte", result);
    } catch {
      /* Keep the result in memory. */
    }

    if (strokes >= this.best) return false;
    const improved = Number.isFinite(this.best);
    this.show(strokes);
    try {
      sessionStorage.setItem(this.key, String(strokes));
    } catch {
      // A blocked write does not affect the score already shown.
    }
    return improved;
  }

  private show(strokes: number) {
    this.scores.set(this.key, strokes);
    this.best = strokes;
    this.label.textContent = `Bestmarke ${strokes}`;
    this.label.hidden = false;
  }
}
