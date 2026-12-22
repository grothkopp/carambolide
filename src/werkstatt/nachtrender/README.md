# Nachtrender

Die Werkstatt der zweiten Grafikstudie (`nachtrender.ts`): eine Bahn als 3D-Szene in Blender bauen und mit Cycles durch die Kamera des Spiels rendern. Gebraucht wird Blender 5.3 und der laufende Dev-Server des Spiels.

Eine Bahn rendert ein Befehl, beide Formate, und legt ihre Bilder ins Spiel: `bun src/werkstatt/nachtrender/bahn.mjs http://localhost:5173 <bahn> <ablage>` (ein viertes Argument `quer` oder `hoch` nur für eines). Das Spiel zeigt das Bild ab dann auf dieser Bahn. Die Schritte, die der Befehl nacheinander macht:

1. Bahndaten aus dem Spiel schreiben, einmal je Format, weil die Bahn auf dem aufrechten Handy (Feldhöhe 240 statt 180) anders liegt: `bun src/werkstatt/nachtrender/export.mjs http://localhost:5173 hinterhof <ablage>/hinterhof-quer.json` und dasselbe mit `<ablage>/hinterhof-hoch.json hoch`. Darin stehen auch die Modelle im Hof, die Straße durch den Hof zur Parkbucht (`hofweg`), die Plätze der parkenden Autos und die Parkbucht. Häuserblöcke, die in das Haus einer Durchfahrt ragen, fehlen dort.
2. Jede Karte rendern, 4 px je Einheit und 160 Einheiten über das Rechteck des Spiels hinaus: `blender -b --factory-startup -P src/werkstatt/nachtrender/szene.py -- <ablage>/hinterhof-quer.json <ablage>/karte-quer.png 4 96`. Ein fünftes Argument `x,y,w,h` rendert nur ein Fenster der Karte zum Ausprobieren. Neben der Karte entstehen `karte-quer-maske.png` (die Hofmodelle weiß auf schwarz), `karte-quer-vorn.png` (jedes Hofmodell noch einmal aus der fertigen Karte geschnitten, als Atlas) und `karte-quer-vorn.json` (wo jedes Stück liegt und wo es auf dem Boden steht, dazu die Plätze der Lichter).
3. Jede Karte in so viele Spalten und Zeilen schneiden, dass ein Schritt höchstens 2040 px misst (jede Kachel 4 px größer als ihr Schritt, damit keine Naht bleibt) und als WebP nach `assets/studie/hinterhof-nacht-<quer|hoch>-<n>.webp` legen (`cwebp -q 90`). Wie die Karte geschnitten ist, steht in ihrer JSON-Datei (`karte`). Den Atlas nach `hinterhof-nacht-<quer|hoch>-vorn.webp` (`cwebp -q 90 -alpha_q 100`), seine JSON-Datei nach `hinterhof-nacht-<quer|hoch>.json`, danach `bun run format`, das die JSON-Dateien umbricht.
4. Figuren rendern, alles was sich im Spiel bewegt: `blender -b --factory-startup -P src/werkstatt/nachtrender/figuren.py -- src/assets <ablage>`. Ein drittes Argument `wagen`, `teile`, `roller` oder `stadt` rendert nur das eine; `stadt` sind die Lieferwagen, Güter- und Flachwagen und die Brücke der Baugrube (`stadt-dunkel`, `stadt-hell`, Lage in `stadt.json`, eingebaut wie `teile`). `eis` sind Scholle und Eisbrecher-Bug der Eishöfe. Ein viertes Argument `tag` rendert die Blätter für den bedeckten Tag der Eiswelt, je eines statt dunkel und hell (`<name>-tag`); das dritte Argument darf dabei leer sein (`"" tag`). Es entstehen je zweimal, `-dunkel` im Himmelslicht und `-hell` unter einer Laterne: `teile` (Stoßstange, Kleinteile und ihre Bruchstücke, Schrott, Taube, Abschleppwagen, Staub; Lage in `teile.json`) und `wagen-<0..6>` (der Wagen je Schadensstufe in 64 Richtungen zu 256 px, weiß lackiert), dazu `wagen-<0..6>-lack` (nur die Karosserie, als Maske für den Lack). Nach `assets/studie/` mit `cwebp -q 88 -alpha_q 100 -m 6`, die Lackmasken mit `cwebp -q 50 -alpha_q 60`, `teile.json` dazu, danach `bun run format`. `roller` rendert die E-Scooter der Stadtreihe als `roller.png` (vier Felder wie `ZELLE` in `reihenstift.ts`, 12 px je Einheit); auf 240 × 72 verkleinert (`magick roller.png -filter Lanczos -resize 240x72`) und mit `cwebp -q 92 -alpha_q 100 -m 6` nach `assets/studie/reihe-stadt.webp`.

