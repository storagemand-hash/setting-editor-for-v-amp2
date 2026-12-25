# Testplan

Ausführen: `tests/lauf.py` (alles ohne Gerät und `geraet`), `tests/lauf.py server einheit ...` (einzelne Sätze), `tests/lauf.py geraet` (V-AMP 2 angeschlossen, beschreibt keine Plätze, wechselt kurz Presets). Mit `VAMP_CHROME=/pfad` in Chrome oder Edge, unter Windows `tests/windows.py`.
Die Tests laufen in einem unsichtbaren Browser mit Wegwerf-Profil. Dort ist die MIDI-Erlaubnis per Testschalter erteilt.

## Regeln
- Was für die Auswertung gebraucht wird, schreibt der Editor selbst nach `logs/`. Niemand muss etwas kopieren.
- Testplan zuerst, dann Tests umsetzen und ausführen. Alte Tests laufen in jeder Stufe wieder mit.
- Jeder gefundene Fehler bekommt einen Test, der ihn erneut finden würde.
- Tests, die Klangwerte am Gerät ändern (`klang`), laufen nie automatisch mit. Sie brechen ab, wenn am V-AMP etwas ungespeichert eingestellt ist, und lassen nach dem ersten Fehler alles Weitere aus.

## Stufe 0: Machbarkeit

| Nr. | Prüft |
|---|---|
| E01-E02, E08 | Anfragen, Erkennungsantwort, Platznamen |
| E03 | Bank von 2012 wird gelesen |
| E04-E07 | Fremde und beschädigte Nachrichten |
| E09 | Mehrere Anfragen nacheinander (Fehler vom 24.12.2026) |
| E10-E13 | Gleichzeitige Anfragen, falscher Platz, Zeitlimit, beschädigte Antwort |
| E14 | Eleven Rack, Midi Through und PiPedal sind gesperrt |
| G01, G05 | Gerät erkannt, Arbeitsspeicher lesbar |
| G02 | Bank fünfmal bytegleich; ein erkannter Byteverlust wird gemeldet und wiederholt, ein unbemerkter lässt den Test scheitern |
| G03 | Bank gleich dem Vergleichsbackup (Dateiname in `tests/geraet.js`). Schlägt fehl, sobald Presets am Gerät geändert wurden; dann neues Backup als Vergleich nehmen |
| G04 | Alle 125 Presets einzeln gleich der Bank |
| G06 | Testseite läuft durch |
| Von Hand | `./start.sh`, MIDI-Erlaubnis bestätigen, Test starten |

## Stufe 1: Protokoll und Preset-Format

Nur mit Dateien, es wird nichts ans Gerät gesendet.

| Nr. | Prüft |
|---|---|
| E15 | Parametertabelle gegen die MIDI-Tabelle im Handbuch (S. 25): CC-Nummern und Bereiche |
| E16 | Standard-Cabinets gegen Handbuch Tab. 8.2; Anzahl der Namen passt zum Bereich |
| E17 | Bank 2012 und Backup: jedes Preset lesen und schreiben, bytegleich; ganze Datei ebenso |
| E18 | Alle einzelnen `.syx`-Presets: lesen und schreiben, bytegleich |
| E19 | Schalter: im Preset 0/1, als CC 0/127, in beide Richtungen |
| E20 | Delay-Zeit: hi/lo und Millisekunden, Grenzen, alle 15104 Werte hin und zurück |
| E21 | Namen: 16 Zeichen, Umlaute, ungültige Zeichen, zu lang |
| E22 | Jeder Parameter: Minimum und Maximum erlaubt, darunter, darüber und Kommazahl abgelehnt |
| E23 | Schreibnachricht: 58 Bytes, richtiger Aufbau; falscher Platz, falsche Länge und ungültige Werte abgelehnt |
| E25 | Fremde und kaputte Dateien: anderes Modell, `.vlb` mit falscher Endung, leer, abgeschnitten, Müll |
| E26 | Datei mit mehreren Einzelpresets |
| E27 | Klartextwerte an einem bekannten Preset |
| E28 | Ändern erzeugt eine Kopie, das Original bleibt gleich |
| E29 | Reihenfolge der 32 Parameter wie in Free V-AMP und JSynthLib (nach Gegenprobe ergänzt) |

## Stufe 2: Verbindung und Backup

