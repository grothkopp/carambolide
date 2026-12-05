// The car radio at the bottom edge: it plays the songs in assets/radio one after another, names the one playing,
// skips both ways and switches the music on and off apart from the game sound. Without songs it stays hidden.
type Song = { titel: string; url: string };

const KEY = "restwert:radio";
const dateien = import.meta.glob<string>("./assets/radio/*.mp3", { eager: true, import: "default" });
// A song's title is its file name: "Schrottplatz-Blues.mp3" plays as "Schrottplatz Blues".
const ausDateien: Song[] = Object.keys(dateien)
  .sort()
  .map((pfad) => ({ titel: pfad.replace(/^.*\/|\.mp3$/g, "").replaceAll("-", " "), url: dateien[pfad] }));

function lesen(): { an: boolean; titel?: string } {
  try {
    const stand = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { an?: unknown; titel?: unknown };
    return { an: stand.an !== false, titel: typeof stand.titel === "string" ? stand.titel : undefined };
  } catch {
    return { an: true };
  }
}

class Autoradio {
  private readonly box = document.querySelector<HTMLElement>("#autoradio")!;
  private readonly titel = this.box.querySelector<HTMLElement>(".radio-titel")!;
  private readonly musik = this.box.querySelector<HTMLButtonElement>(".radio-musik")!;
  private readonly audio = new Audio();
  private songs: Song[] = [];
  private nr = 0;
  private an: boolean;
  private gemerkt?: string;

  constructor() {
    ({ an: this.an, titel: this.gemerkt } = lesen());
    this.audio.volume = 0.5;
    this.audio.addEventListener("ended", () => this.springe(1));
    this.box.querySelector(".radio-zurueck")!.addEventListener("click", () => this.springe(-1));
    this.box.querySelector(".radio-weiter")!.addEventListener("click", () => this.springe(1));
    this.musik.addEventListener("click", () => {
      this.an = !this.an;
      this.merken();
      this.zeigen();
    });
    // Browsers start sound only after a gesture: the first press anywhere starts the music.
    document.addEventListener("pointerdown", () => this.zeigen(), { once: true });
  }

  laden(songs: Song[]) {
    this.songs = songs;
    this.nr = Math.max(
      0,
      songs.findIndex((s) => s.titel === this.gemerkt),
    );
    this.box.hidden = songs.length === 0;
    this.zeigen();
  }

  private springe(schritt: number) {
    if (!this.songs.length) return;
    this.nr = (this.nr + schritt + this.songs.length) % this.songs.length;
    this.audio.removeAttribute("src");
    this.merken();
    this.zeigen();
  }

  private merken() {
    this.gemerkt = this.songs[this.nr]?.titel;
    try {
      localStorage.setItem(KEY, JSON.stringify({ an: this.an, titel: this.gemerkt }));
    } catch {
      // The radio keeps its state for the open page.
    }
  }

  private zeigen() {
    const song = this.songs[this.nr];
    this.musik.setAttribute("aria-pressed", String(this.an));
    if (!song) return;
    this.titel.textContent = song.titel;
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
