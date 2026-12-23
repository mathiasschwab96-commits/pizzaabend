# Pizzaabend – Regeln für die Weiterentwicklung

Pizzaabend ist eine offline-fähige PWA (Vanilla JS, ES-Module, IndexedDB, optional PeerJS/WebRTC zwischen zwei Geräten).
Statisch gehostet auf GitHub Pages, keine Build-Tools, keine Frameworks. Überblick: `README.md`, Einsteiger: `ANLEITUNG.txt`.

## Oberste Regel: Vorhandene Daten und Sicherungen bleiben IMMER gültig

Jede Sicherungsdatei und jeder Datenstand auf einem Gerät muss mit jeder späteren App-Version weiter funktionieren.
Lässt sich eine neue Angabe nicht sicher ableiten, wird nichts geraten oder stillschweigend verworfen.

### Pflicht-Checkliste bei jeder Änderung an gespeicherten Daten
1. `db.js`: `SCHEMA` um 1 erhöhen und die Versionsgeschichte im Kopfkommentar ergänzen.
2. Die passende `norm…`-Funktion erweitern (`normIngredient`, `normOrder`, `normItem`, `normDay`, `normHistory`,
   `normSettings`, `normDevice`, `normRemote`, `normOrderLog`):
   - nur ergänzen/umrechnen, nie Daten löschen; `...o` am Anfang (unbekannte Felder bleiben erhalten) nie entfernen,
   - idempotent (mehrfach ausführbar ohne Schaden),
   - Felder nie umbenennen oder entfernen, ohne den alten Namen weiter zu lesen.
3. `schema` wird beim Normalisieren auf `max(SCHEMA, schema)` gesetzt – eine höhere Kennung aus einer neueren
   Version nie herabsetzen.
4. Alle Daten von außen laufen durch die `norm…`-Funktionen: Sicherung (`importBackup`), Gerätekopplung
   (`addOrder` am Backgerät, `setRemote` am Bestellgerät), Daten beim Start (`loadAll`). Neue Datenwege genauso.
5. Sync-Nachrichten (`sync.js`) tragen `schema`. Neue Nachrichtentypen nur ergänzen; unbekannte Typen ignorieren
   beide Seiten. Backgerät und Bestellgerät können kurz unterschiedliche Versionen haben.
6. IndexedDB-Speicherbereiche nur über `DB_VERSION` + `onupgradeneeded` ergänzen, nie löschen.

## Bei JEDEM Update
- `CACHE` in `sw.js` erhöhen (z. B. `pizzaabend-v1.0.1`) – sonst bekommen installierte Geräte das Update nicht.
- `VERSION` in `app.js` gleich mitziehen.
- Neue Dateien in `ASSETS` in `sw.js` eintragen (sonst offline nicht verfügbar).
- `ANLEITUNG.txt` / `README.md` anpassen, wenn sich Bedienung, Einrichtung oder Extras ändern.

## Bedienung (Grundprinzip)
- Gäste bedienen die App zum ersten Mal: jeder Bildschirm eine Aufgabe, ein klarer Hauptknopf, Touch-Flächen ≥ 48 px,
  keine versteckten Gesten, kein Long-Press, keine Menüs für Gäste. Drag & Drop nur im Back-Modus und in der Liste
  „Belag-Reihenfolge“ (⚙️), nie für Gäste (`drag.js`).
- Admin-Funktionen nur über ⚙️. Kleinigkeiten ohne Bestätigungsdialog, dafür mit „Rückgängig“ (Toast).
- Android-Zurück: `popstate` in `app.js` → offenes Fenster schließen bzw. `view.back()`; nie die App verlassen.
- Animationen < ~600 ms, nie blockierend, über `motionOK()` (fx.js) an „Animationen“-Schalter und
  `prefers-reduced-motion` gekoppelt. Töne über `sfx()`, Vibration über `buzz()` – beide abschaltbar.

## Weitere Hinweise
- Alle sichtbaren Texte auf Deutsch.
- Elemente mit `h()` aus `ui.js` bauen (`null`/`false` werden übersprungen). Achtung: natives `append`/`replaceChildren`
  macht aus `null` den Text „null“.
- Ansichten (`setup`, `order`, `bake`, `pair`, `welcome`) haben `mount(main)`, optional `unmount()` und `back()`.
  Navigation über `emit('nav', name)`.
- Bestellungen enthalten eine Kopie der Zutaten (`items`), damit sie lesbar bleiben, auch wenn Zutaten später
  geändert/gelöscht werden. Reihenfolge der Warteschlange = Reihenfolge in `S.day.orders` (Status `queued`).
- Bestellstatus: `queued` → `oven` (nur mit „Zu zweit backen“, `S.settings.duo`) → `done`. Pizzen im Ofen bleiben auch
  sichtbar, wenn der Schalter ausgeht. „Zurück“ = `undoLastStep()` (jüngstes `ovenAt`/`doneAt`).
- Belag-Reihenfolge: `pos`/`posCold` an der Zutat, `null` = Vorschlag nach Namen (`HOT_ORDER`/`COLD_ORDER` in `store.js`).
  Sortiert wird erst beim Anzeigen (`sortItems`), nie in der Bestellung selbst.
- Zutaten-Symbole: `draw` = Schlüssel aus `drawings.js` (leer = Emoji aus `icon`). Anzeige immer über `symbol(item)`,
  Zeichnung auf der Pizza über `drawKind(item)`. Schlüssel nie umbenennen oder entfernen (stehen in Sicherungen);
  unbekannte Schlüssel bleiben gespeichert und fallen auf Emoji bzw. Namenserkennung zurück. Neue Zeichnung: `SHAPE`, `COUNT`,
  `KINDS` und `DRAWINGS` ergänzen.
- Die Pizza soll immer an eine Pizza Napoletana erinnern (hoher, luftiger Rand mit Leopardenflecken).
- Schalter immer über `opt('…')` lesen, wenn sie auch am Bestellgerät gelten; sie kommen dort als `opts` mit der
  Zutatenliste. Fehlen sie (ältere Küche), gilt das alte Verhalten (`OLD_OPTS`). Nach Änderung `emit('settings')`.
- Andere Apps liegen unter derselben Adresse: im Service Worker nur Speicher mit eigenem Präfix löschen.
- Halbfertige Gästebestellung (Entwurf) liegt bewusst nur in `sessionStorage` (`pizzaabend-entwurf`, 15 Min.) –
  flüchtiger Zustand, kein Teil von Datenversion/Sicherung.
- Fehlbedienungsschutz: „Fertig gebacken“/„Zurück“ im Back-Modus mit Tipp-Sperre je Knopf (`tapLocked`, 0,8 s);
  Würfeln und „Alle/Keine“ mit Rückgängig. Das Backgerät quittiert Bestellungen erst nach dem Speichern.
- `lib/peerjs.min.js` ist PeerJS 1.5.4 (MIT). Beim Aktualisieren lokal ersetzen, nicht per CDN einbinden.
- Textdateien unter Windows nie mit `Get-Content`/`Set-Content` ohne `-Encoding UTF8` umschreiben (Umlaute!).
- Testen: lokaler Server (z. B. `python -m http.server`), zwei verschiedene Ports = zwei getrennte „Geräte“ für den
  Zwei-Geräte-Modus. Vor dem Neuladen den Service Worker abmelden, sonst kommen alte Dateien aus dem Cache.
