import Phaser from "phaser";

const duration = 2400;

// Queue the title alongside the real assets so the first camera pan starts after both are ready.
class TitleCard extends Phaser.Loader.File {
  private readonly until: number;
  constructor(loader: Phaser.Loader.LoaderPlugin, until: number) {
    super(loader, { type: "title", key: "carambolide-title", cache: false });
    this.until = until;
  }
  override load() {
    window.setTimeout(() => this.loader.nextFile(this, true), Math.max(0, this.until - performance.now()));
  }
}

export function loadTitle(loader: Phaser.Loader.LoaderPlugin) {
  const meter = document.querySelector<HTMLProgressElement>("#ladebild progress")!;
  const start = performance.now();
  let assets = 0;
  let frame = 0;
  function paint() {
    const elapsed = Math.min(1, (performance.now() - start) / duration);
    meter.value = Math.max(meter.value, Math.min(0.98, 0.7 * elapsed + 0.3 * assets));
    frame = requestAnimationFrame(paint);
  }
  loader.addFile(new TitleCard(loader, start + duration));
  loader.on("progress", (fraction: number) => {
    assets = fraction;
  });
  loader.once("complete", () => {
    cancelAnimationFrame(frame);
    meter.value = 1;
  });
  paint();
}
