import { setText } from "./sprache";
import plan from "./radio.json" with { type: "json" };
import { folgen } from "./lautstaerke";

// The car radio at the bottom edge: it plays the songs in assets/radio one after another, names the one playing on
// its display, skips both ways and switches the music on and off apart from the game sound, on the radio and in the
// menu. It plays unless switched off, and picks up where it was, song and second, after a reload (Stefan,
// 6 December 2026). Without songs it stays hidden.
type Song = { titel: string; url: string };
type Stand = { an: boolean; titel?: string; zeit: number };

const KEY = "restwert:radio";
const dateien = import.meta.glob<string>("./assets/radio/*.mp3", { eager: true, import: "default" });
// A song's title is its file name without ".mp3". The songs play in the order of `radio.json`, roughly the worlds'
// order, so a song about a world tends to come on there (Stefan, 6 December 2026); one it does not name comes after
// them, by title. Its `abspann` plays from the start when the credits roll.
const folge = plan.reihenfolge;
const platz = (titel: string) => {
  const nr = folge.indexOf(titel);
  return nr < 0 ? folge.length : nr;
};
const ausDateien: Song[] = Object.keys(dateien)
  .map((pfad) => ({ titel: pfad.replace(/^.*\/|\.mp3$/g, ""), url: dateien[pfad] }))
  .sort((a, b) => platz(a.titel) - platz(b.titel) || a.titel.localeCompare(b.titel));
// Browsers start sound only after a gesture: until the music plays, every press or key tries again.
const GESTEN = ["pointerdown", "pointerup", "click", "keydown", "touchend"] as const;

function lesen(): Stand {
  try {
    const stand = JSON.parse(localStorage.getItem(KEY) ?? "{}") as {
      an?: unknown;
      titel?: unknown;
      zeit?: unknown;
    };
    return {
      an: stand.an !== false,
      titel: typeof stand.titel === "string" ? stand.titel : undefined,
      zeit: typeof stand.zeit === "number" && Number.isFinite(stand.zeit) ? Math.max(0, stand.zeit) : 0,
    };
  } catch {
    return { an: true, zeit: 0 };
  }
}

class Autoradio {
  private readonly box = document.querySelector<HTMLElement>("#autoradio")!;
  private readonly anzeige = this.box.querySelector<HTMLElement>(".radio-anzeige")!;
  private readonly titel = this.box.querySelector<HTMLElement>(".radio-titel")!;
  private readonly nummer = this.box.querySelector<HTMLElement>(".radio-nummer")!;
  private readonly musik = this.box.querySelector<HTMLButtonElement>(".radio-musik")!;
  private readonly menue = document.querySelector<HTMLButtonElement>("#musik");
  private readonly audio = new Audio();
  // The music's slider acts on this gain once the game's Web Audio is there (`verbinden`): iOS ignores an audio
  // element's own volume and played the radio at 1 instead of 0.5 (Stefan, 6 and 7 December 2026).
  private regler?: GainNode;
  private songs: Song[] = [];
  private nr = 0;
  private an: boolean;
  private gemerkt?: string;
  // Where the song is to start once it has loaded, in seconds.
  private ab: number;
  private zuletzt = 0;

  constructor() {
    ({ an: this.an, titel: this.gemerkt, zeit: this.ab } = lesen());
    folgen(({ musik }) => {
      if (this.regler) this.regler.gain.value = musik;
      else this.audio.volume = musik;
    });
    this.audio.addEventListener("ended", () => this.springe(1));
    this.audio.addEventListener("loadedmetadata", () => {
      if (this.ab < this.audio.duration - 1) this.audio.currentTime = this.ab;
      this.ab = 0;
    });
    this.audio.addEventListener("timeupdate", () => {
      if (performance.now() - this.zuletzt > 2000) this.merken();
    });
    addEventListener("pagehide", () => this.merken());
    this.box.querySelector(".radio-zurueck")!.addEventListener("click", () => this.springe(-1));
    this.box.querySelector(".radio-weiter")!.addEventListener("click", () => this.springe(1));
    // The menu's note `#musik` is bound with its slider (`reglerBinden`), which plays and pauses through `schalten`.
    this.musik.addEventListener("click", () => this.umschalten());
    const anstoss = () => this.zeigen();
    for (const g of GESTEN) document.addEventListener(g, anstoss, { capture: true });
    this.audio.addEventListener(
      "playing",
      () => {
        for (const g of GESTEN) document.removeEventListener(g, anstoss, { capture: true });
      },
      { once: true },
    );
  }