## Gemalte Karten der Eiswelt

Die Karten der Eiswelt sind übermalt (Stefan, 6. Dezember 2026, Stil „C1 Wintersonne“, Vorlage `stil/eis-c1-wintersonne.png`): Blender rendert die Karte als Layout, das Bildmodell von Codex malt sie stückweise fotografisch. Die Windsäcke stehen dabei ohne Tuch in der Karte, der Fluss ohne Treibeis: beides bewegt das Spiel (`windsack.ts`, `treibeis.ts`). Gebraucht werden zusätzlich python3 mit numpy und Pillow und die angemeldete `codex`-CLI. Je Bahn und Format:

1. Bahndaten wie oben schreiben (`export.mjs`).
2. Layout rendern, 4 px je Einheit mit tiefer Sonne: `STIL=b blender -b --factory-startup -P src/werkstatt/nachtrender/szene.py -- <ablage>/<bahn>-<format>.json <ablage>/<bahn>-<format>.png 4 96`.
3. `python3 src/werkstatt/nachtrender/malen.py schneiden <ablage> <bahn>-<format>`, dann `malen <ablage> <bahn>-<format> 6` (sechs Stücke zugleich, ein Stück etwa eine Minute; die Stilvorlage liegt als `<ablage>/stil.png`), `fuegen` und `legen`. `fuegen` nennt Stücke, die fehlen; ein zweites `malen` holt sie nach. `legen` schreibt Kacheln, Atlas und Notiz nach `assets/studie/`; in der Notiz stehen die Dichte der Karte (`karte.dichte`), die Füße der Windsäcke (`wind`) und was den Fluss außer seinen Brücken überdacht (`dach`).

Zur Eiswelt gehören außerdem diese Blätter aus `figuren.py`, alle mit `tag`: `wind` (das Tuch der Windsäcke in 24 Bildern, `wind-tag`, `wind.json`), `schneemann` (die Reihe zum Umfahren, `schneemann-tag.png`, mit `cwebp -q 92 -alpha_q 100 -m 6` nach `assets/studie/reihe-eis.webp`) und `schnee` (`huegel-tag`: vier Schneehügel, aus denen `dickicht.ts` die Schneewehe häuft; `kleintiere-tag`: Hase und Möwe am Straßenrand in den Feldern von `kleintierbild.ts`). `eis` enthält auch den Hasen der Höfe in acht Richtungen. `blech` sind das Schlepptor (ein Flügel, ein Pfosten) und was der Wagen verliert (Radkappe, Tür, Auspuff, Heckklappe in je 16 Richtungen), hier gebaut; Tür und Heckklappe sind weiß lackiert, und die Felder `<name>-lack` desselben Blatts zeigen nur ihre Karosserie als Maske für den Lack (`blech-tag`, `blech.json`, mit `cwebp -q 88 -alpha_q 100 -m 6`). Scholle und Eisbrecher-Bug in diesem Blatt sind wie die Karten übermalt, weil flaches Eis und flacher Stahl auf der gemalten Karte fremd wirkten: `python3 src/werkstatt/nachtrender/malen.py blatt <ablage> eis` liest `eis-tag.png` und `eis.json`, lässt die Scholle und die 16 Richtungen des Bugs (je acht in einem Bild, damit es ein Schiff bleibt) malen und schreibt `eis-tag-gemalt.png`; Umriss, Schatten und Alpha bleiben die des Renders. Dieses Bild geht mit `cwebp -q 88 -alpha_q 100 -m 6` nach `assets/studie/eis-tag.webp`.

## Gemalte Karten der Wüste