Es wird nur gelesen. Der simulierte V-AMP verhält sich wie Firefox (zweites `open()` hängt) und kann Fehler nachstellen.

| Nr. | Prüft |
|---|---|
| V01 | Findet den V-AMP unter mehreren Anschlüssen; an gesperrte Anschlüsse geht kein Byte |
| V02 | Merkt sich den Anschluss ohne ALSA-Nummer und versucht ihn zuerst |
| V03 | USB abziehen und mit neuer Nummer anstecken: getrennt, dann von selbst verbunden |
| V04 | MIDI-Kabel ab oder Gerät aus (USB bleibt): wird erkannt, danach von selbst verbunden |
| V05 | Kein V-AMP beim Start, später eingeschaltet |
| V06 | MIDI-Erlaubnis abgelehnt: klare Meldung, keine weiteren Nachfragen; Neustart möglich |
| V07 | Ohne dauerhafte Erlaubnis wird beim Suchen nie erneut gefragt |
| V08 | Verlorenes Byte und ausbleibende Antwort: Wiederholung führt zum richtigen Ergebnis |
| V09 | Dauerhafter Fehler: endet mit Fehler statt endlos zu warten |
| V10 | Backup: zweimal gleich gelesen, bytegleich, richtiger Dateiname |
| V11 | Backup mit verfälschtem ersten Lesen: nur das zweimal gleich gelesene Ergebnis zählt |
| V12 | Verbindungsabbruch mitten im Backup: sofort Fehler, keine Datei, danach wieder verbunden |
| V13 | Lebenszeichen stört laufendes Lesen nicht und wird bei Betrieb ausgelassen |
| V14 | Beenden schließt alles, danach keine Nachricht mehr |
| V15 | Seite in Simulation: Verbinden, Test, Backup-Datei |
| V16 | In allen Tests kam nie ein schreibender Befehl beim simulierten Gerät an |
| V17 | Protokoll nennt Abziehen, Anstecken, Kabel ab, Backup mit Grund |
| V18 | Seite schreibt Protokoll und Backup in Dateien, auch unerwartete Fehler |
| S01-S06 | Lokaler Server: anhängen, nie überschreiben, falsche Daten, fremde Webseiten, Größe, nur `app/` sichtbar |
| G07 | Echtes Gerät: verbinden, trennen, neu verbinden, dreimal |
| G08 | Echtes Gerät: Backup bytegleich mit dem Vergleichsbackup |
| Von Hand | USB-Stecker und danach MIDI-Kabel ab- und anstecken, Verlauf auf der Seite ansehen. Auswertung über `logs/` |

## Stufe 3: Oberfläche mit Lesen

Neu ans Gerät geht nur der Presetwechsel (Program Change). Er schaltet um, speichert aber nichts. Regler wirken bis Stufe 4 nur im Editor.

