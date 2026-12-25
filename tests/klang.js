// Verändert Klangwerte im Arbeitsspeicher des echten V-AMP 2. Presetplätze bleiben unberührt; am Ende ist das alte Preset aktiv.
import { PARAMETER, presetLesen } from '/app/protokoll/preset.js';
import { gleich, bis, warte, hinweis, editorSeite, zeiger } from './hilfe.js';
let e, ed, start, vorher; const puffer = async () => (await e.v.geraet.presetLesen(127)).daten;
const ruhe = async () => { await warte(20); await bis(() => ed.abgleich.ruht && !ed.abgleich.offen.length, 'Abgleich fertig', 8000); gleich(ed.meldung, null); };
const klang = async () => (await puffer()).slice(0, 32).join(), soll = () => PARAMETER.map((x) => ed.aktuell.werte[x.schluessel]).join();
export default {
  'K01 Verbinden, Bank sichern': async () => {
    e = await editorSeite(1280, 800, 'x'); e.$('#verbinden').click(); await e.bereit(); ed = e.v.editor; start = ed.platz;
    if (start === null) throw new Error('Gerät hat ungespeicherte Änderungen, Test bricht ab'); vorher = (await e.v.geraet.bankLesen()).roh.join(); hinweis(`Aktiv: Platz ${start}`);
  },
  'K02 Alle 32 Werte einzeln: im Gerät gleich': async () => {
    for (const p of PARAMETER) { const w = ed.aktuell.werte[p.schluessel]; ed.aendern({ [p.schluessel]: w === p.max ? 0 : p.max }); await ruhe(); gleich(`${p.schluessel} ${await klang()}`, `${p.schluessel} ${soll()}`); }
  },
  'K03 Schnelles Ziehen am Regler: Endwert stimmt sofort nach dem Loslassen': async () => {
    const r = e.regler('gain'); zeiger(r, 'pointerdown', 50, 500); for (let i = 1; i <= 100; i++) { zeiger(r, 'pointermove', 50, 500 + Math.sin(i / 8) * 90); await warte(8); } zeiger(r, 'pointerup', 50, 500);
    const t = performance.now(); await bis(() => !ed.abgleich.offen.length, 'gesendet'); await warte(60); gleich((await puffer())[0], ed.aktuell.werte.gain); hinweis(`Endwert im Gerät nach ${Math.round(performance.now() - t)} ms`); await ruhe();
  },
  'K04 Vergleichen, Rückgängig': async () => {
    const neu = soll(); ed.vergleichen(); await ruhe(); gleich(await klang(), PARAMETER.map((x) => ed.original.werte[x.schluessel]).join()); ed.vergleichen(); await ruhe(); gleich(await klang(), neu);
    ed.zurueck(); await ruhe(); gleich(await klang(), soll()); ed.vor(); await ruhe(); gleich(await klang(), neu);
  },
  'K05 Ziehen und sofort wechseln, zehnmal: nichts landet im neuen Preset': async () => {
    for (let n = 0; n < 10; n++) {
      const p = 100 + n; for (let i = 0; i < 25; i++) { ed.aendern({ gain: i * 5, bass: 127 - i, volume: i }, 'zug', true); await warte(5); }
      await ed.waehlen(p); gleich(ed.meldung, null); await warte(250); gleich(`${p} ${(await puffer()).join()}`, `${p} ${ed.bank[p].join()}`);
    }
  },
  'K06 Altes Preset aktiv, Bank bytegleich': async () => {
    if (start == null) { hinweis('Nichts verändert'); return; } await ed.waehlen(start); gleich((await puffer()).join(), ed.bank[start].join()); gleich((await e.v.geraet.bankLesen()).roh.join() === vorher, true); e.weg();
  },
};
