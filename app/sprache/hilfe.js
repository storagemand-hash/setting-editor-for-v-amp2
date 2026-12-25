// Hilfetext im Editor: [Überschrift, Text], je Sprache. Gleiche Abschnitte in gleicher Reihenfolge.
export const HILFE = {
  de: [
    ['Verbinden', 'Verbinde MIDI OUT des V-AMP 2 mit dem Eingang deines MIDI-Interfaces und MIDI IN mit dem Ausgang. Beide Kabel sind nötig. MIDI Thru muss am V-AMP ausgeschaltet sein.'],
    ['Klang ändern', 'Zieh einen Regler nach oben oder unten, mit Umschalttaste feiner. Doppelklick öffnet die genaue Eingabe. Du hörst jede Änderung sofort, gespeichert ist sie noch nicht.'],
    ['Speichern', '„Speichern …“ schreibt den Klang auf einen Presetplatz. Vor dem ersten Speichern sichert der Editor alle 125 Presets und liest danach jeden Platz zur Kontrolle zurück.'],
    ['Verwalten', 'Presets kopieren, tauschen und verschieben, Dateien des alten Editors öffnen (.syx, .vlb), Klänge in der Bibliothek sammeln und ein Backup zurückspielen.'],
    ['Tap-Tempo', 'Tippe im Takt auf die Taste. Bei einem Delay stellt der Editor die Zeit ein, sonst die Geschwindigkeit der Modulation.'],
    ['Tuner', 'Schaltet das Stimmgerät im V-AMP ein. Den Ton zeigt das Display am Gerät.'],
    ['Ausgang', 'Passt den V-AMP an Kopfhörer, Aufnahme oder Verstärker an. Das gilt für alle Presets.'],
    ['Tasten', 'Strg+Z Rückgängig, Strg+Y Wiederholen, Strg+S Speichern. Pfeiltasten bewegen den gewählten Regler.'],
    ['Über', 'Setting Editor für V-Amp2 ist ein unabhängiges Projekt und stammt nicht von Behringer. Die Namen Behringer und V-AMP gehören ihren Inhabern und sagen hier nur, zu welchem Gerät der Editor passt. Freie Software unter der GNU GPL, Version 3, ohne Gewähr.'],
  ],
  en: [
    ['Connecting', 'Connect MIDI OUT of the V-AMP 2 to the input of your MIDI interface and MIDI IN to its output. You need both cables. MIDI Thru must be off on the V-AMP.'],
    ['Changing the sound', 'Drag a knob up or down, hold Shift for finer steps. Double-click to type an exact value. You hear every change at once, but it is not saved yet.'],
    ['Saving', '“Save …” writes the sound to a preset slot. Before the first save the editor backs up all 125 presets, and it reads every slot back to check it.'],
    ['Managing', 'Copy, swap and move presets, open files of the old editor (.syx, .vlb), collect sounds in the library and restore a backup.'],
    ['Tap tempo', 'Tap the button in time. With a delay the editor sets the delay time, otherwise the modulation speed.'],
    ['Tuner', 'Turns on the tuner in the V-AMP. The display on the device shows the note.'],
    ['Output', 'Matches the V-AMP to headphones, recording or an amp. This applies to all presets.'],
    ['Keys', 'Ctrl+Z undo, Ctrl+Y redo, Ctrl+S save. Arrow keys move the selected knob.'],
    ['About', 'Setting Editor for V-Amp2 is an independent project, not made or endorsed by Behringer. The names Behringer and V-AMP belong to their owners and only say which device the editor works with. Free software under the GNU GPL, version 3, without any warranty.'],
  ],
};

// Fenster, wenn die Verbindung nicht klappt. Der dritte Eintrag "linux" heißt: nur dort zeigen.
export const MIDI_HILFE = {
  de: [
    ['Gerät und Kabel', 'Ist das MIDI-Interface eingesteckt und der V-AMP 2 an? Stecken beide MIDI-Kabel, OUT an IN und IN an OUT? MIDI Thru muss am V-AMP ausgeschaltet sein.'],
    ['Erlaubnis', 'Erlaube MIDI, wenn der Browser fragt. Hast du es früher abgelehnt, ändere es in den Website-Einstellungen links neben der Adresse.'],
    ['Browser als Snap', 'Unter Ubuntu sind Browser oft als Snap installiert, Firefox sogar ab Werk. Snaps kommen häufig nicht an MIDI heran, auch wenn du es erlaubst. Firefox geht, wenn du den Editor mit ./start.sh startest. Der Vivaldi-Snap geht gar nicht.', 'linux'],
    ['Alternative', 'Nimm Google Chrome oder Microsoft Edge. Installiere sie unter Linux als Paket von google.com/chrome oder microsoft.com/edge, nicht als Snap.'],
  ],
  en: [
    ['Device and cables', 'Is the MIDI interface plugged in and the V-AMP 2 switched on? Are both MIDI cables connected, OUT to IN and IN to OUT? MIDI Thru must be off on the V-AMP.'],
    ['Permission', 'Allow MIDI when the browser asks. If you blocked it earlier, change it in the site settings to the left of the address.'],
    ['Browser as a snap', 'On Ubuntu, browsers are often installed as snaps, and Firefox is one by default. Snaps often cannot reach MIDI, even if you allow it. Firefox works if you start the editor with ./start.sh. The Vivaldi snap does not work at all.', 'linux'],
    ['Alternative', 'Use Google Chrome or Microsoft Edge. On Linux, install them as a package from google.com/chrome or microsoft.com/edge, not as a snap.'],
  ],
};

// Info-Fenster. Der dritte Eintrag ist eine Adresse, sie steht als Link unter dem Text.
const QUELLE = 'https://github.com/storagemand-hash/setting-editor-for-v-amp2', LIZENZ = 'https://www.gnu.org/licenses/gpl-3.0.html';
export const INFO = {
  de: [
    ['Projekt', 'Mit diesem Editor stellst du den V-AMP 2 im Browser ein: Klänge ändern, Presets speichern, ordnen und sichern. Alles bleibt auf deinem Rechner.'],
    ['Warum', 'Es ist ein privates Projekt, entstanden aus dem Wunsch, Geräte am Leben zu halten, die der Hersteller aufgegeben hat.'],
    ['Haftung', 'Inoffiziell und ohne jede Verbindung zu Behringer: nicht von Behringer gemacht, unterstützt oder empfohlen. Die Namen Behringer und V-AMP gehören ihren Inhabern und sagen hier nur, zu welchem Gerät der Editor passt. Benutzung auf eigene Gefahr.'],
    ['Lizenz', 'Freie Software unter der GNU General Public License, Version 3, ohne Gewähr.', LIZENZ],
    ['GitHub', 'Quelltext, Anleitung und Fehlermeldungen:', QUELLE],
  ],
  en: [
    ['Project', 'This editor lets you control the V-AMP 2 from your browser: change sounds, and save, organize and back up presets. Everything stays on your computer.'],
    ['Why', 'It is a private project, born from the desire to keep equipment alive that its manufacturer has abandoned.'],
    ['Disclaimer', 'Unofficial and with no connection whatsoever to Behringer: not made, endorsed or supported by them. The names Behringer and V-AMP belong to their owners and only say which device the editor works with. Use it at your own risk.'],
    ['License', 'Free software under the GNU General Public License, version 3, without any warranty.', LIZENZ],
    ['GitHub', 'Source code, manual and bug reports:', QUELLE],
  ],
};
