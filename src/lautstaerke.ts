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

// The two sliders in the game menu, `#lautstaerke-effekte` and `#lautstaerke-musik`, in percent.
export function reglerBinden(signal: AbortSignal) {
  for (const art of ["effekte", "musik"] as const) {
    const regler = document.querySelector<HTMLInputElement>(`#lautstaerke-${art}`);
    if (!regler) continue;
    regler.addEventListener("input", () => setzen({ [art]: Number(regler.value) / 100 }), { signal });
    folgen((neu) => (regler.value = String(Math.round(neu[art] * 100))), signal);
  }
}
