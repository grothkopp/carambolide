# Nachtrender

Die Werkstatt der zweiten Grafikstudie (`nachtrender.ts`): eine Bahn als 3D-Szene in Blender bauen und mit Cycles durch die Kamera des Spiels rendern. Gebraucht wird Blender 5.3 und der laufende Dev-Server des Spiels.

1. Bahndaten aus dem Spiel schreiben, einmal je Format, weil die Bahn auf dem aufrechten Handy (Feldhöhe 240 statt 180) anders liegt: `bun examples/restwert/werkstatt/nachtrender/export.mjs http://localhost:5173 hinterhof <ablage>/hinterhof-quer.json` und dasselbe mit `<ablage>/hinterhof-hoch.json hoch`. Darin stehen auch die Modelle im Hof, die Straße durch den Hof zur Parkbucht (`hofweg`), die Plätze der parkenden Autos und die Parkbucht. Häuserblöcke, die in das Haus einer Durchfahrt ragen, fehlen dort.
2. Jede Karte rendern, 4 px je Einheit und 160 Einheiten über das Rechteck des Spiels hinaus: `blender -b --factory-startup -P examples/restwert/werkstatt/nachtrender/szene.py -- <ablage>/hinterhof-quer.json <ablage>/karte-quer.png 4 96`. Ein fünftes Argument `x,y,w,h` rendert nur ein Fenster der Karte zum Ausprobieren. Neben der Karte entstehen `karte-quer-maske.png` (die Hofmodelle weiß auf schwarz), `karte-quer-vorn.png` (jedes Hofmodell noch einmal aus der fertigen Karte geschnitten, als Atlas) und `karte-quer-vorn.json` (wo jedes Stück liegt und wo es auf dem Boden steht, dazu die Plätze der Lichter).
3. Jede Karte in zwei Spalten und drei Zeilen schneiden (Schritt 2040 px breit, ein Drittel der Höhe hoch, jede Kachel 4 px größer als ihr Schritt, damit keine Naht bleibt) und als WebP nach `assets/studie/hinterhof-nacht-<quer|hoch>-<0..5>.webp` legen (`cwebp -q 90`). Die Kachelhöhe steht in `KARTEN` in `nachtrender.ts`. Den Atlas nach `hinterhof-nacht-<quer|hoch>-vorn.webp` (`cwebp -q 90 -alpha_q 100`), seine JSON-Datei nach `hinterhof-nacht-<quer|hoch>.json`, danach `bun run format`, das die JSON-Dateien umbricht.
4. Figuren rendern, alles was sich im Spiel bewegt: `blender -b --factory-startup -P examples/restwert/werkstatt/nachtrender/figuren.py -- examples/restwert/assets <ablage>`. Ein drittes Argument `wagen`, `teile` oder `roller` rendert nur das eine. Es entstehen je zweimal, `-dunkel` im Himmelslicht und `-hell` unter einer Laterne: `teile` (Stoßstange, Kleinteile und ihre Bruchstücke, Schrott, Taube, Abschleppwagen, Staub; Lage in `teile.json`) und `wagen-<0..6>` (der Wagen je Schadensstufe in 64 Richtungen zu 256 px, weiß lackiert), dazu `wagen-<0..6>-lack` (nur die Karosserie, als Maske für den Lack). Nach `assets/studie/` mit `cwebp -q 88 -alpha_q 100 -m 6`, die Lackmasken mit `cwebp -q 50 -alpha_q 60`, `teile.json` dazu, danach `bun run format`. `roller` rendert die E-Scooter der Stadtreihe als `roller.png` (vier Felder wie `ZELLE` in `reihenstift.ts`, 12 px je Einheit); auf 240 × 72 verkleinert (`magick roller.png -filter Lanczos -resize 240x72`) und mit `cwebp -q 92 -alpha_q 100 -m 6` nach `assets/studie/reihe-stadt.webp`.

Gemessen auf einem Apple M4 Pro: eine Karte (4080 × 4964 px, 96 Proben) in etwa zwei Minuten, alle Figurenblätter zusammen in etwa acht.

## Schichten für die Mischform

`mischkarte.ts` beleuchtet die Szene live und braucht sie deshalb unbeleuchtet, als Schichten. Mit `SCHICHTEN=1` schreibt `szene.py` statt des fertigen Bildes fünf Bilder mit der angegebenen Vorsilbe, hier mit 3 px je Einheit:

`SCHICHTEN=1 blender -b --factory-startup -P examples/restwert/werkstatt/nachtrender/szene.py -- <ablage>/hinterhof-quer.json <ablage>/misch-quer 3 16`

- `-farbe`, `-richtung`, `-leuchten`: Farbe, Oberflächenrichtung, eigenes Leuchten.
- `-stoff`: Rauheit (Rot), Höhe über dem Boden durch 24 m (Grün), Offenheit zum Himmel (Blau).
- `-grundriss`: die Höhen von genau oben, 2 px je Einheit, für die Schatten.

Als WebP nach `assets/studie/hinterhof-misch-<quer|hoch>-<art>.webp`: Farbe mit `cwebp -q 82`, Richtung mit `-q 72`, Stoff und Leuchten mit `-q 90`, Grundriss mit `-lossless`.
