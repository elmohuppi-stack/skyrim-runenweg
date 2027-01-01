# Erweiterungsplan: größere Welt, bessere Gegner, echte Rätsel

Vorschlag vom 1. Januar 2027, noch nicht beschlossen. Ergänzt [PHASEN.md](PHASEN.md) (Phase 3 und 4) und folgt den Säulen aus [VISION.md](VISION.md).

## Stand

Auf Wunsch zuerst die große Welt. Im Zweig `feature/grosse-welt` umgesetzt:

- Insel 600 × 600 m mit Bucht an der Hafenstadt, vier neue Gebiete (Tiefer Wald, Nordkamm, Westheide, Südland), Wege dorthin
- Gelände und Bewuchs in Kacheln, Hindernisse nur in der Nähe, ferne Gegner schlafen
- 4 Wahrzeichen, 8 Wegsteine mit Schnellreise, alte Spielstände werden umgerechnet
- 16 Gegner, 8 Truhen und 10 Sammelstücke mehr, mit den vorhandenen Arten und Beutetabellen

Offen aus Stufe 2 und 3: `main.js` aufteilen, Orte vollständig aus den Daten lesen, Wegfindung, Messung auf echter Hardware. Die Zahl der Zeichenaufrufe am Start liegt mit rund 480 über dem Budget von 300 aus PLAN.md (vorher rund 240).

## Wo das Spiel stand

| Bereich   | Heute                                                                                   |
| --------- | --------------------------------------------------------------------------------------- |
| Welt      | 240 × 240 m, drei Regionen. Im Sprint (7 m/s) in etwa einer halben Minute durchquert    |
| Draußen   | 6 Gegner, 2 Truhen, 7 Sammelstücke                                                      |
| Gegner    | Goblin, Skelett, Troll, dazu 3 Mini-Bosse. Alle Nahkampf mit je einem Angriff           |
| Dungeons  | 3, mit Fallen, Schlüssel und Hebeln. Bei den Hebeln zählt die Reihenfolge nicht         |
| Quests    | 3                                                                                       |
| Belohnung | Streitaxt, Wappenschild, Eisenschwert und Waldumhang aus Dungeons gibt es auch im Laden |

Daraus folgt: Es fehlt vor allem **Grund zum Erkunden**. Eine größere Insel mit gleich viel Inhalt wäre nur leerer. Richtwert für alles Weitere: etwa alle 30 bis 40 m etwas zu sehen, zu holen oder zu lösen.

## 1. Welt

**Ziel:** 600 × 600 m, also rund achtmal so viel Land. Dorf, Hafen und Dungeons behalten ihre Koordinaten, Neues entsteht außen herum.

| Region                 | Neu darin                                | Öffnet sich durch |
| ---------------------- | ---------------------------------------- | ----------------- |
| Zauberwald (ausbauen)  | Baumhäuser, Lichtung, Wolfsrudel         | frei              |
| Nordgebirge (ausbauen) | Bergwerk, Pass, Eisgolem                 | Kletterhaken      |
| Sumpfland              | Stege, versunkener Tempel, Hexenhütte    | Feuer (Ranken)    |
| Alte Burg              | Mehrstöckige Ruine, Burgherr             | Burgschlüssel     |
| Vergessene Küste       | Wracks, Piratenlager, kleine Nebeninseln | Boot              |

**Orientierung**, damit groß nicht mühsam wird: weithin sichtbare Landmarken je Region (Turm, Riesenbaum, Leuchtturm), Wegweiser, Aussichtspunkte, die die Karte aufdecken, und Wegsteine zur Schnellreise.

## 2. Erkunden

Ziel sind 40 bis 50 Fundorte:

- **Inschriften** der verschwundenen Zivilisation. Wer alle findet, öffnet eine letzte Kammer.
- **Schatzkarten** mit gezeichnetem Ausschnitt statt Markierung.
- **Kleine Lager** (Banditen, Goblins) mit Truhe.
- **Versteckte Höhlen** hinter Wasserfällen, Ranken, rissigen Wänden.
- **Einzigartige Beute**, die es nirgends zu kaufen gibt, mit spürbarem Effekt (Stiefel für leiseres Schleichen, Feuerklinge).
- **Nebenquests:** 6 bis 10, davon mehrere mit zwei Lösungswegen.

