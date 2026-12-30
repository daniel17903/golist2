# GoList · Design „Brise“ – verbindliche Referenz

Diese Datei ist die **verbindliche Spezifikation** für alle Redesign-PRs der Web-App (`apps/web`). Sie beschreibt, wie die App
im Farbschema „Brise“ aussehen muss. Die Quelle der Wahrheit für das Aussehen ist
[`brise-reference.html`](./brise-reference.html) (36 Ansichten, im Browser zu öffnen); diese Datei erklärt Werte, Regeln und die
Zuordnung der Ansichten zu den App-Komponenten.

- **Keine neuen Features.** Logik, Reihenfolgen, Animationen (FLIP-Grid, Exit-Animationen), Gesten (Long-Press, Pull-to-Refresh,
  Drawer-Swipe, Back-Gesture), Sync, Offline und i18n bleiben unverändert; nur Gestaltung und Layout ändern sich.
- **Vorhandene Texte (i18n) haben Vorrang vor Vorschautexten.** Neue Strings sind nur erlaubt, wenn die Gestaltung sie braucht
  (Kategorie-Überschriften, Gruppen-Überschriften der Aufgaben); sie kommen in de/en/es nach `apps/web/src/i18n/resources.ts`.
- **Text-Regel vor Pixel-Treue** (siehe unten): Wo die Vorschau und die Text-Regel kollidieren, gilt die Text-Regel.
- Vorschau-Steuerung (Seitenleiste, Ansichts-Auswahl, Pfeile) und Beispieldaten (Lea, Daniel, Haushalt …) werden **nie** in die App
  übernommen.

## 1. Dateien

| Datei | Inhalt |
| --- | --- |
| `reference/GoList-Fjord.html` | Originalvorschau (Fjord-Farben, 34 Ansichten). Byte-identische Kopie, unverändert. sha256 `ec148441573f7a8e53a1e24f67aea36e25a59ddbd6ba8109097cda7c356cd818` |
| `reference/GoList-Fjord-Vergleich.html` | Original der Farb-/Symbolvergleichs (Brise = Klasse `.p`, FAB-Symbol „Wagen“). Byte-identische Kopie, unverändert. sha256 `1b97c3bc4fee503b7ddba56515e74bc2359b7c49df2ccf36f0c2c670f9ca03e7` |
| `brise-reference.html` | **Die** Referenz: alle 34 Ansichten in Brise-Farben mit Wagen-Symbol, Text-Regel und zwei zusätzlichen Tastatur-Ansichten (34, 35). |
| `brise-reference.md` | Diese Spezifikation. |
| `baseline-current.md` | Messung des Ist-Zustands (App auf `main` vor dem Redesign) gegen die Referenz. |

Die Originale liegen unverändert in `reference/`; `brise-reference.html` ist daraus abgeleitet (Farbwerte als CSS-Variablen auf
`.b`, Text-Regel, Tastatur-Ansichten, URL-Parameter). Bei Widersprüchen gilt: **`brise-reference.html` + diese Datei** vor den Originalen.

### Referenz ansehen

`brise-reference.html` im Browser öffnen (Seitenleiste/Auswahl zum Blättern). URL-Parameter:

| Parameter | Wirkung |
| --- | --- |
| `?view=<0…35>` | startet bei dieser Ansicht (Index siehe Tabelle in Abschnitt 8) |
| `&chrome=0` | zeigt **nur** die Ansicht, bildschirmfüllend in der echten Viewportgröße: keine Seitenleiste, kein Select, keine Pfeile, keine Klick-Navigation, keine Skalierung, keine äußere Rundung. Smartphone-Ansichten füllen den Viewport; iPad-/Desktop-Ansichten (30–33) rendern in echter Größe. So rendert der visuelle Vergleich. |
| `&kb=<px>` | Höhe der angedeuteten Tastatur in den Ansichten 34/35 (Standard 300) |

## 2. Tokens

Alle Farben sind CSS-Variablen auf `.b` in `brise-reference.html`; in der App heißen sie exakt gleich und stehen auf `:root` (Entscheidung 7, Abschnitt 9). **Gegeben** = aus der Vergleichsdatei (`.p`), **abgeleitet** =
vom Koordinator aus den Fjord-Abständen übertragen, **übernommen** = unverändert aus der Fjord-Vorschau.

