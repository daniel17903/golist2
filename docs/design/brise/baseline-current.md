# Ist-Zustand vs. Brise-Referenz (Baseline)

Messung der App auf `main` (Commit `b030779`, vor jedem Redesign-PR) gegen `brise-reference.html` mit dem Vergleichs-Harness
(`npm run test:visual -w apps/web`, 202 Fälle, gleiche Schrift Inter, gleiche Daten und Uhrzeit, Sprache de). Die Zahlen sind
deterministisch (zwei volle Läufe lieferten dieselben Werte; Referenz gegen sich selbst: 0 %).

**So lesen:** Diff-% = Anteil der Pixel, die pixelmatch (Schwelle 0,1) als verschieden meldet. Weil das heutige Design einen
Farbverlauf als Hintergrund, helle Dialoge und ein anderes Raster hat, liegen alle Ansichten bei 50–93 %; der Wert dient dem **relativen Vergleich
über die Redesign-PRs** (er soll sinken), nicht als absolute Qualität. In den Tastatur-Ansichten 34/35 zählt die identische graue
Tastaturfläche (300px, ≈ 35 % der Pixel bei 390×844) als „gleich“; ohne sie liegt der Diff-Anteil der übrigen Fläche bei ≈ 83–89 %.
`↔` = horizontaler Überlauf gemessen. Abgeschnittener Artikeltext (`✂`) trat in keinem Fall auf.

## Diff-% je Ansicht und Viewport

