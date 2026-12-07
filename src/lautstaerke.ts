// How loud the game's sound and its music are, each 0 to 1, set by the two sliders in the game menu and kept in the
// browser (Stefan, 7 December 2026: the sound effects were too loud against the music, and he wanted to set each on
// its own). The effects start quieter than the music, so they stay in the background.
export type Lautstaerke = { effekte: number; musik: number };

const KEY = "restwert:lautstaerke";
export const VORGABE: Lautstaerke = { effekte: 0.45, musik: 0.6 };

const anteil = (wert: unknown, sonst: number) =>
  typeof wert === "number" && Number.isFinite(wert) ? Math.max(0, Math.min(1, wert)) : sonst;

export function lesen(): Lautstaerke {
  try {
    const stand = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<
      Record<keyof Lautstaerke, unknown>
    >;
    return { effekte: anteil(stand.effekte, VORGABE.effekte), musik: anteil(stand.musik, VORGABE.musik) };
  } catch {
    return { ...VORGABE };
  }
}

const hoerer = new Set<(stand: Lautstaerke) => void>();
let stand = lesen();

export const lautstaerke = () => stand;

// Calls `an` now and on every change, until `signal` aborts.
export function folgen(an: (stand: Lautstaerke) => void, signal?: AbortSignal) {
  hoerer.add(an);
  signal?.addEventListener("abort", () => hoerer.delete(an));
  an(stand);
}

export function setzen(teil: Partial<Lautstaerke>) {
  stand = { ...stand, ...teil };
  try {
    localStorage.setItem(KEY, JSON.stringify(stand));
  } catch {
    // The setting holds for the open page.
  }
  for (const an of hoerer) an(stand);
}

// Whether a channel sounds, held by its owner: the game sound's mute (`hofklang.ts`), the radio's play and pause.
export type Schalter = { an: () => boolean; setzen: (an: boolean) => void };
const KNOPF = { effekte: "#ton", musik: "#musik" } as const;

// Each channel is one element in the game menu (Stefan, 7 December 2026: no switch apart from the slider): the note
// `#ton` or `#musik` mutes and unmutes it, and its slider, `#lautstaerke-effekte` or `#lautstaerke-musik` in
// percent, reads 0 while it is muted; dragged to 0 it mutes, moved up it sounds again. A channel unmuted near
// silence comes back at its default. Returns what redraws the sliders, for a switch thrown elsewhere.
export function reglerBinden(signal: AbortSignal, schalter: Record<keyof Lautstaerke, Schalter>) {
  const regler = (art: keyof Lautstaerke) => document.querySelector<HTMLInputElement>(`#lautstaerke-${art}`);
  const zeigen = () => {
    for (const art of ["effekte", "musik"] as const) {
      const r = regler(art);
      if (r) r.value = String(schalter[art].an() ? Math.round(stand[art] * 100) : 0);
    }
  };
  for (const art of ["effekte", "musik"] as const) {
    const s = schalter[art];
    regler(art)?.addEventListener(
      "input",
      (e) => {
        const wert = Number((e.target as HTMLInputElement).value) / 100;
        if (wert > 0) setzen({ [art]: wert });
        if (wert > 0 !== s.an()) s.setzen(wert > 0);
      },
      { signal },
    );
    document.querySelector(KNOPF[art])?.addEventListener(
      "click",
      () => {
        if (!s.an() && stand[art] < 0.1) setzen({ [art]: VORGABE[art] });
        s.setzen(!s.an());
        zeigen();
      },
      { signal },
    );
  }
  folgen(zeigen, signal);
  return zeigen;
}
