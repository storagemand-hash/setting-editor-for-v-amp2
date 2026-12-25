// Das 48-Byte-Preset: 32 Parameter + 16 Zeichen Name. Reine Funktionen, ohne Browser und MIDI.
import * as N from './namen.js';

export const PARAMETER_ANZAHL = 32;
export const NAME_LAENGE = 16;
export const PRESET_LAENGE = PARAMETER_ANZAHL + NAME_LAENGE;

// Reihenfolge = Position im Preset. Schalter stehen im Preset als 0/1, als Controller als 0/127.
const p = (schluessel, cc, max = 127, mehr = {}) => ({ schluessel, cc, max, ...mehr });
const schalter = { schalter: true };
export const PARAMETER = [
  p('gain', 12), p('treble', 13), p('mid', 14), p('bass', 15), p('volume', 16), p('presence', 17),
  p('reverbMix', 18),
  p('amp', 61, 32, { namen: N.AMPS }),
  p('effektTyp', 60, 15, { namen: N.EFFEKTTYPEN }),
  p('effekteAn', 21, 1, schalter), p('reverbAn', 22, 1, schalter),
  p('cabinet', 23, 15, { namen: N.CABINETS }),
  p('reverbTyp', 24, 8, { namen: N.REVERBS }),
  p('noiseGate', 25, 15), p('drive', 26, 1, schalter), p('wah', 27),
  p('preTyp', 44, 2, { namen: N.PRE_EFFEKTE }), p('pre1', 45), p('pre2', 46), p('pre3', 47), p('pre4', 48),
  p('delayTyp', 49, 2, { namen: N.DELAYS }), p('delayHi', 50, 117), p('delayLo', 51),
  p('delaySpread', 52), p('delayFeedback', 53), p('delayMix', 54),
  p('modTyp', 55, 6, { namen: N.MODULATIONEN }), p('modSpeed', 56), p('modDepth', 57), p('modFeedback', 58),
  p('modMix', 59),
].map((x, index) => Object.freeze({ ...x, index }));
export const INDEX = Object.freeze(Object.fromEntries(PARAMETER.map((x) => [x.schluessel, x.index])));
const NACH_CC = new Map(PARAMETER.map((x) => [x.cc, x]));

const gueltig = (x, wert) => Number.isInteger(wert) && wert >= 0 && wert <= x.max;
function parameter(schluessel) {
  const x = PARAMETER[INDEX[schluessel]];
  if (!x) throw new Error(`Unbekannter Parameter: ${schluessel}`);
  return x;
}

/** 48 Bytes -> { werte: { gain: ... }, name }. Verändert nichts, auch wenn Werte ungültig sind (siehe pruefen). */
export function presetLesen(bytes) {
  if (bytes.length !== PRESET_LAENGE) throw new Error(`Preset hat ${bytes.length} statt ${PRESET_LAENGE} Bytes`);
  return {
    werte: Object.fromEntries(PARAMETER.map((x) => [x.schluessel, bytes[x.index]])),
    name: String.fromCharCode(...bytes.slice(PARAMETER_ANZAHL)).replace(/ +$/, ''),
  };
}

/** Liste der Verstöße, leer = in Ordnung. */
export function pruefen({ werte, name }) {
  const fehler = PARAMETER.filter((x) => !gueltig(x, werte[x.schluessel]))
    .map((x) => `${x.schluessel}: ${werte[x.schluessel]} (erlaubt 0-${x.max})`);
  if (typeof name !== 'string' || name.length > NAME_LAENGE) fehler.push('Name ist länger als 16 Zeichen');
  else if (/[^\x20-\x7e]/.test(name)) fehler.push('Name enthält ungültige Zeichen');
  return fehler;
}