| Token (Variable) | Wert | Herkunft | Verwendung |
| --- | --- | --- | --- |
| `--paper` | `#244661` | gegeben | App-Hintergrund |
| `--tile` | `#3c6382` | gegeben | Item-Kacheln, To-do-Zeilen, Boxen, Statistik-Karten, sekundäre Buttons |
| `--bar` | `#18354e` | gegeben | Bottom-Leiste, runder Statistik-Button im Header |
| `--pop` | `#ff8888` | gegeben | FAB, primäre Buttons, aktive Kante im Drawer (Koralle) |
| `--fab-ink` | `#0e2234` | gegeben | FAB-Symbol, Text auf Koralle-Buttons |
| Text/Icons | `#ffffff` | gegeben | Item-Texte, Titel, Icons (`filter: brightness(0) invert(1)` für Item-Icons) |
| `--sheet` | `#284e6c` | abgeleitet (Fjord `#1a364e`) | Sheets, Dialoge, Drawer |
| `--field` | `#1b3e59` | abgeleitet (Fjord `#10283d`) | Eingabefelder, Segment-Choice-Hintergrund |
| `--active` | `#467191` | abgeleitet, **korrigiert** (Fjord `#385d78`; vorgegeben `#487595`, siehe Kontrast) | aktives Segment, aktiver Drawer-Eintrag |
| `--overlay` | `#102a40ad` (Alpha `0xad`) | abgeleitet (Fjord `#061726ad`) | Abdunklung hinter Sheets/Drawer, dazu `backdrop-filter: blur(3px)` |
| `--note` | `#12314a` | abgeleitet (Fjord `#081e30`) | Toast/Note |
| `--track` | `#264a63` | abgeleitet (Fjord `#183245`) | Balkenspur der Statistik |
| `--label` | `#d3e2ef` | übernommen | Feld-Labels (12px) |
| `--legal` | `#bdd0df` | übernommen | Impressum-/Datenschutz-Links |
| `--aqua` | `#b0fdff` | übernommen | „Heute“, Aktionen in Toasts, Häkchen, aktives Segment (Text), Statistikbalken (Woche −1), Zähler |
| `--yellow` | `#f9fe92` | übernommen | „Morgen“ |
| `--green` | `#d5feb5` | übernommen | Punkte „N P.“, Statistikbalken (diese Woche), „Alles erledigt“-Symbol |
| `--danger` | `#ffaaa6` | übernommen | Gefahr: „Entfernen“, Löschbestätigung |
| `--late` | `#ffb7b2` | übernommen | Gruppen-Überschrift „Überfällig“ |
| `--close` | `#ffffff13` | übernommen | Schließen-Kreis |
| Regenbogen | `#feb0ff` `#b0fdff` `#d5feb5` `#f9fe92` | übernommen | Header-Bögen |
| Scrollbar-Daumen | `#6b8fae` | neu (dekorativ) | Scrollbar in Sheets (Fjord `#45617a` wäre auf `--sheet` kaum sichtbar) |
| Tastatur-Fläche | `#8d9298` | nur Referenz-Simulation | graue Fläche in Ansicht 34/35, **kein** App-Token |

Weitere feste Werte: Schließen-Kreis-Hintergrund `#ffffff13`; Trennlinie über Impressum/Datenschutz `#ffffff20`; FAB-Schatten
`0 6px 12px #0002`; Toast-Schatten `0 6px 26px #0003`.

### Kontraste (WCAG 2.x, berechnet)

Normaler Text braucht ≥ 4,5 : 1, große Schrift/UI-Grafiken ≥ 3 : 1.

| Vordergrund | auf `--paper` | auf `--tile` | auf `--sheet` | auf `--field` | auf `--active` | auf `--note` |
| --- | --- | --- | --- | --- | --- | --- |
| Weiß | 9,89 | 6,37 | 8,76 | 11,17 | 5,21 | 13,43 |
| `--label` | 7,48 | 4,82 | 6,63 | – | – | – |
| `--legal` | – | – | 5,53 | – | – | – |
| `--aqua` | 8,64 | 5,56 | 7,65 | 9,76 | **4,55** | 11,73 |
| `--yellow` | 9,24 | 5,95 | 8,19 | – | – | – |
| `--green` | 8,79 | 5,66 | 7,79 | – | – | – |
| `--danger` | 5,44 | **3,50** | 4,82 | – | – | – |
| `--late` | 5,97 | – | – | – | – | – |
| `--fab-ink` auf `--pop` | 7,04 | | | | | |

**Korrektur (dokumentiert):** Mit dem vorgegebenen `--active` `#487595` erreicht der Aqua-Text des aktiven Segments nur 4,31 : 1.
Minimal abgedunkelt auf **`#467191`** → 4,55 : 1 (Weiß dort 5,21 : 1). Nur dieser eine Wert weicht vom Vorschlag ab; er ist in
`brise-reference.html` gesetzt und lässt sich über das Token zurücknehmen.
`--danger` auf `--tile` (3,50) betrifft nur das Papierkorb-Symbol der Lösch-Bestätigung (UI-Grafik, ≥ 3 : 1 reicht); Text in
`--danger` steht nur auf `--paper`/`--sheet` (≥ 4,8). Weiß auf Koralle (2,30) wird nirgends verwendet – auf Koralle steht immer `--fab-ink`.

## 3. Typografie

Schrift: **Inter** (`font-family: Inter, system-ui, sans-serif`). Die App deklariert Inter bereits, liefert die Schrift aber nicht
mit (heute fällt sie auf `system-ui` zurück). Der visuelle Vergleich bindet für beide Seiten `@fontsource/inter` ein, damit nur
Layout und Farbe verglichen werden; die App liefert Inter **nicht** aus (Entscheidung 3, Abschnitt 9; `font-family` bleibt wie heute).