| Nr. | Prüft |
|---|---|
| U01 | Start in Simulation: 125 Presets, aktuelles Preset, Anzeige aller Werte gleich den Bytes |
| U02 | Alle 125 Presets anklicken: Anzeige jedes Reglers, jeder Auswahl und jedes Schalters stimmt mit dem Gerät überein |
| U03 | Verschluckter Presetwechsel wird erkannt und wiederholt; schnelles Klicken: der letzte Klick gewinnt |
| U04 | Presetwechsel am Gerät: Anzeige folgt |
| U05 | Gerät hat ungespeicherte Änderungen: Rückfrage vor dem Wechsel, Abbrechen ändert nichts |
| U06 | Regler: Ziehen, Tastatur, Rad nur mit Fokus, Doppelklick mit genauer Eingabe, Grenzen |
| U07 | Rückgängig/Wiederholen: ein Ziehen = ein Schritt; Vergleichen |
| U08 | Auswahlfenster: Amp mit Standard-Cabinet, Abbrechen, Escape, Pfeiltasten Amp vor/zurück |
| U09 | Suche nach Name und Platz, kein Treffer |
| U10 | Name: Umlaute, 16 Zeichen |
| U11 | Trennen und Wiederverbinden: Änderungen im Editor bleiben |
| U12 | Presets tragen keinen Warnhinweis, weder in der Liste noch in der Titelanzeige (Rückmeldung vom Anwender) |
| U13 | Fensterbreiten 1440, 1000, 760, 641: nichts ragt heraus, Regler ganz sichtbar |
| U14 | Bedienbar ohne Maus: jedes Bedienelement hat Namen, Standardschrift, keine fremde Adresse |
| U15 | Deutsch/Englisch: kein fehlender Text |
| U16 | Zweites Fenster: Hinweis statt doppelter Verbindung, Übernehmen möglich |
| U17 | Es kam nie ein schreibender Befehl beim simulierten Gerät an |
| U27 | Bypass-Schalter: Gain, Bass, Mid, Treble und Presence auf null, ohne LED und ohne Wirkung; Werte bleiben im Preset; aus holt den letzten Amp zurück; Schalten am Gerät kommt an (Wunsch vom Anwender) |
| U25 | Eingang: Noise Gate und Wah immer in Zeile 1; Compressor: Sense und Attack in Zeile 2; Auto Wah: Depth und Speed in Zeile 2, Offset und Frequenz in Zeile 3; ohne Scrollen auch bei 1280 x 760 (Wunsch vom Anwender) |
| U24 | Keine Auswahl für den Effekttyp; sein Wert bleibt beim Bearbeiten und Speichern erhalten (Wunsch vom Anwender) |
| U23 | Reverb-Regler heißt Reverb, schaltet den Hall ganz links aus und beim Aufdrehen ein, auch im Gerät; ein Rückgängig-Schritt (Wunsch vom Anwender) |
| U22 | LED-Kranz wie am Gerät: neun LEDs, 17 Stellungen in richtiger Reihenfolge; Mix-Regler, Wah und Kompressor-Stärke ohne LED, wenn aus (Rückmeldung vom Anwender) |
| U20 | Sprachwechsel verändert weder Größe noch Ort, in sechs Zuständen und vier Fenstergrößen (Rückmeldung vom Anwender) |
| U21 | Linke Spalte beginnt und endet auf gleicher Höhe wie der Bereich rechts (Rückmeldung vom Anwender) |
| U18 | Umschalten und jede Auswahl ändern weder Breite noch Ort von Tasten, Feldern und Platten (Rückmeldung vom Anwender) |
| U19 | Alles passt ohne Scrollen in 1280 x 800, 1366 x 768 und 1680 x 900 (Rückmeldung vom Anwender) |
| G09 | Echtes Gerät: 12 Presets über die Oberfläche wechseln, Anzeige gleich Gerät; danach ursprüngliches Preset wieder aktiv. Entfällt, wenn das Gerät ungespeicherte Änderungen hat |

## Stufe 4: Live bearbeiten

Geändert wird nur der Arbeitsspeicher. Der simulierte V-AMP arbeitet Controller wie das echte Gerät langsam aus einer Warteschlange ab, auch über Presetwechsel hinweg.

| Nr. | Prüft |
|---|---|
| L01 | Jeder der 32 Werte kommt beim Gerät an und wird zurückgelesen |
| L02 | Schnelles Ziehen: Takt eingehalten, Warteschlange bleibt kurz, Endwert richtig |
| L03 | Ziehen und sofort Preset wechseln: nichts landet im neuen Preset |
| L04 | Verlorener Controller wird erkannt und erneut gesendet |
| L05 | Gerät übernimmt einen Wert nie: Meldung statt Endlosschleife |
| L06 | Rückgängig, Wiederholen, Vergleichen ändern den Klang am Gerät |
| L07 | Viele Änderungen auf einmal gehen als ganzer Arbeitsspeicher |
| L08 | Drehen am Gerät bewegt den Regler, ohne dass etwas zurückgesendet wird |
| L09 | Effekttyp am Gerät (CC 20) ändert weitere Werte: Editor liest nach |
| L10 | Drehen am Gerät lässt sich rückgängig machen |
| L11 | Trennen beim Drehen, Wiederverbinden: Änderung kommt nach |
| L12 | Regler am Gerät und im Editor gleichzeitig |
| L13 | Presets mit unlesbarem Namen lassen sich bearbeiten |
| L15, U26 | Pre-Effekt wechseln: jeder Effekt hat eigene Werte, beim ersten Mal die Grundwerte des Geräts; ein Rückgängig-Schritt; nach Presetwechsel nichts gemerkt (Rückmeldung vom Anwender) |
| L14 | Kein Presetplatz wird je beschrieben, alle Bänke unverändert |
| K01-K06 | Am echten Gerät (`tests/lauf.py klang`): alle Werte, schnelles Ziehen, Vergleichen, Wechsel direkt nach Ziehen, danach altes Preset aktiv und Bank bytegleich |
| Von Hand | Regler im Editor drehen und hören; am V-AMP drehen und Anzeige ansehen |

