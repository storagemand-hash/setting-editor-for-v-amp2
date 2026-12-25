// Protokoll: sammelt Ereignisse und schickt sie an den lokalen Server (logs/editor-<Datum>.log).
// Ohne diesen Server (z. B. später als Webseite) bleibt es im Speicher; der Editor läuft normal weiter.
const sitzung = Math.random().toString(36).slice(2, 8);
const kopf = { 'X-Vamp': '1', 'Content-Type': 'application/json' };
/** Läuft der Editor über start.sh auf diesem Rechner? Nur dann gibt es Protokoll und Backups als Dateien; eine Webseite bekommt nichts geschickt. */
export const lokal = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('ohneServer');
let offen = [], uhr = null, sendet = false;

const zeit = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 23);

export function log(art, daten = {}) {
  offen.push({ zeit: zeit(), sitzung, art, ...daten });
  if (offen.length > 2000) offen.splice(0, offen.length - 2000);
  if (lokal) uhr ??= setTimeout(senden, 300);
}

export async function senden() {
  clearTimeout(uhr); uhr = null; if (!lokal) return;
  if (sendet || !offen.length) return;
  sendet = true;
  const teil = offen.splice(0, 200);
  try {
    const r = await fetch('/api/log', { method: 'POST', headers: kopf, body: JSON.stringify(teil), keepalive: true });
    if (!r.ok) throw new Error(String(r.status));
  } catch { offen = [...teil, ...offen]; uhr ??= setTimeout(senden, 10000); }
  sendet = false;
  if (offen.length) uhr ??= setTimeout(senden, 300);
}

/** Speichert ein Backup im Ordner backups/. Liefert den Pfad oder null, wenn kein lokaler Server da ist. */
export async function backupAblegen(datei, bytes) {
  let r; if (!lokal) return null;
  try { r = await fetch(`/api/backup?name=${encodeURIComponent(datei)}`, { method: 'POST', headers: kopf, body: bytes }); } catch { return null; }
  if (r.status === 404 || r.status === 405 || r.status === 501) return null;
  const a = await r.json();
  if (!r.ok) throw new Error(`Backup nicht gespeichert: ${a.fehler}`);
  const soll = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (a.sha256 !== soll) throw new Error('Backup nicht gespeichert: Datei weicht ab');
  return a.datei;
}

export function fehlerMitschreiben() {
  addEventListener('error', (e) => log('fehler', { text: e.message, ort: `${e.filename}:${e.lineno}` }));
  addEventListener('unhandledrejection', (e) => log('fehler', { text: String(e.reason?.message ?? e.reason) }));
  addEventListener('pagehide', () => { log('seite.verlassen'); senden(); });
  log('seite.start', { seite: location.pathname + location.search, fenster: `${innerWidth}x${innerHeight}`, bildschirm: `${screen.width}x${screen.height}`, browser: navigator.userAgent });
  let uhrGroesse; addEventListener('resize', () => { clearTimeout(uhrGroesse); uhrGroesse = setTimeout(() => log('fenster', { fenster: `${innerWidth}x${innerHeight}` }), 1000); });
}