| Element | Größe / Gewicht | Weitere Eigenschaften |
| --- | --- | --- |
| Listentitel (Header) | 25px / 720 | letter-spacing −0,9px; auf allen Breiten gleich (die 22px der Fjord-Vorschau unter 610px sind ein Vorschau-Artefakt und gelten nicht) |
| Kategorie-/Gruppen-Überschrift | 14px / 700 | letter-spacing −0,25px; Rand 18px 6px 8px |
| **Artikelname** | **15px** / 640, **max. 2 Zeilen** | Zeilenhöhe 1,2, letter-spacing −0,2px, zentriert, `overflow-wrap: anywhere`, Kürzung nur nach der 2. Zeile |
| **Artikelmenge** | **13px** / 500, **1 Zeile** | Ellipsis bei Überlänge |
| To-do-Titel | 15px / 700 | bricht um (`overflow-wrap: anywhere`) |
| To-do-Meta | 12px / 400 | Zeilenhöhe 1,45, Abstand oben 4px |
| Punkte „N P.“ | 12px / 700 | `--green`, rechts |
| Sheet-Titel (h2) | 21px / 700 | letter-spacing −0,5px, Zeilenhöhe 1,25, Rand 2px 0 14px |
| Rechtstexte h1 / h2 | 19px / 17px | Fließtext 14px, Zeilenhöhe 1,45 |
| Feld-Label | 12px / 600 | `--label` |
| Feldtext | 14px / 400 | |
| Segment | 13px / 400, aktiv 650 | aktiv `--aqua` |
| Buttons | 14px / 700 | |
| Impressum/Datenschutz im Drawer | 11px / 500 | `--legal` |
| Toast/Note | 14px / 400, Aktion 700 | Aktion `--aqua` |

## 4. Komponenten

### Header
- Höhe: oben 22px, links/rechts 16px, unten 2px Innenabstand. Großer Listentitel links (tippen = Inline-Umbenennen, siehe unten).
- Rechts runder **Statistik-Button** 40×40px, Hintergrund `--bar`, Symbol 24px weiß (Balkendiagramm), Innenabstand 8px.
- **Regenbogen-Bögen** oben rechts: Pseudoelement mit `radial-gradient(circle at 100% 100%, …)`, vier Ringe à 4px Breite im Abstand
  von 10px (Radien 72–76 `#feb0ff`, 82–86 `#b0fdff`, 92–96 `#d5feb5`, 102–106 `#f9fe92`), nach unten per
  `mask-image: linear-gradient(black, transparent 99%)` ausgeblendet, hinter dem Titel (`z-index: -1`, nicht klickbar).
- Die Kopfzeile verschwindet nicht beim Scrollen der Liste (Liste scrollt, Kopf und Leiste stehen).

### Kategorie-Überschriften (Einkauf)
> **Überholt:** Die App zeigt keine Kategorie-Überschriften mehr. Die Artikel stehen nach Kategorie sortiert in einem durchgehenden Raster,
> die erste Reihe 18px unter dem Header. Die folgenden Regeln beschreiben nur noch die Referenz-Ansichten.

Die Einkaufsliste wird nach Kategorien gruppiert; jede Gruppe hat eine Überschrift (Typografie oben) und ein Raster darunter.
Pro Kategorie-ID eine Überschrift in der Reihenfolge von `categoryOrderById`; Labels und Reihenfolge siehe Abschnitt 9, Entscheidung 1.

### Item-Kachel (Einkauf)
- Hintergrund `--tile`, Radius 17px, **keine Borders, keine inset-Schatten**; Innenabstand 8px 6px; Inhalt zentriert (Icon, Name, Menge),
  Abstand 4px; Icon `margin-bottom: 3px`.
- **Mindesthöhe 111px, die Kachel darf wachsen** (Text-Regel). Alle Kacheln einer Reihe sind gleich hoch.
- **Icon 56px bei Viewport/Container ≤ 420px, 64px darüber** (Smartphone-Querformat, iPad, Desktop); weiß (`filter: brightness(0) invert(1)`).
- Name: 15px, max. zwei Zeilen; Menge: 13px, eine Zeile (Abschnitt 3). Der bisher sichtbare Text darf **nie weiter gekürzt** werden als heute.
- Druck-Zustand (`item-card--pressing`, Scale 0,96), Exit- und Pop-Animation bleiben wie heute.
- Raster: ≤ 420px immer **3 Spalten** (Abstand 7px, Listenrand 10px); breiter: `repeat(auto-fill, minmax(120px, 1fr))` mit 10px Abstand,
  Listenrand 10px (Querformat) bzw. 24px (iPad/Desktop).

### To-do-Zeile
- Hintergrund `--tile`, Radius 15px, Innenabstand 13px 15px, Mindesthöhe 73px, Abstand 13px, 8px Abstand zwischen Zeilen.
- Links **Kreis** 19px, 2px weißer Rand (Check-off), dann Titel (15px, fett) und Meta-Zeile, rechts **Punkte „N P.“** in `--green` (12px, fett).
- **Meta-Zeile:** `Datum · Person · ↻ Wiederholung`, Teile mit „ · “ getrennt, fehlende Teile entfallen. Das Datum steht **nur** in der Gruppe
  „Überfällig“ (relativ: „Gestern“, „Letzten Montag“, sonst Datum) und „Später“ (Datum); in „Heute“/„Morgen“ sagt die Überschrift das Datum,
  in „Ohne Fälligkeit“ gibt es keins. Die Wiederholung zeigt „↻ “ plus Intervall in Worten („Jede Woche“, „Alle 2 Wochen“).
- **Gruppen** (jeweils mit Überschrift 14px, fett): **Überfällig** (`--late`), **Heute** (`--aqua`), **Morgen** (`--yellow`),
  **Später** (weiß – *nicht in der Vorschau, abgeleitet*, deckt Fälligkeiten nach morgen ab), **Ohne Fälligkeit** (weiß). Leere Gruppen entfallen.
  Innerhalb einer Gruppe bleibt die bestehende Sortierung (`domain/todoSort.ts`).