## 3. Gegner

Abwechslung entsteht durch **Rollen, die sich kombinieren**, nicht durch mehr Leben.

| Gegner          | Zwingt den Spieler dazu           | Aufwand | Modell               |
| --------------- | --------------------------------- | ------- | -------------------- |
| Skelettschütze  | Deckung suchen, Abstand schließen | klein   | vorhanden, Pfeile da |
| Goblin-Schamane | das richtige Ziel zuerst angehen  | klein   | Magier vorhanden     |
| Bombenwerfer    | in Bewegung bleiben               | mittel  | vorhanden            |
| Schildträger    | umgehen oder schwer schlagen      | klein   | Ritter vorhanden     |
| Wolfsrudel      | nicht umzingelt werden            | mittel  | neu nötig            |
| Eisgolem        | Feuer einsetzen                   | mittel  | neu nötig            |
| Sumpfhexe       | Teleport abpassen                 | mittel  | Magier vorhanden     |

Dazu: zwei bis drei Angriffe je Art, Parieren bei gutem Timing, nachts andere Gegner, Anführer, deren Tod die Gruppe in die Flucht schlägt, und Bosse mit Phasen und Arena.

## 4. Rätsel

**Ohne neue Fähigkeiten** (zuerst):

- Druckplatten mit verschiebbaren Steinblöcken
- Hebel in richtiger Reihenfolge, der Hinweis steht an der Wand
- Fackeln oder Glocken in der Folge eines Reims
- Spiegel, die einen Lichtstrahl lenken
- brüchige Wände und geheime Schalter

**Mit Zaubern** als Schlüssel (danach, einer nach dem anderen): Feuer verbrennt Ranken und zündet Fackeln, Eis macht Wasser begehbar, Wind treibt die Windmühle an. Ein neuer Zauber öffnet auch alte Orte wieder, so lohnt sich der Rückweg.

Jedes Rätsel bekommt einen Lösbarkeitstest wie die Dungeons heute.

## 5. Technik, die vor der großen Welt nötig ist

1. **Messen:** FPS auf Laptop und Handy festhalten, damit jede Stufe vergleichbar bleibt.
2. **`src/main.js` aufteilen** (rund 1080 Zeilen), sonst wird jede Erweiterung zäh.
3. **Gelände und Vegetation in Kacheln.** Heute ist es ein Netz für die ganze Insel, und die Zahl der Bäume und Felsen ist fest.
4. **Orte aus den Daten lesen.** Dorf, Hafen und Weg stehen fest in `Terrain.js`.
5. **Spielstände umrechnen.** Die aufgedeckte Karte wird als Zellnummern gespeichert. Mit anderer Inselgröße zeigen alte Stände ohne Umrechnung die falschen Stellen.
6. **Wegfindung** für Gegner, die heute an Wänden hängen bleiben können.
7. **Ferne Gegner schlafen lassen** und Gegner je Region verwalten.

Außerdem: Neue Aktionen gehören auch in `public/touch.js`, neue Dialoge kosten beim Vertonen Geld.

## Reihenfolge

Jede Stufe ist für sich spielbar und kann veröffentlicht werden.

| Stufe | Inhalt                                                                                               | Aufwand |
| ----- | ---------------------------------------------------------------------------------------------------- | ------- |
| 1     | Auf der heutigen Insel: Schütze und Schamane, einzigartige Beute, Druckplattenrätsel, 10 Geheimnisse | klein   |
| 2     | Technik aus Abschnitt 5                                                                              | groß    |
| 3     | Insel auf 600 m, Landmarken, Wegsteine, Wald und Gebirge füllen                                      | groß    |
| 4     | Sumpfland mit Feuerzauber, Zauberrätseln, Hexe und Boss                                              | groß    |
| 5     | Alte Burg und Hauptquest                                                                             | groß    |
| 6     | Küste mit Boot, Piraten, Nebeninseln                                                                 | groß    |

Stufe 1 zuerst, weil sie ohne Umbau zeigt, ob die neuen Gegner und Rätsel Spaß machen. Vorher lohnt sich eine Runde von Hand: Laut PHASEN.md sind Kampfgefühl und Schwierigkeit noch nicht geprüft.
