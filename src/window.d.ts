import type Phaser from "phaser";

// The running game, set by main.ts; the tests read its state from here.
declare global {
  interface Window {
    game: Phaser.Game;
  }
}