## Stufe 5: Speichern

| Nr. | Prüft |
|---|---|
| P01, P02 | Gespeichert auf eigenen oder anderen Platz; Platz, Arbeitsspeicher und Editor gleich, alle anderen Plätze unverändert |
| P03, P04, P17 | Ganzes Backup vor dem ersten Speichern nach jedem Verbinden; ohne Backup wird nichts geschrieben; Dateiname nie doppelt |
| P05, P06 | Verlorenes oder verfälschtes Schreiben wird erkannt und wiederholt; klappt es nie, Meldung und Zurückschreiben des alten Inhalts |
| P07 | Platz am Gerät inzwischen anders belegt: wird nicht überschrieben |
| P08 | Ungültige Werte und Plätze werden nie gesendet |
| P09-P11 | Trennen, Weiterdrehen und Umschalten am Gerät während des Speicherns |
| P12 | Zwanzig Speichervorgänge auf wechselnde Plätze |
| P13-P16 | Fenster: Name, Platz, Hinweis, Abbrechen, Strg+S, erst speichern dann wechseln, Klang ohne Platz, Fehlerfenster |
| W01-W06 | Am echten Gerät (`tests/lauf.py schreiben`), nur Platz 19E: zwanzigmal speichern und zurücklesen, über das Fenster umbenennen, andere 124 Plätze unverändert, am Ende alter Inhalt zurück und Bank bytegleich |

## Stufe 6: Presets verwalten und Bibliothek

| Nr. | Prüft |
|---|---|
| M01-M03 | Alle passenden `.syx`- und `.vlb`-Dateien aus `privat/VampDesign2_03/` lesbar, fremde und beschädigte erkannt, Export lässt sich wieder öffnen |
| M04, M14 | Bibliothek: aufnehmen, doppelte nur einmal, Schlagworte, Suche, Export, löschen, Speicher voll |
| M05, M06 | Kopieren, Tauschen, Verschieben: richtige Reihenfolge, aktives Preset folgt |
| M07-M09, M11 | Backup davor; Fehler, Abbruch oder veränderter Platz: alle Plätze wie vorher; ungültige Werte nie gesendet |
| M10 | Ganze Bank zurückspielen: Rückfrage, Fortschritt, nur Unterschiede |
| M12, M15, M16 | Trennen beim Schreiben, ungespeicherte Änderungen, Umschalten am Gerät währenddessen |
| M13 | Dateien öffnen, anhören, Rückgängig, auf einen Platz speichern |
| M17 | Fenster passt, Tasten vollständig, beide Sprachen, Tastatur |
| O01-O06 | Am echten Gerät (`tests/lauf.py ordnen`), nur 19A bis 19E: Kopieren, Tauschen, Verschieben, Abbrechen, alte Bank zurückspielen; danach Bank bytegleich |

## Stufe 7: Tap-Tempo, Stimmgerät, Ausgang

| Nr. | Prüft |
|---|---|
| F01, F03-F06 | Tap-Tempo: Rechnung, Delay-Zeit genau, Taste und Leertaste, Modulation-Speed wie am Gerät gemessen, aus ohne passenden Effekt |
| F02, F09, F10 | Geräteeinstellungen: nur gültige Werte, lesen, ändern, zurücklesen, wiederholen, Fehler melden, „Wie vorher“ |
| F07, F08, F14, F15 | Stimmgerät: an und aus auf jedem Weg, verschluckter Wechsel, ungespeicherte Änderungen bleiben, Klang ohne Platz bleibt unberührt |
| F11, F12 | Abfrage aller Controller stört den Klang nicht; Kabel ab bei offenem Fenster |
| F13 | Fenster passen, beide Sprachen |
| X01-X06 | Am echten Gerät (`tests/lauf.py einstellen`): alle Ausgänge und Grenzwerte, Stimmgerät, Tap; danach alles wie vorher |

## Stufe 8: Abschluss und Verteilen

