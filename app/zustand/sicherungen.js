// Backups im Browser, für den Betrieb ohne lokalen Server (Webseite). Die neuesten HOECHSTENS bleiben.
const MERKER = 'vamp2.backups', HOECHSTENS = 20;
const lesen = (speicher) => JSON.parse(speicher.getItem(MERKER) ?? '[]');
/** [{ datei, bytes }], neueste zuerst */
export const sicherungen = (speicher = localStorage) => lesen(speicher).map((e) => ({ datei: e.datei, bytes: Uint8Array.from(atob(e.daten), (z) => z.charCodeAt(0)) }));
/** Legt ein Backup ab und liest es zurück. Wirft, wenn es nicht nachweislich gespeichert ist. */
export function sicherungAblegen(datei, bytes, speicher = localStorage) {
  const liste = lesen(speicher), daten = btoa(String.fromCharCode(...bytes));
  if (liste[0]?.daten !== daten) speicher.setItem(MERKER, JSON.stringify([{ datei, daten }, ...liste].slice(0, HOECHSTENS)));
  const da = sicherungen(speicher)[0];
  if (da?.bytes.length !== bytes.length || da.bytes.some((b, i) => b !== bytes[i])) throw new Error('Backup im Browser weicht ab');
  return da.datei;
}
