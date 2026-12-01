# Restwert

Schnippe deinen Schrottwagen durch einen Wüstenhof, spiele über die Leitplanke und bringe ihn mit möglichst wenigen Zügen im gelb markierten Abholfeld zum Stehen.

Stefan baut allein und arbeitet täglich mit Coding-Agenten. Gespielt wird im Browser mit einem Finger oder mit der Maus. Der Rhythmus ist etwa jeder zweite bis dritte Abend. Die erste Bahn passt auf einen Bildschirm. Jede Quest endet mit etwas Spielbarem.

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

Der aktuelle Prototyp zeigt den Hof direkt von oben. Für die spätere 2,5D-Pixel-Art ist eine leicht schräge Draufsicht vorgesehen. Der Bildausschnitt im Querformat umfasst 320 × 180 Bildpunkte, der Wagen etwa 20 × 10 Pixel. Eine helle Haube hebt die Front vom dunklen Heck ab. Sand, Rostrot, Anthrazit, verblichenes Türkis und das Warngelb des Parkfelds machen Wagen, Bande und Ziel unterscheidbar. Beim Anfahren knirscht Kies. Der Motor dreht bei kräftigem Zug höher und wird beim Ausrollen leiser und tiefer, bis der Wagen steht. Die Leitplanke scheppert. Kleinschrott fliegt mit einer kurzen Staubwolke auseinander und lässt Tempo, Richtung und Zustand des Wagens unberührt. Sprites und Geräusche entstehen für dieses Spiel.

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
