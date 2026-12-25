// Beschreibt am echten V-AMP 2 nur Platz 19E (vom Anwender dafür freigegeben) und schreibt den alten Inhalt am Ende zurück.
import { presetLesen, presetSchreiben, pruefen } from '/app/protokoll/preset.js';
import { gleich, bis, warte, hinweis, editorSeite } from './hilfe.js';
const PLATZ = 94;
let e, ed, g, start, vorher; const zeiten = [];
const bank = async () => (await g.bankLesen()).presets, lies = async (p) => (await g.presetLesen(p)).daten.join();
const andere = (b) => b.flatMap((p, i) => (i !== PLATZ && p.join() !== vorher[i].join() ? [i] : [])).join();
export default {
  'W01 Verbinden, Bank sichern, 19E lässt sich exakt zurückschreiben': async () => {
    e = await editorSeite(1280, 800, 'test=schreiben'); e.$('#verbinden').click(); await e.bereit(); ed = e.v.editor; g = e.v.geraet;
    if (ed.platz === null) throw new Error('Gerät hat ungespeicherte Änderungen, Test bricht ab');
    const b = await bank(), alt = presetLesen(b[PLATZ]); gleich(pruefen(alt).join(), ''); gleich(presetSchreiben(alt).join(), b[PLATZ].join()); start = ed.platz; vorher = b;
  },
  'W02 Zwanzigmal speichern: jedes Mal Platz und Arbeitsspeicher richtig': async () => {
    for (let i = 0; i < 20; i++) {
      ed.aendern({ ...presetLesen(vorher[95 + i]).werte, gain: i * 6 }); const t = performance.now();
      gleich(await ed.speichern(PLATZ, `Test ${i}`), true); zeiten.push(Math.round(performance.now() - t)); const soll = presetSchreiben(ed.aktuell).join();
      gleich(soll.startsWith(`${i * 6},`), true); gleich(await lies(PLATZ), soll); gleich(await lies(127), soll); gleich(ed.meldung.art, 'gespeichert');
    }
    hinweis(`Dauer je Speichern in ms: ${zeiten.join(' ')}`);
  },
  'W03 Die anderen 124 Plätze sind unverändert': async () => { gleich(andere(await bank()), ''); },
  'W04 Über das Fenster speichern und umbenennen': async () => {
    ed.aendern({ gain: 101 }); e.$('#speichern').click(); await warte(5); gleich(e.$('#speicherPlatz').value, String(PLATZ)); e.$('#speicherName').value = 'Vom Fenster'; e.$('#dialog form .silber').click();
    await bis(() => !ed.laedt && ed.meldung?.art === 'gespeichert' && ed.aktuell.name === 'Vom Fenster', 'gespeichert', 8000); gleich(await lies(PLATZ), presetSchreiben(ed.aktuell).join());
  },
  'W05 Nach Wechsel hin und zurück steht das Gespeicherte noch da': async () => { const soll = await lies(PLATZ); await ed.waehlen(100); await ed.waehlen(PLATZ); gleich(await lies(127), soll); },
  'W06 19E zurückgeschrieben, altes Preset aktiv, Bank bytegleich': async () => {
    if (!vorher) { hinweis('Nichts verändert'); return; }
    await ed.abgleich.anhalten(); await g.presetSpeichern(PLATZ, presetLesen(vorher[PLATZ])); await g.waehlen(start, vorher[start]);
    gleich((await bank()).map((p) => p.join()).join('|') === vorher.map((p) => p.join()).join('|'), true); gleich(await lies(127), vorher[start].join()); hinweis(`Wieder aktiv: Platz ${start}`); e.weg();
  },
};
