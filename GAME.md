# Restwert

Schnippe deinen Schrottwagen durch einen Wüstenhof, spiele über die Leitplanke und bringe ihn mit möglichst wenigen Zügen im gelb markierten Abholfeld zum Stehen.

Stefan baut allein und arbeitet täglich mit Coding-Agenten. Gespielt wird im Browser mit einem Finger oder mit der Maus. Der Rhythmus ist etwa jeder zweite bis dritte Abend. Die erste Bahn passt auf einen Bildschirm. Jede Quest endet mit etwas Spielbarem.

## Vier Welten im Kaputt Country Club

Der Club bekommt vier eigene Weltkarten mit jeweils fünf Bahnen. Die zwanzig Haltepunkte, Bahnnamen und Routenideen stehen im [Weltatlas](welten.json). Auf der Bahntafel öffnet **Welten** die Karten. Sechs Bahnen sind spielbar. Die Wüste hat drei Höfe, Dschungel, Eis und Stadt jeweils eine Einstiegsbahn. Die übrigen vierzehn Halte zeigen ihren Entwurf.

| Welt                           | Kleine Reaktion                                                                                 | Großer Eingriff und Ausweichroute                                                                                                                                          |
| ------------------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wüste · Bergehof               | Eine Eidechse flüchtet unter eine Radkappe. Gestrüpp zerfällt beim Überrollen.                  | Ein Treffer am Bus löst die Verladerampe. Der südliche Fahrweg bleibt offen. Beim Kippwerk füllt eine Ladung Kies die Senke.                                               |
| Dschungel · Seilfähre am Kapok | Frösche springen von nassen Bohlen, ein Eisvogel schießt vor dem Wagen über das Wasser.         | Eine Seilfähre verbindet zwei Ufer. Später senkt die Holzseilbahn eine Hängebrücke. Der Uferpfad kostet einen zusätzlichen Zug.                                            |
| Eis · Packeiskai               | Der Schneehase wechselt hinter den Poller und hinterlässt eine doppelte Fährte im Pulverschnee. | Eine Scholle pendelt am Ladekran. Am Eisbrecher gibt eine gelöste Trosse die Bucht frei. Der feste Kai führt außen herum.                                                  |
| Stadt · Letzte Güterschicht    | Tauben steigen vom Bahnsteigdach auf, Kronkorken rollen am Bordstein.                           | Lieferverkehr gibt Lücken am Zebrastreifen frei. Beim Güterzug zeigen Stirnrungen die Höhe der Wagen an. Ein Flachwagen erlaubt den Sprung. Der Depotweg bleibt befahrbar. |

Die Tiere reagieren auf Annäherung und verschwinden vom Fahrweg. Bei einer Kettenreaktion bewegen sich zuerst der getroffene Gegenstand und dann das große Bauteil. Der neue Fahrweg bleibt bis zum Neustart offen.

## Ziel der nächsten spielbaren Fassung

Vom „Kaputt Country Club“ aus lässt sich eine Runde auf drei handgebauten Wüstenbahnen spielen. Jede Bahn führt zu einer anderen Entscheidung. Auf dem **Übungshof** wählt man zwischen direktem Parken und einem Umweg über ein Abräumziel. Im **Prallhof** führt ein sicherer Weg um ein festes Wrack herum, eine kürzere Linie über die Leitplanke. Am **Verladeplatz** kann ein kleiner Treffer eine große Rampe freigeben. Die Abholung beendet jede Bahn, unabhängig von der Zahl der Schnipper.

Die drei Bahnen und die folgende Wertung sind der vorgeschlagene Zuschnitt. Je Bahn gibt es einen Stern für die Abholung, einen für das Erreichen einer bahneigenen Richtzahl und einen für einen freiwilligen Auftrag. Ein erfüllter Auftrag zählt bei der Abholung. Bereits verdiente Sterne dürfen aus verschiedenen Runden stammen. So bleibt ein Umweg reizvoll, auch wenn man die direkte Linie schon beherrscht. Die Richtzahlen werden auf den fertigen Bahnen erspielt. Alle drei Bahnen sollen ohne Sterneschranke zugänglich sein.

Die Bahnen verwenden den Wüstencomic aus der Bergehof-Studie. Die orthografische Kamera blickt schräg auf echte 3D-Modelle. Die Fahrphysik arbeitet auf der Bodenebene. Beim Zielen weist die sichtbare Wagenfront entlang der geplanten Spur.

## Referenzen

