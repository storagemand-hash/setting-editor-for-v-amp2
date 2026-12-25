// SysEx-Nachrichten des V-AMP 2. Reine Funktionen, ohne Browser und MIDI.
import { PRESET_LAENGE, presetSchreiben } from './preset.js';

export const KOPF = [0xF0, 0x00, 0x20, 0x32];
export const MODELL = 0x11;
export const ALLE_GERAETE = 0x7F;
export const BANK_LAENGE = 6010;
export const PRESET_ANZAHL = 125;
export const ARBEITSSPEICHER = 0x7F;

const nachricht = (id, ...rest) => new Uint8Array([...KOPF, id, MODELL, ...rest, 0xF7]);

// Nur lesende Befehle.
export const erkennen = (id = ALLE_GERAETE) => nachricht(id, 0x01);
export const presetAnfordern = (id, platz) => nachricht(id, 0x60, platz);
export const bankAnfordern = (id) => nachricht(id, 0x61);

/** Schreibnachricht für ein Preset. Prüft alles; gesendet wird sie erst ab Stufe 4/5. */
export function presetNachricht(id, platz, preset) {
  if (!Number.isInteger(id) || id < 0 || id > 0x7F) throw new Error(`Ungültige Kennung: ${id}`);
  if (!Number.isInteger(platz) || platz < 0 || (platz >= PRESET_ANZAHL && platz !== ARBEITSSPEICHER))
    throw new Error(`Ungültiger Presetplatz: ${platz}`);
  return nachricht(id, 0x20, platz, PRESET_LAENGE, ...presetSchreiben(preset));
}

/** Ganze Bank als Datei-Inhalt (Backup, Export). Nimmt rohe 48-Byte-Blöcke, damit auch beschädigte Presets gesichert werden. */
export function bankDatei(id, presets) {
  if (presets.length !== PRESET_ANZAHL || presets.some((p) => p.length !== PRESET_LAENGE || p.some((b) => b > 0x7F)))
    throw new Error('Eine Bank braucht 125 Presets mit je 48 Bytes');
  return nachricht(id, 0x21, PRESET_ANZAHL, PRESET_LAENGE, ...presets.flatMap((p) => [...p]));
}

/** Zerlegt eine empfangene Nachricht. null = nicht vom V-AMP 2. Fehlerhafte Nachrichten haben `fehler`. */
export function lesen(d) {
  if (d.length < 8 || KOPF.some((b, i) => d[i] !== b) || d[5] !== MODELL) return null;
  const id = d[4], befehl = d[6];
  if (d[d.length - 1] !== 0xF7) return { id, befehl, fehler: 'Ende fehlt' };
  const inhalt = d.slice(7, -1);
  if (inhalt.some((b) => b > 0x7F)) return { id, befehl, fehler: 'ungültiges Byte' };
  if (befehl === 0x02) return { id, befehl, art: 'erkennung', text: String.fromCharCode(...inhalt).trim() };
  if (befehl === 0x20) {
    if (inhalt.length !== 2 + PRESET_LAENGE || inhalt[1] !== PRESET_LAENGE)
      return { id, befehl, fehler: `Preset mit falscher Länge (${d.length} Bytes)` };
    return { id, befehl, art: 'preset', platz: inhalt[0], daten: inhalt.slice(2) };
  }
  if (befehl === 0x21) {
    if (d.length !== BANK_LAENGE || inhalt[0] !== PRESET_ANZAHL || inhalt[1] !== PRESET_LAENGE)
      return { id, befehl, fehler: `Bank mit falscher Länge (${d.length} statt ${BANK_LAENGE} Bytes)` };
    const presets = Array.from({ length: PRESET_ANZAHL }, (_, i) =>
      inhalt.slice(2 + i * PRESET_LAENGE, 2 + (i + 1) * PRESET_LAENGE));
    return { id, befehl, art: 'bank', presets };
  }
  return { id, befehl, art: 'unbekannt' };
}

/**
 * Liest eine .syx-Datei: eine Bank oder ein bis mehrere Einzelpresets.
 * Ergebnis: [{ platz, daten }], platz null = Preset aus dem Arbeitsspeicher. Wirft mit verständlicher Meldung.
 */
export function dateiLesen(d) {
  if (!d.length) throw new Error('Die Datei ist leer.');
  if (String.fromCharCode(...d.slice(0, 4)) === 'VALB')
    throw new Error('Das ist eine Bibliotheksdatei des alten Editors (.vlb), keine SysEx-Datei.');
  if (d[0] !== 0xF0) throw new Error('Das ist keine SysEx-Datei.');
  const ergebnis = [];
  for (let a = 0; a < d.length;) {
    const e = d.indexOf(0xF7, a);
    if (d[a] !== 0xF0 || e < 0) throw new Error('Die Datei ist beschädigt oder unvollständig.');
    const teil = d.slice(a, e + 1), n = lesen(teil);
    if (!n) throw new Error(KOPF.every((b, i) => teil[i] === b)
      ? 'Die Datei gehört zu einem anderen Behringer-Gerät, nicht zum V-AMP 2.' : 'Die Datei gehört nicht zum V-AMP 2.');
    if (n.fehler) throw new Error(`Die Datei ist beschädigt: ${n.fehler}.`);
    if (n.art === 'bank') n.presets.forEach((daten, platz) => ergebnis.push({ platz, daten }));
    else if (n.art === 'preset') ergebnis.push({ platz: n.platz < PRESET_ANZAHL ? n.platz : null, daten: n.daten });
    a = e + 1;
  }
  if (!ergebnis.length) throw new Error('Die Datei enthält keine Presets.');
  return ergebnis;
}

export const presetName = (p) =>
  String.fromCharCode(...p.slice(32, 48).map((b) => (b < 32 || b > 126 ? 0x3F : b))).trimEnd();
export const platzName = (i) => `${Math.floor(i / 5) + 1}${'ABCDE'[i % 5]}`;