| # | Ansicht | 320x568 | 360x780 | 375x667 | 390x844 | 412x915 | 430x932 | 844x390 | 820x1180 | 1280x800 | 1440x900 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | Aufgabenliste | 90.7 % | 89.1 % | 90.4 % | 88.3 % | 87.2 % | 87.1 % | 92.5 % | – | – | – |
| 1 | Aufgabe hinzufügen | 90.7 % | 82.9 % | 91.2 % | 83.0 % | 79.1 % | 79.8 % | – | – | – | – |
| 2 | Aufgabe bearbeiten | 89.7 % | 89.9 % | 90.2 % | 85.5 % | 82.5 % | 82.4 % | – | – | – | – |
| 3 | Wiederholung | 88.8 % | 89.2 % | 89.8 % | 85.5 % | 82.0 % | 82.6 % | – | – | – | – |
| 4 | Aufgabenstatistik | 86.5 % | 72.7 % | 80.7 % | 68.1 % | 63.4 % | 63.1 % | – | – | – | – |
| 5 | Aufgabe erledigt | 84.2 % | 86.3 % | 86.5 % | 85.9 % | 84.8 % | 84.8 % | – | – | – | – |
| 6 | Alles erledigt | 93.3 % | 92.0 % | 93.0 % | 91.2 % | 90.2 % | 89.9 % | – | – | – | – |
| 7 | Einkaufsliste | 88.7 % ↔ | 88.0 % | 88.7 % | 87.4 % | 86.7 % | 86.5 % | 90.6 % | – | – | – |
| 8 | Artikel hinzufügen | 69.5 % ↔ | 63.3 % | 58.8 % | 63.2 % | 64.6 % | 67.1 % | 81.0 % | – | – | – |
| 9 | Artikel bearbeiten | 74.5 % ↔ | 68.8 % | 73.1 % | 69.7 % | 70.8 % | 72.5 % | – | – | – | – |
| 10 | Doppelter Artikel | 65.9 % ↔ | 51.1 % | 57.9 % | 49.4 % | 50.2 % | 53.0 % | – | – | – | – |
| 11 | Einkaufsstatistik | 88.1 % ↔ | 76.6 % | 85.2 % | 71.3 % | 65.9 % | 66.7 % | – | – | – | – |
| 12 | Artikel gelöscht | 85.3 % ↔ | 85.7 % | 86.0 % | 85.4 % | 85.0 % | 84.8 % | – | – | – | – |
| 13 | Leere Einkaufsliste | 93.4 % | 92.1 % | 93.1 % | 91.3 % | 90.3 % | 90.0 % | – | – | – | – |
| 14 | Meine Listen | 77.4 % ↔ | 83.6 % | 81.0 % | 84.4 % | 84.2 % | 84.3 % | 80.0 % | – | – | – |
| 15 | Neue Liste | 69.3 % ↔ | 68.7 % | 69.5 % | 70.0 % | 70.4 % | 72.1 % | – | – | – | – |
| 16 | Umbenennen & Typ | 88.0 % ↔ | 86.5 % | 87.1 % | 86.6 % | 86.3 % | 86.2 % | – | – | – | – |
| 17 | Löschen bestätigen | 77.1 % ↔ | 83.1 % | 80.4 % | 84.0 % | 83.9 % | 83.9 % | – | – | – | – |
| 18 | Liste beitreten | 64.4 % ↔ | 64.5 % | 66.0 % | 65.8 % | 65.7 % | 67.7 % | – | – | – | – |
| 19 | Einladung auf iOS | 83.7 % ↔ | 72.0 % | 77.0 % | 70.1 % | 68.4 % | 70.0 % | – | – | – | – |
| 20 | Link geteilt | 83.1 % ↔ | 84.4 % | 85.9 % | 84.8 % | 84.3 % | 84.2 % | – | – | – | – |
| 21 | Offline | 83.2 % ↔ | 83.9 % | 84.6 % | 84.0 % | 83.7 % | 83.7 % | – | – | – | – |
| 22 | Einstellungen | 76.0 % ↔ | 69.4 % | 74.3 % | 67.9 % | 68.7 % | 71.0 % | – | – | – | – |
| 23 | Sprachvorschlag | 76.9 % ↔ | 69.2 % | 72.3 % | 68.9 % | 68.6 % | 69.4 % | – | – | – | – |
| 24 | KI-Assistenten | 83.1 % ↔ | 80.1 % | 77.9 % | 80.8 % | 77.0 % | 75.7 % | – | – | – | – |
| 25 | Assistent verbinden | 88.1 % ↔ | 82.3 % | 82.7 % | 83.0 % | 83.4 % | 81.9 % | – | – | – | – |
| 26 | Verbindung bearbeiten | 87.8 % ↔ | 82.4 % | 81.5 % | 83.0 % | 83.5 % | 82.0 % | – | – | – | – |
| 27 | Connector-URL | 86.6 % ↔ | 79.8 % | 82.7 % | 76.6 % | 77.5 % | 76.9 % | – | – | – | – |
| 28 | Impressum | 75.3 % ↔ | 68.6 % | 71.9 % | 70.5 % | 71.5 % | 73.0 % | – | – | – | – |
| 29 | Datenschutz | 79.2 % ↔ | 73.1 % | 77.3 % | 75.0 % | 72.7 % | 73.9 % | – | – | – | – |
| 30 | iPad · Einkauf | – | – | – | – | – | – | – | 85.5 % | – | – |
| 31 | iPad · Aufgaben | – | – | – | – | – | – | – | 86.7 % | – | – |
| 32 | Desktop · Einkauf | – | – | – | – | – | – | – | – | 85.8 % | 86.0 % |
| 33 | Desktop · Aufgaben | – | – | – | – | – | – | – | – | 88.2 % | 88.3 % |
| 34 | Artikel hinzufügen – Tastatur offen | 35.4 % ↔ | 50.8 % | 43.7 % | 53.7 % | 51.4 % | 51.0 % | – | – | – | – |
| 35 | Aufgabe hinzufügen – Tastatur offen | 38.4 % | 54.2 % | 45.6 % | 57.4 % | 60.4 % | 61.0 % | – | – | – | – |

(Leere Zellen „–“: Ansicht ist für diesen Viewport nicht definiert; Querformat nur für Listen, Hinzufügen-Dialog und Drawer, iPad/Desktop nur für 30–33.)

## Beobachtungen

**Gemessen**

1. **Horizontaler Überlauf bei 320px:** Das Raster nutzt `repeat(3, minmax(110px, 1fr))`; 3 × 110px + 2 × 6px Abstand + 20px Rand = 362px > 320px. Die rechte
   Kachelspalte ragt **32px** über den Bildschirmrand hinaus (`scrollWidth` 352 > 320). Betrifft jede Ansicht mit Einkaufsliste im Hintergrund
   (7–12, 14–29, 34). Ab 360px passt es.
2. **Todo-Dialoge schneiden oben ab:** Das Aufgaben-Formular (hinzufügen, bearbeiten, Wiederholung) beginnt bei 320×568, 375×667 und 360×780 **3–4px über** dem Viewport
   (Dialog-Oberkante −4px), ebenso Statistik/Einladung bei 320×568. Ursache: `.modal` ist `max-height: calc(100svh − 48px − var(--keyboard-inset))`, der Backdrop
   hat oben 24px, unten `80px + safe-area + keyboard-inset` Innenabstand und zentriert.