- Max. Breite einer Zeile auf iPad/Desktop 740px.

### Bottom-Leiste mit Aussparung + FAB
- Leiste 62px hoch, Hintergrund `--bar`, links/rechts 24px Rand; **runde Aussparung** in der Mitte:
  `background: radial-gradient(circle at 50% 4px, transparent 39px, var(--bar) 40px)`.
- Links **Menü** (3 Linien, 24px, weiß), rechts **Teilen** (3 verbundene Kreise, 24px, weiß). Auf Desktop (≥ 1024px) entfällt der Menü-Button
  (Platz bleibt), weil die Listenspalte dauerhaft sichtbar ist.
- **FAB**: 68px Kreis `--pop`, mittig, 4px unter der Oberkante, um die Hälfte nach oben versetzt, Schatten `0 6px 12px #0002`; Symbol
  **„Wagen“** (gebogener Pfeil + Wagen, **kein Plus, kein Text**), SVG `viewBox 0 0 48 48`, 46px, `stroke-width 3.6`, Farbe `--fab-ink`:
  ```
  <g><path d="M5 25l5-3.5 9 8 21-13-3-12"/><circle cx="27" cy="36" r="3.7"/><circle cx="39" cy="28.5" r="3.7"/></g>
  <path d="M5 16C7 5 19 5 25 16M25.8 9.5L25 16l-6.5-1"/>
  ```
  (Accessible Name bleibt „Eintrag hinzufügen“.)
- Die Liste hat unten genug Rand (≥ 54px), damit das letzte Element nicht unter Leiste/FAB liegt.

### Sheets und Dialoge
- Overlay `--overlay` + `blur(3px)`; Sheet unten angedockt: `--sheet`, Radius 24px 24px 0 0, Innenabstand 18px (unten 24px), `max-height: 100%`, scrollt intern.
- **Schließen-Kreis** oben rechts: 32px, `--close`, „×“ 22px.
- **Feld**: `--field`, Radius 12px, Innenabstand 11px 13px, Mindesthöhe 44px; Label darüber 12px/600 `--label`. Fokus: 2px `--aqua`-Ring (abgeleitet; die Vorschau zeigt Ansicht 34/35 so).
- **Segment-Choice** (Sprache, Listentyp, Zugriff): Container `--field`, Radius 15px, Innenabstand 4px; Segmente gleich breit, aktives Segment `--active`, Radius 11px, Text `--aqua`, fett.
- **Buttons**: Mindesthöhe 44px, Radius 14px, 14px/700, Abstand oben 12px. **Primär** `--pop` mit Text `--fab-ink`; **sekundär** `--tile` mit weißem Text.
  Zwei Buttons stehen nebeneinander mit 10px Abstand (sekundär links: „Abbrechen“/„Löschen“, primär rechts).
- Aufgaben-Formulare, Artikel bearbeiten, Wiederholung, Statistiken, Einstellungen, KI-Assistenten, Rechtstexte benutzen dasselbe Sheet.

### Drawer „Meine Listen“
- Breite 85% des Viewports (Smartphone), `--sheet`, Radius 0 23px 23px 0, Abstand 8px zwischen den Elementen; Titel 21px mit Schließen-Kreis.
- Listen-Eintrag: Box `--tile` (Radius 15px, Innenabstand 13px) mit **Typ-Icon** (Wagen = Einkauf, Checkliste = Aufgaben; 20px),
  Name (fett im aktiven Eintrag) und „Aktualisiert …“ (12px), rechts **Papierkorb**. **Aktiver Eintrag:** Hintergrund `--active`
  und **Koralle-Innenkante links** (`box-shadow: inset 4px 0 var(--pop)`). **Löschen bestätigen:** Papierkorb in `--danger`, darunter Hinweis
  „Erneut tippen, um „…“ zu löschen.“ in `--danger`.
- Darunter primär „＋ Neue Liste erstellen“, sekundär „Liste beitreten“, dann flexibler Abstand, **„Einstellungen ›“**, und ganz unten
  **„Impressum“ und „Datenschutz“ nebeneinander** (je 50% Breite, 11px, `--legal`, Trennlinie `#ffffff20` darüber).
- Desktop (≥ 1024px): derselbe Inhalt als **dauerhafte Spalte** (282px) links, ohne Schließen-Kreis, ohne Radius.

### Toasts / Notes
Schweben 110px über dem unteren Rand (über der Leiste), 12px Rand links/rechts, `--note`, Radius 15px, Innenabstand 13px, Schatten.
Text weiß, Aktion („Rückgängig“) rechts in `--aqua`, fett. Max. 3 gestapelt, 5s Timeout (bestehendes Verhalten). Fehler-/Offline-Hinweis mit
fetter Überschrift in `--aqua` und Fließtext darunter.

### Leerzustand „Alles erledigt!“
Mittig, 150px Abstand oben, großes Häkchen (72px, `--green`, Strich 1,4), Überschrift „Alles erledigt!“ (21px), in Aufgabenlisten darunter
der vorhandene Hinweistext (`todo.empty`). Für leere Einkaufslisten gilt derselbe Zustand ohne Hinweistext.

### Statistik-Sheets
- **Aufgaben:** pro Person Karte `--tile` (Radius 16px, Innenabstand 16px, Name 16px/700) mit vier Zeilen „Letzte Woche“, „Diese Woche“ (Balken 6px hoch, Spur `--track`,
  Füllung `--aqua` bzw. `--green`, Wert „9 / 10“ fett), „Nächste Woche“, „Gesamt“ (nur Wert).
