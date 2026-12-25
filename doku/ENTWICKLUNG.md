# Setting Editor für V-Amp2: Entwicklungsdokumentation

**Name:** seit 25.12.2026 „Setting Editor für V-Amp2“, englisch „Setting Editor for V-Amp2“ (Entscheidung vom Anwender). Dateien heißen `setting-editor-for-v-amp2`. Intern bleiben alte Kennungen wie `vamp2.*` im Browserspeicher und die Profilordner, sonst gingen Bibliothek und MIDI-Erlaubnis verloren.

Wird zum Abschluss jeder Stufe fortgeschrieben. Plan: `../PLAN.md`, Tests: `TESTPLAN.md`.

Die Abschnitte je Stufe halten fest, was damals galt. Den heutigen Stand beschreiben die Abschnitte bis „Tests“.

## Aufbau
| Ort | Inhalt |
|---|---|
| `app/protokoll/` | Reine Funktionen ohne Browser und MIDI: `sysex.js` (Nachrichten, `.syx`), `preset.js` (48-Byte-Preset, Parametertabelle), `namen.js`, `global.js` (Geräteeinstellungen), `datei.js` (`.syx`, `.vlb`, Ordnen) |
| `app/geraet/` | `verbindung.js` (Anschlüsse, Sperrliste, eine Anfrage gleichzeitig, setzt geteilte Nachrichten zusammen), `geraet.js` (suchen, halten, wiederholen, Backup, Schreiben mit Zurücklesen), `abgleich.js` (Editor und Arbeitsspeicher gleich halten), `simulator.js` (nachgebauter V-AMP 2 mit Störungen) |
| `app/zustand/` | `editor.js` (Bank, aktuelles Preset, Rückgängig, Speichern, Ordnen), `einstellungen.js`, `tempo.js`, `bibliothek.js`, `sicherungen.js` (Backups im Browser) |
| `app/ui/` | `app.js` (verbindet Oberfläche und Zustand), `regler.js`, `bilder.js`, `verwaltung.js`, `geraetefenster.js` |
| `app/sprache/` | Alle Texte und die Hilfe, Deutsch und Englisch |
| `app/log.js`, `app/sw.js` | Protokoll und Backups über den lokalen Server; Vorrat für den Betrieb als Webseite ohne Internet |
| `app/test.html` | Seite für Verbindung, Backup und Test, nur lesend |
| `werkzeug/` | `server.py` (lokaler Server), `einzeldatei.py` (eine HTML-Datei), `packen.py` (Paket), `menue.sh` (Startmenü), `vm-midi.sh` (Interface an die Windows-VM), `alsa.conf` (Firefox-Snap) |
| `start.sh`, `start.bat`, `start.command` | Start mit Python unter Linux, Windows, macOS |
| `paket/` | Die fertige HTML-Datei zum Herunterladen, gebaut mit `werkzeug/packen.py` |
| `privat/`, `backups/`, `logs/` | Nur auf dem eigenen Rechner, nicht im öffentlichen Projekt (`.gitignore`): alter Editor mit Presets, Handbuch, Entwürfe, Backups, Protokolle. Tests, die sie brauchen, melden sonst „ausgelassen“ |
| `werkzeug/webseite.sh` | Veröffentlicht `app/` aus dem letzten Commit als Webseite (GitHub Pages, Zweig `gh-pages`). Nach Änderungen an `app/` von Hand starten. Ohne GitHub-Workflow, weil der Zugangsschlüssel dafür keine Rechte hat |

