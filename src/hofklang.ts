import { setText } from "./sprache";
import { autoradio } from "./autoradio";
import { playFx } from "./effektklang";
import { folgen, reglerBinden } from "./lautstaerke";
import type Phaser from "phaser";
import kies from "./assets/audio/kies.wav";
import bande from "./assets/audio/bande.wav";
import klonk from "./assets/audio/klonk.wav";
import rumms from "./assets/audio/rumms.wav";
import blech from "./assets/audio/blech.wav";
import schrott1 from "./assets/audio/schrott1.wav";
import schrott2 from "./assets/audio/schrott2.wav";
import schrott3 from "./assets/audio/schrott3.wav";
import crash from "./assets/audio/crash.wav";
import stoss from "./assets/audio/stoss.wav";
import glas from "./assets/audio/glas.wav";
import motor from "./assets/audio/motor.wav";
import aufdrehen from "./assets/audio/aufdrehen.wav";

const sounds = {
  kies,
  bande,
  klonk,
  rumms,
  blech,
  schrott1,
  schrott2,
  schrott3,
  crash,
  stoss,
  glas,
  motor,
  aufdrehen,
};
const preference = "restwert:stumm";

// Each kind of hit draws one of its recordings, never the same one twice running, a little detuned, so a row of
// hits does not sound like one sample repeated (Stefan, 6 December 2026). `crash` is for the heavy ones.
export const TREFFER = {
  kies: ["kies"],
  bande: ["bande", "klonk", "rumms"],
  blech: ["blech", "schrott1", "schrott2", "schrott3"],
  crash: ["crash", "stoss", "glas"],
} as const;
type Treffer = keyof typeof TREFFER;

// The engine: an idle burble at rest from the first sound on, rising with the pull and the roll. At 0.13 the idle
// lay 10 to 15 dB under the radio and went unheard (Stefan, 6 December 2026). The V8 recording lies almost wholly
// under 150 Hz, which a phone's speaker hardly plays; a version with overtones from 280 Hz up was in the game until
// Stefan wanted the bare recording back, to try it with the effects' own volume (7 December 2026).
const LEERLAUF = 0.3,
  DREHZAHL = 1.2,
  LAUTER = 0.38;

export function loadSounds(scene: Phaser.Scene) {
  for (const [key, url] of Object.entries(sounds)) scene.load.audio(key, url);
}

export class YardAudio {
  private muted = false;
  private readonly scene: Phaser.Scene;
  private readonly engine;
  private readonly zuletzt: Record<Treffer, number> = { kies: 0, bande: 0, blech: 0, crash: 0 };
  private readonly button = document.querySelector<HTMLButtonElement>("#ton")!;
  private readonly kombo = document.querySelector("#kombo");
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
    // The effects' slider is the sound manager's master volume; the music's acts on the radio.
    const regler = new AbortController(),
      sound = scene.sound as Phaser.Sound.WebAudioSoundManager;
    this.radio.verbinden(sound.context);
    folgen(({ effekte }) => (scene.sound.volume = effekte), regler.signal);
    // The note `#ton` and the effects' slider are one element (`reglerBinden`).
    this.radio.beiWechsel = reglerBinden(regler.signal, {
      effekte: {
        an: () => !this.muted,
        setzen: (an) => {
          if (an === this.muted) this.toggle();
        },
      },
      musik: { an: () => this.radio.istAn, setzen: (an) => this.radio.schalten(an) },
    });
    this.kombo?.addEventListener("kasse", this.kasse);
    scene.events.once("shutdown", () => {
      regler.abort();
      this.radio.beiWechsel = undefined;
      this.kombo?.removeEventListener("kasse", this.kasse);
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
    if (this.muted) this.still();
    this.render();
    try {
      localStorage.setItem(preference, this.muted ? "1" : "0");
    } catch {
      // Keep the live setting when a write is blocked.
    }
  };

  // A combo that counts rings up like a till (`effektklang.ts`).
  private kasse = (e: Event) => this.fx("kombo", (e as CustomEvent<number>).detail);

  // The flick: the engine revs up on top of its loop, higher and louder the harder the pull, and the tyres spit
  // gravel.
  abfahrt(power: number, speed: number) {
    this.play("aufdrehen", 0.2 + 0.6 * power, 0.85 + 0.3 * power);
    this.drive(speed);
    this.hit("kies", 0.24 + 0.43 * speed);
  }

  hit(key: Treffer, volume: number) {
    const liste = TREFFER[key];
    let i = Math.floor(Math.random() * liste.length);
    if (liste.length > 1 && i === this.zuletzt[key]) i = (i + 1) % liste.length;
    this.zuletzt[key] = i;
    this.play(liste[i], volume, 0.92 + Math.random() * 0.16);
  }

  private play(key: string, volume: number, rate: number) {
    if (!this.muted && this.scene.cache.audio.exists(key)) this.scene.sound.play(key, { volume, rate });
  }

  fx(
    kind:
      | "target"
      | "jump"
      | "splash"
      | "pit"
      | "chain"
      | "pickup"
      | "horn"
      | "finale"
      | "carom"
      | "kaputt"
      | "kombo",
    step = 0,
  ) {
    if (this.muted || (kind === "carom" && step < 2)) return;
    const ctx = (this.scene.sound as { context?: AudioContext }).context;
    if (!ctx || ctx.state !== "running") return;
    try {
      // Through the sound manager's master, so the effects' slider and the sound switch reach them too.
      playFx(ctx, kind, step, (this.scene.sound as Phaser.Sound.WebAudioSoundManager).destination);
    } catch {
      // Ignore blocked Web Audio playback.
    }
  }

  // `power` 0 is the idle; the engine keeps running until `still`.
  drive(power: number) {
    if (!this.engine || this.muted) return;
    const rate = 1 + DREHZAHL * power,
      volume = LEERLAUF + LAUTER * power;
    if (this.engine.isPlaying) {
      // Phaser reschedules its next loop at each rate change. Group tiny changes while coasting, but settle the
      // idle exactly.
      const zuRuhe = power === 0 && this.engine.rate !== rate;
      if (zuRuhe || Math.abs(this.engine.rate - rate) >= 0.05) this.engine.setRate(rate);
      if (this.engine.volume !== volume) this.engine.setVolume(volume);
    } else {
      this.engine.play({ rate, volume, loop: true });
    }
  }

  // The engine dies while the car goes under and while the sound is off.
  still() {
    if (this.engine?.isPlaying) this.engine.stop();
  }
}
