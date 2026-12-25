// Dateien: .syx (Bank oder Einzelpresets) und .vlb (Bibliothek des alten Editors). Reine Funktionen.
import { dateiLesen, KOPF, MODELL, ARBEITSSPEICHER, PRESET_ANZAHL } from './sysex.js';
import { PRESET_LAENGE, presetLesen, pruefen, nameSaeubern } from './preset.js';

// .vlb: Kopf 12 Bytes (VALB, Version, Länge der Blöcke), je Preset ein Block zu 276 Bytes, Ende 4 Bytes.
// Block: "VAMP", Version, Länge 260, Modell, ..., Platz (Byte 20), ..., 48 Bytes Preset, 4 Bytes Blockende.
const VLB = { kopf: 12, block: 276, preset: 224, platz: 20, modell: 12, blockende: [0xA9, 0xBE, 0xB2, 0xAF], ende: [0xA9, 0xBE, 0xB3, 0xBD] };
const text = (d, a) => String.fromCharCode(...d.slice(a, a + 4));

function vlbLesen(d) {
  const kaputt = () => new Error('Die Bibliotheksdatei ist beschädigt oder unvollständig.');
  if (d.length < VLB.kopf + 4) throw kaputt();
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength), laenge = v.getUint32(8, true);
  if (laenge % VLB.block || d.length !== VLB.kopf + laenge + 4 || VLB.ende.some((b, i) => d[d.length - 4 + i] !== b)) throw kaputt();
  const liste = [];
  for (let a = VLB.kopf; a < VLB.kopf + laenge; a += VLB.block) {
    if (text(d, a) !== 'VAMP' || VLB.blockende.some((b, i) => d[a + VLB.block - 4 + i] !== b)) throw kaputt();
    if (v.getUint32(a + VLB.modell, true) !== MODELL) continue; // Preset eines anderen Behringer-Geräts
    const platz = v.getInt32(a + VLB.platz, true);
    liste.push({ platz: platz >= 0 && platz < PRESET_ANZAHL ? platz : null, daten: d.slice(a + VLB.preset, a + VLB.preset + PRESET_LAENGE) });
  }
  if (!liste.length) throw new Error('Die Datei enthält keine Presets für den V-AMP 2.');
  if (liste.some((p) => p.daten.some((b) => b > 0x7F))) throw kaputt();
  return liste;
}

/** Erkennt das Format am Inhalt, nicht an der Endung. Liefert [{ platz | null, daten }], wirft mit verständlicher Meldung. */
export const presetsAusDatei = (d) => (d.length >= 4 && text(d, 0) === 'VALB' ? vlbLesen(d) : dateiLesen(d));
/** true, wenn die Liste genau eine vollständige Bank ist. */
export const istBank = (liste) => liste.length === PRESET_ANZAHL && liste.every((p, i) => p.platz === i);
/** Presets als .syx-Inhalt, ohne festen Platz wie beim alten Editor. */
export const alsSyx = (presets) => new Uint8Array(presets.flatMap((p) => [...KOPF, 0, MODELL, 0x20, ARBEITSSPEICHER, PRESET_LAENGE, ...p, 0xF7]));
/** 48 Bytes -> Preset, das gesendet werden darf. Unlesbare Zeichen im Namen werden ersetzt; null bei ungültigen Werten. */
export function sendbar(daten) {
  const p = presetLesen(daten), q = { ...p, name: nameSaeubern(p.name) };
  return pruefen(q).length ? null : q;
}

/** Aufträge [{ platz, daten }] zum Ordnen der Bank. */
export const kopieren = (bank, von, nach) => [{ platz: nach, daten: bank[von] }];
export const tauschen = (bank, a, b) => [{ platz: a, daten: bank[b] }, { platz: b, daten: bank[a] }];
export function verschieben(bank, von, nach) {
  const neu = [...bank]; neu.splice(nach, 0, ...neu.splice(von, 1));
  return neu.flatMap((daten, platz) => (platz >= Math.min(von, nach) && platz <= Math.max(von, nach) ? [{ platz, daten }] : []));
}
