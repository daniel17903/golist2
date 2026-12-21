# Design „Brise“

Verbindliche Gestaltungsreferenz für das Redesign der GoList-Web-App.

| Datei | Zweck |
| --- | --- |
| [`brise-reference.md`](./brise-reference.md) | **Verbindliche Spezifikation** (Tokens, Typografie, Komponenten, Responsive, Tastatur, Ansichten → Komponenten, Abweichungen) |
| [`brise-reference.html`](./brise-reference.html) | Die Referenz zum Anschauen: 36 Ansichten in Brise-Farben (`?view=<n>&chrome=0` rendert nur eine Ansicht bildschirmfüllend) |
| [`baseline-current.md`](./baseline-current.md) | Messung des Ist-Zustands (App vor dem Redesign) gegen die Referenz |
| `reference/GoList-Fjord.html` | Original-Vorschau (Fjord-Farben, 34 Ansichten) – unverändert |
| `reference/GoList-Fjord-Vergleich.html` | Original-Farbvergleich (Brise, Symbol „Wagen“) – unverändert |

## Unveränderte Originale (Prüfsummen)

Die beiden Dateien in `reference/` sind byte-identische Kopien der Originale; nicht bearbeiten.

```
ec148441573f7a8e53a1e24f67aea36e25a59ddbd6ba8109097cda7c356cd818  reference/GoList-Fjord.html
1b97c3bc4fee503b7ddba56515e74bc2359b7c49df2ccf36f0c2c670f9ca03e7  reference/GoList-Fjord-Vergleich.html
```

Prüfen: `cd docs/design/brise && sha256sum reference/*.html`.

## Visueller Vergleich App ↔ Referenz

`npm run test:visual -w apps/web` (on demand, nicht in CI) – Details in `brise-reference.md` Abschnitt 10 und in `AGENTS.md`.
