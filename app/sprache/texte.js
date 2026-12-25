// Oberflächentexte. Jeder Schlüssel: [Deutsch, Englisch].
const TEXTE = {
  titel: ['Setting Editor für V-Amp2', 'Setting Editor for V-Amp2'], fuer: ['für V-Amp2', 'for V-Amp2'],
  // Verbindung
  nichtVerbunden: ['Nicht verbunden', 'Not connected'], suche: ['Suche V-AMP 2 …', 'Looking for V-AMP 2 …'],
  sucheHilfe: ['Ist das Gerät an? Stecken beide MIDI-Kabel?', 'Is it switched on? Are both MIDI cables plugged in?'],
  verbunden: ['Verbunden, Kanal {kanal}', 'Connected, channel {kanal}'], simulation: ['Simulation', 'Simulation'],
  abgelehnt: ['Kein MIDI-Zugriff', 'No MIDI access'],
  abgelehntHilfe: ['Erlaube dem Browser MIDI und stecke das MIDI-Interface an.', 'Allow MIDI in the browser and plug in the MIDI interface.'],
  keinMidiDatei: ['Firefox erlaubt MIDI nicht aus einer Datei. Öffne sie mit Chrome oder Edge.', 'Firefox does not allow MIDI from a file. Open it with Chrome or Edge.'],
  firefoxLinux: ['Firefox findet kein MIDI. Nimm Chrome oder starte mit start.sh.', 'Firefox finds no MIDI. Use Chrome or start with start.sh.'],
  keinMidi: ['Dieser Browser kann kein MIDI. Nimm Firefox, Chrome oder Edge.', 'This browser has no MIDI. Use Firefox, Chrome or Edge.'], hilfe: ['Hilfe', 'Help'],
  info: ['Über dieses Projekt', 'About this project'],
  verbinden: ['Verbinden', 'Connect'], midiHilfe: ['Keine Verbindung zum V-AMP 2', 'No connection to the V-AMP 2'], erneut: ['Nochmal versuchen', 'Try again'],
  zweitesFenster: ['Der Editor ist schon in einem anderen Fenster offen.', 'The editor is already open in another window.'],
  uebernehmen: ['Hier weiterarbeiten', 'Continue here'],
  // Presets
  presetSuchen: ['Preset suchen', 'Search presets'], presets: ['Presets', 'Presets'], keinTreffer: ['Kein Preset gefunden.', 'No preset found.'],
  presetname: ['Presetname, höchstens 16 Zeichen', 'Preset name, up to 16 characters'], platz: ['Platz {platz}', 'Slot {platz}'],
  listeOeffnen: ['Presetliste, aktuell {platz}', 'Preset list, current {platz}'], keinPlatz: ['kein Platz', 'no slot'],
  // Status
  bankLaden: ['Lese Presets aus dem Gerät …', 'Reading presets from the device …'], presetLaden: ['Wechsle Preset …', 'Switching preset …'],
  keineDaten: ['Verbinde den V-AMP 2, um die Presets zu sehen.', 'Connect the V-AMP 2 to see its presets.'],
  unveraendert: ['Unverändert', 'Unchanged'], geaendert: ['Geändert, nicht gespeichert', 'Changed, not saved'], geaendertOhne: ['Geändert, V-AMP nicht verbunden', 'Changed, V-AMP not connected'],
  abgleichFehler: ['Der V-AMP hat eine Änderung nicht übernommen', 'The V-AMP did not accept a change'],
  original: ['Du hörst das Original', 'You hear the original'], amGeraetGeaendert: ['Am Gerät geändert, nicht gespeichert', 'Changed on the device, not saved'],
  amGeraet: ['Am Gerät gewechselt', 'Switched on the device'], wechselUnklar: ['Das Gerät hat ein anderes Preset geladen als gewählt', 'The device loaded a different preset than selected'],
  ladefehler: ['Lesen fehlgeschlagen: {text}', 'Reading failed: {text}'],
  backupLaeuft: ['Backup läuft …', 'Backing up …'], backupFertig: ['Backup gespeichert: {datei}', 'Backup saved: {datei}'], backupFehler: ['Backup fehlgeschlagen: {text}', 'Backup failed: {text}'],
  sichernLaeuft: ['Sichere zuerst alle Presets …', 'Backing up all presets first …'], speichernLaeuft: ['Speichere …', 'Saving …'],
  gespeichert: ['Gespeichert auf {platz}', 'Saved to {platz}'], zurueckgeschrieben: ['Alter Inhalt steht wieder auf {platz}', 'Old content is back in {platz}'],
  speichernFehler: ['Speichern auf {platz} fehlgeschlagen', 'Saving to {platz} failed'], speichernNichtBegonnen: ['Nicht gespeichert: {text}', 'Not saved: {text}'],
  speichernVeraltet: ['Nicht gespeichert: {platz} wurde am Gerät geändert', 'Not saved: {platz} was changed on the device'],
  speichernUngueltig: ['Nicht gespeichert: Das Preset enthält ungültige Werte', 'Not saved: the preset contains invalid values'],
  // Tasten
  zurueck: ['Rückgängig', 'Undo'], vor: ['Wiederholen', 'Redo'], vergleichen: ['Vergleichen', 'Compare'], zurBearbeitung: ['Zur Bearbeitung', 'Back to editing'],
  speichern: ['Speichern …', 'Save …'], backup: ['Backup', 'Backup'], verwalten: ['Verwalten', 'Manage'],
  tap: ['Tap-Tempo', 'Tap tempo'], tuner: ['Tuner', 'Tuner'], ausgang: ['Ausgang', 'Output'],
  abbrechen: ['Abbrechen', 'Cancel'], sprache: ['English', 'Deutsch'],
  verwerfenTitel: ['Änderungen verwerfen?', 'Discard changes?'],
  verwerfenEditor: ['Die Änderungen an „{name}“ sind nicht gespeichert.', 'The changes to “{name}” are not saved.'],
  verwerfenGeraet: ['Am Gerät ist ein Klang eingestellt, der auf keinem Presetplatz gespeichert ist. Beim Wechsel geht er verloren.', 'The device holds a sound that is not stored in any slot. Switching will lose it.'],
  keinBackup: ['Backup nicht möglich, läuft start.sh noch?', 'Backup not possible, is start.sh still running?'],
  speichernTitel: ['Preset speichern', 'Save preset'], nameFeld: ['Name', 'Name'], platzFeld: ['Presetplatz', 'Preset slot'], platzWaehlen: ['Platz wählen …', 'Choose a slot …'],
  ueberschreibt: ['Überschreibt „{name}“ auf {platz}.', 'Overwrites “{name}” in {platz}.'], speichernJetzt: ['Speichern', 'Save'], erstSpeichern: ['Erst speichern …', 'Save first …'],
  fehlerErklaerung: ['Auf {platz} steht vielleicht nicht das Richtige. Deine Änderungen sind noch im Editor.', '{platz} may not hold the right data. Your changes are still in the editor.'],
  altZurueck: ['Alten Inhalt zurückschreiben', 'Restore old content'], nochmal: ['Nochmal speichern …', 'Save again …'],
  verwerfen: ['Verwerfen und wechseln', 'Discard and switch'],
  genau: ['{name}: {min} bis {max}', '{name}: {min} to {max}'], uebernehmenWert: ['Übernehmen', 'Apply'],
  // Tap-Tempo, Stimmgerät, Ausgang
  tapHilfe: ['Im Takt tippen: stellt Delay-Zeit oder Modulation ein', 'Tap in time: sets delay time or modulation'], tapOhne: ['Kein Effekt mit Tempo aktiv', 'No tempo-based effect active'],
  tempo: ['Tempo {bpm} BPM, Delay {ms} ms', 'Tempo {bpm} BPM, delay {ms} ms'], tempoMod: ['Tempo {bpm} BPM, Modulation Speed {speed}', 'Tempo {bpm} BPM, modulation speed {speed}'],
  tunerTitel: ['Stimmgerät', 'Tuner'], tunerHilfe: ['Spiele eine leere Saite. Ton und Abweichung zeigt das Display am V-AMP 2.', 'Play an open string. The V-AMP 2 display shows the note and its deviation.'],
  tunerVonHand: ['Dein Klang ist noch nicht gespeichert. Schalte das Stimmgerät deshalb mit der TUNER-Taste am V-AMP aus.', 'Your sound is not saved yet, so turn the tuner off with the TUNER button on the V-AMP.'],
  tunerLaut: ['Lautstärke', 'Volume'], stimmton: ['Stimmton A', 'Reference A'], tunerStumm: ['Lautstärke 0: Beim Stimmen ist nichts zu hören.', 'Volume 0: you hear nothing while tuning.'], tunerAus: ['Stimmgerät ausschalten', 'Turn tuner off'],
  ausgangTitel: ['Ausgang', 'Output'], ausgangHilfe: ['Gilt für das ganze Gerät, nicht nur für dieses Preset. Mit Kopfhörer schaltet der V-AMP 2 selbst auf Studio 1.', 'Applies to the whole device, not just this preset. With headphones the V-AMP 2 switches to Studio 1 by itself.'],
  S1: ['Studio 1', 'Studio 1'], S1Text: ['Stereo mit Effekten und Cabinet. Kopfhörer, Aufnahme.', 'Stereo with effects and cabinet. Headphones, recording.'],
  S2: ['Studio 2', 'Studio 2'], S2Text: ['Links trocken, rechts mit Effekten. Aufnahme.', 'Left dry, right with effects. Recording.'],
  L1: ['Live 1', 'Live 1'], L1Text: ['Stereo mit Cabinet und Live-EQ.', 'Stereo with cabinet and live EQ.'],
  L2: ['Live 2', 'Live 2'], L2Text: ['Stereo mit Live-EQ, ohne Cabinet. Für Gitarrenverstärker.', 'Stereo with live EQ, no cabinet. For guitar amps.'],
  L3: ['Live 3', 'Live 3'], L3Text: ['Links wie Live 2, rechts mit Cabinet, ohne Live-EQ. Bühne und Mischpult.', 'Left like Live 2, right with cabinet, no live EQ. Stage and mixer.'],
  eqTitel: ['Live-EQ', 'Live EQ'], eqAn: ['Der Live-EQ gilt für alle Presets.', 'The live EQ applies to all presets.'], eqAus: ['Der Live-EQ wirkt nur bei Live 1 bis 3.', 'The live EQ only works in Live 1 to 3.'], wieVorher: ['Wie vorher', 'As before'],
  eLaden: ['Lese Einstellungen …', 'Reading settings …'], eLesefehler: ['Die Einstellungen konnten nicht gelesen werden. Schließe das Fenster und versuche es noch einmal.', 'The settings could not be read. Close this window and try again.'],
  eSchreibfehler: ['Der V-AMP hat die Einstellung nicht übernommen.', 'The V-AMP did not accept the setting.'],
  // Verwalten
  vTitel: ['Presets verwalten', 'Manage presets'], vSchliessen: ['Schließen', 'Close'], vOeffnen: ['Dateien öffnen …', 'Open files …'], vQuelle: ['Quelle', 'Source'], vBibliothek: ['Bibliothek', 'Library'],
  vSuchen: ['Name, Amp oder Schlagwort suchen', 'Search name, amp or tag'], vBibLeer: ['Die Bibliothek ist leer. Nimm Presets aus dem V-AMP oder aus Dateien auf.', 'The library is empty. Add presets from the V-AMP or from files.'],
  vAnhoeren: ['Anhören', 'Listen'], vAufPlatz: ['Auf Platz speichern …', 'Save to slot …'], vInBib: ['In Bibliothek', 'Add to library'], vAlleInBib: ['Alle in Bibliothek', 'Add all to library'],
  vExport: ['Exportieren', 'Export'], vAlleExport: ['Alle exportieren', 'Export all'], vTags: ['Schlagworte …', 'Tags …'], vLoeschen: ['Löschen …', 'Delete …'], vAufnehmen: ['Aktuellen Klang aufnehmen', 'Add current sound'],
  vKopieren: ['Kopieren …', 'Copy …'], vTauschen: ['Tauschen …', 'Swap …'], vVerschieben: ['Verschieben …', 'Move …'], vBank: ['Ganze Bank zurückspielen …', 'Restore whole bank …'], vAusfuehren: ['Ausführen', 'Do it'],
  vHoerst: ['Du hörst „{name}“. Rückgängig holt deinen Klang zurück.', 'You hear “{name}”. Undo brings your sound back.'], vUngueltig: ['Dieses Preset enthält ungültige Werte und kann nicht benutzt werden.', 'This preset contains invalid values and cannot be used.'],
  vAufgenommen: ['{n} Presets aufgenommen', '{n} presets added'], vSchonDa: ['Schon in der Bibliothek', 'Already in the library'], vSpeicherVoll: ['Die Bibliothek konnte nicht gespeichert werden', 'The library could not be saved'],
  vAufPlatzTitel: ['„{name}“ auf einen Platz speichern', 'Save “{name}” to a slot'], vKopierenTitel: ['„{name}“ von {von} kopieren nach', 'Copy “{name}” from {von} to'], vTauschenTitel: ['„{name}“ von {von} tauschen mit', 'Swap “{name}” in {von} with'], vVerschiebenTitel: ['„{name}“ von {von} verschieben nach', 'Move “{name}” from {von} to'],
  vTauschtMit: ['„{name}“ kommt von {nach} nach {von}.', '“{name}” moves from {nach} to {von}.'], vRueckt: ['Kommt auf {nach}. Die Presets dazwischen rücken um einen Platz.', 'Goes to {nach}. The presets in between shift by one slot.'],
  vKopiert: ['{von} nach {nach} kopiert', 'Copied {von} to {nach}'], vGetauscht: ['{von} und {nach} getauscht', 'Swapped {von} and {nach}'], vVerschoben: ['{von} nach {nach} verschoben', 'Moved {von} to {nach}'],
  vTagsTitel: ['Schlagworte für „{name}“', 'Tags for “{name}”'], vTagsHilfe: ['Mit Leerzeichen trennen, zum Beispiel: clean live', 'Separate with spaces, for example: clean live'],
  vLoeschenTitel: ['Aus der Bibliothek löschen?', 'Delete from the library?'], vLoeschenText: ['„{name}“ wird aus der Bibliothek gelöscht. Der V-AMP bleibt unverändert.', '“{name}” is deleted from the library. The V-AMP stays unchanged.'], vLoeschenJa: ['Löschen', 'Delete'], vGeloescht: ['„{name}“ gelöscht', 'Deleted “{name}”'],
  vBankTitel: ['Ganze Bank zurückspielen?', 'Restore the whole bank?'], vBankText: ['{n} Plätze im V-AMP werden mit dem Inhalt von „{datei}“ überschrieben. Gleiche Plätze bleiben unberührt.', '{n} slots in the V-AMP are overwritten with the content of “{datei}”. Identical slots stay untouched.'],
  vBankAusgelassen: ['{n} Presets mit ungültigen Werten werden ausgelassen.', '{n} presets with invalid values are skipped.'], vBankJa: ['Zurückspielen', 'Restore'], vBankFertig: ['{n} Plätze zurückgespielt und geprüft', '{n} slots restored and checked'], vBankGleich: ['Im V-AMP steht schon genau diese Bank', 'The V-AMP already holds exactly this bank'],
  vSchreibt: ['Schreibe {n} von {von} …', 'Writing {n} of {von} …'], vRollt: ['Stelle den alten Stand wieder her …', 'Restoring the previous state …'], vStopp: ['Abbrechen', 'Cancel'], vAbgebrochen: ['Abgebrochen', 'Cancelled'],
  vWieVorher: ['Alle Plätze sind wie vorher.', 'All slots are as before.'], vNichtZurueck: ['Nicht wiederhergestellt: {plaetze}. Der alte Inhalt liegt im Backup.', 'Not restored: {plaetze}. The old content is in the backup.'],
  schreibtPlaetze: ['Schreibe Presets …', 'Writing presets …'],
  // Bereiche
  signalweg: ['Signalweg', 'Signal path'], pre: ['Eingang', 'Input'], amp: ['Amp', 'Amp'], cab: ['Cabinet', 'Cabinet'], mod: ['Modulation', 'Modulation'],
  dly: ['Delay', 'Delay'], rev: ['Reverb', 'Reverb'], effekte: ['Effekte', 'Effects'], drive: ['Drive', 'Drive'], aktiv: ['aktiv', 'active'], inaktiv: ['aus', 'off'],
  vorherigerAmp: ['Vorheriger Amp', 'Previous amp'], naechsterAmp: ['Nächster Amp', 'Next amp'],
  waehlen: ['{was} wählen', 'Choose {was}'], preEffekt: ['Pre-Effekt', 'Pre effect'],
  gate: ['Gate {wert}', 'Gate {wert}'],
  bypass: ['Bypass', 'Bypass'], bypassHilfe: ['Preamp Bypass: V-AMP ohne Amp-Simulation, wie TAP + TUNER am Gerät', 'Preamp bypass: V-AMP without amp simulation, like TAP + TUNER on the device'],
  // Regler
  gain: ['Gain', 'Gain'], bass: ['Bass', 'Bass'], mid: ['Mid', 'Mid'], treble: ['Treble', 'Treble'], presence: ['Presence', 'Presence'], volume: ['Volume', 'Volume'],
  noiseGate: ['Noise Gate', 'Noise gate'], wah: ['Wah', 'Wah'], sense: ['Sense', 'Sense'], attack: ['Attack', 'Attack'], depth: ['Depth', 'Depth'], speed: ['Speed', 'Speed'],
  offset: ['Offset', 'Offset'], frequenz: ['Frequenz', 'Frequency'], feedback: ['Feedback', 'Feedback'], mix: ['Mix', 'Mix'], zeit: ['Zeit', 'Time'], spread: ['Spread', 'Spread'],
  // Werte aus protokoll/namen.js
  On: ['An', 'On'], Off: ['Aus', 'Off'], 'No Amp': ['Preamp Bypass', 'Preamp Bypass'], 'No Cabinet': ['Ohne Cabinet', 'No cabinet'],
};
const SPRACHEN = ['de', 'en'], MERKER = 'vamp2.sprache';
let nr = Math.max(0, SPRACHEN.indexOf(globalThis.localStorage?.getItem(MERKER)));

export const sprache = () => SPRACHEN[nr];
export function spracheWechseln() { nr = 1 - nr; localStorage.setItem(MERKER, SPRACHEN[nr]); }
export function t(schluessel, werte = {}) {
  const e = TEXTE[schluessel];
  if (!e) { fehlend.add(schluessel); return schluessel; }
  return e[nr].replace(/\{(\w+)\}/g, (_, k) => werte[k] ?? '');
}
/** Der Text in allen Sprachen, um Platz für den längsten freizuhalten. */
export const inAllenSprachen = (schluessel) => TEXTE[schluessel] ?? [schluessel];
/** Übersetzt allgemeine Wörter in Gerätenamen; Eigennamen bleiben. */
export const tName = (name) => (TEXTE[name] ? TEXTE[name][nr] : name);
export const fehlend = new Set();
