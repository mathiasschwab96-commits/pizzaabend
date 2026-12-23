# 🍕 Pizzaabend

Installierbare Web-App (PWA) für Pizzaabende mit Gästen: Die Gäste stellen ihre Pizza selbst zusammen,
du bekommst eine Warteschlange mit Checklisten und backst eine nach der anderen.
Kein Login, keine Cloud, kein eigener Server – läuft als statische Seite auf GitHub Pages.

Adresse (nach dem Hochladen): https://mathiasschwab96-commits.github.io/pizzaabend/

## Funktionen

**Ablauf in 3 Phasen** – 1 Zutaten → 2 Bestellungen → 3 Backen

| Phase | Wer | Was |
|---|---|---|
| 1 Zutaten | du | Zutaten antippen, die heute da sind · ⭐ Standardzutaten · neue Zutat (Name, Vegetarisch / Fleisch & Fisch, ❄️ kalt, gezeichnetes Symbol oder Emoji) · bearbeiten/löschen (mit Rückgängig) |
| 2 Bestellen | Gäste | Name → Belag (große Kacheln, Vegetarisch 🌱 / Fleisch & Fisch 🥩 getrennt, ❄️ kalte Zutaten markiert, Standardzutaten vorausgewählt, alles Gewählte sammelt sich oben unter „Schon drauf ✅“) → Wunsch (Notiz mit Schnellwahl) → Check → Fertig |
| 3 Backen | du | Warteschlange mit Drag & Drop (☰), 🎲 Würfeln, zu zweit backen: „🔥 Im Ofen“ (mit den kalten Zutaten) und „👩‍🍳 Jetzt belegen“ gleichzeitig, Zutaten in Belag-Reihenfolge zum Abhaken, Notiz hervorgehoben, „Pizza 3 von 8“, Vorschau der nächsten, Erledigt-Liste mit Zurückholen, Bildschirm bleibt an |

**Geräte-Modi** (beim ersten Start wählen, jederzeit über ⚙️ änderbar)
- **Ein Gerät:** alles auf einem Gerät, komplett offline.
- **Zwei Geräte:** Bestellgerät (bei den Gästen) + Backgerät (Küche, Master). Kopplung per QR-Code
  (In-App-Scanner oder Kamera-App) oder 5-stelligem Code. Verbindung direkt zwischen den Geräten (WebRTC).
  Zutatenänderungen kommen sofort an, Bestellungen erscheinen live in der Warteschlange (Klingel + Vibration).
  Bei Verbindungsabbruch bleiben Bestellungen im Postausgang des Bestellgeräts und werden nach dem
  automatischen Wiederverbinden nachgeschickt. Der Gast bekommt sein „Danke“ erst, wenn die Küche quittiert hat.

**Einstellbar unter ⚙️** (am Backgerät bzw. Einzelgerät, wirkt sofort auch am Bestellgerät)
- Backen: Zu zweit backen · Zutaten in Belag-Reihenfolge (Reihenfolge per ☰ änderbar) · Bildschirm anlassen
- Bestellen: Gewählte Zutaten oben sammeln · Schritt „Wunsch“ · Einstellungen vor Gästen schützen (Rechenaufgabe)

**Weiteres**
- Smartphone- und Tablet-Layouts (Hoch/Quer), Split-View am Tablet im Back-Modus
- Hell-/Dunkelmodus (automatisch oder fest), hoher Kontrast, große Touch-Flächen (≥ 48 px)
- Android-Zurück-Geste wirft Gäste nicht aus der Bestellung (geht nur einen Schritt zurück)
- Alles wird laufend gespeichert und übersteht Neuladen/Schließen
- „Neuer Backtag“ legt den Abend ab, behält die Zutaten und aktualisiert die Beliebtheit
- Sicherung als JSON-Datei (Zutaten, Einstellungen + optional vergangene Abende), Import führt zusammen statt zu überschreiben
- ⚙️ „Als App installieren“

## 🎁 Kreative Extras zum Entdecken

1. **Live belegte Pizza Napoletana** – eine gezeichnete Pizza (SVG) mit luftigem Rand und Leopardenflecken belegt sich beim Antippen; Salami, Pilze, Oliven,
   Rucola, Burrata & Co. fallen animiert auf den Teig, Tomatensauce verläuft. Über 70 Zutaten haben eine eigene Zeichnung, die auch als Symbol auf Kacheln und Listen steht. Unbekannte erscheinen als ihr Emoji.
2. **Lustige Pizzanamen** passend zum Belag („La Piccante di Anna“, „Aloha Clara!“, „Mamma Mia, Ben!“) – mit 🎲 neu würfeln.
3. **Danke-Bildschirm mit Holzofen** – die Pizza fliegt in den Ofen, Basilikum-Konfetti.
4. **„Ab in den Ofen“ und „Fertig“** – die Pizza fliegt in den Ofen-Bereich, die nächste Karte schiebt sich herein,
   zum Schluss gibt es eine Fanfare. Sind alle Zutaten abgehakt, wird der Knopf grün.