## Betriebsarten
| | Eine HTML-Datei | Start mit Python | [Webseite](https://storagemand-hash.github.io/setting-editor-for-v-amp2/) |
|---|---|---|---|
| Browser | Chrome, Edge | Firefox, Chrome, Edge | am V-AMP bestätigt: Chrome (Linux), Firefox (Windows-VM); Firefox-Snap unter Linux: kein MIDI; Edge ungetestet |
| Zusätzlich nötig | nichts | Python 3 | nichts |
| Protokoll als Datei | nein | ja, `logs/` | nein |
| Backups | im Browser, höchstens 20 | `backups/` | im Browser, höchstens 20 |
| MIDI-Erlaubnis | Chrome fragt bei jedem Start | wird gemerkt | ungetestet |

## Tests
- `tests/lauf.py`: alle Tests ohne Gerät und die lesenden Gerätetests. Einzelne Sätze als Parameter.
- `VAMP_CHROME=/pfad tests/lauf.py ...`: in Chrome oder Edge statt Firefox. `tests/windows.py`: alles unter Windows.
- `klang`, `einstellen`, `dateigeraet` verändern Klang, Einstellungen oder das aktive Preset und stellen sie zurück. `schreiben` (19E) und `ordnen` (19A-19E) beschreiben Presetplätze: nur nach ausdrücklicher Zustimmung des Anwenders, er benutzt diese Plätze inzwischen selbst.
- `geraet` vergleicht mit einem Backup (Dateiname in `tests/geraet.js`). Nach neu gespeicherten Presets zuerst ein frisches Backup eintragen.

## Protokoll
Kopf `F0 00 20 32 <Kennung> 11 <Befehl> ... F7`. Kennung 7F spricht alle Geräte an, dieses Gerät hat 07.

| Befehl | Bedeutung |
|---|---|
| 01 / 02 | Erkennen / Antwort mit Text |
| 60 `<Platz>` | Preset anfordern, 7F = Arbeitsspeicher; Antwort 20 `<Platz>` 30 + 48 Bytes (58 gesamt) |
| 61 | Bank anfordern; Antwort 21 7D 30 + 125 x 48 Bytes (6010 gesamt) |
| 20 `<Platz>` 30 + 48 Bytes | Preset schreiben, 7F = Arbeitsspeicher. Keine Bestätigung, deshalb immer zurücklesen |

Program Change 0-124 wählt ein Preset, 127 schaltet das Stimmgerät ein. Controller: 32 Klangwerte (`PARAMETER` in `preset.js`), CC 19 Amp mit Cabinet, CC 20 Effekttyp mit Vorgaben, CC 80 = 80 fragt alles ab, CC 81 Name, CC 82-87 Geräteeinstellungen.

## Stufe 0: Machbarkeit (24.12.2026)
**Ergebnis:** Firefox 154 (Snap) liest den V-AMP 2 (2.0.68) fehlerfrei. Plan B mit Python-Helfer ist nicht nötig. Chromium wurde nicht getestet (nicht installiert).

**Gemessen:** Bank 2,1 s, einzelnes Preset rund 28 ms. Leseanfragen brauchen keine Pause (192 von 192 beantwortet, 0 bis 100 ms).

**Erkenntnisse**
- Firefox als Snap braucht `sudo snap connect firefox:alsa` und zusätzlich `ALSA_CONFIG_PATH`, weil `/usr/share/alsa` im Snap fehlt. Ohne das meldet Firefox keine Anschlüsse oder verweist irreführend auf ein "site permission add-on".
- Ein zweites `open()` auf einem offenen MIDI-Anschluss kehrt in Firefox nie zurück. Darum öffnet `Verbindung` genau einmal.
- Anschlussnamen enthalten in Firefox die ALSA-Nummer (z. B. `24:0`), die sich nach dem Umstecken ändern kann. Beim Merken des Anschlusses (Stufe 2) weglassen.

**Damals offen, erledigt in Stufe 4 und 5:** Senden längerer Nachrichten zum Gerät.

## Stufe 1: Protokoll und Preset-Format (24.12.2026)
**Ergebnis:** Presets und Banken werden vollständig gelesen und bytegleich geschrieben (nur als Daten, noch nichts zum Gerät).

**Preset:** 48 Bytes = 32 Parameter + 16 Zeichen Name. Die Tabelle `PARAMETER` in `preset.js` ist die einzige Stelle mit Position, Controller und Bereich.

**Entscheidungen**
- `presetLesen` nimmt auch ungültige Werte an, damit beschädigte Presets angezeigt und gesichert werden können. `presetSchreiben` und `presetNachricht` werfen bei jedem ungültigen Wert.
- `bankDatei` arbeitet mit rohen Bytes, damit ein Backup auch beschädigte Presets unverändert enthält.
- Schalter (Effekte, Reverb, Drive) stehen im Preset als 0/1, als Controller als 0/127.
- CC 19 ändert Amp und Cabinet zusammen. CC 20 (Effekttyp mit Vorgaben) kann nur das Gerät auflösen: danach Arbeitsspeicher neu lesen.
- Umlaute in Namen werden ersetzt (ä -> ae), anderes Unbekanntes zu `?`.

**Entfernt:** Eine Erkennung angeblich verschobener Presets mit Warnzeichen. Der Anwender hat klargestellt, dass sie falsch ist und nicht gebraucht wird (24.12.2026). Nicht wieder einbauen.

**Damals offen, erledigt in Stufe 4:** Parameterpositionen am Gerät belegen.

## Stufe 2: Verbindung und Backup (24.12.2026)
**Ergebnis:** Der V-AMP 2 wird selbst gefunden, die Verbindung nach Umstecken erneuert, und ein Backup lässt sich als Datei speichern.

**Ablauf in `Geraet`:** suchen (alle 2 s) -> verbunden -> Lebenszeichen (alle 4 s, nur wenn sonst nichts kam; zwei Fehlversuche = getrennt) -> suchen.

**Entscheidungen**
- Kein Browser meldet ein abgezogenes MIDI-Kabel oder ein ausgeschaltetes Gerät. Deshalb das Lebenszeichen (Erkennungsanfrage, nur lesend).
- Firefox liefert neue Anschlüsse erst bei erneutem `requestMIDIAccess`. Das geschieht beim Suchen nur, wenn die Erlaubnis dauerhaft gespeichert ist. Sonst ginge alle 2 s eine Nachfrage auf.
- Die Erlaubnis und der gemerkte Anschluss hängen an der Adresse `http://localhost:8765`. Bei anderem Port fragt Firefox neu.
- Lesen wird bis zu dreimal versucht. Ein Backup gilt erst, wenn zwei Durchgänge nacheinander bytegleich sind (rund 4 s).
- Beim Trennen brechen laufende Anfragen sofort ab.
- Pausen zwischen Leseanfragen sind nicht nötig (Stufe 0). Zum Schreiben siehe Stufe 4 und 5.

**Erkenntnisse**
- Anschlüsse lassen sich in Firefox schließen und wieder öffnen. Zwei Firefox-Fenster gleichzeitig lasen je zehnmal die Bank fehlerfrei.
- Testkopien unter `/tmp` sehen im Firefox-Snap keine MIDI-Geräte, weil `alsa.conf` dort nicht lesbar ist. Gerätetests nur aus dem Projektordner starten.
- `start.sh` läuft, bis das Editor-Fenster geschlossen wird.

- **Seltener Byteverlust:** In einem Testlauf kam eine Bank mit 6009 statt 6010 Bytes an, 20 gezielte Lesungen danach waren fehlerfrei. Ursache unbekannt (Gerät, Interface oder Treiber). Die Längenprüfung erkennt es, `Geraet` wiederholt. Beim Schreiben könnte derselbe Verlust ein Preset verschieben, deshalb ist das Zurücklesen in Stufe 5 Pflicht. Möglich, aber unbewiesen, dass so die alten Verschiebungen entstanden.

**Protokoll:** `logs/editor-<Datum>.log`, eine JSON-Zeile je Ereignis mit Zeit und Sitzung: Seitenstart, Klicks, Anschlüsse, Verbinden/Trennen mit Grund, Lesefehler, Backups, Testergebnisse, unerwartete Fehler. Bleibt auf dem Rechner. Backups landen in `backups/` und werden nie überschrieben; ohne lokalen Server bietet die Seite einen Download an.

**Umstecken am echten Gerät:** laut Protokoll bestanden (24.12.2026, 21:22 Uhr): USB nach 7 s, MIDI-Kabel nach 3 s wieder verbunden.

## Stufe 3: Oberfläche mit Lesen (24.12.2026)
**Ergebnis:** Der Entwurf läuft als App (`app/index.html`, Start mit `start.sh`), zeigt alle Presets aus dem Gerät und wechselt sie dort. `?simulation` läuft ohne Gerät, `&test` legt `window.vamp` für Tests an.

**Aufbau**
- `app/zustand/editor.js`: Bank, aktuelles Preset, Rückgängig/Wiederholen, Vergleich. Kennt keine Oberfläche; meldet `aenderung`.
- `app/ui/app.js`: verbindet Bedienelemente und Zustand, zeichnet nach jeder Änderung alles neu. `app/ui/regler.js`, `app/ui/bilder.js`: Regler, Ziffern, Cabinet.
- `app/sprache/texte.js`: alle Texte Deutsch/Englisch. Standard ist Deutsch.
- Schrift: seit 25.12.2026 Arial statt der mitgelieferten Archivo (Wunsch vom Anwender: keine Zusatzlizenz). Linux nimmt dafür Liberation Sans mit gleichen Zeichenbreiten. Es wird nichts aus dem Internet geladen.

**Presetwechsel am Gerät (gemessen):** Program Change auf Kanal = Kennung + 1. Laden dauert bis zu 0,5 s, solange antwortet das Gerät nicht. Einmal wurde der Befehl verschluckt. `Geraet.waehlen` liest deshalb den Arbeitsspeicher, vergleicht und wiederholt. Das Gerät schickt keine Bestätigung.

**Entscheidungen**
- Program Change speichert nichts, verwirft aber ungespeicherte Einstellungen am Gerät. Passt der Arbeitsspeicher zu keinem Platz, fragt der Editor vorher nach.
- Gibt es ein Preset mehrfach, ist der Platz nicht eindeutig: gezeigt wird der zuletzt gewählte, sonst der erste passende.
- Das Mausrad wirkt nur auf den angeklickten Regler, damit Scrollen nichts verstellt.
- Nur ein Fenster spricht mit dem Gerät (Web Locks, je Firefox-Profil).
- Kompaktes Layout: alles passt ohne Scrollen in 1280 x 800 (Rückmeldung vom Anwender, sein Fenster ist 1280 x 1016 samt Firefox-Leisten). Tasten mit wechselndem Text halten über `festerText` Platz für den längsten Text in beiden Sprachen frei. Die linke Spalte ist so hoch wie der Bereich rechts, die Presetliste füllt den Rest. Fenstergröße steht im Protokoll.
- Keine Handy-Ansicht (Entscheidung vom Anwender). Schmale Computerfenster ab etwa 640 px sind getestet.

**Bestätigt durch den Handtest des Anwenders (Protokoll 24.12.2026, 21:34-21:36):** fünf Wechsel aus dem Editor bestätigt; bei Tastendruck am V-AMP kommt Program Change an.

## Stufe 4: Live bearbeiten (24.12.2026)
**Ergebnis:** Jede Änderung im Editor geht sofort in den Arbeitsspeicher des V-AMP 2, Drehen am Gerät bewegt die Regler im Editor. Presetplätze werden nicht beschrieben.

**Gemessen am Gerät (Firmware 2.0.68)**
- Alle 32 Controller ändern genau die erwartete Position im Preset. Damit ist die Parametertabelle auch am Gerät belegt.
- Controller landen in einer Warteschlange; verarbeitet wird etwa einer je 25-35 ms. Schneller gesendete Werte laufen hinterher und wirken sogar noch nach einem Presetwechsel im neuen Preset.
- Ein ganzer Arbeitsspeicher (20 7F) wird nach 0,1 bis 0,4 s übernommen, ohne Bestätigung. Vorher gelesen zeigt er noch den alten Stand.
- Das Gerät schickt empfangene Controller nicht zurück.
- CC 19 setzt Amp und Standard-Cabinet. CC 20 setzt je nach Typ bis zu 16 weitere Werte.
- CC 80 = 80 liefert alle Werte, Tuner- und Live-EQ-Einstellungen und den Namen (für Stufe 7).

**Aufbau**
- `app/geraet/abgleich.js`: vergleicht laufend "was das Gerät hat" mit "was der Editor zeigt". Alle 40 ms ein Controller, je Regler nur der neueste Wert, der am längsten wartende Regler zuerst. Ab 7 geänderten Werten geht stattdessen der ganze Arbeitsspeicher. Nach 250 ms Ruhe wird zurückgelesen, Fehlendes erneut gesendet; nach drei Versuchen gibt es eine Meldung.
- Rückgängig, Wiederholen und Vergleichen brauchen keinen eigenen Sendeweg, sie ändern nur das Ziel.
- Vor jedem Presetwechsel hält `anhalten` den Abgleich an und lässt die Warteschlange leerlaufen.
- Drehen am Gerät: Wert sofort anzeigen, nach 300 ms Ruhe den Arbeitsspeicher lesen.
- Nach einer Verbindungspause gewinnt der Editor, außer am Gerät wurde inzwischen etwas eingestellt, das nicht vom Editor stammt. Dann gilt das Gerät, und Rückgängig holt die Änderung im Editor zurück.
- `Verbindung.steuern` lässt nur geprüfte Werte aus der Parametertabelle zu, `pufferSchreiben` kennt nur den Arbeitsspeicher.

**Vorfall:** Der erste Lauf von `klang` fand eine ungespeicherte Einstellung am Gerät, meldete das, lief aber weiter und überschrieb sie. Seitdem lässt der Testlauf nach einem Fehler alles Weitere aus; am Gerät mit einer absichtlichen Verstellung geprüft.

**Bestätigt durch den Handtest des Anwenders (Protokoll 24.12.2026, 21:57-22:01):** Der V-AMP sendet beim Drehen Controller, die Regler laufen in Zweierschritten von 0 bis 126.
- Effektwahl sendet CC 20, Ampwahl CC 19, wie angenommen.
- Reverb-Regler sendet CC 18 und schaltet mit CC 22 den Hall aus (ganz links) und wieder an.
- Effects-Regler sendete im Test CC 54 und schaltete mit CC 21 die Effekte ebenso aus und an.

**LED-Kranz (Rückmeldung vom Anwender, Handbuch Kap. 1):** neun LEDs, eine oder zwei benachbarte leuchten, 17 Stellungen. Die Stellung ist floor(Wert x 17 / 128), also Wechsel bei 8, 16, 23, 31, 38, 46 usw. Die ersten fünf hat der Anwender am Gerät abgelesen. Keine LED leuchtet bei Mix von Modulation, Delay und Reverb (Wert 0 oder Schalter aus) sowie bei Wah und Kompressor-Stärke mit Wert 0.

**Reverb-Regler (Wunsch vom Anwender):** heißt „Reverb“ und schaltet wie am Gerät: Wert 0 schaltet den Hall aus, jeder andere Wert ein. Die Taste „Reverb An/Aus“ lässt den Wert stehen.

**Offen:** Reihenfolge Offset/Frequenz beim Auto Wah nur nach Gehör prüfbar.

## Stufe 5: Speichern (24.12.2026)
**Ergebnis:** Speichern mit Name und Platzwahl funktioniert am echten Gerät. Gemessen auf 19E (vom Anwender freigegeben): 21 Speichervorgänge fehlerfrei zurückgelesen, die anderen 124 Plätze unverändert, danach 19E zurückgeschrieben und die Bank bytegleich mit dem Backup davor. Ein Speichern dauert mit Zurücklesen und Umschalten 0,3 bis 0,7 s, das erste wegen des Backups etwa 5 s.

**Ablauf in `Editor.speichern`:** Abgleich anhalten; beim ersten Mal nach dem Verbinden die ganze Bank nach `backups/` sichern; den Platz frisch lesen und abbrechen, wenn dort etwas anderes steht als angezeigt; schreiben, zurücklesen und vergleichen (bis zu drei Versuche); das Gerät auf den Platz schalten.
- Schlägt es vor dem Schreiben fehl, ist nichts verändert. Schlägt es danach fehl, bietet ein Fenster an, den alten Inhalt zurückzuschreiben. Änderungen bleiben in beiden Fällen im Editor.
- Drehen im Editor während des Speicherns bleibt als neue Änderung stehen.
- Nach dem Speichern beginnt Rückgängig neu.
- `Verbindung.presetSpeichern` nimmt nur die Plätze 0 bis 124 und geprüfte Werte an.
- Ohne Backup wird nicht gespeichert. Ohne lokalen Server liegt es im Browser (Stufe 8).

**Entfernt (Wunsch vom Anwender):** Die Auswahl für `effektTyp` (CC 60, „Assign Effects Control“). Sie ändert den Klang nicht, sondern nur, was EFFECTS-Regler und TAP-Taster am Gerät steuern (Handbuch Tab. 5.1). Der Wert bleibt in jedem Preset erhalten und folgt weiter dem Wahlschalter am Gerät.

**Gruppe Eingang (Wunsch vom Anwender):** zwei Spalten. Zeile 1 immer Noise Gate und Wah, darunter die Regler des Pre-Effekts: Sense und Attack beim Compressor, Depth und Speed sowie Offset und Frequenz beim Auto Wah. Die Gruppe reicht bis zur Unterkante neben die Tasten und behält ihre Größe bei jeder Auswahl.

**Pre-Effekt wechseln (Rückmeldung vom Anwender):** Compressor und Auto Wah benutzen dieselben vier Bytes (pre1 bis pre4) mit anderer Bedeutung. `Editor.preWechseln` lädt deshalb beim ersten Wechsel die Grundwerte des Geräts (`PRE_GRUNDWERTE`) und merkt sich je Effekt die zuletzt benutzten Werte, bis ein anderes Preset geladen wird. Aus dem Protokoll des Anwenders (24.12.2026, 22:57 Uhr): Compressor 66, 48, 64, 64; Auto Wah 55, 83, 71, 66.

**Preamp Bypass (Wunsch vom Anwender):** Amp-Nummer 32, am Gerät TAP + TUNER. Schalter neben Drive; der Bypass steht deshalb nicht mehr in der Amp-Liste.
- Laut Protokoll (22:45 Uhr) meldet das Gerät beim Einschalten CC 19 = 32, beim Ausschalten CC 23 (Cabinet) und CC 61 (Amp).
- Im Bypass stehen Gain, Bass, Mid, Treble und Presence im Editor auf null, ohne LED und ohne Wirkung. Die Werte bleiben im Preset stehen. Volume, Effekte, Reverb und Cabinet wirken weiter, Drive ebenfalls (vom Anwender am Gerät bestätigt).
- 19D und 19E standen schon im Backup von 17:35 Uhr auf Bypass, wie 28 weitere Plätze.
- Wählt man am Gerät einen Effekt, schreibt der Editor die Werte des Pre-Effekts als `geraet.effekt` ins Protokoll (für die Auto-Wah-Grundwerte).

## Stufe 6: Presets verwalten und Bibliothek (24.12.2026)
**Ergebnis:** Das Fenster „Verwalten“ zeigt drei Quellen: V-AMP 2, Bibliothek und geöffnete Dateien. Kopieren, Tauschen, Verschieben, Anhören, Exportieren und eine ganze Bank zurückspielen.

**Format `.vlb` (alter Editor, aus fünf Dateien ermittelt):** Kopf 12 Bytes (`VALB`, Version, Länge aller Blöcke), je Preset ein Block von 276 Bytes, Ende `A9 BE B3 BD`. Im Block: `VAMP`, Länge 260, Modell bei 12, Platz bei 20 (-2 = ohne Platz), Preset 48 Bytes bei 224, Blockende `A9 BE B2 AF`. Kommentar und Ersteller sind in allen Dateien leer und werden nicht gelesen. `MW/25c-lead25c.syx` ist in Wahrheit eine `.vlb`; das Format wird deshalb am Inhalt erkannt.

**Aufbau**
- `app/protokoll/datei.js`: Dateien lesen und schreiben, Reihenfolge beim Ordnen. `app/zustand/bibliothek.js`: Bibliothek im Browserspeicher. `app/ui/verwaltung.js`: Fenster.
- `Editor.plaetzeSchreiben` ist der einzige Weg für mehrere Plätze: vorher Backup wie beim Speichern, jeder Platz wird frisch gelesen, geschrieben und zurückgelesen. Bei Fehler oder Abbruch kommt der alte Inhalt zurück; gelingt das nicht (Kabel ab), nennt das Fenster die Plätze.
- Gleiche Plätze werden übersprungen. Unlesbare Zeichen in Namen werden beim Schreiben ersetzt, Presets mit ungültigen Werten beim Zurückspielen ausgelassen.
- Am Gerät geprüft auf 19A bis 19E (`tests/lauf.py ordnen`): Kopieren, Tauschen, Verschieben und Abbrechen mit Wiederherstellung; danach alle 125 Plätze bytegleich mit dem Backup davor. Tauschen dauerte 0,6 s, Verschieben von drei Plätzen 0,3 s, das erste Schreiben wegen des Backups 4,4 s. Eine vollständige Bank mit 125 verschiedenen Plätzen wurde nur simuliert zurückgespielt.
- Anhören lädt das Preset nur in den Arbeitsspeicher; Rückgängig holt den eigenen Klang zurück.
- Die Bibliothek liegt nur im Browserprofil des Editors. „Alle exportieren“ sichert sie als Datei, dabei gehen Schlagworte verloren.

## Stufe 7: Tap-Tempo, Stimmgerät, Ausgang (24.12.2026)
**Ergebnis:** Die drei Tasten unten rechts arbeiten. Stimmgerät und Ausgang öffnen je ein Fenster.

**Bekannt (Handbuch Tab. 8.1 und Messung aus Stufe 4)**
- CC 80 = 80 liefert 72 Controller in 216 Bytes: Klangwerte, dann CC 82-87, zuletzt der Name (32-mal CC 81). Daran erkennt der Editor das Ende.
- CC 82 Tuner-Lautstärke, 83 Stimmton (25-55 = 425-455 Hz), 84 Ausgang (0-4 = S1, S2, L1, L2, L3), 85-87 Live-EQ Treble, Mid, Bass. Diese Werte gelten für das ganze Gerät und stehen in keinem Preset. Das Gerät des Anwenders hatte 0, 440 Hz, S1, 64/64/64.

**Aufbau**
- `app/protokoll/global.js`: Tabelle und Prüfung. `app/zustand/einstellungen.js`: lesen, senden (ein Wert je 40 ms), zurücklesen, bis dreimal wiederholen. `app/ui/geraetefenster.js`: Taste und Fenster.
- Tap-Tempo rechnet der Editor selbst, aus dem Mittel der letzten Abstände: Ist ein Delay hörbar, die Delay-Zeit, sonst Modulation-Speed. CC 64 (Tap) wird nicht benutzt: Es wirkte am Gerät nur, wenn der Effekt vorher mit CC 20 gewählt war, nicht bei nur mit CC 60 gesetztem Effekttyp.

**Gemessen am Gerät (24.12.2026)**
- Umrechnung TAP in Modulation-Speed: Faktor / Wurzel(Abstand in ms), abgerundet. Faktor 1295 bei Phaser und Rotary, 1264 bei Chorus und Flanger, 1794 bei Tremolo; höchstens 1 daneben bei 11 Abständen von 220 bis 2300 ms. Zwei Schläge genügen dem Gerät, ein „Loslassen“ (Wert 0) braucht es nicht.
- CC 82 bis 87 werden angenommen und stehen danach in der Antwort auf CC 80. Klang und Presets bleiben dabei gleich.
- Beim Umschalten des Stimmgeräts über MIDI meldet das Gerät nichts, der Arbeitsspeicher bleibt gleich und lesbar.

- Ein zweites Program Change 127 schaltet das Stimmgerät nicht aus (Anwender, 24.12.2026). Der alte Editor sendet für An und Aus denselben Befehl; laut seiner Hilfe verstehen ältere Geräte das Ausschalten nicht.

- Die TUNER-Taste am Gerät sendet nichts (Anwender, mehrfach gedrückt, nichts im Protokoll), anders als Tab. 8.1 im Handbuch angibt. Der Editor kann also nicht wissen, ob das Stimmgerät am Gerät ein- oder ausgeschaltet wurde.

**Stimmgerät aus:** Der Editor wählt das aktuelle Preset noch einmal und sendet Ungespeichertes danach neu. Damit ein verschluckter Wechsel auffällt, ändert er vorher Gain um 1. Steht der Klang auf keinem Platz, sendet er nichts und verweist auf die TUNER-Taste.

**Bestätigt vom Anwender (25.12.2026):** Das Stimmgerät geht mit dem neuen Weg aus; im Protokoll zweimal bestätigt.

## Stufe 8: Abschluss und Verteilen (25.12.2026)
**Ergebnis:** Startdateien für Linux, Windows und macOS, Startmenü-Eintrag, Hilfe im Editor, Anleitung, Paket zum Weitergeben. Der Editor läuft auch als Webseite, dort ohne Internet und als App installierbar. Veröffentlicht ist nichts.

**Betrieb mit und ohne lokalen Server** (`lokal` in `app/log.js`)
- Über `start.sh`, `start.bat` oder `start.command`: Protokoll und Backups als Dateien, kein Zwischenspeicher.
- Als Webseite (https) oder einzelne Datei: Es wird kein Protokoll verschickt. Das Backup vor dem ersten Speichern liegt geprüft im Browser (`app/zustand/sicherungen.js`, die letzten 20) und erscheint in „Verwalten“. Als Webseite hält `app/sw.js` alle Dateien vorrätig, nimmt aber immer zuerst das Netz. Ausprobieren: `?simulation&ohneServer`.

**Hinweise**
- Kommt eine Datei in `app/` dazu, muss sie in die Liste in `app/sw.js`; S08 meldet das.
- `werkzeug/packen.py` packt nur die aufgezählten Dateien, damit nie Backups oder eigene Presets hineingeraten.
- Der Server gibt Dateitypen selbst vor. Unter Windows kann die Registrierung `.js` sonst als Text ausliefern, dann lädt kein Modul.

**Chrome (25.12.2026):** Alle Browser-Tests bestehen in Chrome 159 mit simuliertem Gerät (`VAMP_CHROME=/pfad/zu/chrome tests/lauf.py …`). `./start.sh chrome` (oder `edge`; `--chrome` geht weiter) öffnet ein eigenes Fenster ohne Leisten mit eigenem Profil.

**Firefox als App:** Unter Linux nicht mit dem Snap möglich, deshalb der Startmenü-Eintrag (`werkzeug/menue.sh`).

**Chrome mit echtem V-AMP (Handtest des Anwenders, 25.12.2026, 00:22-00:24 Uhr):** Verbinden, vier Presetwechsel (je knapp 0,5 s), Backup und Speichern auf 19C beim ersten Versuch, kein Fehler im Protokoll. Drehen am Gerät und Stimmgerät kamen darin nicht vor.

**Nicht getestet:** macOS und die Installation als App. Windows: siehe unten.

## Windows-Test in der VM (25.12.2026)

Das USB-MIDI-Interface wird auf USB-Ebene an die VM `win10-tascam` durchgereicht (`werkzeug/vm-midi.sh an|aus|status`), Windows nimmt seinen eigenen Treiber `usbaudio`. Die VM hat nur vier USB-Anschlüsse; dafür muss der Platzhalter für das Tascam in der laufenden Sitzung herausgenommen sein. Nach einem Neustart der VM belegt er wieder einen Anschluss. `tests/windows.py` führt alle Tests nacheinander in Edge, Chrome und Firefox aus.

Erster Lauf: Gerätetests 9 von 9 in Edge und in Chrome, 3 von 9 in Firefox. Gefunden:

- **Firefox: „Ende fehlt“ beim Lesen der Bank.** Bestätigt: Die Bank kommt in Stücken an (5 x 1024 und 890 Bytes). `Verbindung` setzt Stücke jetzt zusammen. Kommt nur das erste an, werden die 125 Presets einzeln gelesen (V19, V20).
- **Edge und Chrome: Seite lädt manchmal nicht fertig.** Vermutete Ursache: Die Warteschlange des Servers (5 Verbindungen) war zu kurz, Windows weist weitere ab. Jetzt 128 (S07), seitdem nicht mehr aufgetreten.
- **P01** gab dem Zurücklesen nur 0,2 s, jetzt 0,5 s. Der Editor selbst ist unverändert.
- **Nur die Tests betreffend:** In Edge und Chrome war MIDI auch bei Tests ohne Gerät freigegeben (T05), jetzt nur bei Gerätetests. T03 wartet länger. Zwei gleichzeitig startende Firefox: Einer lud manchmal seine Seite nie, deshalb unter Windows 4 s versetzt.

Schlusslauf: Edge 159, Chrome 159 und Firefox 162 (Microsoft Store) je 145 Tests ohne Gerät und 9 von 9 am V-AMP; in Firefox wurde die Gruppe `einheit verbindung` nach dem versetzten Start wiederholt. `start.bat` aus dem Paket öffnet den Editor und verbindet sich mit dem V-AMP. Klangtest (`klang`) danach: 6 von 6 in allen drei Browsern, Endwert nach dem Ziehen in 0,09 s im Gerät. Schreibtests auf Presetplätze liefen unter Windows nicht.

**Browser als Parameter:** `start.bat chrome|edge|firefox`, ebenso `start.sh`. Unter Windows sucht `server.py` den Browser in den üblichen Ordnern, dann im Pfad (Firefox aus dem Microsoft Store). Chrome und Edge bekommen ein eigenes Fenster (`--app`) im normalen Profil. Läuft der Browser schon im Hintergrund (Edge), ignoriert er die Fenstergröße.

## Der Editor als eine Datei (25.12.2026)

`werkzeug/einzeldatei.py` baut `paket/setting-editor-for-v-amp2.html` (rund 210 KB): alle Module als `data:`-Adressen in einer Import-Map, dazu Stil und Symbol. Kein Server, kein Python, keine Installation. Relative Importe werden beim Bauen zu festen Namen (`vamp/...`), sonst bleibt der Quelltext gleich. `packen.py` legt die Datei auch ins Paket.

- **Chrome und Edge:** MIDI geht aus `file://`. Chrome merkt sich die Erlaubnis nach einem Neustart nicht (in der VM geprüft), man klickt jedes Mal Verbinden und Zulassen.
- **Firefox:** stellt `requestMIDIAccess` für `file://` nicht bereit. Der Editor sagt das und nennt Chrome und Edge. Für Firefox bleibt der Start mit Python.
- **Unterschied zum Start mit Python:** keine Protokolldateien; Backups liegen im Browser.

Tests: `datei` (D01-D05, simuliert) und `dateigeraet` (H01-H04, am V-AMP, beschreibt keine Plätze). Beide öffnen die Datei wirklich mit `file://`.

**Zwei Fallen (25.12.2026, vom Anwender gemeldet: „geht gar nix“):** `app/index.html` per Doppelklick zeigte nur ein leeres Gerippe, jetzt nennt sie die richtige Datei (S09). `vm-midi.sh` meldete das Interface als durchgereicht, obwohl Linux es behalten hatte; jetzt prüft es in QEMU nach und versucht es bis zu dreimal.

**Webseite und Firefox-Snap (25.12.2026, vom Anwender gemeldet):** Ohne `ALSA_CONFIG_PATH` liefert Firefox als Snap leere Anschlusslisten, mit der Einstellung aus `start.sh` sofort das Interface (nachgemessen). Eine Webseite kann das nicht ändern. Weil Linux sonst immer „Midi Through“ meldet, erkennt der Editor den Fall an der leeren Liste (`ohneAnschluss`) und nennt Chrome oder `start.sh` (T10).

## Offen (Stand 25.12.2026)
- Speichern auf einen Presetplatz unter Windows; macOS; Installation als App; Webseite mit Edge.
- Von Hand: in Chrome am V-AMP drehen und Stimmgerät schalten; Klang beim Drehen ohne Knacksen; Reihenfolge Offset und Frequenz beim Auto Wah.
