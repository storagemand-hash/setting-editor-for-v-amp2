# Setting Editor für V-Amp2: Implementierungsplan

Stand: 25.12.2026. Alle Stationen 0 bis 8 sind gebaut. Offen sind Prüfungen auf macOS und die Entscheidungen zur Veröffentlichung, Einzelheiten am Ende von `doku/ENTWICKLUNG.md`.

## Grundentscheidungen

| Thema | Entscheidung | Warum |
|---|---|---|
| Form | Web-App im Browser | Eine Fassung für Linux, Windows und macOS |
| Technik | HTML, CSS, JavaScript-Module; keine Frameworks, kein Build-Schritt | Auch in 10 Jahren noch wartbar. Zum Weitergeben bündelt ein kleines Skript alles in eine HTML-Datei. Weicht vom früheren Vorschlag TypeScript ab |
| MIDI | Web MIDI mit SysEx | Kein Treiber, keine Installation. Nicht auf iPhone/iPad und in Safari |
| Start | Eine HTML-Datei in Chrome oder Edge, ohne weitere Abhängigkeiten (Entscheidung vom 25.12.2026). Mit Python (`start.sh`, `start.bat`) auch in Firefox, mit Protokolldateien | Firefox erlaubt MIDI nicht aus Dateien, nur auf localhost oder https |
| Daten | Alles bleibt auf dem Rechner | Kein Konto, kein Server |
| Protokoll | Selbst geschrieben, nur Fakten aus Free V-AMP/JSynthLib (GPLv2) | Lizenz bleibt frei wählbar |

## Aufbau

```
app/
  index.html, style.css
  protokoll/   preset.js, sysex.js, namen.js (kennt weder Browser noch MIDI)
  geraet/      Verbindung, Sendewarteschlange, simulierter V-AMP
  zustand/     aktuelles Preset, Rückgängig, Vergleich, Bibliothek
  ui/          Regler, Tasten, Anzeigen, Ansichten
  sprache/     Deutsch, Englisch
tests/
```

Die Oberfläche spricht nie direkt mit dem MIDI-Anschluss, nur über `zustand` und `geraet`.
Dadurch laufen App und Tests auch mit dem simulierten V-AMP.

## Sicherheitsregeln (gelten in jeder Station)

1. Regler ändern nur den Arbeitsspeicher des Geräts, nie einen Presetplatz.
2. Ein Presetplatz wird nur durch "Speichern" beschrieben, immer einzeln, nie als Komplett-Dump.
3. Vor dem ersten Schreiben einer Sitzung: vollständige Sicherung als `.syx`.
4. Nach jedem Schreiben: Platz zurücklesen und Byte für Byte vergleichen. Bei Abweichung Meldung und Angebot, den alten Inhalt zurückzuschreiben.
5. Falsche Länge, Kennung oder Werte außerhalb des Bereichs werden weder gesendet noch übernommen.
6. Es wird nur ein Anschluss benutzt, an dem sich ein V-AMP 2 gemeldet hat.

## Ablauf jeder Station

1. Testplan für die Station in `doku/TESTPLAN.md` schreiben.
2. Bauen und Tests umsetzen.
3. Alle Tests ausführen, auch die der früheren Stationen; Ergebnis eintragen.
4. `doku/ENTWICKLUNG.md` fortschreiben. Erst dann ist die Station fertig.

## Stationen

### 0. Machbarkeit klären (erledigt am 24.12.2026 mit Firefox)
- Kleine Testseite: Anschlüsse auflisten, V-AMP erkennen, ein Preset und die ganze Bank (6010 Bytes) lesen.
- In Firefox und Chromium. Firefox ist hier ein Snap ohne MIDI-Freigabe; `sudo snap connect firefox:alsa` ist vermutlich nötig, für Chromium sind im Snap Probleme gemeldet.
- **Fertig, wenn** ein Browser die Bank identisch zur Datei in `backups/` liest.
- **Sonst Plan B:** kleiner Python-Helfer auf dem Rechner übernimmt MIDI, die Oberfläche bleibt gleich.

### 1. Protokoll (erledigt am 24.12.2026)
- 48-Byte-Preset lesen/schreiben, alle Parameter mit Bereich, CC-Nummer und Klartextwert.
- **Fertig, wenn** alle 125 Presets der Bank von 2012 und des heutigen Backups nach Lesen und Schreiben bytegleich sind und kaputte Dateien sauber abgelehnt werden.

