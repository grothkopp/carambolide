// Every car on the lot had a first life: the paints are the fleets it could have come from.
export const LACKE = [
  { id: "hof", de: "Hofgrün", en: "Yard teal", farbe: "#18d8c6", sterne: 0, tricks: 0 },
  { id: "taxi", de: "Taxi-Elfenbein", en: "Taxi ivory", farbe: "#eadfae", sterne: 6, tricks: 0 },
  { id: "post", de: "Postgelb", en: "Mail yellow", farbe: "#f6c21c", sterne: 15, tricks: 0 },
  { id: "bauhof", de: "Bauhof-Orange", en: "Road crew orange", farbe: "#f07d2b", sterne: 27, tricks: 0 },
  { id: "wehr", de: "Feuerwehrrot", en: "Fire engine red", farbe: "#d93a2f", sterne: 42, tricks: 0 },
  { id: "rost", de: "Rostschutz", en: "Primer red", farbe: "#a8553c", sterne: 0, tricks: 2 },
  { id: "nacht", de: "Nachtschicht", en: "Night shift", farbe: "#59607c", sterne: 0, tricks: 6 },
] as const;
export type Lack = (typeof LACKE)[number];
const KEY = "restwert:lack";
// The comic shader reads this tuple every frame. A negative red keeps the model's own teal.
export const lackRGB = [-1, 0, 0];
const state: { id: Lack["id"] } = { id: "hof" };

export function lackOffen(lack: Lack, sterne: number, tricks: number) {
  return sterne >= lack.sterne && tricks >= lack.tricks;
}

function setze(lack: Lack) {
  state.id = lack.id;
  for (let i = 0; i < 3; i++) lackRGB[i] = parseInt(lack.farbe.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  if (lack.id === "hof") lackRGB[0] = -1;
}

function gespeichert() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function lackLaden() {
  const id = gespeichert();
  setze(LACKE.find((lack) => lack.id === id) ?? LACKE[0]);
}

export function lackWaehlen(id: string, sterne: number, tricks: number) {
  const lack = LACKE.find((l) => l.id === id);
  if (!lack || !lackOffen(lack, sterne, tricks)) return false;
  setze(lack);
  try {
    localStorage.setItem(KEY, lack.id);
  } catch {
    return true;
  }
  return true;
}

export const lackId = () => state.id;
lackLaden();