- Die Drehung nach einem versetzten Treffer macht den Auftreffwinkel sichtbar. [Destruction Derby, Originalhandbuch](https://www.dosdays.co.uk/media/games/dderby/DDerby_Manual.pdf)
- Die Wüstensilhouette lässt Ziel und Gelände auf einen Blick erkennen. [Desert Golfing](https://captaingames.itch.io/desert-golfing)
- Eine Bande kann aus einem Hindernis einen kürzeren Weg machen. [Golf Peaks](https://afterburn.itch.io/golf-peaks)
- Eine vertraute Golfgeste bekommt durch das ungewöhnliche Spielobjekt eine neue Bedeutung. [WHAT THE GOLF?](https://triband.net/press/whatthegolf)

## Eine Runde

1. Von der letzten Ruheposition aus eine Linie zum Abholfeld suchen. Ein offener Weg führt außen herum, ein kürzerer über Bande und Kleinschrott.
2. Aufziehen und loslassen. Die Haube zeigt beim Anrollen in Schussrichtung. Der Wagen rollt entlang seiner Längsachse, verliert auf Sand Tempo und bleibt stehen. Nach einem Bandentreffer fängt er sich in der neuen Fahrtrichtung.
3. Ein Aus zählt als Schnipper. Der Wagen kehrt zur Ruheposition vor diesem Schlag zurück. Es gibt beliebig viele Versuche.
4. Sobald der Wagen mit seiner Mitte im aufgemalten Parkfeld zur Ruhe kommt, ist die Runde geschafft. Erst jetzt setzt der Abschlepper zurück, zieht den Wagen auf seine Ladefläche und fährt mit ihm davon. Die Runde zeigt die Zahl der Schnipper und lässt sich von vorn spielen.

## Steuerung

Bei stehendem Wagen auf einer freien Stelle der Bahn drücken, entgegen der gewünschten Fahrtrichtung ziehen und loslassen. Ein Pfeil am Wagen zeigt die Richtung und Stärke, der Wagen dreht sich beim zielen schon in die Richtung in die er rollen wird bzw. in die gezielt wird. Nach drei Spielpixeln beginnt der wirksame Zugweg, bei 90 Spielpixeln ist er voll ausgezogen. Das Starttempo wächst gleichmäßig. Ein Viertel, die Hälfte und drei Viertel des wirksamen Zugwegs ergeben auf freiem Sand rund 23, 90 und 203 Spielpixel Rollweite. Der Pfeil wächst mit und wechselt von Türkis über Gelb zu Orange. Querstriche markieren Viertel des Zugwegs. Voller Auszug reicht auf Sand für etwa eine Feldbreite. Die Hinterräder ziehen zwei Spuren in den Sand. Die vier jüngsten Schnipper bleiben sichtbar. Mit jedem gültigen Schnipper werden ältere Spuren blasser, die Spur von vor vier Zügen verschwindet. Ein Bandenschuss samt Wendepunkt zählt als eine Spur. Antippen ohne Ziehen und abgebrochene Gesten kosten keinen Schlag. Während der Wagen rollt, wartet das Spiel auf seinen Stillstand.

## Gestaltung

Der türkise Wagen fährt über violetten Asphalt und hellen Wüstensand. Dunkle Konturen und abgestufte Schatten machen Radläufe, Haube und Leitplanke auch aus der Entfernung lesbar. Die Asphaltkurve führt von der Werkstatt zur Bergebucht am Kran. Drei Stahlsegmente an der Außenseite erlauben Bandenschüsse. Innen steht ein ausgeschlachteter Bus auf dem rissigen Zerlegeplatz. Er stoppt den Wagen und lässt sich auf dem Weg vom X zur Bucht umfahren. Der Abschlepper fährt von Osten ein. Das gelbe P markiert die Abholbucht, das gelbe X den freiwilligen Abräumauftrag. Eine feste schräge Kamera zeigt Gelände, Fahrzeuge und Ausstattung in einer gemeinsamen 3D-Szene. Bodenspuren liegen unter den Modellen, das Busdach kann den Wagen verdecken, und die Nachmittagssonne wirft Schatten über die Fahrbahn. Ohne WebGL zeigt die Canvas-Fassung denselben Hof als vorgerenderte Kulisse. Beim Anfahren knirscht Kies. Der Motor dreht bei kräftigem Zug höher und wird beim Ausrollen leiser und tiefer, bis der Wagen steht. Die Leitplanke scheppert. Kleinschrott fliegt mit einer kurzen Staubwolke auseinander und lässt Tempo, Richtung und Zustand des Wagens unberührt. Die Modelle entstehen für dieses Spiel. [Vier Aufnahmen vom Motor, von Kies und Metall](CREDITS.md) liefern die Hofgeräusche.

## Später

Sterne und Abräumaufträge, Fahrzeugschäden, Rampen, Booster, weitere Bahnen und Biome sind Ideen für spätere Spielversionen. Wind und flüchtende Tiere können die Atmosphäre ergänzen. Für Asphalt sind kurze schwarze Reifenspuren beim Anfahren mit viel Kraft eine spätere Idee. Für die erste Bahn genügt eine Sorte durchfahrbarer Dekoration.

## Quests

- [x] 1. **Der erste Schnipper.** Das Starterquadrat wird zum Wagen. Abnahme: Mit Maus und Touch lässt er sich aus dem Stand in mehrere Richtungen schnippen. Die Haube zeigt vom Start weg in Fahrtrichtung. Bei einem schrägen Schnipper bewegen sich Front und Heck in derselben Spur. Der Wagen rollt aus, bleibt stehen und lässt sich erneut schnippen. Habit: Plan mode. Der Vergleich von Zielwinkel und Fahrspur macht das gewünschte Rollgefühl im Browsertest prüfbar.
- [x] 2. **Über Bande oder ins Aus.** Eine Leitplanke lenkt den Wagen um, eine offene Bahnkante erlaubt einen Fehlversuch. Abnahme: Ein schräger Treffer lenkt den Wagen nachvollziehbar ab. Ein Schuss ins Aus setzt ihn an die vorige Ruheposition zurück. Beide Schüsse zählen jeweils einmal. Habit: Test first. Der Test spielt erst über die Bande und dann ins Aus, sodass die Rückkehr zum letzten Standplatz und der Zähler gemeinsam überprüft werden.
- [x] 3. **Durch den Schrott.** Ein kleiner Blechhaufen zerfällt beim Durchfahren. Abnahme: Derselbe Schnipper endet auf freier Strecke und durch den Haufen am gleichen Ort. Auf der zweiten Fahrt liegt der bereits zerlegte Haufen am Boden. Habit: The agent checks its own work. Im Bildvergleich liegen die vier Blechteile nach dem Treffer beiderseits der Fahrspur. Der Browsertest vergleicht die Rollweite mit einem gleich starken Schnipper auf freier Strecke.
- [x] 4. **Auf den Abschlepper.** Das Parkfeld im Sand, die Abholung, der Zähler und der Neustart machen die erste Bahn komplett. Abnahme: Drüberrollen lässt die Runde weiterlaufen. Beim Stillstand im Ziel erscheint der Abschlepper und nimmt den Wagen mit. Ein Neustart setzt Wagen, Schrott und Zähler zurück. Habit: Autopilot. Der Browsertest rollt über das Parkfeld hinaus, parkt beim nächsten Schnipper und spielt nach dem Neustart mit Maus und Touch weiter.
- [x] 5. **Die Bahn teilen.** Die gebaute Spielseite auf Handy und Desktop öffnen. Abnahme: Beide können eine Runde vom Start bis zum Ziel aus der gebauten Fassung spielen. Die veröffentlichte Adresse kommt nach der Freigabe hierher. Habit: Ship it. Die gebaute Fassung wurde privat über Tailscale geprüft. Der Desktop-Test und Stefans Handytest bestätigen Abholung und Neustart.
- [x] 6. **Den eigenen Rekord unterbieten.** Erste Erweiterung aus dem [Mechanikmenü, Score and rank](../../.claude/skills/game-wizard/mechanics.md#any-genre). Abnahme: In derselben Sitzung bleibt nach Runden mit fünf, drei und vier Schnippern die Drei als Bestmarke stehen. Habit: CLAUDE.md as memory. Die Sitzungsregel steht neben dem Spielcode. Ein Touch-Test bestätigt dieselbe Bestmarke nach dem Neustart und Neuladen im Tab.
- [x] 7. **Schrott hören.** Sand, Bande und Blech erhalten unterscheidbare Geräusche. Abnahme: Ein gezielter Bandentreffer und die anschließende Fahrt durch Blech lösen jeweils ihren eigenen Klang aus. Auch der Motor folgt dem Tempo. Der Tonschalter merkt sich die Wahl beim Neuladen. Habit: Git save points. Die geprüfte Tonfassung erhält einen eigenen lokalen Commit.
- [x] 8. **Die Linie vom Handy aus lesen.** Zielmarkierung, Wagenfront und Richtungspfeil auf kleinem Display prüfen. Abnahme: Auch bei einem Start am Rand sind Pfeil und Ziel während des Aufziehens sichtbar, und ein Finger kann den nächsten Schnipper auslösen. Habit: Small diffs. Der gleiche volle Zug am linken Rand zeigt die Pfeilspitze im Hoch- und Querformat.

### Zwei Routen und ein lesbarer Wüstenhof

- [x] 9. **Der erste Abräumauftrag.** Neben der direkten Linie steht ein mit einem X markiertes Schrottziel. Ein Treffer lässt es zerfallen. Wer danach parkt, erhält den Auftragsstern. Zur Abnahme einmal direkt parken, einmal das Ziel abräumen und parken. Beim Wiederholen steht das Ziel wieder. Gewöhnlicher Kleinschrott löst keinen Auftrag aus. Habit: Subagents. Ein eigenständiger Spieltest ergänzt die automatisierten Fahrten über beide Wege.
- [x] 10. **Der Hof bekommt Tiefe.** Auf dem Übungshof erhalten Wagen, Leitplanke, Schrott und Abschlepper die erste zusammenhängende 2,5D-Pixelgrafik. Zur Abnahme denselben direkten Schuss und denselben Bandenschuss vor und nach der Umstellung spielen. Auf einem kleinen Handy müssen Nase, Bandenkante, Reifenspuren und Parkfläche beim Zielen erkennbar sein. Bei der Abholung muss der Wagen sichtbar auf die Ladefläche gelangen. Habit: Playtest. Der Vorher-Nachher-Vergleich nutzt dieselben Schnipper. Ein Browsertest prüft zusätzlich, dass der Wagen beim Aufladen über den Boden gehoben wird.

### Aus einer Bahn wird ein Parcours

- [x] 11. **Der Prallhof.** Start, Parkfeld, Bandensegmente, feste Wracks und Schrottziele bekommen Positionen pro Bahn. Den Übungshof aus diesen Kartendaten laden und daraus eine zweite Bahn bauen. Nach Bahn eins lässt sich Bahn zwei starten. Zur Abnahme den Prallhof einmal um das Wrack herum und einmal über Bande abschließen. Ein neuer Versuch stellt nur die gewählte Bahn zurück. Das Ergebnis des Übungshofs bleibt abrufbar. Habit: Autopilot. Mit Maus und Touch gelingt der Umweg über das X in zwei Schnippern, die obere Bande in einem.
- [x] 12. **Der Kaputt Country Club öffnet.** Eine Bahntafel zeigt Vorschau, Auftrag, Bestmarke und drei mögliche Sterne pro Bahn. Aus dem Ergebnis kann man weiterspielen oder zur Tafel zurückkehren. Zur Abnahme auf derselben Bahn zuerst den Auftrag und in einer späteren Runde die Richtzahl schaffen. Beide Sterne und der Abschlussstern bleiben nach erneutem Öffnen im selben Browser erhalten. Die zweite Bahn führt ihre eigene Wertung. Eine vorhandene Bestmarke des Übungshofs aus dem offenen Tab wird übernommen. Habit: Test first. Zwei abgeschlossene Runden im Prallhof liefern drei Sterne im neuen Tab. Für den Übungshof gelten zwei Schnipper als Richtzahl, für den Prallhof einer.

### Die Bahn mit der großen Kettenreaktion

- [x] 13. **Über den Graben.** Auf dem Verladeplatz stehen ein langer Fahrweg und eine zunächst fest aufgestellte Sprungrampe zur Wahl. Die Rampe nimmt den Wagen an der abgesenkten Kante auf. Schatten, Flug und Landung zeigen die Höhe. Zur Abnahme die Lücke mit genügend Schwung überspringen, einen zu kurzen Versuch vom letzten Standplatz wiederholen und das Ziel auch auf dem langen Weg erreichen. Habit: Test first. Derselbe Start erlaubt den Fehlversuch, die direkte Abholung mit Schwung und die sichere Drei-Zug-Linie.
- [x] 14. **Das Buswrack gibt die Rampe frei.** In der fertigen dritten Bahn hält ein verklemmtes Buswrack die Rampe oben. Ein seitlicher Treffer bewegt es, die Rampe fällt und öffnet die Sprunglinie aus Quest 13. Der sichere Umweg bleibt befahrbar. Zur Abnahme die Ursache vom Standplatz erkennen, den Übergang einmal auslösen, über die neue Route parken und beim Neustart wieder vor der gesperrten Rampe stehen. Der Country Club führt jetzt alle drei Wüstenbahnen. Habit: Test first. Der seitliche Treffer löst die Rampe bis zum nächsten Neustart. Auch bei gesperrter Rampe gelingt die Abholung über den südlichen Weg.

### Spielgefühl und private Abnahme

- [x] 15. **Der Wagen lässt Blech.** Ein kräftiger Bandentreffer verbeult die Stoßstange. Beim nächsten harten Treffer fällt sie ab und bleibt am Treffpunkt liegen. Ein trockener Busch am Bahnrande zerfällt beim Überfahren. Zum Vergleich dieselbe Linie mit intaktem und verbeultem Wagen spielen. Rollweg und Wertung stimmen überein, der Unterschied ist am Wagen sichtbar, und ein Neustart bringt das Teil zurück. Habit: Test first. Im Prallhof bringt dieselbe Parklinie mit intakter und verbeulter Stoßstange jeweils zwei Schnipper und dieselben Sterne.
- [ ] 16. **Der Schrottplatz klingt nach Schrottplatz.** Vier lokale [CC0-Aufnahmen](CREDITS.md) vertonen Motor, Kies, Leitplanke und Schrotthaufen. Der Motor läuft in einer Schleife, die mit dem Wagen ausrollt und sich während der Fahrt stummschalten lässt. Habit: Test first. Der Browsertest verfolgt die Motorwiedergabe über die Schleifengrenze. Offen bleibt Stefans Hörvergleich mit den Platzhaltern aus Quest 15 auf dem echten Handy und mit Kopfhörern. Dabei kurze und kräftige Starts sowie den Bandenschlag und das Nachrasseln vergleichen.
- [ ] 17. **Eine ganze Clubrunde spielen.** Vom Clubhaus durch alle drei Bahnen bis zur letzten Abholung und zurück spielen. Die Richtzahl jeder Bahn auf einer tatsächlich gespielten Route belegen. Auf echtem Handy und am Desktop auch Umweg, Abbruch, Neustart und gespeicherte Sterne prüfen. Das Ergebnis ist ein privat spielbarer Build mit dokumentierter Abnahme.

## Ausbau auf zwanzig Bahnen

- [ ] 18. **Die Außenhöfe der Wüste.** Staubtrichter und Kippwerk spielbar machen. Die Eidechse der Wüstenbahnen flüchtet bereits bei Annäherung. Jeden der fünf Halte samt Rückkehr zur Wüstenkarte spielen.
- [ ] 19. **Erster Anleger im Dschungel.** Palmenlager mit eigener Geländegeometrie bauen, den Eisvogel animieren und die Seilfähre als zweiten Kurs mit zwei Anfahrten erproben. Palmenlager ist spielbar. Mit zwei Schnippern lässt sich der Auftrag am südlichen Holzweg erfüllen. Ein Eisvogel fliegt vor dem Wagen auf.
- [ ] 20. **Der Holztransport.** Wurzelbogen, Stauholz und Kronenwinde auf der Flusskarte öffnen. Ein freigesetzter Stamm und eine gesenkte Brücke müssen einen neuen Weg sichtbar machen.
- [ ] 21. **Packeiskai.** Räumhof und Schlepperkaje mit erkennbaren Bremswegen auf Schnee und Eis bauen. Anschließend Schollenpost, Pressrücken und Eisbrecher über Pendelfahrt, Sprung und Trosse erschließen. Den Schneehasen aus der Fahrspur springen lassen. Räumhof ist spielbar. Auf der blauen Eisfläche reicht derselbe Schnipper weiter als auf festem Schnee. Der Schneehase weicht mit drei Sprüngen aus.
- [ ] 22. **Letzte Güterschicht.** Alle fünf Stadtbahnen öffnen. Am Lieferfenster eine Verkehrslücke abpassen. Am Flachwagen einen niedrigen Wagen überqueren und nach verpasstem Zeitfenster erneut anfahren können. Hinterhof ist spielbar. Die Mulde lässt sich nördlich über den Ladehof und das X umfahren. Eine Bahnsteigtaube fliegt aus der Fahrspur.
- [ ] 23. **Die große Clubrunde.** Alle zwanzig Bahnen mit je einem freiwilligen Auftrag, einer erspielten Richtzahl und getrennten Bestmarken prüfen. Jede Welt auf echtem Handy vom ersten Abschlag bis zur Rückkehr auf ihre Karte spielen.
