# Nachtrender

Die Werkstatt der zweiten Grafikstudie (`nachtrender.ts`): eine Bahn als 3D-Szene in Blender bauen und mit Cycles durch die Kamera des Spiels rendern. Gebraucht wird Blender 5.3 und der laufende Dev-Server des Spiels.

1. Bahndaten aus dem Spiel schreiben, einmal je Format, weil die Bahn auf dem aufrechten Handy (Feldhöhe 240 statt 180) anders liegt: `bun examples/restwert/werkstatt/nachtrender/export.mjs http://localhost:5173 hinterhof <ablage>/hinterhof-quer.json` und dasselbe mit `<ablage>/hinterhof-hoch.json hoch`.
2. Jede Karte rendern, 4 px je Einheit und 160 Einheiten über das Rechteck des Spiels hinaus: `blender -b --factory-startup -P examples/restwert/werkstatt/nachtrender/szene.py -- <ablage>/hinterhof-quer.json <ablage>/karte-quer.png 4 96`. Ein fünftes Argument `x,y,w,h` rendert nur ein Fenster der Karte zum Ausprobieren.
3. Jede Karte in zwei Spalten und drei Zeilen schneiden (Schritt 2040 px breit, ein Drittel der Höhe hoch, jede Kachel 4 px größer als ihr Schritt, damit keine Naht bleibt) und als WebP nach `assets/studie/hinterhof-nacht-<quer|hoch>-<0..5>.webp` legen (`cwebp -q 90`). Die Kachelhöhe steht in `KARTEN` in `nachtrender.ts`.
4. Wagen rendern, 64 Richtungen zu je 256 px: `blender -b --factory-startup -P examples/restwert/werkstatt/nachtrender/wagen.py -- examples/restwert/assets/bergehof.bin <ablage>/wagen.png 256 64`, dann `cwebp -q 92 -alpha_q 100` nach `assets/studie/wagen-nacht.webp`.

Gemessen auf einem Apple M4 Pro: eine Karte (4080 × 4964 px, 96 Proben) in ein bis zwei Minuten, das Wagenblatt in etwa zwei.
