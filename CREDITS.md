# Carambolide: licences and credits

Code, pictures and music are under different terms. "Restwert" was the working title of the game.

| What                                                                                                                                                         | Where                                                                                                          | Made by                                                                                                                                                       | Terms                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Source code: TypeScript, CSS, HTML, course data, tests                                                                                                       | `src/`, `index.html`                                                                                           | Stefan Grothkopp, with the coding agents Claude Code and Codex                                                                                                | [PolyForm Noncommercial 1.0.0](LICENSE.md)                    |
| Workshop tools: Blender scenes, render, paint and sprite pipeline, and the 3D models they build                                                              | `src/werkstatt/`, `src/assets/*.bin`                                                                           | as above                                                                                                                                                      | [PolyForm Noncommercial 1.0.0](LICENSE.md)                    |
| Pictures: painted course maps, sprite sheets, loading pictures, world maps, club map, border and credits pictures, cover, style references                   | `src/assets/*.webp`, `src/assets/*.png`, `src/assets/studie/`, `cover.webp`, `src/werkstatt/nachtrender/stil/` | Stefan Grothkopp: rendered in Blender from the game's own data and models, many of them painted or repainted with AI image models (see [Pictures](#pictures)) | All rights reserved                                           |
| Music: the 15 songs of the car radio                                                                                                                         | `src/assets/radio/*.mp3`                                                                                       | Stefan Grothkopp, made with Suno (see [Music](#music))                                                                                                        | All rights reserved                                           |
| Trailer: scenes recorded from the game and scenes made with AI models, with a song made for it                                                               | `trailer/carambolide.mp4`                                                                                      | Stefan Grothkopp, the film scenes with the AI video model MiniMax H3, the song with Suno                                                                      | All rights reserved                                           |
| Sound effects                                                                                                                                                | `src/assets/audio/*.wav`                                                                                       | Freesound authors (see [Sounds](#sounds))                                                                                                                     | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Title lettering font Bangers                                                                                                                                 | from the package `@fontsource/bangers` 5.3.0                                                                   | Bangers Project Authors                                                                                                                                       | [SIL Open Font License 1.1](https://openfontlicense.org/)     |
| The name Carambolide and its title lettering                                                                                                                 |                                                                                                                | Stefan Grothkopp                                                                                                                                              | Not licensed                                                  |
| Build, test and agent files taken from the kit this game was built on, the [Agentic Game Factory](https://github.com/hackersandwizards/agentic-game-factory) | the configuration files, `scripts/`, `tests/`, `.github/`, `.claude/`                                          | hackers&wizards                                                                                                                                               | [MIT](licenses/agentic-game-factory.txt)                      |

"All rights reserved" means: you may play the game, from the published page or from your own copy
of this repository, for yourself and not commercially. Using a picture or a song anywhere else, or
in anything you sell, needs Stefan Grothkopp's permission: ask through an issue in this repository.
The pictures and songs were made with AI tools. Whether copyright exists in such output is not
settled; where it does, it belongs to Stefan Grothkopp.

## Pictures

- The course maps (`src/assets/studie/<course>-nacht-<quer|hoch>-*.webp`) are Blender renders of each
  course, built from the game's own data by `src/werkstatt/nachtrender/` and painted over piece by piece
  with OpenAI's image model through the Codex CLI (`src/werkstatt/nachtrender/malen.py`). The style
  references for each world are in `src/werkstatt/nachtrender/stil/`, made the same way.
- The landscape maps of Ricochet Yard, Dust Bowl, Icebreaker and Palm Camp were repainted once more
  with Google's image model Nano Banana and then sharpened by `malen.py`.
- The car, its parts, props, animals and moving yard pieces (`src/assets/studie/` sheets,
  `src/assets/anfahrtsbild*.webp`, `src/assets/*-180.webp` and `-240.webp`) are Blender renders of the game's
  own models; a few sheets were repainted like the maps.
- Loading pictures, world maps, the club map, the border pictures between worlds and the credits
  pictures were made with OpenAI's image model through the Codex CLI. The brief for the border
  pictures is in `src/werkstatt/weltwechsel-bildauftrag.md`.

## Music

The car radio's songs (`src/assets/radio/*.mp3`, the title is the file name) were made by Stefan
Grothkopp with Suno from lyrics written for the game, on a paid Suno plan and downloaded through
Suno. Suno's terms (effective 3 September 2026) assign the ownership of songs made on a paid plan
to the user and allow their commercial use; they make no promise that copyright exists in them.

## Sounds

The mono clips come from the public HQ previews of these Freesound recordings, each released by its
author under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The game ships them as
PCM WAV at 32 kHz.

| File                                                                                                                                        | Recording and author                                                                                                              | Clip and processing                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [kies.wav](src/assets/audio/kies.wav)                                                                                                       | [Car Tires Start and Stop on Gravel Shoulder.wav](https://freesound.org/people/UnplugTheFridge/sounds/529225/) by UnplugTheFridge | Tyres on gravel from 4.90 to 5.33 s. A high-pass filter softens the low road noise under the crunch. |
| [bande.wav](src/assets/audio/bande.wav)                                                                                                     | [Dropping sheet metal](https://freesound.org/people/SamsterBirdies/sounds/587442/) by SamsterBirdies                              | The first 0.62 s of the first sheet-metal hit, with a short fade-out.                                |
| [blech.wav](src/assets/audio/blech.wav)                                                                                                     | [Light Metal Trash Impacts](https://freesound.org/people/loganzsound/sounds/850720/) by loganzsound                               | One throw from 6.00 to 6.83 s. Compression lifts the rattle of the single pieces.                    |
| [motor.wav](src/assets/audio/motor.wav)                                                                                                     | [v8 engine rev.wav](https://freesound.org/people/overmedium/sounds/651534/) by overmedium                                         | Idle from 5.70 to 8.40 s. The last 0.30 s are crossfaded into the start: a 2.40 s loop.              |
| [aufdrehen.wav](src/assets/audio/aufdrehen.wav)                                                                                             | [v8 engine rev.wav](https://freesound.org/people/overmedium/sounds/651534/) by overmedium                                         | The double rev from 2.10 to 4.60 s, the last 0.6 s faded out.                                        |
| [klonk.wav](src/assets/audio/klonk.wav)                                                                                                     | [Clank Car Crash Collision](https://freesound.org/people/qubodup/sounds/151624/) by qubodup                                       | Whole, normalised to peak level.                                                                     |
| [rumms.wav](src/assets/audio/rumms.wav)                                                                                                     | [Fast Collision](https://freesound.org/people/qubodup/sounds/332056/) by qubodup                                                  | Whole, normalised to peak level.                                                                     |
| [schrott1.wav](src/assets/audio/schrott1.wav), [schrott2.wav](src/assets/audio/schrott2.wav), [schrott3.wav](src/assets/audio/schrott3.wav) | [Scrap metal dropping / crashing](https://freesound.org/people/SamsterBirdies/sounds/587443/) by SamsterBirdies                   | Three throws from 2.42, 7.92 and 10.77 s, 1.13 s each with a 0.35 s fade-out.                        |
| [crash.wav](src/assets/audio/crash.wav)                                                                                                     | [Car Crash](https://freesound.org/people/squareal/sounds/237375/) by squareal                                                     | The impact from 0.36 to 1.50 s, the last 0.4 s faded out.                                            |
| [stoss.wav](src/assets/audio/stoss.wav)                                                                                                     | [Collision](https://freesound.org/people/qubodup/sounds/332058/) by qubodup                                                       | Whole, normalised to peak level.                                                                     |
| [glas.wav](src/assets/audio/glas.wav)                                                                                                       | [Car Crash (with Glass)](https://freesound.org/people/magnuswaker/sounds/592388/) by magnuswaker                                  | The first 1.70 s, the last 0.5 s faded out.                                                          |

## Font

The title lettering uses [Bangers](https://github.com/googlefonts/bangers) Regular by the Bangers
Project Authors (Copyright 2010) under the [SIL Open Font License 1.1](https://openfontlicense.org/).
The file comes from the package `@fontsource/bangers` 5.3.0 and ships with the game; the build puts
the licence text in its `licenses.md`.
