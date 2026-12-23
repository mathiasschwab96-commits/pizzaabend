# Pizzaabend – Änderungsliste

Gesammelte Wünsche und Fehler. **Umsetzung erst, wenn Mathias es ausdrücklich sagt.**
Status: 🟡 offen · 🟢 umgesetzt (mit Version)

| Nr. | Änderung | Art | Status |
|---|---|---|---|
| 1 | Zutaten beim Backen in Belag-Reihenfolge anzeigen | Wunsch | 🟢 umgesetzt (1.1.0) |
| 2 | Offline-Speicher: Konflikt mit Teigbuch beheben | Fehler | 🟢 umgesetzt (1.1.0, Teigbuch 2.11.1) |
| 3 | Gewählte Zutaten beim Bestellen ganz oben sammeln (auch vom Gast gewählte) | Wunsch | 🟢 umgesetzt (1.1.0) |
| 4 | Zu zweit backen: Pizza im Ofen mit kalten Zutaten sichtbar halten, abschaltbar unter ⚙️ | Wunsch | 🟢 umgesetzt (1.1.0) |
| 5 | Weitere Einstellungen unter ⚙️ zum Ein- und Ausschalten | Wunsch | 🟢 umgesetzt (1.1.0) |
| 6 | Gezeichnete Symbole für Zutaten, viele neue Zutaten, Pizza im Napoletana-Stil | Wunsch | 🟢 umgesetzt (1.2.0) |

---

## 1. Zutaten beim Backen in Belag-Reihenfolge anzeigen

**Wunsch:** Die Zutaten sollen beim Backen so geordnet sein, wie sie auf die Pizza kommen.

**Heute:** Sortiert nach Beliebtheit, bei Gleichstand alphabetisch (z. B. Basilikum vor Tomatensauce).

**Lösung:** Jede Zutat bekommt einen festen Platz in der Belag-Reihenfolge. Die Checkliste zeigt sie von Platz 1 abwärts.

🔥 In den Ofen – von Mathias bestätigt:

1. Tomatensauce
2. Parmesan
3. Mozzarella
4. Basilikum (wenn er warm draufkommt)
5. Gorgonzola
6. Knoblauch
7. Champignons
8. Paprika
9. Rote Zwiebeln
10. Mais
11. Ananas
12. Kochschinken
13. Salami
14. 'Nduja
15. Thunfisch
16. Sardellen
17. Kirschtomaten
18. Schwarze Oliven
19. Peperoncini

❄️ Nach dem Backen (eigener Block wie bisher) – von Mathias bestätigt:

1. Rucola
2. Prosciutto crudo
3. Burrata
4. Parmesansplitter
5. Basilikum (wenn er kalt draufkommt; Platz 5 ist ein Vorschlag)

**Basilikum warm oder kalt:** Beides muss möglich sein. Er steht je nach Wahl auf Platz 4 im Ofen-Block oder im
Block „Nach dem Backen“, nie in beiden.

**Umfang:**
- Aktuelle Pizza (Checkliste) und Zutatenzeilen in Warteschlange, Vorschau und „Erledigt“ in dieser Reihenfolge.
- Neue Liste „Belag-Reihenfolge“ unter ⚙️ (nur für mich, nicht für Gäste): Plätze durch Ziehen am ☰ ändern.
- Selbst angelegte Zutaten kommen zuerst ans Ende ihres Blocks und lassen sich dort einsortieren.
- Die Auswahl für Gäste bleibt durch diesen Punkt unverändert (siehe aber Punkt 3).

**Technik:** Neues Feld (Platz) an der Zutat → Datenversion (`SCHEMA`) von 1 auf 2. Bestehende Zutaten, laufende
Bestellungen und alte Sicherungen bleiben gültig. Sortiert wird erst beim Anzeigen am Backgerät, damit auch schon
vorhandene Bestellungen stimmen. Die Regel „Drag & Drop nur im Back-Modus“ in `CLAUDE.md` um diese Liste ergänzen.

**Entschieden:** Mathias legt für den ganzen Abend fest, ob Basilikum warm oder kalt draufkommt, über die vorhandene
Einstellung „Wann kommt sie drauf?“ an der Zutat. Die Bestellansicht der Gäste bleibt unverändert.

**Offene Fragen:** keine – bereit zur Umsetzung auf Zuruf.

---

## 2. Offline-Speicher: Konflikt mit Teigbuch beheben

**Problem:** Beide Apps liegen unter `mathiasschwab96-commits.github.io` und teilen sich dort den Offline-Speicher.
Teigbuch löscht bei jedem Update alle fremden Zwischenspeicher, also auch den von Pizzaabend. Pizzaabend startet danach
eventuell nicht mehr ohne Internet. Zutaten und Bestellungen sind nicht betroffen (anderer Speicher).

