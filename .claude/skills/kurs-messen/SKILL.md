---
name: kurs-messen
description: Measures the combo points of a Carambolide course on its authored line and sets the course's star thresholds in bahnen.json. Use after changing a course's layout, route, par or the things on it, and for "Schwellen messen", "Punkte messen", "measure a course".
---

# Kurs messen

A course's stars are point thresholds: 500 for the pickup, then `sterne: [silver, gold]` in
`src/bahnen.json`. Both come from the combo points `C` its authored line earns, the
line `anlauf.spec.ts` plays in at most par flicks (`spieleAnfahrt` in `hofprobe.ts`, then the
course's `finishes`).

1. Build the working tree into your scratch folder:
   `bun run build -- --outDir <scratch>/dist`. Done when the command exits 0.
2. Play the authored lines and keep the report:
   `TEST_DIST=<scratch>/dist TEST_PORT=<free port> bun --bun playwright test src/anlauf.spec.ts -g "Abholung: <id>" --reporter=json --output <scratch>/results > <scratch>/mess.json`.
   Leave out `-g` to measure all twenty. Each test adds the annotation `kombo` with
   `"<id> <C>"`. Done when every course you measure has that annotation; a test that failed before
   it (the line missed a stop or went over par) is a broken line to fix first, not a measurement.
3. Set `sterne` for each measured course to silver = 500 + ⌊0.45·C / 50⌋·50 and
   gold = 500 + ⌊0.9·C / 50⌋·50. Where that gold is not above 500 + C − 100·par, the score of the
   same combos in twice the flicks, raise gold to the next multiple of 50 above it.
4. Build and run the same tests again. Done when they pass: the authored line earns the gold star,
   and the same combos in twice the flicks, each extra flick with a fresh bank, stay below gold.
