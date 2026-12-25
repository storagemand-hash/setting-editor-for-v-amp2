// Ordnet am echten V-AMP 2 nur die Plätze 19A bis 19E (vom Anwender dafür freigegeben) und stellt am Ende alles wieder her.
import { presetSchreiben } from '/app/protokoll/preset.js';
import { sendbar, kopieren, tauschen, verschieben } from '/app/protokoll/datei.js';
import { gleich, bis, hinweis, editorSeite } from './hilfe.js';
const P = [90, 91, 92, 93, 94], [A, B, , D, E] = P;
let e, ed, g, start, vorher, soll;
const text = (b) => b.map((p) => p.join()).join('|'), bank = async () => (await g.bankLesen()).presets;
async function tun(was, auftraege) {
  if (auftraege.some((a) => !P.includes(a.platz))) throw new Error('Platz nicht freigegeben');
  const t = performance.now(), r = await ed.plaetzeSchreiben(auftraege); gleich(`${was} ${r.ok} ${r.fehler?.text ?? ''}`, `${was} true `); hinweis(`${was}: ${r.geschrieben} Plätze in ${Math.round(performance.now() - t)} ms`);
  for (const a of auftraege) soll = soll.with(a.platz, a.daten); gleich(text(await bank()) === text(soll), true);
}
export default {
  'O01 Verbinden, 19A bis 19E lassen sich exakt zurückschreiben': async () => {
    e = await editorSeite(1280, 800, 'x'); e.$('#verbinden').click(); await e.bereit(); ed = e.v.editor; g = e.v.geraet;
    if (ed.platz === null) throw new Error('Gerät hat ungespeicherte Änderungen, Test bricht ab');
    const b = await bank(); for (const p of P) gleich(presetSchreiben(sendbar(b[p])).join(), b[p].join()); start = ed.platz; soll = b; vorher = b;
  },
  'O02 Kopieren 19A nach 19E': () => tun('Kopieren', kopieren(soll, A, E)),
  'O03 Tauschen 19A mit 19D': () => tun('Tauschen', tauschen(soll, A, D)),
  'O04 Verschieben 19B nach 19E': () => tun('Verschieben', verschieben(soll, B, E)),
  'O05 Abbrechen mittendrin: alle Plätze wie davor': async () => {
    const fremd = P.map((platz, i) => ({ platz, daten: soll[100 + i] })), l = ed.plaetzeSchreiben(fremd); await bis(() => ed.schreibt?.fertig >= 2, 'zwei geschrieben'); ed.schreibenAbbrechen();
    const r = await l; gleich(`${r.ok} ${r.fehler?.art} ${r.offen}`, 'false abbruch '); gleich(text(await bank()) === text(soll), true);
  },
  'O06 Alte Bank zurückgespielt, Bank bytegleich, altes Preset aktiv': async () => {
    if (!vorher) { hinweis('Nichts verändert'); return; }
    await bis(() => ed.kannSpeichern, 'bereit', 20000); ed.bank = await bank();
    const r = await ed.plaetzeSchreiben(P.map((platz) => ({ platz, daten: vorher[platz] }))); gleich(`${r.ok} ${r.fehler?.text ?? ''}`, 'true '); gleich(text(await bank()) === text(vorher), true);
    await ed.waehlen(start); gleich((await g.presetLesen(127)).daten.join(), vorher[start].join()); hinweis(`Wieder aktiv: Platz ${start}`); e.weg();
  },
};