**Lösung:**
- Teigbuch `sw.js`: nur noch eigene Zwischenspeicher (`teigbuch-…`) löschen, `CACHE` erhöhen.
- Pizzaabend `sw.js`: fehlende Dateien beim nächsten Start mit Internet selbst nachladen.

---

## 3. Vorausgewählte Zutaten beim Bestellen ganz oben sammeln

**Wunsch:** Beim Auswählen der Zutaten sollen die vorausgewählten Zutaten gesammelt ganz oben erscheinen.

**Heute:** Die Standardzutaten (⭐) stehen verstreut zwischen den anderen Zutaten.

**Lösung (Schritt „Belag“ der Gäste):**
1. Neuer Abschnitt ganz oben: „Schon drauf ✓“ mit allen Standardzutaten, die heute da sind.
2. Darunter wie bisher „Vegetarisch 🌱“ und „Fleisch & Fisch 🥩“ mit den übrigen Zutaten. Keine Zutat steht doppelt.

**Geändert bei der Umsetzung (Idee von Mathias):** Jede gewählte Zutat wandert nach oben zu „Schon drauf ✅“, jede
abgewählte zurück in ihre Gruppe. Die Liste bleibt dabei unter dem Finger stehen, und ein Doppeltipp nimmt keine
zweite Zutat mit.

**Details:**
- Reihenfolge im Abschnitt „Schon drauf“ wie beim Belegen (Punkt 1), also Tomatensauce zuerst.
- Standardzutaten mit Fleisch oder Fisch bekommen dort ein 🥩, damit Vegetarier sie erkennen.
- Ist nichts gewählt, entfällt der Abschnitt.
- Gilt auch beim Bearbeiten einer Bestellung.

**Technik:** Reine Darstellung, keine Änderung an gespeicherten Daten. Für die Reihenfolge schickt das Backgerät den
Platz aus Punkt 1 ans Bestellgerät mit, deshalb am besten zusammen mit Punkt 1 umsetzen.

---

## 4. Zu zweit backen: Pizza im Ofen mit kalten Zutaten sichtbar halten

**Wunsch:** Zwei Personen arbeiten am selben Gerät. Eine belegt schon Pizza 2, während die andere Pizza 1 backt.
Kommt Pizza 1 aus dem Ofen, müssen ihre kalten Zutaten noch zu sehen sein. Die Übersicht darf nicht leiden.

**Heute:** Es ist immer nur eine Pizza groß zu sehen. Wer zu Pizza 2 wechselt, sieht die kalten Zutaten von
Pizza 1 nicht mehr.

**Lösung (von Mathias bestätigt):** Jede Pizza durchläuft zwei klare Stationen, die immer an derselben Stelle stehen:

1. **👩‍🍳 Jetzt belegen** (große Karte): Name, Notiz und nur die Zutaten für den Ofen zum Abhaken.
   Hauptknopf: „🔥 Ab in den Ofen“. Die Pizza wandert in den Ofen-Bereich, die nächste erscheint zum Belegen.
2. **🔥 Im Ofen** (schmale Karte darüber): Name, Notiz und „❄️ Danach drauf: …“ mit den kalten Zutaten zum Abhaken.
   Knopf: „✅ Fertig“. Danach steht die Pizza unter „Erledigt“.

**Damit es übersichtlich bleibt:**
- Der Ofen-Bereich erscheint nur, wenn eine Pizza im Ofen ist.
- Eigene Farben: Ofen in Glut-Orange, kalte Zutaten wie bisher in Blau.
- Kalte Zutaten stehen nur noch im Ofen-Bereich. Auf der Belegen-Karte weist eine kleine Zeile darauf hin
  („❄️ 2 Zutaten kommen nach dem Backen“).
- Ohne kalte Zutaten steht dort „Nichts mehr drauf – direkt servieren“.
- Mehrere Pizzen im Ofen stehen untereinander, die älteste oben.
- „◀ Zurück“ nimmt immer den letzten Schritt zurück („Ab in den Ofen“ oder „Fertig“). Der Doppeltipp-Schutz bleibt.

**Schalter unter ⚙️ (Wunsch von Mathias):** „👥 Zu zweit backen“ mit der Erklärung „Zeigt die Pizza im Ofen und die
nächste zum Belegen gleichzeitig“.
- **Ein:** Ablauf mit „Jetzt belegen“ und „Im Ofen“ wie oben.
- **Aus:** Ablauf wie heute: eine Karte mit Ofen-Zutaten und kalten Zutaten, ein Knopf „Fertig gebacken“.
- Voreinstellung: Ein (Vorschlag, weil meistens zu zweit gebacken wird).
- Jederzeit umschaltbar, auch mitten im Abend. Ist beim Ausschalten noch eine Pizza im Ofen, bleibt der Ofen-Bereich
  sichtbar, bis sie fertig ist. Nichts geht verloren.
