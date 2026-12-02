import { setText } from "./sprache";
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

export class YardAudio {
  private muted = false;
  private readonly scene: Phaser.Scene;
  private readonly engine;
  private readonly button = document.querySelector<HTMLButtonElement>("#ton")!;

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