- **Einkauf:** zwei Zählkarten („Einträge insgesamt hinzugefügt“, „Offene Einträge“) und „Am häufigsten hinzugefügt“ als Boxen mit Name,
  „Letzter Einkauf: …“, Durchschnitt und Zähler („27×“) in `--aqua`.

### Inline-Umbenennen mit Typ-Umschalter
Header-Titel wird zur Zeile `Titel │` mit „Speichern“ (`--aqua`, fett) rechts; darunter die Segment-Choice Einkaufsliste/Aufgabenliste.
(`AppHeader` rename mode + `ListTypeToggle`; bleibt inline, kein Vollbild-Modal.)

## 5. Responsive-Regeln

| Bereich | Regel |
| --- | --- |
| Smartphone 320–430px (Hochformat) | Eine Spalte Layout, Liste 3 Spalten bis 420px Breite (Kachelbreite ≈ 95px bei 320px, 126px bei 412px). 320px darf **nie horizontal scrollen**. 421–430px: Raster wie breiter (`auto-fill`, 3 Spalten à ≈ 130px), Icons 64px. |
| Smartphone Querformat (≈ 844×390) | Gleiche Komponenten, Raster `auto-fill` (≈ 6 Spalten), Icons 64px; Sheets sind höchstens so hoch wie der Viewport und scrollen intern; Kopf und Leiste bleiben stehen. |
| iPad ≈ 820px | Wie Smartphone, aber **breiteres Raster** (6 Spalten bei 820px, Listenrand 24px, Abstand 10px), Kopf-Innenrand links 30px, Leiste links/rechts 34px; To-do-Zeilen max. 740px breit; Drawer bleibt ein Overlay. |
| Desktop ab 1024px | **Dauerhaft sichtbare Listenspalte** links (282px, Inhalt wie Drawer, ohne Schließen-Kreis) und ohne Menü-Button in der Leiste; Inhalt füllt den Rest, Raster `auto-fill` (6 Spalten bei 1140px Gesamtbreite, mehr bei breiteren Fenstern). Ansichten 32/33. |
| Sicherer Bereich | Unterer Rand der Leiste berücksichtigt `env(safe-area-inset-bottom)` (heute vorhanden, beibehalten). |

Die Container-Abfrage der Referenz (`@container ref (min-width: 421px)`) entspricht „Viewport ≤ 420px“ in der App, solange die App die ganze
Breite füllt; auf Desktop mit Listenspalte zählt die Breite des Inhaltsbereichs.

## 6. Tastaturzustände (mobil)

Gilt für **alle** Dialoge mit Eingabefeldern (Artikel hinzufügen, Aufgabe hinzufügen/bearbeiten, Artikel bearbeiten, Neue Liste, Liste beitreten,
KI-Assistenten, Inline-Umbenennen). Referenzansichten: **34** „Artikel hinzufügen – Tastatur offen“ und **35** „Aufgabe hinzufügen – Tastatur offen“
(Tastatur als graue Fläche, Standard 300px).

1. **Das Sheet sitzt direkt über der Tastatur** (kein Abstand, keine Überdeckung): Unterkante des Sheets = Oberkante der Tastatur. Grundlage:
   `useKeyboardInset` (`apps/web/src/hooks/useKeyboardInset.ts`) schreibt `--keyboard-inset` = `innerHeight − visualViewport.height − visualViewport.offsetTop`
   (reagiert auf `visualViewport` `resize`/`scroll`, `window` `resize`/`orientationchange`). Das Sheet nutzt diese Variable
   (`bottom`/`max-height: calc(100dvh − var(--keyboard-inset))`); neue Layout-Logik darf `visualViewport` nicht noch einmal separat abonnieren.
2. **Die Eingabe steht oben im Sheet** (Titel + fokussierte Eingabe bleiben fixiert, nie unter der Tastatur und nie außerhalb des sichtbaren Bereichs).
3. **Genau ein Scrollbereich** unter der Eingabe: Vorschläge (Artikel) bzw. die restlichen Felder und Buttons (Aufgabe) scrollen darin bis zum **letzten Element**;
   kein zweiter verschachtelter Scrollbereich, nichts bleibt abgeschnitten oder unerreichbar. Der Scrollbereich hat `min-height: 0` und nimmt den Rest der Höhe (`flex: 1`).
4. **iOS-Fokus:** Der Fokus auf die Eingabe muss **synchron im Tap-Handler** gesetzt werden (iOS öffnet die Tastatur nur dann); `flushSync` in `App.tsx`
   und `AddItemDialogHandle.focusInput` bleiben unverändert erhalten. Dialoge fokussieren ihre erste Eingabe sofort beim Öffnen.
5. Landscape mit Tastatur: Resthöhe kann kleiner als der feste Kopfteil sein; mindestens die Eingabezeile bleibt sichtbar, der Scrollbereich darf auf 0 schrumpfen
   (Entscheidung 5, Abschnitt 9).
6. Die **Simulation** im Vergleich/Test (visualViewport überschreiben, `resize`/`scroll` feuern, graue Fläche) ist keine echte Tastatur; echte Geräte
   (iOS Safari, Android Chrome, Firefox) müssen am Ende manuell geprüft werden.