- Der Schalter erscheint nur auf dem Gerät, auf dem gebacken wird, nicht am Bestellgerät.

**Layout:** Handy: Ofen-Bereich oben, darunter „Jetzt belegen“, Warteschlange zum Aufklappen wie bisher.
Tablet quer: Warteschlange links wie bisher, rechts oben Ofen-Bereich, darunter „Jetzt belegen“.

**Technik:** Neuer Zustand „im Ofen“ an der Bestellung → gehört zur selben neuen Datenversion (`SCHEMA` 2) wie
Punkt 1. Der Schalter kommt in die Einstellungen (`normSettings`) und damit auch in die Sicherung. Übersteht Neuladen. Würfeln und Ziehen betreffen nur Pizzen, die noch nicht im Ofen sind. Fortschritt,
Statistik, „Erledigt“ und „Neuer Backtag“ müssen Pizzen im Ofen mitzählen. Am besten zusammen mit Punkt 1 umsetzen.

---

## 5. Weitere Einstellungen unter ⚙️ zum Ein- und Ausschalten

**Wunsch:** Neue Funktionen sollen sich ein- und ausschalten lassen, auch weitere Einstellmöglichkeiten berücksichtigen.

**Heute vorhanden:** Animationen, Töne, Vibration, Design (Automatisch/Hell/Dunkel).

**Vorschlag:** Zwei neue Abschnitte, jeder Schalter mit einer kurzen Erklärung:

| Abschnitt | Schalter | Voreinstellung | Wenn ausgeschaltet |
|---|---|---|---|
| 🔥 Backen | Zu zweit backen (Punkt 4) | Ein | eine Karte, ein Knopf „Fertig gebacken“ wie heute |
| 🔥 Backen | Zutaten in Belag-Reihenfolge (Punkt 1) | Ein | nach Beliebtheit wie heute |
| 🔥 Backen | Bildschirm anlassen | Ein | Bildschirm geht nach der Android-Zeit aus |
| 🍕 Bestellen | Vorausgewählte Zutaten oben sammeln (Punkt 3) | Ein | Zutaten verteilt wie heute |
| 🍕 Bestellen | Schritt „Wunsch“ anzeigen | Ein | Gäste geben keine Notiz ein, ein Schritt weniger |
| 🍕 Bestellen | Einstellungen vor Gästen schützen | Aus | ⚙️ öffnet sich direkt wie heute |

- „Einstellungen vor Gästen schützen“: Vor dem Öffnen von ⚙️ erscheint eine kleine Rechenaufgabe. Das verhindert
  versehentliches Verstellen, ist aber kein echter Zugriffsschutz.
- Die Liste zum Umsortieren der Belag-Reihenfolge öffnet sich über einen Knopf direkt unter ihrem Schalter.
- Die Abschnitte stehen über „Darstellung & Töne“. Mehr Schalter kommen bewusst nicht dazu, damit es übersichtlich bleibt.

**Zwei Geräte:** Alles wird am Backgerät eingestellt. Die Bestell-Schalter gehen mit der Zutatenliste automatisch ans
Bestellgerät. Kennt ein Gerät mit älterer Version einen Schalter nicht, gilt dort das bisherige Verhalten.

**Technik:** Neue Felder in `normSettings`, gleiche Datenversion (`SCHEMA` 2) wie Punkt 1 und 4. Fehlende Werte in alten
Daten und Sicherungen bekommen die Voreinstellung.

---

## 6. Gezeichnete Symbole und Pizza Napoletana

**Wunsch:** Für manche Zutaten (z. B. scharfe Salami, Schiacciata) gibt es kein passendes Emoji. Weitere bekannte
Zutaten ergänzen. Die Pizza soll immer an eine Pizza Napoletana erinnern.

**Lösung:**
- 74 gezeichnete Symbole in fünf Gruppen, sichtbar auf Kacheln, in Checklisten und auf der Pizza.
- Die App schlägt beim Eintippen Symbol, Kategorie und warm/kalt nach dem Namen vor. Alles bleibt änderbar.
- Vorhandene Zutaten behalten ihr Emoji. ⚙️ → „🎨 Zeichnungen übernehmen“ stellt alle passenden um (mit Rückgängig).
- Pizza mit hohem, luftigem Rand, Blasen und Leopardenflecken, Sauce mit Ölrand, Mozzarella in Stücken.
- Das Feld „oder eigenes Emoji“ ist entfallen, die Emoji-Auswahl liegt unter „Lieber ein Emoji“.

**Technik:** Neues Feld `draw` an Zutat und Bestellung, Datenversion (`SCHEMA`) 3.

---

Bei jeder Umsetzung: `CACHE` in `sw.js` und `VERSION` in `app.js` erhöhen, Anleitung/README anpassen, testen.
