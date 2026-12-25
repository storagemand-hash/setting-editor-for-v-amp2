# Setting Editor für V-Amp2: Anleitung

Inoffizieller Editor für den Behringer V-AMP 2. Läuft im Browser, alles bleibt auf deinem Rechner. Unabhängiges Projekt, nicht von Behringer. Die Namen Behringer und V-AMP gehören ihren Inhabern und sagen hier nur, zu welchem Gerät der Editor passt. Lizenz: GNU GPL, Version 3 (`LICENSE`), ohne Gewähr.

## Das brauchst du
- V-AMP 2 und ein MIDI-Interface mit zwei Kabeln (MIDI IN und MIDI OUT). MIDI Thru muss am V-AMP ausgeschaltet sein.
- Chrome oder Edge, sonst nichts. Mit Firefox geht es auch, dann über den Start mit Python (siehe unten). Safari kann kein MIDI.

## Starten
**Als Webseite:** https://storagemand-hash.github.io/setting-editor-for-v-amp2/ öffnen, auf **Verbinden** klicken und MIDI erlauben. Nach dem ersten Besuch geht es auch ohne Internet. Am V-AMP getestet mit Chrome unter Linux, Firefox und Edge unter Windows 10. Firefox als Snap (Standard bei Ubuntu) findet dort kein MIDI: nimm Chrome oder `./start.sh`.

Oder die Datei **`setting-editor-for-v-amp2.html` mit Chrome oder Edge öffnen**, auf **Verbinden** klicken und MIDI erlauben. Mehr ist nicht nötig, die Datei enthält den ganzen Editor. Bei jedem Start fragt der Browser neu nach MIDI, bei Dateien merkt er sich die Erlaubnis nicht. Ist Firefox dein Standardbrowser: Rechtsklick auf die Datei, „Öffnen mit“, Chrome oder Edge.

Backups liegen dabei im Browser (höchstens 20, unter **Verwalten**). Mit der Taste **Backup** speicherst du eines als Datei.

## Starten mit Python (für Firefox, mit Protokoll und Backups als Dateien)
Braucht Python 3. Unter Linux ist es meist schon da, sonst von python.org.

| System | So geht es |
|---|---|
| Linux | `./start.sh` ausführen. Ins Startmenü: `werkzeug/menue.sh` |
| Linux mit Chrome oder Edge | `./start.sh chrome` oder `./start.sh edge`, eigenes Fenster ohne Leisten. Ins Startmenü: `werkzeug/menue.sh chrome` |
| Windows | `start.bat` doppelklicken, das öffnet den Standardbrowser |
| Windows, Browser wählen | `start.bat chrome`, `start.bat edge` oder `start.bat firefox`, z. B. mit Windows-Taste + R oder in einer Verknüpfung |
| macOS | `start.command` doppelklicken |

Beim ersten Mal auf **Verbinden** klicken und dem Browser MIDI erlauben. Danach verbindet sich der Editor beim Start mit Python von selbst.

Beenden: Unter Linux mit Firefox-Snap genügt es, das Fenster zu schließen. Sonst im Terminal Strg+C drücken.

Mit dem V-AMP getestet: Linux mit Firefox und Chrome, Windows 10 mit Firefox, Chrome und Edge. macOS ist noch nicht ausprobiert.

Jeder Browser hat seine eigene Bibliothek. Mit „Alle exportieren“ nimmst du sie mit.

## Benutzen
Die Taste **Hilfe** unten im Editor erklärt alle Bereiche. Das Wichtigste:
- Änderungen hörst du sofort. Gespeichert wird erst mit **Speichern …**.
- Vor dem ersten Speichern legt der Editor ein Backup aller 125 Presets ab, im Browser oder beim Start mit Python in `backups/`.
- Ein Backup spielst du über **Verwalten** zurück: Dateien öffnen, dann „Ganze Bank zurückspielen …“.

## Wenn etwas nicht geht
| Problem | Lösung |
|---|---|
| „Suche V-AMP 2 …“ | Gerät an? Beide MIDI-Kabel richtig herum? MIDI Thru aus? |
| „Kein MIDI-Zugriff“ | Im Browser MIDI erlauben und das Interface vor dem Start anstecken |
| Firefox-Snap findet kein MIDI | Mit `./start.sh` starten, das richtet den Zugriff ein. Von Hand: `sudo snap connect firefox:alsa` |
| Anderer Browser als Snap (z. B. Vivaldi) findet kein MIDI | Chrome oder Edge als Paket installieren, nicht als Snap |
| „Port ist belegt“ | Der Editor läuft schon. Sonst `PORT=8770 ./start.sh` |

Protokolle gibt es nur beim Start mit Python, sie liegen in `logs/`. Der Editor schickt nichts ins Internet.
