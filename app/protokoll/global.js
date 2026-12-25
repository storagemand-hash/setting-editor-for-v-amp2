// Einstellungen, die für das ganze Gerät gelten und in keinem Preset stehen. Reine Funktionen.
export const EINSTELLUNGEN = {
  tunerLaut: { cc: 82, min: 0, max: 127 },
  stimmton: { cc: 83, min: 25, max: 55 },   // 400 Hz + Wert
  ausgang: { cc: 84, min: 0, max: 4 },
  eqTreble: { cc: 85, min: 0, max: 127 }, eqMid: { cc: 86, min: 0, max: 127 }, eqBass: { cc: 87, min: 0, max: 127 },
};
export const AUSGAENGE = ['S1', 'S2', 'L1', 'L2', 'L3'];
export const TUNER_PROGRAMM = 127, ABFRAGE_CC = 80, NAME_CC = 81;
const gueltig = (e, w) => Number.isInteger(w) && w >= e.min && w <= e.max;

/** [CC, Wert], wirft bei allem Ungültigen. */
export function einstellungAlsController(schluessel, wert) {
  const e = EINSTELLUNGEN[schluessel];
  if (!e || !gueltig(e, wert)) throw new Error(`Ungültige Einstellung: ${schluessel} = ${wert}`);
  return [e.cc, wert];
}
/** { cc: wert } aus der Antwort auf CC 80 -> { tunerLaut, ... }, wirft bei Lücken. */
export const einstellungenAus = (controller) => Object.fromEntries(Object.entries(EINSTELLUNGEN).map(([k, e]) => {
  if (!gueltig(e, controller[e.cc])) throw new Error('Die Geräteeinstellungen kamen unvollständig an');
  return [k, controller[e.cc]];
}));
