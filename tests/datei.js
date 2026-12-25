// Der Editor als eine HTML-Datei, geöffnet mit file:// wie beim Doppelklick. Der Test läuft in der Seite selbst, mit simuliertem V-AMP.
import { gleich, bis, hinweis, warte } from './hilfe.js';
const $ = (s) => document.querySelector(s), v = () => window.vamp;
// Einmal neu laden: Danach muss das Gemerkte noch da sein.
if (!localStorage.getItem('dtest')) { localStorage.setItem('dtest', '1'); location.reload(); await new Promise(() => {}); }
export default {
  'D01 Startet mit file://, 125 Presets, Gemerktes übersteht das Neuladen': async () => {
    gleich(location.protocol, 'file:'); gleich(isSecureContext, true); gleich(localStorage.getItem('dtest'), '1');
    await bis(() => document.body.dataset.zustand === 'bereit' && v().geraet.zustand.art === 'verbunden', 'Editor bereit', 9000); gleich(document.querySelectorAll('#presets button').length, 125);
  },
  'D02 Nichts wird nachgeladen, keine eigene Schrift, Stil ist da': async () => {
    gleich(document.fonts.size, 0); gleich(getComputedStyle(document.body).fontFamily.startsWith('Arial'), true); gleich(getComputedStyle($('#leiste')).display !== 'inline', true);
    gleich(performance.getEntriesByType('resource').filter((e) => !/^(data|blob):/.test(e.name) && !/\/(stand|ergebnis)$/.test(e.name)).map((e) => e.name).join(), '');
  },
  'D03 Klang ändern und speichern, Backup vorher im Browser': async () => {
    const { editor: e, sim } = v(); localStorage.removeItem('vamp2.backups'); await e.waehlen(7); e.aendern({ gain: 99 }); gleich(await e.speichern(7), true); gleich(sim.bank[7][0], 99); gleich(JSON.parse(localStorage.getItem('vamp2.backups')).length, 1);
  },
  'D04 Verwalten, Hilfe und Sprache gehen': async () => {
    $('#verwalten').click(); gleich($('#verwaltung').open, true); $('#verwaltung').close(); $('#hilfe').click(); gleich($('#dialog').open, true); $('#dialog').close();
    const vorher = $('#hilfe').textContent; $('#sprache').click(); await warte(20); gleich($('#hilfe').textContent !== vorher, true); $('#sprache').click();
  },
  'D05 Backup-Knopf bietet die Datei an': async () => {
    let link = null; document.addEventListener('click', (e) => { if (e.target.download) { e.preventDefault(); link = e.target; } }, true); $('#backup').click(); await bis(() => link, 'Datei angeboten', 15000);
    gleich((await (await fetch(link.href)).arrayBuffer()).byteLength, 6010); hinweis(link.download);
  },
};
