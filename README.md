# JSON Validator

Prüfe neue JSON-Lieferungen gegen einen wiederverwendbaren Regelsatz. Daten, Regeln und Prüfung werden im Browser verarbeitet. Die Oberfläche verwendet Next.js, React, TypeScript, Tailwind CSS, shadcn/ui und Monaco.

## Lokal starten

```bash
npm ci
npm run dev
```

Öffne [localhost:3000](http://localhost:3000).

## Eine Lieferung prüfen

1. Füge JSON in **Input JSON** ein oder öffne eine JSON-Datei. Beim Start sind Beispieldaten und ein Regelsatz geladen.
2. Erstelle über **Neu** einen leeren Regelsatz oder verwende **Laden** für eine vorhandene `.rules.json`-Datei. Wähle für Regeln pro Datensatz den Array-Pfad aus, etwa `$.data.customers` oder `$` für ein Array auf oberster Ebene.
3. Lege mit **Regel hinzufügen** Regeln für das Dokument oder für jeden Datensatz an. Feldpfade sind relativ zum jeweiligen Ziel, etwa `billingAddress.country` oder `addresses[0].type`. Verwende `["postal-code"]` für Schlüssel mit Sonderzeichen.
4. **Prüfen** zeigt alle Verstöße mit JSON-Pfad, Erwartung und gefundenem Wert. **Speichern** lädt den Regelsatz als JSON-Datei mit Formatversion 1 herunter.
5. Lade den Regelsatz bei der nächsten Lieferung und prüfe das neue JSON.

## Regelarten

- Feld muss vorhanden sein oder einen bestimmten JSON-Typ haben.
- Wert muss exakt übereinstimmen oder in einer Liste erlaubter Werte vorkommen. Der Vergleich berücksichtigt den JSON-Typ und bei Arrays die Reihenfolge.
- Text muss eine Zeichenfolge enthalten oder eine Zahl muss innerhalb inklusiver Grenzen liegen.
- Ein Array muss einen Wert enthalten, ausschließlich erlaubte Werte enthalten oder mindestens ein Objekt mit einem passenden Feld enthalten.
- Jede Regel kann von einem typgenauen Vergleich mit einem weiteren Feld abhängen.

Bei einer Wertregel steuert **Feld muss vorhanden sein**, ob ein fehlendes Feld als Verstoß gilt. `null` gilt als vorhandener JSON-Wert. In der Regeldatei werden der Name, der Array-Pfad und die Regeln gespeichert.

`npm run build` erstellt den Produktionsbuild.