Die Karten der Wüste sind gemalt wie die der Eiswelt, im Licht „L2 Nachmittag“ (Stefan, 7. Dezember 2026: warme Sonne etwa 40 Grad hoch von links oben; Vorlage `stil/wueste-l2-nachmittag.jpg`, als `<ablage>/stil.png`). `szene.py` baut dafür die Wüste: Sand als Höhenfeld, im Hof flach; die Straße so breit und so geführt wie im Spiel (`hofweg` aus `export.mjs`), auf unbefestigten Bahnen als Piste; was `wuestenWelt` um den Hof malt (`wuestenland`: Tafelberge, Kakteen, Agaven, Bunker, Tafeln, Wrackreihe); und das Bodenmodell des Hofs ohne seinen Sandgrund, sein Asphalt im Material der Straße, seine Piste als Piste, der Rand unter der Hofstraße als Kies. Je Bahn und Format:

1. Bahndaten wie oben schreiben (`export.mjs`).
2. Layout rendern: `LICHT=nachmittag blender -b --factory-startup -P src/werkstatt/nachtrender/szene.py -- <ablage>/<bahn>-<format>.json <ablage>/<bahn>-<format>.png 4 96`. Die Notiz neben dem Layout nennt das Licht (`licht: nachmittag`).
3. `malen.py schneiden`, `malen`, `fuegen` und `legen` wie bei der Eiswelt. Am Licht der Notiz wählt `malen.py` den Auftrag, den Sandton, auf den es die Stücke angleicht, und woran es freien Boden erkennt (`WELTEN`).

Die Blätter der Wüste aus `figuren.py`, alle mit viertem Argument `nachmittag` (`<name>-nachmittag`, eingebaut wie die Tagesblätter der Eiswelt): `wagen`, `teile`, `blech`, `wind` und `wueste`. `wueste` ist, was sich in den Höfen bewegt, aus den Modellen des Spiels (Lage in `wueste.json`): der Bus, der das Deck des Verladeplatzes hält, in 8 Bildern über den Bogen, den er rutscht (`bogen`; er fehlt deshalb in dieser Karte), das Deck in 6 Bildern nach seiner Neigung (`kipp`; `spielmesh.py` trennt es als `groundDock<h>-deck` vom Bodenmodell), die Mulde des Kippers in 6 Bildern nach ihrer Neigung, der Schotter des Kippwerks und der Keil in 16 Richtungen.

Zum Ausprobieren: `LICHT=mittag|abend|morgen|daemmerung|regen` wählt ein anderes Licht, `NASS=1` den Sand nach dem Regen, `VORSCHAU=x,y,richtung` stellt den Wagen zur Ansicht hinein, ein fünftes Argument `x,y,w,h` rendert nur einen Ausschnitt.

Gemessen am 6. Dezember 2026: ein Layout in etwa drei Minuten, eine Karte aus 24 bis 32 Stücken in fünf bis sieben Minuten Malzeit.

Gemessen am 7. Dezember 2026 für die Wüste, auf einem Apple M4 Pro neben anderer Last: ein Layout (etwa 5600 × 3900 px) in zwei bis drei Minuten, eine Karte aus 24 bis 30 Stücken mit acht Stücken zugleich in vier bis sechs Minuten Malzeit, die Blätter `wueste`, `blech`, `wind` und `teile` in je unter einer Minute, die sieben Wagenblätter zusammen in viereinhalb.

Gemessen auf einem Apple M4 Pro: eine Karte (4080 × 4964 px, 96 Proben) in etwa zwei Minuten, alle Figurenblätter zusammen in etwa acht.

## Gemalte Karten der Stadt

Die Karten der Stadt sind gemalt wie die von Eis und Wüste, in der Stimmung „N8 Regennacht, Natrium“ (Stefan, 7. Dezember 2026: tiefes Bernstein-Orange der Laternen mit langen Spiegelungen auf nassem Asphalt, die Nacht daneben kalt blaugrün, Regen nur am Boden; Vorlage `stil/stadt-n8-regennacht-natrium.jpg`, als `<ablage>/stil.png`). Das Layout ist der Nachtrender, den `bahn.mjs` ins Spiel legt; `malen.py legen` überschreibt danach dessen Kacheln und Atlas. Je Bahn und Format:

1. Karte rendern wie oben (`bahn.mjs` oder `export.mjs` und `szene.py`). Die Notiz neben dem Layout nennt kein Licht oder `nacht`.
2. `malen.py schneiden`, `malen`, `fuegen` und `legen` wie bei der Eiswelt. In der Nacht bekommt das Bildmodell zu jedem Stück eine aufgehellte Kopie (`hell.png`), nur damit es sieht, was im Dunkeln steht. Einen einheitlich hellen Boden wie Schnee oder Sand gibt es nachts nicht: `fuegen` gleicht die Stücke stattdessen an eine Regel an, die es aus allen Stücken der Karte schätzt, wie hell und wie warm das Gemalte bei gegebener Helligkeit und Wärme des Layouts ist (`nachtmass`), und zieht jedes Stück weich auf diesen Wert (Faktor 0,6 bis 1,6).