5. **Würfeln mit Misch-Animation** – die Bestellzettel wackeln und wirbeln an ihre neuen Plätze.
   Eine schon angefangene Pizza bleibt vorne.
6. **Pizzeria-Klingel** – neue Bestellung am Backgerät: „Ding-Ding“, Vibration, der Zettel flattert in die Warteschlange und glüht kurz.
7. **Bestellzettel-Optik** – Zusammenfassung als Papierzettel mit Zackenrand, Notizen als gelbe Klebezettel, rot-weiße Tischdecke oben.
8. **„Noch eine Pizza für …“** – Namen des Abends als Schnellwahl für Nachbestellungen.
9. **Abend-Statistik** – Pizzen, Gäste, vegetarisch, beliebteste Zutat, 🦁 mutigste Pizza, 😋 größter Hunger (mit hochzählenden Zahlen).
10. **„Leider aus“** – wird eine Zutat in der Küche abgehakt, während ein Gast wählt, verschwindet sie freundlich mit Hinweis.

Alle Töne sind selbst erzeugt (WebAudio, keine Dateien). Animationen sind kurz (< 600 ms), blockieren nie,
respektieren „Bewegung reduzieren“ und sind – wie Töne und Vibration – unter ⚙️ abschaltbar.

## Technik

- Vanilla JavaScript (ES-Module), keine Build-Tools, kein Framework
- Speicher: IndexedDB (`pizzaabend`: `ingredients`, `kv`, `history`)
- Offline: Service Worker `sw.js` (alle Dateien einer Version gemeinsam im Cache `CACHE`)
- Kopplung: [PeerJS](https://peerjs.com) 1.5.4 (lokal in `lib/`, MIT-Lizenz) über den öffentlichen
  Vermittlungsserver `0.peerjs.com`; danach direkte WebRTC-Verbindung. Kein Konto, keine Datenbank.
- QR-Code: eigener Generator `lib/qr.js` (aus Teigbuch); Scanner: `BarcodeDetector` + Kamera
- Bildschirm an: Screen Wake Lock API

## Aufbau

```
index.html            Grundgerüst
styles.css            Design (Trattoria-Look, Layouts Handy/Tablet, Hell/Dunkel, Animationen)
app.js                Start, Kopfzeile, Navigation + Zurück-Geste, Einstellungen ⚙️, Willkommen
store.js              Zustand der App und alle Änderungen (Bestellungen, Zutaten, Statistik, Neuer Backtag)
db.js                 IndexedDB, Datenversion SCHEMA, Normalisierung/Migration, Sicherung, Beispiel-Zutaten
setup.js              Phase 1: Zutaten vorbereiten
order.js              Phase 2: Bestellablauf der Gäste, Bestellungen bearbeiten
bake.js               Phase 3: Im Ofen / Jetzt belegen, Warteschlange, Würfeln, Checklisten, Statistik
topping-order.js      Belag-Reihenfolge ändern (⚙️)
drag.js               Sortieren per Ziehen am ☰
pair.js               Koppeln: QR-Karte, Code-Eingabe, Scanner
sync.js               Gerätekopplung (PeerJS/WebRTC), Postausgang, Wiederverbinden
pizza.js              Pizza Napoletana (SVG) und Pizzanamen
drawings.js           Gezeichnete Zutaten: Formen, Symbole, Erkennung am Namen, Auswahl
fx.js                 Töne, Vibration, Konfetti, Flug-Animation, Wake Lock
ui.js                 Bausteine (Elemente, Hinweise, Fenster)
sw.js                 Service Worker (CACHE-Version!)
manifest.webmanifest  App-Manifest
icons/                App-Icon (SVG, 192, 512, maskable 512)
lib/                  peerjs.min.js, qr.js
```

## Datenversion

Alle gespeicherten Objekte und Sicherungsdateien tragen `schema` (aktuell **3**, siehe `db.js`).
Beim Lesen laufen sie durch die `norm…`-Funktionen in `db.js`, die ältere Stände ergänzen und unbekannte
Felder aufbewahren. So bleiben Daten und Sicherungen auch mit späteren Versionen lesbar.

## Datenschutz

Gästenamen und Bestellungen bleiben auf den Geräten. Im Zwei-Geräte-Modus wird nur der Verbindungsaufbau
über den öffentlichen PeerJS-Server vermittelt; die Bestellungen selbst gehen verschlüsselt (WebRTC/DTLS)
direkt von Gerät zu Gerät. Wer den 5-stelligen Code kennt, könnte sich während des Abends verbinden –
bei Bedarf unter ⚙️ „Neuen Code erzeugen“.
