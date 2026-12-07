# JSON Validator

Prüfe JSON-Lieferungen im Browser gegen wiederverwendbare Regeln. Die Oberfläche verwendet Next.js, React, TypeScript, Tailwind CSS, shadcn/ui und Monaco.

## Lokal starten

```bash
npm ci
npm run dev
```

Öffne [localhost:3000](http://localhost:3000).

## JSON-Daten prüfen

1. Füge deine Daten in **Input JSON** ein oder lade eine JSON-Datei. Unter **Datensatzquelle** wählst du bei Bedarf den Array-Pfad, etwa `$.data.items`. Für ein Array auf oberster Ebene verwende `$`.
2. Erstelle über **Regelgruppe hinzufügen** einen gemeinsamen Filter wie `type = "standard"`. Weitere Gruppen können eigene Regeln für andere Werte desselben Felds enthalten.
3. Klicke in der Gruppe auf **Regel hinzufügen** und wähle Feld und Prüfung. Unter **Erlaubte Werte** wählst du das Wertformat. Verwende **Textwerte** für Werte wie `active`, **Zahlen** für Listen wie `1, 2, 3` und **JSON-Liste** für JSON-Arrays wie `[1, 2, 3]` oder `[1, "active"]`.
4. Über **Prüfen** siehst du die Treffer je Gruppe und die Verstöße. Wähle ein Identifikationsfeld wie `id` und ergänze bei Bedarf über **Feld hinzufügen** weitere Pfade wie `name` oder `metadata.externalId`. Mit **JSON** oder **CSV** lädst du die englische Fehlerliste mit den gewählten Identifikationswerten, dem betroffenen Feld, den erwarteten Werten, dem Ist-Wert und einem Korrekturhinweis herunter. JSON bündelt die Fehler pro Datensatz, CSV enthält eine Zeile pro Fehler.
5. Mit **Speichern** lädst du den Regelsatz für die nächste Lieferung herunter. **Laden** akzeptiert die Formatversionen 1 und 2.

Wenn eine Regel in **Alle Datensätze** bereits einen einzelnen Pflichtwert festlegt, verwende sie über **Als Gruppenfilter verwenden** als Filter und übernimm die übrigen Datensatzregeln in die Gruppe.

## Weitere Prüfungen

- Regeln unter **Alle Datensätze** gelten ohne Gruppenfilter. Über die Regelsatzoptionen kannst du auch eine Regel für das ganze Dokument anlegen.
- Unter **Weitere Optionen** kannst du fehlende Felder erlauben oder die Regel zusätzlich auf einen einzelnen Datensatz begrenzen, etwa mit `id = "1001"`. Der zusätzliche Filter und der Gruppenfilter müssen beide zutreffen.
- Aktiviere bei **Erlaubte Werte** die Option **Fehlende erlaubte Werte melden**, wenn jeder erlaubte Wert mindestens einmal vorkommen soll. Der Prüfbericht zeigt fehlende Werte als Hinweise für die Gruppe beziehungsweise den Filter der Regel an.
- Die Prüfung vergleicht JSON-Werte typgenau. Die Zahl `2` und der Text `"2"` sind verschiedene Werte. `null` gilt als vorhandener Wert.
- Feldpfade sind relativ zum jeweiligen Ziel, etwa `metadata.source`, `entries[0].status` oder `["external-id"]`.

`npm run build` erstellt den Produktionsbuild.