## 7. Weitere Zustände

- Fokus: 2px `--aqua`-Ring (Felder). Gedrückt: Kachel/Zeile `opacity .8` bzw. Scale 0,96 (wie heute).
- Deaktiviert: Hinzufügen/Speichern ohne Titel bleibt deaktiviert (Opazität 0,5 – abgeleitet, Vorschau zeigt keinen Zustand).
- Bewegung reduziert (`prefers-reduced-motion`): Animationen wie heute abgeschaltet.

## 8. Die 36 Ansichten → App-Komponente / Zustand

`#` = `?view=` der Referenz. Die gleiche Zuordnung nutzt der visuelle Vergleich (`apps/web/e2e/visual/views.ts`, Spalte „Zustand“ dort als `setup`).
Aktive Liste: Aufgaben-Ansichten laufen in der Liste „Haushalt“ (To-do), Einkaufs-Ansichten in „Einkaufsliste“.

| # | Ansicht | App-Komponente(n) | Zustand |
| --- | --- | --- | --- |
| 0 | Aufgabenliste | `App` → `TodoList`/`TodoRow`, `AppHeader`, `BottomBar` | To-do-Liste aktiv, Gruppen Überfällig/Heute/Morgen/Ohne Fälligkeit |
| 1 | Aufgabe hinzufügen | `TodoFormModal` (mode add), `useTodoDialog` | FAB in To-do-Liste, Felder ausgefüllt |
| 2 | Aufgabe bearbeiten | `TodoFormModal` (mode edit) | Long-Press auf Zeile |
| 3 | Wiederholung | `TodoFormModal` → `RecurrenceInput` | Bearbeiten, Wiederholung ein, Intervall/Wochentag/Anker sichtbar |
| 4 | Aufgabenstatistik | `TodoStatsModal` | Statistik-Button im Header |
| 5 | Aufgabe erledigt | `TodoList` + `ToastStacks` (Undo-Toast „… erledigt.“) | Check-off, Zeile verlässt die Liste |
| 6 | Alles erledigt | `TodoList` (Leerzustand `todo-list__empty`) | keine offenen Aufgaben |
| 7 | Einkaufsliste | `App` → `ItemGrid`/`ItemCard`, `AppHeader`, `BottomBar` | Einkaufsliste aktiv, nach Kategorie gruppiert |
| 8 | Artikel hinzufügen | `AddItemDialog` (Vorschlags-Karten), `useAddItemDialog` | FAB, leere Eingabe, Vorschläge |
| 9 | Artikel bearbeiten | `EditItemModal`, `useEditItemDialog` | Long-Press auf Kachel |
| 10 | Doppelter Artikel | `AddItemDialog` (`DuplicatePreviewCard`) | Name bereits auf der Liste getippt |
| 11 | Einkaufsstatistik | `ListStatsModal` | Statistik-Button im Header |
| 12 | Artikel gelöscht | `ItemGrid` (Exit-Animation) + `ToastStacks` (Undo-Toast) | Check-off |
| 13 | Leere Einkaufsliste | `App` → `ItemGrid` ohne Einträge | keine Einträge |
| 14 | Meine Listen | `ListsDrawer` | Drawer offen |
| 15 | Neue Liste | `CreateListModal` (+ `ListTypeToggle`), `useCreateListDialog` | Drawer → „Neue Liste erstellen“ |
| 16 | Umbenennen & Typ | `AppHeader` (Rename-Modus) + `ListTypeToggle` | Tippen auf den Titel |
| 17 | Löschen bestätigen | `ListsDrawer` (`drawer__delete--confirm`, Hinweis) | Papierkorb einmal getippt |
| 18 | Liste beitreten | `JoinListModal`, `useJoinListDialog` | Drawer → „Liste beitreten“ |
| 19 | Einladung auf iOS | `InviteLandingModal`, `useInviteLanding` | iOS-Browser-Tab mit `?shareToken=` |
| 20 | Link geteilt | `BottomBar` Teilen-Button, `useShareList`, `ToastStacks` (App-Toast) | Teilen → Zwischenablage-Fallback |
| 21 | Offline | `BottomBar` Offline-Badge + Tooltip, `ToastStacks` | Backend nicht erreichbar |
| 22 | Einstellungen | `SettingsModal` | Drawer → „Einstellungen“ |
| 23 | Sprachvorschlag | `LanguageSuggestionModal`, `useLanguageSuggestion` | kürzlich hinzugefügte Artikel passen zu anderer Sprache |
| 24 | KI-Assistenten | `AiConnectorsModal` (Liste) | Einstellungen → „KI-Assistenten verbinden“, ein Connector |
| 25 | Assistent verbinden | `AiConnectorsModal` (Formular, neu) | „Hinzufügen“ |
| 26 | Verbindung bearbeiten | `AiConnectorsModal` (Formular, bearbeiten) | „Bearbeiten“ |
| 27 | Connector-URL | `AiConnectorsModal` (URL-Ansicht) | nach „URL erstellen“ |
| 28 | Impressum | `LegalModal` (imprint) | Drawer-Link |
| 29 | Datenschutz | `LegalModal` (privacy) | Drawer-Link |
| 30 | iPad · Einkauf | `App`-Layout ~820px, `ItemGrid` breit | 820×1180, Hochformat, mehr Artikel |
| 31 | iPad · Aufgaben | `App`-Layout ~820px, `TodoList` | 820×1180 |
| 32 | Desktop · Einkauf | `App`-Layout ≥ 1024px: dauerhafte `ListsDrawer`-Spalte + `ItemGrid`, kein Menü-Button | 1140×780 (Vorschau), real 1280/1440 |
| 33 | Desktop · Aufgaben | wie 32 mit `TodoList` | wie 32 |
| 34 | Artikel hinzufügen – Tastatur offen | `AddItemDialog` + `useKeyboardInset` | Mobil, Tastatur offen, 12 Vorschläge |
| 35 | Aufgabe hinzufügen – Tastatur offen | `TodoFormModal` + `useKeyboardInset` | Mobil, Tastatur offen, Titel fokussiert |

