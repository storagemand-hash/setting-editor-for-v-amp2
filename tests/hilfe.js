export const hinweise = [];
export const hinweis = (t) => hinweise.push(t);
export function gleich(ist, soll) { if (ist !== soll) throw new Error(`erwartet ${soll}, bekommen ${ist}`); }
export async function wirft(f, teil) {
  try { await f(); } catch (e) { if (e.message.includes(teil)) return; throw e; }
  throw new Error(`Fehler „${teil}“ erwartet`);
}
export const warte = (ms) => new Promise((r) => setTimeout(r, ms));
export async function bis(f, was, limit = 5000) {
  const t = Date.now();
  while (!f()) { if (Date.now() - t > limit) throw new Error(`Zeit abgelaufen: ${was}`); await warte(5); }
}
/** Lädt eine Seite des Editors in einen Rahmen und liefert ihr Fenster. */
export async function seite(adresse) {
  const f = document.createElement('iframe'); f.src = adresse; f.allow = 'midi'; f.width = 900; f.height = 700;
  document.body.append(f); await new Promise((r) => { f.onload = r; });
  try { await bis(() => f.contentDocument.body.dataset.bereit, 'Seite bereit'); } catch (x) {
    const r = f.contentWindow.performance.getEntriesByType('resource');
    throw new Error(`${x.message}, ${r.length} Dateien, ohne Antwort: ${r.filter((e) => e.responseStatus === 0).map((e) => `${e.name.split('/').pop()} ${Math.round(e.duration)} ms`).join(', ') || 'keine'}`);
  }
  return f.contentWindow;
}
/** Klickt einen Knopf und fängt die Datei ab, die er zum Speichern anbietet. */
export async function klickDatei(fenster, knopf) {
  let link = null;
  fenster.document.addEventListener('click', (e) => { if (e.target.download) { e.preventDefault(); link = e.target; } }, true);
  fenster.document.getElementById(knopf).click();
  await bis(() => link, 'Datei angeboten', 15000);
  return { name: link.download, bytes: new Uint8Array(await (await fetch(link.href)).arrayBuffer()) };
}
export function zeiger(el, art, x, y, mehr = {}) {
  const F = el.ownerDocument.defaultView;
  el.dispatchEvent(new F.PointerEvent(art, { bubbles: true, cancelable: true, pointerId: 1, button: 0, clientX: x, clientY: y, ...mehr }));
}
export const taste = (el, key, mehr = {}) => el.dispatchEvent(new (el.ownerDocument.defaultView.KeyboardEvent)('keydown', { key, bubbles: true, cancelable: true, ...mehr }));
/** Editor in einem Rahmen, mit Zugriff auf window.vamp. */
export async function editorSeite(breite = 1440, hoehe = 1036, parameter = 'simulation') {
  localStorage.removeItem('vamp2.sprache');
  const f = await seite(`/app/index.html?${parameter.includes('test=') ? '' : 'test&'}${parameter}`); Object.assign(f.frameElement, { width: breite, height: hoehe });
  // Zeigerfang gibt es nur bei echten Zeigern
  f.Element.prototype.setPointerCapture = () => {};
  const d = f.document, $ = (s) => d.querySelector(s);
  return { f, d, $, v: f.vamp, regler: (id) => $(`[data-regler="${id}"]`), wert: (id) => $(`[data-regler="${id}"] .wert`).textContent,
    preset: (i) => d.querySelectorAll('#presets button')[i], bereit: () => bis(() => d.body.dataset.zustand === 'bereit' && f.vamp.geraet.zustand.art === 'verbunden', 'Editor bereit', 9000),
    weg: () => { f.vamp.geraet.beenden(); f.frameElement.remove(); } };
}

// Eigene Presets und Backups liegen nicht im öffentlichen Projekt. Fehlen sie, wird der Test ausgelassen.
export class Ausgelassen extends Error {}
export async function eigeneDatei(p) {
  const a = await fetch(p); if (!a.ok) throw new Ausgelassen(`eigene Datei fehlt: ${decodeURI(p)}`);
  return new Uint8Array(await a.arrayBuffer());
}