/** { werte, name } -> 48 Bytes. Wirft bei ungültigen Werten, damit nie etwas Ungültiges gesendet wird. */
export function presetSchreiben(preset) {
  const fehler = pruefen(preset);
  if (fehler.length) throw new Error(`Ungültiges Preset: ${fehler.join('; ')}`);
  return new Uint8Array([
    ...PARAMETER.map((x) => preset.werte[x.schluessel]),
    ...[...preset.name.padEnd(NAME_LAENGE)].map((c) => c.charCodeAt(0)),
  ]);
}

/** Kopie mit geänderten Werten; das Original bleibt gleich. */
export function geaendert(preset, werte) {
  for (const [k, wert] of Object.entries(werte)) {
    const x = parameter(k);
    if (!gueltig(x, wert)) throw new Error(`${k}: ${wert} (erlaubt 0-${x.max})`);
  }
  return { ...preset, werte: { ...preset.werte, ...werte } };
}

const ERSATZ = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' };
/** Macht aus einer Eingabe einen Namen, den das Gerät anzeigen kann. */
export const nameSaeubern = (text) => text.normalize('NFC').replace(/[äöüÄÖÜß]/g, (c) => ERSATZ[c])
  .normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\x20-\x7e]/gu, '?').slice(0, NAME_LAENGE).replace(/ +$/, '');

// Delay-Zeit: hi * 128 + lo in Schritten von 0,128 ms.
const DELAY_SCHRITT = 0.128;
export const DELAY_MAX_SCHRITTE = 117 * 128 + 127;
export const delayMs = ({ delayHi, delayLo }) => (delayHi * 128 + delayLo) * DELAY_SCHRITT;
export function delayWerte(ms) {
  const n = Math.max(0, Math.min(DELAY_MAX_SCHRITTE, Math.round(ms / DELAY_SCHRITT)));
  return { delayHi: n >> 7, delayLo: n & 127 };
}

// So rechnet der V-AMP selbst (TAP, gemessen am 24.12.2026 mit 11 Abständen von 220 bis 2300 ms): Speed = Faktor / Wurzel(ms).
// Je Modulationstyp: Rotary, Phaser, Tremolo, Chorus und Flanger (3 und 5 nicht einzeln gemessen).
const TEMPO_FAKTOR = [1295, 1295, 1794, 1264, 1264, 1264, 1264];
/** Modulation-Speed, der einmal je ms schwingt. */
export const speedAusTempo = (modTyp, ms) => Math.min(127, Math.floor(TEMPO_FAKTOR[modTyp] / Math.sqrt(ms)));

/** Wert -> [Controller-Nummer, Controller-Wert]. */
export function alsController(schluessel, wert) {
  const x = parameter(schluessel);
  if (!gueltig(x, wert)) throw new Error(`${schluessel}: ${wert} (erlaubt 0-${x.max})`);
  return [x.cc, x.schalter ? wert * 127 : wert];
}
/** Controller -> Wertänderungen. null = kein Preset-Parameter oder ungültiger Wert. */
export function vonController(cc, wert) {
  // CC 19: Amp mit Standard-Cabinet. CC 20 (Effekttyp mit Vorgaben) ändert Werte, die nur das Gerät kennt.
  if (cc === 19) return wert <= 32 ? { amp: wert, cabinet: N.STANDARD_CABINET[wert] } : null;
  const x = NACH_CC.get(cc);
  if (!x) return null;
  if (x.schalter) return { [x.schluessel]: wert > 0 ? 1 : 0 };
  return gueltig(x, wert) ? { [x.schluessel]: wert } : null;
}

/** Wert als Text, z. B. "Tweed Combo", "On", "372 ms". */
export function alsText(schluessel, werte) {
  if (schluessel === 'delayHi' || schluessel === 'delayLo') return `${Math.round(delayMs(werte))} ms`;
  const x = parameter(schluessel), wert = werte[schluessel];
  if (x.namen) return x.namen[wert] ?? `? (${wert})`;
  if (x.schalter) return wert ? 'On' : 'Off';
  if (schluessel === 'wah' && wert === 0) return 'Off';
  return String(wert);
}
