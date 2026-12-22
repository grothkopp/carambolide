import type { Punkt } from "./bildraum";
import type { Kunst } from "./skatepark";

// One piece of a course's edge, as `kursrand` lays it and a shortcut (`durchstich`) cuts it.
export type Wand = {
  von: Punkt;
  bis: Punkt;
  bande: boolean;
  torfluegel?: true;
  starttor?: true;
  bruch?: 1 | 2;
  tor?: { ux: number; uy: number; weit: number };
  kunst?: Kunst;
  unsichtbar?: true;
};