### 2. Verbindung (erledigt am 24.12.2026)
- Alle Anschlüsse und Gerätekennungen abfragen (dein Gerät: Kennung 07, Kanal 8), Wahl merken.
- Warteschlange: immer nur eine Anfrage, Zeitlimit, Wiederholung, Pausen zwischen Nachrichten.
- Abziehen und Wiederanstecken erkennen. Simulierter V-AMP mit Fehlern (fehlende Bytes, keine Antwort).
- **Fertig, wenn** Erkennen und Backup am echten Gerät wiederholt fehlerfrei laufen, auch nach Umstecken.

### 3. Oberfläche mit Lesen (erledigt am 24.12.2026)
- Entwurf als echte App für den Computer, auch in schmalen Fenstern. Keine Handy-Ansicht (Entscheidung vom 24.12.2026).
- Regler per Maus, Rad und Tastatur; genaue Eingabe durch Doppelklick.
- Presetliste aus dem Gerät, Suche, Klick wechselt das Preset am Gerät.
- **Fertig, wenn** Anzeige und Gerät bei Stichproben übereinstimmen.

### 4. Live bearbeiten (erledigt am 24.12.2026)
- Reglerbewegung sofort als CC senden, gedrosselt, letzter Wert kommt immer an.
- Drehen am Gerät bewegt die Regler in der App, ohne Rückkopplung.
- Rückgängig/Wiederholen und A/B-Vergleich über den Arbeitsspeicher.
- Erst prüfen: Positionen im Preset gegen die Controller-Werte, die das Gerät auf Anfrage (CC 80) meldet.
- Offene Fragen am Gerät klären: Chorus/Compressor-Speed (JSynthLib nutzt dort CC 58 statt 56), Reihenfolge Auto-Wah (Offset/Frequenz), Amp-Wechsel mit/ohne Cabinet, was das Gerät beim Drehen selbst sendet.
- **Fertig, wenn** jeder Regler einmal gesetzt, zurückgelesen und verglichen wurde.

### 5. Speichern (erledigt am 24.12.2026, vom Anwender im Alltag benutzt)
- Erst Test nur mit dem Arbeitsspeicher, dann mit einem von dir genannten Platz, dessen Inhalt danach zurückgeschrieben wird.
- Umbenennen (16 Zeichen), Speichern auf anderen Platz, Warnung bei ungespeicherten Änderungen.
- **Fertig, wenn** 20 Speichervorgänge nacheinander fehlerfrei zurückgelesen wurden und die übrigen 124 Plätze unverändert sind.

**-> Ab hier ist der Editor im Alltag nutzbar.**

### 6. Presets verwalten und Bibliothek (gebaut und am Gerät getestet am 24.12.2026, Handtest offen)
- `.syx` und `.vlb` des alten Editors öffnen, Presets einzeln übernehmen, probehören, exportieren.
- Bibliothek im Browser mit Suche und Schlagworten; kopieren, tauschen, sortieren.
- Ganze Bank zurückspielen: 125 Einzelpresets mit Prüfung, abbrechbar.
- **Fertig, wenn** alle passenden Dateien aus `privat/VampDesign2_03/` lesbar sind und Fremddateien (z. B. `Warwick Streamer.syx`) erkannt werden.

### 7. Restliche Gerätefunktionen (erledigt, Stimmgerät am 25.12.2026 vom Anwender bestätigt)
- Tap-Tempo, Tuner (Lautstärke, Stimmton), Ausgang S1/S2/L1/L2/L3.
- **Fertig, wenn** jede Funktion am Gerät sichtbar oder hörbar wirkt.

### 8. Abschluss und Verteilen (gebaut am 25.12.2026, Linux und Windows 10 getestet; macOS und Entscheidungen offen)
- Offline-Betrieb, installierbar als App, Deutsch/Englisch, kurze Anleitung.
- Test auf Linux, Windows, macOS (so weit Geräte vorhanden).
- Entscheiden: Name, Lizenz, Veröffentlichung.

## Risiken

| Risiko | Umgang |
|---|---|
| Browser kommt auf Linux nicht an MIDI | Gelöst, mit Firefox und Chrome am Gerät getestet |
| MIDI-Interface verliert beim Senden Bytes (einmal beim Lesen beobachtet und erkannt) | Kurze Einzelnachrichten (58 Bytes), Pausen, Rücklesen; notfalls anderes Interface |
| Presets verschieben sich wie beim alten Editor (Ursache unbekannt) | Nur Einzelpresets schreiben, Länge prüfen, Rücklesen, Backup |
| Browserdaten werden gelöscht | Bibliothek als Datei exportierbar, Backups als Dateien |
| Andere Firmware verhält sich anders | Getestet wird nur 2.0.68; Version anzeigen |