3. **Tastatur im Hinzufügen-Dialog (simuliert, 300px):** Die Eingabe bleibt sichtbar, alle 12 Vorschläge sind erreichbar, es gibt genau **einen** Scrollbereich. Aber die Dialog-Unterkante liegt bei
   320×568, 360×780, 375×667 und 390×844 **12px unter der Tastatur-Oberkante** (z. B. 556px statt 544px bei 390×844), d. h. die letzten 12px des Dialogs liegen unter der Tastatur.
   Bei 412×915 und 430×932 ist der Dialog niedriger als der freie Platz und sitzt mittig über der Tastatur (nicht „direkt darüber“).
4. **Tastatur im Aufgaben-Formular:** Titel ist fokussiert und sichtbar; das Formular sitzt mittig im freien Bereich (Oberkante −4px, Unterkante 52px über der Tastatur) – es sitzt nicht
   direkt über der Tastatur, und die Buttons „Abbrechen/Hinzufügen“ liegen im Scrollbereich des Dialogs (Scrollen nötig).
5. **Querformat 844×390, Artikel hinzufügen:** Der Dialog ist 342px hoch bei 390px Viewport (Oberkante 60px) und ragt 12px über den unteren Rand hinaus.
6. **Text-Regel:** Name 15px/2 Zeilen/Menge 13px/1 Zeile und Icons 56px (≤ 420px) bzw. 64px erfüllt die App bereits heute (`.item-name`, `.item-quantity`, `.item-icon`); kein
   abgeschnittener Text in den gemessenen Kacheln (Namen/Mengen der Seed-Daten). Lange Wörter in de/en/es sind damit **nicht** geprüft (Aufgabe der Text-Regressionstests).

**Strukturelle Abweichungen (aus den Screenshots)**

- Hintergrund: Farbverlauf (rosa → blau → gelb → petrol) statt flachem `#244661`; Kacheln halbtransparent mit inset-Rahmen statt flach `#3c6382`; Kachelradius 12px statt 17px.
- Kopf: Titel 24px (21px unter 420px) statt 25px, runder Statistik-Button mit Rand statt gefülltem `--bar`-Kreis, kein Regenbogen.
- Leiste: flache blaue Leiste mit runder Plus-FAB statt Aussparung + Koralle-FAB mit „Wagen“-Symbol.
- Einkauf: keine Kategorie-Überschriften; Artikel nach Kategorie, dann **alphabetisch** sortiert (nicht in Vorschau-Reihenfolge). To-dos: eine flache Liste statt Gruppen
  Überfällig/Heute/Morgen/Ohne Fälligkeit, Datum in jeder Zeile, keine Punkte „N P.“ in der Zeile.
- Dialoge: hell (`#f7f1f5`, zentriert, Radius 28px) statt dunkle, unten angedockte Sheets mit Schließen-Kreis.
- Desktop: kein dauerhaftes Listenmenü, Menü-Button bleibt (Ansichten 32/33 ≈ 86–88 % Diff); iPad ohne breiteres Raster-Layout.
- Offline: kleines Badge + Tooltip in der Leiste statt Note; Einkaufsstatistik/Aufgabenstatistik im hellen Dialog.

**Nicht exakt vergleichbar (Daten/Zustand)**

- 4 und 11 (Statistiken): Seed-Daten nähern die Vorschauwerte an (Aufgaben: 8/10, 7/14 statt 7/10, nächste Woche 9 …; Einkauf: 184/9, Milch 27× …).
- 23 (Sprachvorschlag): zwei englische Artikel zusätzlich hinter dem Dialog. 27 (Connector-URL): echte Zufalls-URL statt Maskierung. 21 (Offline): Badge statt Note.
- 3 (Wiederholung): die App zeigt das volle Formular, die Referenz einen gekürzten Ausschnitt.
- Milch/Sahne: Seed nutzt die Vorschau-Icons (`bottle`/`cream`), das Mapping würde `tetrapack`/`cup` wählen.

## Reproduzieren

```bash
export PLAYWRIGHT_CHROMIUM_EXECUTABLE=/pfad/zu/chromium
npm run test:visual -w apps/web          # ≈ 7 Minuten, schreibt apps/web/test-results/visual/ (gitignored)
npm run test:visual:report -w apps/web   # Bericht aus vorhandenen Ergebnissen neu bauen
```

Screenshots (App `app/`, Referenz `ref/`, Diff `diff/`, je `<nr>-<name>-<viewport>.png`) und `report.md`/`report.json` liegen lokal unter `apps/web/test-results/visual/`; sie sind nicht eingecheckt.