| Nr. | Prüft |
|---|---|
| S07 | Dateitypen fest vorgegeben (Windows), Symbole in richtiger Größe |
| S08 | Liste für den Betrieb ohne Internet nennt genau die Dateien der App |
| S09 | Paket: vollständig, keine Backups, Protokolle, Presets oder Namen darin, Server daraus läuft |
| S10 | Startmenü-Eintrag anlegen und entfernen, Startskripte ohne Schreibfehler |
| T01, T02 | Ohne lokalen Server: Backup geprüft im Browser, in „Verwalten“ sichtbar und zurückspielbar |
| T03, T04 | Webseite startet und speichert ohne Internet; mit `start.sh` kein Zwischenspeicher |
| T05, T06 | Hinweis bei Browsern ohne MIDI; Hilfe in beiden Sprachen |
| S11 | Start mit Chrome: eigenes Fenster und Profil, Server endet mit dem Fenster |
| S12 | Browser als Parameter: gefunden, richtig gestartet, Unbekanntes abgelehnt |
| V19 | Lange Nachrichten in Stücken: zusammengesetzt, bytegleich |
| V20 | Nur das erste Stück kommt an: Presets einzeln gelesen |
| Windows | `tests/windows.py`: alle Tests in Edge, Chrome und Firefox |
| T10 | Firefox unter Linux ohne jeden Anschluss (Snap auf der Webseite): Hinweis auf Chrome und start.sh; mit Anschluss oder unter Windows der normale Hinweis |
| T11, T12 | Hilfefenster, wenn MIDI nicht verbindet: sofort ohne Zugriff oder Anschluss, sonst nach 8 s; Snap-Hinweis nur unter Linux; schließt sich beim Verbinden |
| T13 | Info-Fenster in beiden Sprachen: Hinweis zu Behringer, Links zu Lizenz und GitHub |
| D01-D05 | Eine HTML-Datei mit `file://`, simuliert: startet, lädt nichts nach, speichert mit Backup im Browser, Fenster und Sprache, Backup-Datei; Gemerktes übersteht das Neuladen |
| H01-H04 | Eine HTML-Datei am V-AMP (`tests/lauf.py dateigeraet`): verbinden, Bank zweimal gleich, sechs Wechsel, altes Preset wieder aktiv. In Firefox: Hinweis, dass MIDI aus Dateien nicht geht |
| Offen | macOS; Installation als App |

## Ergebnisse

