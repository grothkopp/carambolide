import { setText } from "./sprache";
import { autoradio } from "./autoradio";
import type Phaser from "phaser";
import kies from "./assets/audio/kies.wav";
import bande from "./assets/audio/bande.wav";
import blech from "./assets/audio/blech.wav";
import motor from "./assets/audio/motor.wav";

const sounds = { kies, bande, blech, motor };
const preference = "restwert:stumm";

export function loadSounds(scene: Phaser.Scene) {
  for (const [key, url] of Object.entries(sounds)) scene.load.audio(key, url);
}

const FANFARE = {
  finale: { form: "triangle", noten: [523, 659, 784, 1046], takt: 0.11, laut: 0.1 },
  kaputt: { form: "square", noten: [392, 523, 659, 784, 1046, 1318], takt: 0.06, laut: 0.05 },
} as const;

export class YardAudio {
  private muted = false;
  private readonly scene: Phaser.Scene;
  private readonly engine;
  private readonly button = document.querySelector<HTMLButtonElement>("#ton")!;
  // The music runs on its own switch, so muting the game sound leaves it playing.
  readonly radio = autoradio();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.engine = scene.cache.audio.exists("motor") ? scene.sound.add("motor") : null;
    try {
      this.muted = localStorage.getItem(preference) === "1";
    } catch {
      // The control still works for the open page if storage is unavailable.
    }
    this.render();
    this.button.addEventListener("click", this.toggle);
    scene.events.once("shutdown", () => {
      this.button.removeEventListener("click", this.toggle);
      this.engine?.destroy();
    });
  }

  private render() {
    this.scene.sound.mute = this.muted;
    this.button.setAttribute("aria-pressed", String(!this.muted));
    setText(this.button, this.muted ? "Ton aus" : "Ton an");
  }

  private toggle = () => {
    this.muted = !this.muted;
    if (this.muted) this.drive(0);
    this.render();
    try {
      localStorage.setItem(preference, this.muted ? "1" : "0");
    } catch {
      // Keep the live setting when a write is blocked.
    }
  };

  hit(key: "kies" | "bande" | "blech", volume: number) {
    if (!this.muted && this.scene.cache.audio.exists(key)) this.scene.sound.play(key, { volume });
  }

  fx(
    kind: "target" | "jump" | "splash" | "pit" | "chain" | "pickup" | "horn" | "finale" | "carom" | "kaputt",
    step = 0,
  ) {
    if (this.muted || (kind === "carom" && step < 2)) return;
    const ctx = (this.scene.sound as { context?: AudioContext }).context;
    if (!ctx || ctx.state !== "running") return;
    try {
      this.playFx(ctx, kind, step);
    } catch {
      // Ignore blocked Web Audio playback.
    }
  }

  private playFx(ctx: AudioContext, kind: string, step: number) {
    const now = ctx.currentTime;
    const tone = (type: OscillatorType, freq: [number, number], time: [number, number], vol = 0.08) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq[0], now + time[0]);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq[1]), now + time[0] + time[1]);
      gain.gain.setValueAtTime(0.001, now + time[0]);
      gain.gain.linearRampToValueAtTime(vol, now + time[0] + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + time[0] + time[1]);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + time[0]);
      osc.stop(now + time[0] + time[1] + 0.02);
    };
    if (kind === "target") {
      tone("triangle", [587, 620], [0, 0.11], 0.1);
      tone("triangle", [880, 910], [0.09, 0.18], 0.11);
    } else if (kind === "carom") {
      // Each further bank climbs a whole tone, capped an octave and a half up.
      const f = 523 * 2 ** (Math.min(step - 2, 9) / 6);
      tone("triangle", [f, f * 1.01], [0, 0.16], 0.09);
      tone("sine", [f * 1.5, f * 1.5], [0.03, 0.2], 0.05);
    } else if (kind === "jump") tone("triangle", [190, 440], [0, 0.18], 0.07);
    else if (kind === "splash") tone("sine", [390, 110], [0, 0.22], 0.09);
    else if (kind === "pit") tone("sawtooth", [145, 58], [0, 0.19], 0.07);
    else if (kind === "chain") {
      tone("sawtooth", [125, 68], [0, 0.28], 0.09);
      tone("triangle", [260, 160], [0.06, 0.2], 0.08);
    } else if (kind in FANFARE) {
      const { form, noten, takt, laut } = FANFARE[kind as keyof typeof FANFARE];
      for (const [i, f] of noten.entries())
        tone(form, [f, f * 1.01], [i * takt, takt * (i < noten.length - 1 ? 1.3 : 3.8)], laut);
    } else if (kind === "pickup") {
      for (const d of [0, 0.16]) {
        tone("sawtooth", [370, 366], [d, 0.11], 0.05);
        tone("sawtooth", [466, 462], [d, 0.11], 0.045);
      }
    } else {
      tone("sawtooth", [415, 405], [0, 0.14], 0.055);
      tone("sawtooth", [523, 515], [0, 0.14], 0.045);
    }
  }

  drive(power: number) {
    if (!this.engine) return;
    if (power <= 0 || this.muted) {
      if (this.engine.isPlaying) this.engine.stop();
      return;
    }
    const rate = 0.9 + 1.65 * power,
      volume = 0.08 + 0.44 * power;
    if (this.engine.isPlaying) {
      // Phaser reschedules its next loop at each rate change. Group tiny changes while coasting.
      if (Math.abs(this.engine.rate - rate) >= 0.05) this.engine.setRate(rate);
      this.engine.setVolume(volume);
    } else {
      this.engine.play({ rate, volume, loop: true });
    }
  }
}