Zur gemalten Stadt gehören zwei Blätter aus `figuren.py`, beide ohne viertes Argument: `stadttiere` (`kleintiere-nacht.png`: Taube, Taube im Flug, Fledermaus und Zeitung in den Feldern von `kleintierbild.ts`, mit `cwebp -q 88 -alpha_q 100 -m 6` nach `assets/studie/kleintiere-nacht.webp`) und `blech`, das nachts neben `blech-dunkel` und `blech-hell` deren Mittel `blech-nacht.png` schreibt (Schlepptor und abgefallene Teile, nach `assets/studie/blech-nacht.webp`).

Gemessen am 7. Dezember 2026 auf einem Apple M4 Pro neben anderer Last: eine Karte aus 21 bis 35 Stücken mit acht Stücken zugleich in viereinhalb bis sieben Minuten Malzeit samt Fügen, das Blatt `blech` in einer halben Minute. Eine gemalte Stadtkarte wiegt je Format 2,0 bis 2,6 MB (WebP, Qualität 82).

### Leben auf der gemalten Stadtkarte

Die gemalte Karte ist ein Standbild. Zwei Dinge darauf wechseln im Spiel (`stadtleben.ts`; Stefan, 7. Dezember 2026: Licht hinter einzelnen Fenstern aus und an, eine Laterne flackert, indem man sie einmal an und einmal aus rendert), beide als Bildteile über der Karte, damit sie gemalt aussehen wie die Karte. `leben.py` schneidet sie und trägt sie als `leben` in die Notiz der Karte ein. Je Bahn und Format, nach `malen.py legen`:

1. Fenster: `python3 leben.py fenster <layout>.json <ablage>/gemalt.png ../../assets/studie/<bahn>-nacht-<format>`. Wo die Fenster liegen, rechnet das Skript aus den Daten des Layouts (`haus` in `szene.py`, dessen Zufallsfolge es wiederholt). Jedes Fenster, das die Karte hell malt, bekommt ein Bild von sich im Dunkeln: das nächste dunkle Fenster desselben Hauses aus der gemalten Karte. Ergebnis: `-leben.webp`, ein Raster aus Feldern von 18 × 25 px.
2. Laterne wählen: `python3 leben.py wahl <layout>.json` nennt die Straßenlaterne, deren Licht am wenigsten auf die Fahrbahn fällt (Stefan: eine, die nicht zu viel von der Fahrbahn beleuchtet; gemessen als Anteil Straße in einem Kreis von 70 Einheiten um sie), unter mehreren gleichen die nächste zur Mitte der Bahn, und das Fenster von 220 × 220 Einheiten um sie.
3. Dieses Fenster ohne die Laterne rendern: `LAMPE_AUS=<nr>` vor dem Aufruf von `szene.py`, das Fenster als fünftes Argument (`<x,y,w,h>`). Etwa eine halbe Minute.
4. `python3 leben.py lampe <layout>.json <layout>.png <aus>.png <ablage>/gemalt.png ../../assets/studie/<bahn>-nacht-<format> <nr> <x,y,w,h>`. Das Verhältnis der beiden Renders, Pixel für Pixel, nimmt das Licht der Laterne aus der gemalten Karte; das Bild deckt, wo mehr als 4 Prozent des Lichts von ihr kommen. Ergebnis: `-lampe.webp`.
5. `bunx prettier --write` auf die Notiz.

Gemessen am 7. Dezember 2026: je Karte 261 bis 366 helle Fenster, `-leben.webp` 14 bis 22 kB, `-lampe.webp` 120 bis 164 kB, alle zwanzig Dateien zusammen 1,6 MB.

### Böen auf der gemalten Wüstenkarte

In der Wüste weht alle paar Sekunden eine Bö Sandfahnen nach Osten, neben der Fahrbahn (`sandwind.ts`; Stefan, 7. Dezember 2026: ein Windstoß, der Sand verschiebt, außerhalb der Fahrbahn). Zwei Dinge kommen aus `leben.py`:

