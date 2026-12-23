# Carambolide

![Carambolide: the battered station wagon on a junkyard course](cover.webp)

Junkyard minigolf in the browser. Pull back from a battered station wagon, let go, and flick it off
steel banks, through scrap and over ramps until it stops in the yellow parking bay, where the tow
truck picks it up. Twenty courses in four worlds: desert, jungle, pack ice and a city at night.

**[Play in the browser](https://grothkopp.github.io/carambolide/)** on a phone or a computer, no
install. The game speaks English and German. **[Watch the trailer](https://grothkopp.github.io/carambolide/trailer/)**
(54 seconds, with sound).

## Contents

- [How to play](#how-to-play)
- [Run it yourself](#run-it-yourself)
- [What is in this repository](#what-is-in-this-repository)
- [How it was made](#how-it-was-made)
- [Licences](#licences)

## How to play

- **Flick:** press on or near the car, pull back and let go. The farther you pull, the harder the
  flick. Drag anywhere else to look around; pinch or scroll the wheel to zoom.
- **Park:** stop in the yellow bay marked P and the tow truck takes the car away. That ends the
  course, however many flicks it took.
- **Score:** banks, wrecked things, jumps and released machines add up to a combo per flick.
  Parking, few flicks and big combos earn up to three stars per course.
- **KAPUTT:** plough through six breakable things in one flick and the flick is free.
- **Carambolage:** three steel banks in one flick earn the course's ◆ badge and unlock paints in the
  paint shop.

| World    | Courses                                                               |
| -------- | --------------------------------------------------------------------- |
| Desert   | Practice Yard, Ricochet Yard, Loading Bay, Dust Bowl, Tipper Works    |
| Jungle   | Palm Camp, Cable Ferry, Root Arch, Logjam, Canopy Winch               |
| Pack ice | Plow Yard, Tugboat Quay, Ice Floe Express, Pressure Ridge, Icebreaker |
| City     | Backlot, Delivery Slot, Wanted, Flatcar Crossing, Under the El        |

A course unlocks when the one before it has at least one star. Best results stay in your browser.

## Run it yourself

You need [Git](https://git-scm.com), [Bun](https://bun.sh) 1.4.5 or newer and
[Node.js](https://nodejs.org) 22 (22.22.2 or newer), 24 (24.15.0 or newer) or 26.

```sh
git clone --depth 1 https://github.com/grothkopp/carambolide.git
cd carambolide
bun install
bun run dev
```

Then open `http://localhost:5173/`. `--depth 1` fetches today's files only; without it you also get
every earlier version of the painted maps, about 500 MB in all.

- `bun run build` writes the playable site to `dist/`, about 300 MB, mostly painted maps. A player
  downloads only the maps of the world they play.
- `bun run check` runs formatting, lint, type checks, unit tests, the build and the browser tests.

`.github/workflows/pages.yml` publishes `dist/` to GitHub Pages on every push to `main`. Turn it on
once: Settings, Pages, Source "GitHub Actions".

## What is in this repository

| Path                       | What                                                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `index.html`               | The game's page                                                                                             |
| `trailer/`                 | The trailer and its page                                                                                    |
| `src/`                     | The game: TypeScript on Phaser 4, course data (`bahnen.json`, `welten.json` and others)                     |
| `src/*.spec.ts`            | Browser tests (Playwright) for the game's rules, beside the Vitest unit tests (`*.test.ts`)                 |
| `src/assets/`              | Painted maps and sprite sheets (`studie/`), music (`radio/`), sound effects (`audio/`), 3D models (`*.bin`) |
| `src/werkstatt/`           | The workshop: Python and Blender scripts that build the models, render the courses and paint the maps       |
| `tests/`, `scripts/`       | The start test, the tests' browser and preview server                                                       |
| [`GAME.md`](GAME.md)       | The game plan with every quest it was built in (German)                                                     |
| [`CLAUDE.md`](CLAUDE.md)   | Design decisions, written for the coding agent and for anyone reading the code                              |
| [`CREDITS.md`](CREDITS.md) | Who made what, and under which terms                                                                        |
| `.claude/`                 | Rules and a skill for the coding agents                                                                     |

The names in the code and some working notes are in German. "Restwert" was the game's working title.

## How it was made

Stefan Grothkopp built Carambolide in December 2026 for the holiday game competition of
[hackers&wizards](https://hackersandwizards.dev), on their kit
[Agentic Game Factory](https://github.com/hackersandwizards/agentic-game-factory). The code was
written with the coding agents Claude Code and Codex, one small playable quest at a time, checked by
tests and by fresh agents that played the game blind and rated it. The courses are rendered in
Blender from the game's own data and painted over with AI image models. The car radio's songs were
made with Suno, the sound effects come from Freesound.

The history shows how the game grew. It was moved here from a copy of the kit, where the game lived
in `examples/restwert/`; the commits keep their dates and messages, and commits that touched only
the kit were left out. Older commits therefore hold the game without the files to build it.

## Licences

| What                                                            | Terms                                                                                         |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The game's code                                                 | [PolyForm Noncommercial 1.0.0](LICENSE.md): use it, change it, share it, but not commercially |
| The game's pictures and music                                   | All rights reserved; play the game, but ask before using them elsewhere                       |
| Sound effects                                                   | CC0 1.0, from Freesound                                                                       |
| Build, test and agent files taken from the Agentic Game Factory | [MIT](licenses/agentic-game-factory.txt), by hackers&wizards                                  |

[CREDITS.md](CREDITS.md) lists every part with its source.