Quer durch alle Ansichten: `Modal.tsx` ist das Gerüst der Dialoge (alle Sheets der Referenz), `usePopupStack` bleibt für **jedes** Overlay Pflicht.

## 9. Bewusste Abweichungen von der Vorschau und Entscheidungen

Abweichungen (in `brise-reference.html` umgesetzt):

1. **Text-Regel** statt fester Kachelhöhe: Name 15px/2 Zeilen, Menge 13px/1 Zeile, Icon 56/64px, Kachelhöhe wächst (Vorschau: feste 111px, Name 13px, Menge 12px, Icon 46px).
   Die App setzt Name 15px/Menge 13px schon heute; die Regel hält das fest.
2. **Gruppe „Später“** fehlt in der Vorschau; sie ist als weiße Überschrift ergänzt (Fälligkeit nach morgen, Datum in der Meta-Zeile).
3. **Vorschau-Steuerung und Beispieldaten** (Seitenleiste, Select, Pfeile, Lea/Daniel/Haushalt …, „20.12.2026“) sind nicht Teil der App.
4. **Kontrast-Korrektur** `--active` (Abschnitt 2).
5. **Raster breiter als 420px** (Querformat, iPad, Desktop) ist in der Vorschau nur für die „Große Bildschirme“-Ansichten festgelegt (6 Spalten); die Referenz verallgemeinert auf
   `auto-fill, minmax(120px, 1fr)`.
6. **Titelgröße** konstant 25px (Vorschau: 22px unter 610px Fensterbreite – Artefakt der Vorschau-Seitenleiste).
7. **Tastatur-Ansichten 34/35** sind neu (die Vorschau hat keine); Fokus-Ring `--aqua` ebenfalls.
8. **Funktionen, die die Vorschau nicht zeigt**, bleiben erhalten und bekommen den Brise-Stil: Pull-to-Refresh-Anzeige, Backend-Spinner/Offline-Badge mit Tooltip
   (Vorschau zeigt eine Note), Drawer-Swipe-Zone, Zuletzt-zugewiesen-Chips im Aufgaben-Formular, Wiederholungs-Details (`RecurrenceInput`), Duplikat-Warnkarte,
   Sync-/Backend-Log-Panel (nur Entwicklung).
9. **Sheet-Vorschläge** (Ansichten 8, 10, 34): Namen folgen der Text-Regel (15px/2 Zeilen, Menge 13px); die Icons sind **nicht kleiner als heute** in der App
   (`.add-dialog .item-icon`: `clamp(42px, 16vw, 60px)`, also 60px ab 375px Breite, 57,6px bei 360px, 51,2px bei 320px), die Referenz nutzt `clamp(42px, 16cqw, 60px)`
   (Vorschau: 37px; Entscheidung 4).
10. **Kategorie-Überschriften** folgen den Kategorie-IDs der App (Entscheidung 1), nicht der Vorschau: statt „Obst & Gemüse · Kühlregal · Brot & Vorrat“ zeigt die Referenz
    „Obst & Gemüse · Brot & Backwaren · Kühlregal · Getreide, Nudeln & Nüsse · Getränke“; innerhalb einer Kategorie sortiert die App nach Name (Käse, Milch, Sahne statt Milch, Sahne, Käse).

Umsetzung des Drawers und der breiten Layouts (Abweichungen/Festlegungen der App, PR „Drawer + Responsive“):

11. **Drawer-Breite** 85 % des Viewports, höchstens 380 px (die 85 % der Referenz gelten nur für Smartphones; auf dem iPad wären es ~700 px). Listennamen im Drawer
    umbrechen auf bis zu zwei Zeilen statt in einer Zeile abzuschneiden (Text-Regel: weniger Platz neben Typ-Icon und Papierkorb als vor dem Redesign).
12. **Breakpoints:** dauerhafte Listenspalte ab Viewport-Breite 1024 px (`useListsColumn`); iPad-Ränder (Liste 24, Kopf 30, Leiste 34, To-do-Zeilen max. 740) ab 700 px Breite
    **und** 600 px Höhe sowie in der Desktop-Ansicht — ein Smartphone im Querformat (844×390) ist so breit wie ein iPad, behält aber die Smartphone-Ränder (Liste 10 px).
13. **Dauerhafte Spalte:** kein Popup (nicht im Popup-Stack, keine Back-Geste, kein Backdrop), Reihenfolge nach einer Recency-Momentaufnahme (beim Erscheinen und wenn sich die Menge der Listen ändert; Auswählen sortiert nicht um), „Aktualisiert …“ wird minütlich neu berechnet.
    Ein beim Verbreitern offener Overlay-Drawer wird geschlossen, nicht übernommen.