  // How loud the music plays, through the gain where there is one.
  get pegel() {
    return this.regler ? this.regler.gain.value : this.audio.volume;
  }

  // Leads the radio through the game's Web Audio, where its volume holds on every device.
  verbinden(ctx: AudioContext | undefined) {
    if (this.regler || !ctx) return;
    try {
      const quelle = ctx.createMediaElementSource(this.audio);
      this.regler = ctx.createGain();
      this.regler.gain.value = this.audio.volume;
      quelle.connect(this.regler).connect(ctx.destination);
      this.audio.volume = 1;
    } catch {
      // The element's own volume stays the music's.
    }
  }

  laden(songs: Song[]) {
    this.songs = songs;
    const nr = songs.findIndex((s) => s.titel === this.gemerkt);
    if (nr < 0) this.ab = 0;
    this.nr = Math.max(0, nr);
    this.audio.removeAttribute("src");
    this.box.hidden = songs.length === 0;
    this.zeigen();
  }

  // The credits' song, from its start, if the music is on.
  abspann() {
    const nr = this.songs.findIndex((s) => s.titel === plan.abspann);
    if (nr < 0) return;
    this.nr = nr;
    this.ab = 0;
    this.audio.removeAttribute("src");
    this.zeigen();
    this.merken();
  }

  // Whether the music plays, and what redraws the menu's slider when the radio's own button switches it.
  get istAn() {
    return this.an;
  }
  beiWechsel?: () => void;

  schalten(an: boolean) {
    if (an !== this.an) this.umschalten();
  }

  private umschalten() {
    this.an = !this.an;
    this.merken();
    this.zeigen();
    this.beiWechsel?.();
  }

  private springe(schritt: number) {
    if (!this.songs.length) return;
    this.nr = (this.nr + schritt + this.songs.length) % this.songs.length;
    this.ab = 0;
    this.audio.removeAttribute("src");
    this.zeigen();
    this.merken();
  }

  private merken() {
    this.zuletzt = performance.now();
    this.gemerkt = this.songs[this.nr]?.titel;
    const zeit = this.ab || this.audio.currentTime || 0;
    try {
      localStorage.setItem(KEY, JSON.stringify({ an: this.an, titel: this.gemerkt, zeit }));
    } catch {
      // The radio keeps its state for the open page.
    }
  }

  private zeigen() {
    const song = this.songs[this.nr];
    for (const schalter of [this.musik, this.menue]) schalter?.setAttribute("aria-pressed", String(this.an));
    if (this.menue) setText(this.menue, this.an ? "Musik an" : "Musik aus");
    if (!song) return;
    // The track number, two digits, so the place in the tracklist shows (Stefan, 6 December 2026).
    this.nummer.textContent = String(this.nr + 1).padStart(2, "0");
    if (this.titel.textContent !== song.titel) {
      this.titel.textContent = song.titel;
      // A new song runs in from the right: the animation would carry on from where the last title stood.
      for (const lauf of this.titel.getAnimations()) lauf.currentTime = 0;
      // The title runs through the display at the same pace, however long it is.
      this.anzeige.style.setProperty("--lauf", `${5 + song.titel.length * 0.4}s`);
    }
    if (!this.audio.getAttribute("src")) this.audio.src = song.url;
    if (this.an) void this.audio.play().catch(() => undefined);
    else this.audio.pause();
  }
}

let radio: Autoradio | undefined;
export function autoradio() {
  if (!radio) {
    radio = new Autoradio();
    radio.laden(ausDateien);
  }
  return radio;
}