1. Das Blatt der Fahnen, einmal für alle Karten: `python3 leben.py schleier ../../assets/studie/sandwind` zeichnet sechs Bündel dünner heller Linien aus Rauschen, je 320 × 96 px (39 kB).
2. Je Bahn und Format, wo Fahnen starten dürfen: `python3 leben.py sand <layout>.png ../../assets/studie/<bahn>-nacht-<format>`. Das Skript sucht im Layout Streifen von 110 × 16 Einheiten, die ganz offener sonniger Sand sind (der Bodentest von `malen.py`, die Schattenseiten der Rippeln zählen mit), also frei von Straße, Hof, Fels, Pflanzen und deren Schatten, und trägt ihr westliches Ende als `sand` in die Notiz ein. Danach `bunx prettier --write` auf die Notiz.

Gemessen am 7. Dezember 2026: 415 bis 617 Streifen je Karte.

## Gemalte Karten des Dschungels

Die Karten des Dschungels sind gemalt wie die der Wüste, im Look „E2“ (Stefan, 7. Dezember 2026: Mittag, kräftige Farben, der Boden blühend und wild bewachsen; Vorlage `stil/dschungel-e2-mittag-bluehwild.jpg`, als `STIL_BILD`). `export.mjs` schreibt dafür die Bäume des Spiels mit (`baeume`, aus `dschungelWelt`), und `szene.py` baut die Welt: den Waldboden als Höhenfeld, im Hof flach und zum Wasser abfallend; den Erdweg mit zwei Fahrrinnen, geführt wie die Straße der Wüste; den Fluss, der in einem Hof mit Fähre oder Winde über der Hofstraße liegt; die Bäume an den Stellen des Spiels und, wo das Bild über das Rechteck des Spiels hinausreicht, Wald bis zum Rand, frei von Weg und Wasser; Palmen, Stümpfe, Stammstapel, Schuppen, Wurzelbogen und Winde aus den Modellen des Spiels; die Banden als liegende Stämme, Bambusreihen, Steinmauern und Bohlenzäune; über einer Abkürzung die Baumgruppe, die `baumgruppe` in `abkuerzung.ts` zeichnet. Je Bahn und Format:

1. Bahndaten wie oben schreiben (`export.mjs`).
2. Layout rendern: `LICHT=mittag blender -b --factory-startup -P src/werkstatt/nachtrender/szene.py -- <ablage>/<bahn>-<format>.json <ablage>/<bahn>-<format>.png 4 96`. Die Notiz nennt als Licht `dschungel`.
3. `malen.py schneiden`, `malen`, `fuegen` und `legen` wie bei der Wüste. Am Licht `dschungel` wählt `malen.py` den Auftrag und gleicht die Stücke am sonnigen Waldboden an (`WELTEN`).

Die Blätter des Dschungels aus `figuren.py`, alle mit viertem Argument `dschungel` (`<name>-dschungel`): `""` (Teile und Wagen), `blech`, `dschungel` (Fährdeck, Sperrstamm in 12 Bildern über seinen Bogen, Hängebrücke in 8 Bildern über ihre Neigung, Lage in `dschungel.json`) und `busch` (vier Büsche, aus denen `dickicht.ts` das Dickicht häuft). Die Büsche malt `python3 malen.py busch <ablage> dschungel` über (`busch-dschungel-gemalt.png`, mit `cwebp -q 90 -alpha_q 100 -m 6` nach `assets/studie/busch-dschungel.webp`); die übrigen Blätter wie die der Wüste.

Zum Ausprobieren gilt, was bei der Wüste steht: `LICHT` wählt ein anderes Licht, `NASS=1` setzt Pfützen auf den Weg, ein fünftes Argument rendert nur einen Ausschnitt. Die Ausschnitte der Studie: `-60,-90,384,256` (Palmenlager, Parkfeld) und `-440,110,384,256` (Kehre).

Gemessen am 7. Dezember 2026 auf einem Apple M4 Pro neben anderer Last: ein Ausschnitt in etwa 30 Sekunden, eine ganze Karte (5644 × 4208 px) in drei Minuten, ihre 24 Stücke mit acht zugleich in knapp fünf Minuten Malzeit. Eine Karte wiegt je Format 8 bis 12 MB (WebP, Qualität 82), der lange Wurzelbogen 19 bis 20 MB, gut doppelt so viel wie eine der Wüste: der Wald ist feiner. Die Blätter `dschungel`, `blech` und `busch` je unter einer Minute, Teile und Wagen zusammen in sechs.