14. **Überschriften** (Kategorie und To-do-Gruppe) haben Zeilenhöhe 1,35 wie in der Referenz (erbt dort die Seitenzeilenhöhe).

Entscheidungen des Koordinators zu den früher offenen Punkten (verbindlich):

1. **Kategorie-Überschriften** (überholt, siehe Abschnitt 4: die App zeigt keine mehr)**:** **eine Überschrift pro Kategorie-ID** in der bestehenden Reihenfolge `categoryOrderById` (Obst & Gemüse 1, Brot 2, Milch/Käse 3, Fleisch/Fisch 4,
   Getreide 5, Gewürze/Konserven 6, Süßes/Snacks 7, Getränke 8, Haushalt 9, TK 10, Sonstiges 11). Die **Sortierung bleibt unverändert**. Neue i18n-Strings de/en/es pro Kategorie;
   de-Labels: `fruitsVegetables` „Obst & Gemüse“, `bread` „Brot & Backwaren“, `milkCheese` „Kühlregal“, `meatFish` „Fleisch & Fisch“, `cereals` „Getreide, Nudeln & Nüsse“ (so in der App seit #411: die Kategorie enthält auch Nüsse),
   `spicesCanned` „Gewürze & Konserven“, `sweetsSnacks` „Süßes & Snacks“, `beverages` „Getränke“, `household` „Haushalt“, `convenienceProductFrozen` „Tiefkühl & Fertiggerichte“,
   `other` „Sonstiges“ (Kategorien vorher im Mapping prüfen und passend formulieren). Leere Kategorien entfallen. Die Referenz zeigt deshalb eine bewusste Abweichung von der
   Vorschau-Reihenfolge (Abweichung 10).
2. **To-do-Reihenfolge** innerhalb der Gruppen: wie `domain/todoSort.ts` (die Vorschau zeigt „Paket abholen“ vor „Bettwäsche wechseln“; die App nicht).
3. **Inter** wird **nicht** mit der App ausgeliefert (keine neuen Assets/Gewichte; `font-family` bleibt wie heute, Fallback `system-ui`). Nur der visuelle Vergleich bindet Inter ein.
4. **Vorschlags-Icons** im Hinzufügen-Dialog: nicht kleiner als heute (gemessen: `clamp(42px, 16vw, 60px)`, keine Regression); die Text-Regel gilt auch dort.
5. **Querformat mit Tastatur:** Die Eingabezeile bleibt immer sichtbar, der Scrollbereich darf auf 0 schrumpfen, nichts überlagert sich.
6. **Milch/Sahne-Icons:** kein Teil des Redesigns (Vorschau `bottle.svg`/`cream.svg`, Mapping `tetrapack.svg`/`cup.svg`); der Vergleich seedet die Vorschau-Icons.
7. **Token-Namen** exakt wie in Abschnitt 2 als CSS-Variablen auf `:root` (`--paper`, `--tile`, `--bar`, `--pop`, `--fab-ink`, `--sheet`, `--field`, `--active`, `--overlay`, `--note`,
   `--track`, `--label`, `--legal`, `--aqua`, `--yellow`, `--green`, `--danger`, `--late`, `--close`). Das Grundgerüst-PR der App definiert sie; parallele PRs referenzieren sie immer
   mit Fallback (`var(--late, #ffb7b2)`) und definieren sie nicht selbst.

Weiterhin zu beachten: **Typ-Icons** Wagen/Checkliste im Drawer entsprechen den Linien-Icons der Vorschau (`svg('M2 4h3l3 12h11l3-9H6M10 20h.1M18 20h.1')`, `svg('M2 6l2 2 4-5M11 6h10M2 16l2 2 4-5M11 16h10')`).

## 10. Visueller Vergleich (on demand, nicht in CI)

```bash
npm run test:visual -w apps/web                                 # alle Ansichten × Viewports
VISUAL_VIEWS=7,8 VISUAL_VIEWPORTS=390x844 npm run test:visual -w apps/web   # Ausschnitt
npm run test:visual:baseline -w apps/web                        # echte toHaveScreenshot-Baselines (erst für das finale Design)
```

- Pro Fall: App-Screenshot, Referenz-Screenshot (`brise-reference.html?view=…&chrome=0`), Diff-Bild (pixelmatch) und Diff-% unter `apps/web/test-results/visual/` (gitignored);
  Zusammenfassung in `report.md`/`report.json` (Diff-% je Ansicht × Viewport, horizontaler Überlauf `↔`, abgeschnittener Text `✂`, Dialog-Geometrie bei offener Tastatur).
- Gleiche Schrift (`@fontsource/inter`), gleiche Daten (Vorschau-Daten, per IndexedDB-Seed), gleiche Zeit (`page.clock.setFixedTime`, Sonntag 20.12.2026 10:00 Berlin), Sprache de.
- Zuordnung Ansicht → App-Zustand: `apps/web/e2e/visual/views.ts` (spätere PRs erweitern sie, wenn sich Markup/Labels ändern); Daten: `data.ts`; Viewports: `viewports.ts`.
- **Tastatur ist simuliert** (visualViewport-Höhe überschrieben + graue Fläche), keine echte Tastatur.
- Der Vergleich ist ein **Messinstrument**, kein Gate: Diff-Anteile sinken mit dem Redesign, erreichen wegen Schrift-Rendering, Icons und Daten aber nie exakt 0 %.
