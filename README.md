# JSON Validator

Prüfe JSON-Lieferungen im Browser gegen wiederverwendbare Regeln. Die Oberfläche verwendet Next.js, React, TypeScript, Tailwind CSS, shadcn/ui und Monaco.

## Lokal starten

```bash
npm ci
npm run dev
```

Öffne [localhost:3000](http://localhost:3000).

## Produktdaten prüfen

1. Füge die Backend-Daten in **Input JSON** ein oder lade eine JSON-Datei. Unter **Datensatzquelle** wählst du bei Bedarf den Array-Pfad, etwa `$.data.products`. Für ein Array auf oberster Ebene verwende `$`.
2. Erstelle über **Regelgruppe hinzufügen** einen gemeinsamen Filter wie `CfgID_s = "Batten"`. Weitere Gruppen können zum Beispiel Regeln für `Track` oder `Diffuser` enthalten.
3. Klicke in der Gruppe auf **Regel hinzufügen** und wähle Feld und Prüfung. Für **Erlaubte Werte** kannst du **Zahlen** auswählen und `1000, 1500` oder `[1000, 1500]` einfügen. Verwende **Textwerte** für Backend-Codes wie `TL840` und **JSON-Liste** für gemischte Typen.
4. Über **Anzahlregel** prüfst du eine exakte Stückzahl, etwa ob in der Batten-Gruppe genau 54 Datensätze `V_Bal = "V_HFI"` enthalten. In den Regelsatzoptionen kannst du eine Anzahlregel für alle Datensätze anlegen.
5. Über **Prüfen** siehst du die Treffer je Gruppe und die Verstöße. Wähle im **Identifikationsfeld** einen Pfad wie `matnr`, `id` oder `title`. Unter **Fehlerliste JSON** lädst du alle Verstöße mit Identifikation, Pfad, Erwartung und gefundenem Wert herunter. Bei Anzahlabweichungen enthält der Export den gezählten Wert und den Gruppenfilter, sofern vorhanden.
6. Mit **Speichern** lädst du den Regelsatz für die nächste Lieferung herunter. **Laden** akzeptiert die Formatversionen 1 und 2.

Wenn eine Regel in **Alle Datensätze** bereits einen einzelnen Pflichtwert festlegt, verwende sie über **Als Gruppenfilter verwenden** als Filter und übernimm die übrigen Datensatzregeln in die Gruppe.

## Weitere Prüfungen

- Regeln unter **Alle Datensätze** gelten ohne Gruppenfilter. Über die Regelsatzoptionen kannst du auch eine Regel für das ganze Dokument anlegen.
- Unter **Weitere Optionen** kannst du fehlende Felder erlauben oder die Regel zusätzlich auf einen Artikel begrenzen, etwa mit `matnr = "22676751"`. Der zusätzliche Filter und der Gruppenfilter müssen beide zutreffen.
- Die Prüfung vergleicht JSON-Werte typgenau. Die Zahl `840` und der Text `"840"` sind verschiedene Werte. `null` gilt als vorhandener Wert.
- Feldpfade sind relativ zum jeweiligen Ziel, etwa `spec.length`, `variants[0].length` oder `["length-mm"]`.

`npm run build` erstellt den Produktionsbuild.
