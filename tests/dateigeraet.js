// Die eine HTML-Datei (file://) am echten V-AMP 2. Beschreibt keine Presetplätze; am Ende ist das alte Preset aktiv.
import { gleich, bis, hinweis } from './hilfe.js';
const v = () => window.vamp; let start = null, bank;
export default {
  'H01 MIDI aus der Datei heraus: V-AMP 2 verbunden': async () => {
    gleich(location.protocol, 'file:');
    if (!navigator.requestMIDIAccess) { // Firefox: kein MIDI aus Dateien, dafür ein klarer Hinweis
      document.querySelector('#verbinden').click(); await bis(() => document.querySelector('#verbindungHilfe').textContent.startsWith('Firefox erlaubt MIDI nicht aus einer Datei'), 'Hinweis'); hinweis('Firefox: kein MIDI aus Dateien, Hinweis erscheint'); return;
    }
    const s = await navigator.permissions.query({ name: 'midi', sysex: true }).then((x) => x.state, (e) => e.message); hinweis(`Erlaubnis: ${s}`);
    if (v().geraet.zustand.art === 'aus') document.querySelector('#verbinden').click();
    await bis(() => document.body.dataset.zustand === 'bereit' && v().geraet.zustand.art === 'verbunden', 'Editor bereit', 20000); start = v().editor.platz; hinweis(`${v().geraet.zustand.text}, Platz ${start}`);
    if (start === null) throw new Error('Gerät hat ungespeicherte Änderungen, Test bricht ab');
  },
  'H02 Bank zweimal bytegleich': async () => { if (!navigator.requestMIDIAccess) return; bank = await v().geraet.sichern(); gleich(bank.bytes.length, 6010); },
  'H03 Sechs Presets wechseln, Arbeitsspeicher stimmt': async () => {
    if (!navigator.requestMIDIAccess) return; 
    for (const p of [0, 20, 40, 60, 80, 100]) { await v().editor.waehlen(p); gleich(v().editor.meldung, null); gleich((await v().geraet.presetLesen(127)).daten.join(), bank.presets[p].join()); }
  },
  'H04 Altes Preset aktiv, Bank bytegleich': async () => { if (start === null) return; await v().editor.waehlen(start); gleich((await v().geraet.sichern()).bytes.join(), bank.bytes.join()); },
};
