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