| Datum | Stufe | Ergebnis |
|---|---|---|
| 24.12.2026 | 0 | 14 von 14 Einheitentests, 6 von 6 Gerätetests bestanden. Gegenprobe: mit wieder eingebautem Fehler schlagen E09, E10, E12 an. Von Hand: vom Anwender durchgeführt, MIDI-Erlaubnis dauerhaft gespeichert |
| 24.12.2026 | 1 | 29 von 29 Einheitentests, 6 von 6 Gerätetests bestanden. Gegenprobe mit vier eingebauten Fehlern: alle gefunden (vertauschte Parameter erst durch E29) |
| 24.12.2026 | 2 | 29 Einheiten-, 16 Verbindungs- und 8 Gerätetests bestanden. Gegenprobe mit sechs eingebauten Fehlern: alle gefunden (Nr. 6 erst nach Ergänzung von V12). Umstecken von Hand: offen |
| 24.12.2026 | 2 (Protokoll) | 6 Server-, 29 Einheiten-, 18 Verbindungs- und 8 Gerätetests bestanden. Im Lauf davor verlor G02 ein Byte (erkannt), siehe ENTWICKLUNG.md. Umstecken mit Protokoll: offen |
| 24.12.2026 | 2 (von Hand) | Umstecken durch den Anwender, laut Protokoll bestanden: USB ab 21:22:34, wieder verbunden 21:22:41; MIDI-Kabel ab 21:22:55, wieder verbunden 21:22:58 |
| 24.12.2026 | 3 | 6 Server-, 29 Einheiten-, 18 Verbindungs-, 17 Oberflächen- und 9 Gerätetests bestanden. 12 Presetwechsel am echten Gerät richtig. Gegenprobe mit drei eingebauten Fehlern: alle gefunden. Von Hand: offen |
| 24.12.2026 | 3 (Nacharbeit) | Kompaktes Layout, feste Tastenbreiten: bestanden (server einheit verbindung oberflaeche). Handtest Presetwechsel durch den Anwender laut Protokoll bestanden |
| 24.12.2026 | 3 (Nacharbeit 2) | Sprachwechsel ohne Layoutänderung, linke Spalte bündig: 74 Tests ohne Gerät bestanden, Gegenprobe gefunden. Gerätetests zurückgestellt (Editor war offen) |
| 24.12.2026 | 4 | 6 Server-, 29 Einheiten-, 18 Verbindungs-, 14 Live-, 21 Oberflächen-, 9 Geräte- und 6 Klangtests bestanden; Bank danach gleich dem Backup. Gegenprobe mit drei eingebauten Fehlern: alle gefunden. Von Hand: offen |
| 24.12.2026 | 4 (Nacharbeit) | LED-Kranz mit neun LEDs: 89 Tests ohne Gerät bestanden, Gegenproben gefunden. Handtest Drehen am V-AMP laut Protokoll erfolgreich. Gerätetests nicht wiederholt (nur Darstellung geändert, Editor offen) |
| 24.12.2026 | 4 (Nacharbeit 2) | LED-Wechsel nach abgelesenen Werten: 89 Tests ohne Gerät bestanden, Gegenprobe gefunden |
| 24.12.2026 | 4 (Nacharbeit 3) | Reverb-Regler schaltet wie am Gerät: 90 Tests ohne Gerät bestanden, Gegenprobe gefunden |
| 24.12.2026 | 5 | 107 Tests ohne Gerät bestanden (6 Server, 29 Einheiten, 18 Verbindung, 14 Live, 17 Speichern, 23 Oberfläche). Schreibtest am Gerät: offen (Editor war geöffnet) |
| 24.12.2026 | 5 | Schreibtest am Gerät: 6 von 6 bestanden, Bank danach bytegleich. Danach freigegeben: 107 Tests ohne Gerät, 9 Geräte- und 6 Klangtests bestanden. Von Hand: offen |
| 24.12.2026 | 5 (Nacharbeit) | Warnhinweis an Presets entfernt (E24 entfällt, U12 neu): 106 Tests ohne Gerät bestanden |
| 24.12.2026 | 5 (Nacharbeit 2) | Bedienung am Gerät nach Tab. 5.1: 107 Tests ohne Gerät bestanden, Tabelle automatisch mit dem Handbuch verglichen (16 von 16 gleich) |
| 24.12.2026 | 5 (Nacharbeit 3) | Auswahl für den Effekttyp entfernt: 107 Tests ohne Gerät bestanden |
| 24.12.2026 | 5 (Nacharbeit 4) | Gruppe Eingang neu angeordnet: 108 Tests ohne Gerät bestanden |
| 24.12.2026 | 5 (Nacharbeit 5) | Pre-Effekt mit eigenen Werten je Effekt: 110 Tests ohne Gerät bestanden. Grundwerte Auto Wah: Messung offen |
| 24.12.2026 | 5 (Nacharbeit 6) | Preamp Bypass: 111 Tests ohne Gerät bestanden, Gegenprobe gefunden. Schalten am Gerät mit den Meldungen aus dem Protokoll nachgestellt |
| 24.12.2026 | 6 | 128 Tests ohne Gerät bestanden (6 Server, 28 Einheiten, 18 Verbindung, 15 Live, 17 Speichern, 17 Verwalten, 27 Oberfläche). Von zwei Gegenproben blieb eine zunächst unentdeckt, M16 deshalb verschärft. Am Gerät: offen |
| 24.12.2026 | 6 | Am Gerät: Ordnen 6 von 6 bestanden, Bank danach bytegleich. Danach 128 Tests ohne Gerät, 9 Geräte- und 6 Klangtests bestanden; einmal blieb eine Antwort des V-AMP aus und wurde automatisch wiederholt. G03 und G08 vergleichen jetzt mit `vor-ordnen-20261224.syx`, weil der Anwender 19D und 19E neu belegt hat. Von Hand: offen |
| 24.12.2026 | 7 | 141 Tests ohne Gerät bestanden (davon 13 neue in `funktionen`), vier Gegenproben gefunden; F05 war lastabhängig und wartet jetzt auf den letzten Schlag. Am Gerät: offen |
| 24.12.2026 | 7 | Am Gerät: im ersten Lauf 5 von 6, der Tap über CC 64 änderte Modulation-Speed nicht. Umrechnung gemessen, der Editor rechnet jetzt selbst. Danach 141 Tests ohne Gerät und 6 von 6 am Gerät bestanden; Einstellungen, Presets und Klang danach wie vorher. Offen: Sieht man das Stimmgerät am Display an- und ausgehen? |
| 24.12.2026 | 7 | Anwender: Stimmgerät geht über den Editor nicht aus. Jetzt durch erneutes Wählen des Presets; 143 Tests ohne Gerät bestanden. Am Gerät: offen |
| 25.12.2026 | 8 | 153 Tests ohne Gerät bestanden (davon 10 neue), drei Gegenproben gefunden. Andere Systeme und Browser: offen |
| 25.12.2026 | 8 | Chrome 159: 143 Browser-Tests mit simuliertem Gerät bestanden, ohne Änderung am Editor. Server 11 von 11 (S11 neu). Chrome mit echtem V-AMP: offen |
| 25.12.2026 | 8 | Handtest in Chrome mit echtem V-AMP: Verbinden, vier Wechsel, Backup, Speichern auf 19C fehlerfrei. Drehen am Gerät und Stimmgerät in Chrome: offen |
| 25.12.2026 | 1-8 | Endstand am Gerät: Gerätetests 9 von 9, Klangtests 6 von 6, Bank danach bytegleich. G03 und G08 vergleichen jetzt mit `vor-geraetetest-20261225-085335.syx` (vor den Tests frisch gelesen) |
| 25.12.2026 | 8 | Windows 10 (VM, Interface per USB durchgereicht): Edge, Chrome, Firefox je 145 ohne Gerät und 9 von 9 am V-AMP. Zwei Fehler gefunden und behoben, siehe ENTWICKLUNG.md |
| 25.12.2026 | 8 | Klangtest unter Windows 10 am V-AMP: Edge, Chrome und Firefox je 6 von 6, Bank danach bytegleich |
| 25.12.2026 | 8 | `start.bat chrome`, `edge`, `firefox` in der VM: Editor geht auf und verbindet sich. Server 12 von 12 |
| 25.12.2026 | 8 | Einzelne HTML-Datei: simuliert 5 von 5 in Chrome und Firefox (Linux) sowie Edge, Chrome und Firefox (Windows). Am V-AMP 4 von 4 in Chrome (Linux), Edge und Chrome (Windows). Von Hand in der VM geöffnet, Verbinden und Zulassen: Edge und Chrome verbunden. Firefox: kein MIDI aus Dateien, Hinweis erscheint |
| 25.12.2026 | 8 | Endstand: 162 Tests ohne Gerät bestanden (Firefox). Danach Hinweis in `app/index.html`: server, datei, verteilen, oberflaeche erneut bestanden |
| 25.12.2026 | 8 | Standardschrift Arial statt Archivo: 162 Tests ohne Gerät bestanden (Firefox), dazu 55 in Chrome (datei, oberflaeche, verwalten, verteilen) |
| 25.12.2026 | 8 | Neuer Name „Setting Editor für V-Amp2“: 162 Tests ohne Gerät bestanden (S09 suchte zuerst noch den alten Namen, angepasst und wiederholt), dazu 38 in Chrome |
| 25.12.2026 | 8 | Projekt aufgeräumt (`privat/`), GPL Version 3: 162 Tests ohne Gerät bestanden; saubere Kopie ohne eigene Dateien: 141 bestanden, 21 ausgelassen. M10 überschritt einmal die Zeitgrenze, als zwei volle Läufe gleichzeitig liefen, danach dreimal bestanden |
| 25.12.2026 | 8 | Webseite auf GitHub Pages, simuliert: alle Dateien gleich `app/`; Chrome lädt sie, danach auch ohne Netz (Vorrat 28 Dateien), MIDI-Schnittstelle vorhanden; Firefox zeigt die Oberfläche. Mit V-AMP offen |
| 25.12.2026 | 8 | Von Hand: Webseite in Chrome am V-AMP geht, in Firefox (Snap) nicht, Ursache nachgemessen. Hinweis eingebaut (T10): 163 Tests ohne Gerät bestanden, dazu verteilen, verbindung, datei in Chrome |
| 25.12.2026 | 8 | Von Hand: Webseite in der Windows-VM mit normalem Firefox (kein Snap) am V-AMP geht |
| 25.12.2026 | 8 | Von Hand in der Windows-VM: Speichern auf einen Presetplatz und Edge getestet, kein Fehler gemeldet |
| 25.12.2026 | 8 | Von Hand in Chrome: Drehen am V-AMP und Stimmgerät gehen |
