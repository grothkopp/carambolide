import type Phaser from "phaser";

// `?ton=pruefen` shows the state of the game's sound on screen, twice a second, for checking it on a phone without
// a debugger (Stefan, 6 December 2026: the engine went unheard on his phone while it played on the desktop).
type Klang = {
  muted: boolean;
  engine: Phaser.Sound.WebAudioSound | null;
  radio: { audio: HTMLAudioElement; pegel: number };
};

export function tonPruefen(scene: Phaser.Scene) {
  if (new URLSearchParams(location.search).get("ton") !== "pruefen") return;
  const tafel = document.createElement("pre");
  tafel.id = "tonpruefung";
  tafel.style.cssText =
    "position:fixed;left:4px;top:60px;z-index:99;margin:0;padding:6px;font:11px/1.3 monospace;" +
    "color:#e8ffd0;background:#000c;pointer-events:none;white-space:pre";
  document.body.append(tafel);
  const sound = scene.sound as Phaser.Sound.WebAudioSoundManager,
    klang = (scene as unknown as { audio: Klang }).audio;
  let gesten = 0;
  const zaehle = () => gesten++;
  document.addEventListener("pointerdown", zaehle, { capture: true });
  const zeigen = () => {
    const e = klang.engine,
      r = klang.radio.audio;
    tafel.textContent = [
      `Web Audio   ${sound.context?.state ?? "keiner"}  gesperrt ${sound.locked}  stumm ${sound.mute}`,
      `Ton-Schalter ${klang.muted ? "aus" : "an"}  Lautstaerke ${sound.volume}`,
      `Motor       ${e ? (e.isPlaying ? "laeuft" : "steht") : "fehlt"}  vol ${e?.volume.toFixed(2)}  rate ${e?.rate.toFixed(2)}`,
      `Radio       ${r.paused ? "pausiert" : "spielt"}  vol ${klang.radio.pegel.toFixed(2)}  t ${r.currentTime.toFixed(0)}`,
      `Beruehrungen ${gesten}  sichtbar ${document.visibilityState}  Fokus ${document.hasFocus()}`,
    ].join("\n");
  };
  const takt = window.setInterval(zeigen, 500);
  scene.events.once("shutdown", () => {
    window.clearInterval(takt);
    document.removeEventListener("pointerdown", zaehle, { capture: true });
    tafel.remove();
  });
}
