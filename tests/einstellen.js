// Ändert am echten V-AMP 2 Ausgang, Live-EQ, Stimmgerät und Tempo und stellt am Ende alles wieder her. Presetplätze bleiben unberührt.
import { presetLesen } from '/app/protokoll/preset.js';
import { gleich, bis, warte, hinweis, editorSeite } from './hilfe.js';
let e, ed, g, x, start = null, alt = null, vorher; const gehoert = [];
const puffer = async () => (await g.presetLesen(127)).daten, text = (w) => JSON.stringify(w), ruhe = () => bis(() => x.ruht, 'geprüft', 9000);
export default {
  'X01 Verbinden, Einstellungen fünfmal gleich gelesen': async () => {
    e = await editorSeite(1280, 800, 'x'); e.$('#verbinden').click(); await e.bereit(); ed = e.v.editor; g = e.v.geraet; x = e.v.einstellungen;
    if (ed.platz === null) throw new Error('Gerät hat ungespeicherte Änderungen, Test bricht ab');
    vorher = (await g.bankLesen()).roh.join(); const w = await g.einstellungenLesen(); for (let i = 0; i < 4; i++) gleich(text(await g.einstellungenLesen()), text(w));
    start = ed.platz; alt = w; hinweis(`Einstellungen: ${text(w)}`); gleich((await puffer()).join(), ed.bank[start].join());
    for (const art of ['programm', 'controller']) g.addEventListener(art, (ev) => gehoert.push(art === 'programm' ? `PC ${ev.platz}` : `CC ${ev.cc}=${ev.wert}`));
  },
  'X02 Alle fünf Ausgänge und jeder Grenzwert kommen an': async () => {
    await x.laden(); for (const w of [{ ausgang: 1 }, { ausgang: 2 }, { ausgang: 3 }, { ausgang: 4 }, { ausgang: 0 }, { eqBass: 0, eqMid: 127, eqTreble: 1 }, { eqBass: 127, eqMid: 0, eqTreble: 126 }, { tunerLaut: 127, stimmton: 25 }, { tunerLaut: 1, stimmton: 55 }]) { x.setzen(w); await ruhe(); gleich(x.fehler, null); gleich(text(await g.einstellungenLesen()), text(x.werte)); }
    x.wieVorher(); await ruhe(); gleich(text(await g.einstellungenLesen()), text(alt)); gleich((await puffer()).join(), ed.bank[start].join());
  },
  'X03 Stimmgerät zweimal an und aus, Klang bleibt': async () => {
    for (let i = 0; i < 2; i++) for (const an of [true, false]) { gehoert.length = 0; await ed.tuner(an); await warte(3000); let klang; try { klang = (await puffer()).join() === ed.bank[start].join(); } catch (f) { klang = f.message; } hinweis(`Tuner ${an ? 'an' : 'aus'}: gemeldet [${gehoert.join(', ')}], Klang gleich: ${klang}`); }
    gleich((await puffer()).join(), ed.bank[start].join());
  },
  'X04 Tap: Delay-Zeit im Gerät': async () => {
    ed.aendern({ effekteAn: 1, delayTyp: 1, delayMix: 40 }); for (let i = 0; i < 4; i++) ed.tippen(1000 + i * 500); await warte(20); await bis(() => ed.abgleich.ruht, 'angekommen', 8000); const p = await puffer(); gleich(p[22] * 128 + p[23], 3906);
  },
  'X05 Tap: Modulation-Speed im Gerät, alle Typen': async () => {
    for (const modTyp of [0, 1, 2, 3, 4, 5, 6]) { ed.aendern({ delayMix: 0, effekteAn: 1, modTyp, modMix: 60, modSpeed: 3 }); for (let i = 0; i < 4; i++) ed.tippen(10000 * (modTyp + 1) + i * 500); await warte(20); await bis(() => ed.abgleich.ruht, 'angekommen', 8000); const w = presetLesen(await puffer()).werte; gleich(`${modTyp} ${w.modTyp} ${w.modSpeed}`, `${modTyp} ${modTyp} ${[57, 57, 80, 56, 56, 56, 56][modTyp]}`); }
  },
  'X06 Alles wie vorher: Einstellungen, Preset, Bank bytegleich': async () => {
    if (alt === null) { hinweis('Nichts verändert'); return; }
    if (ed.tunerAn) await ed.tuner(false);
    if (!x.werte) await x.laden(); x.setzen(alt); await ruhe(); await ed.waehlen(start); gleich(text(await g.einstellungenLesen()), text(alt)); gleich((await puffer()).join(), ed.bank[start].join()); gleich((await g.bankLesen()).roh.join() === vorher, true); e.weg();
  },
};
