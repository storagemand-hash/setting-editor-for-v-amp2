// Speichern mit dem simulierten V-AMP.
import * as S from '/app/protokoll/sysex.js';
import { presetLesen } from '/app/protokoll/preset.js';
import { Geraet } from '/app/geraet/geraet.js';
import { Editor } from '/app/zustand/editor.js';
import { SimVamp } from '/app/geraet/simulator.js';
import { gleich, bis, warte, wirft, editorSeite, taste } from './hilfe.js';

const roh = (sim) => sim.bank.map((p) => p.join());
const plaetze = (sim) => sim.geschrieben.map(([, b]) => b[7]).join();
/** Nur dieser Platz darf sich geändert haben. */
const nur = (sim, vorher, ...p) => gleich(roh(sim).flatMap((x, i) => (x === vorher[i] ? [] : [i])).join(), p.join());
async function auf(platz = 7, bank) {
  const sim = new SimVamp(bank ? { bank } : {}), log = [], sicherungen = [];
  const g = new Geraet({ oeffnen: sim.oeffnen, darfNachfragen: async () => true, merker: null, puls: 60000, suche: 40, zeitlimit: 100, wechselzeit: 200, speicherzeit: 500, log: (a, d) => log.push([a, d]) });
  const x = { sim, g, log, sicherungen, sichern: async () => { sicherungen.push(roh(sim)); } };
  const e = x.e = new Editor(g, { log: (a, d) => log.push([a, d]), sichern: () => x.sichern() });
  g.starten(); await bis(() => e.aktuell && !e.laedt, 'geladen'); await e.waehlen(platz);
  x.vorher = roh(sim); x.zu = () => g.beenden(); return x;
}
const gui = async () => { const e = await editorSeite(1280, 800); await e.bereit(); e.vorher = roh(e.v.sim); return e; };
const ruhe = () => warte(5);
const absenden = async (e, { name, platz }) => {
  if (name !== undefined) e.$('#speicherName').value = name;
  if (platz !== undefined) { e.$('#speicherPlatz').value = platz; e.$('#speicherPlatz').dispatchEvent(new e.f.Event('change')); }
  e.$('#dialog form .silber').click();
};

export default {
  'P01 Speichern: Platz, Arbeitsspeicher und Editor gleich, sonst nichts verändert': async () => {
    const x = await auf(), { e, sim } = x; e.aendern({ gain: 11, drive: 1 }); gleich(await e.speichern(7, 'Mein Klang'), true);
    gleich(sim.bank[7].join(), sim.puffer.join()); gleich(sim.bank[7][0], 11); gleich(S.presetName(sim.bank[7]), 'Mein Klang'); nur(sim, x.vorher, 7); gleich(plaetze(sim), '7');
    gleich(`${e.istGeaendert} ${e.platz} ${e.meldung.art} ${e.bank[7].join() === sim.bank[7].join()} ${e.laedt}`, 'false 7 gespeichert true null'); x.zu();
  },
  'P02 Speichern auf anderen Platz schaltet dorthin, alter Platz bleibt': async () => {
    const x = await auf(), { e, sim } = x; e.aendern({ mid: 3 }); gleich(await e.speichern(94), true); nur(sim, x.vorher, 94); gleich(e.platz, 94); gleich(sim.puffer.join(), sim.bank[94].join());
    e.aendern({ mid: 4 }); await bis(() => sim.puffer[2] === 4, 'Abgleich läuft weiter'); gleich(sim.bank[94][2], 3); x.zu();
  },
  'P03 Backup vor dem ersten Speichern, nach neuem Verbinden wieder': async () => {
    const x = await auf(), { e, sim } = x; await e.speichern(7, 'A'); await e.speichern(8, 'B'); gleich(x.sicherungen.length, 1); gleich(x.sicherungen[0].join('|'), x.vorher.join('|'));
    sim.abziehen(); await bis(() => !e.verbunden, 'getrennt'); gleich(await e.speichern(9), false); sim.anstecken(30); await bis(() => e.kannSpeichern, 'wieder da'); await e.speichern(9, 'C'); gleich(x.sicherungen.length, 2); nur(sim, x.vorher, 7, 8, 9); x.zu();
  },
  'P04 Backup scheitert: nichts wird geschrieben, Änderungen bleiben': async () => {
    const x = await auf(), { e, sim } = x; x.sichern = async () => { throw new Error('Platte voll'); }; e.aendern({ gain: 9 });
    gleich(await e.speichern(7), false); gleich(sim.geschrieben.length, 0); gleich(e.meldung.art, 'speichernNichtBegonnen'); gleich(e.istGeaendert, true); gleich(e.alterInhalt, null);
    await bis(() => sim.puffer[0] === 9, 'Klang wieder abgeglichen'); x.zu();
  },
  'P05 Verlorenes und verfälschtes Schreiben wird wiederholt': async () => {
    for (const st of ['verloren', 'byteFalsch']) {
      const x = await auf(), { e, sim } = x; sim.schreibStoerungen = [st]; e.aendern({ gain: 9 }); gleich(await e.speichern(7), true); gleich(plaetze(sim), '7,7'); gleich(sim.bank[7][0], 9); nur(sim, x.vorher, 7); x.zu();
    }
  },
  'P06 Schreiben klappt nie: Meldung, alter Inhalt lässt sich zurückschreiben': async () => {
    const x = await auf(), { e, sim } = x; sim.schreibStoerungen = ['byteFalsch', 'byteFalsch', 'byteFalsch']; e.aendern({ gain: 9 });
    gleich(await e.speichern(20), false); gleich(`${e.meldung.art} ${e.platz} ${e.istGeaendert} ${e.alterInhalt.platz}`, 'speichernFehler 7 true 20'); nur(sim, x.vorher, 20); gleich(plaetze(sim), '20,20,20');
    gleich(await e.platzZurueck(), true); nur(sim, x.vorher); gleich(`${e.alterInhalt} ${e.istGeaendert} ${e.aktuell.werte.gain}`, 'null true 9'); await bis(() => sim.puffer[0] === 9, 'Klang noch da'); x.zu();
  },
  'P07 Platz am Gerät inzwischen anders belegt: nicht überschreiben': async () => {
    const x = await auf(), { e, sim } = x; const fremd = sim.bank[20].slice(); fremd[0] ^= 1; sim.bank = sim.bank.with(20, fremd);
    gleich(await e.speichern(20, 'X'), false); gleich(sim.geschrieben.length, 0); gleich(e.meldung.art, 'speichernVeraltet'); gleich(e.bank[20].join(), fremd.join()); gleich(await e.speichern(20, 'X'), true); x.zu();
  },
  'P08 Ungültige Werte und Plätze werden nie gesendet': async () => {
    const kaputt = new SimVamp().bank; kaputt[7] = kaputt[7].slice(); kaputt[7][7] = 99; // Amp 99 gibt es nicht, steht aber so im Gerät
    const x = await auf(7, kaputt), { e, sim, g } = x; gleich(await e.speichern(7), false); gleich(e.meldung.art, 'speichernUngueltig');
    const gut = presetLesen(sim.bank[3]); for (const p of [-1, 125, 127, 1.5, undefined]) await wirft(() => g.presetSpeichern(p, gut), 'Ungültiger Presetplatz');
    gleich(sim.geschrieben.length, 0); nur(sim, x.vorher); x.zu();
  },
  'P09 Getrennt beim Speichern: Änderungen bleiben, danach gelingt es': async () => {
    const x = await auf(), { e, sim } = x; await e.speichern(8, 'vorab'); await e.waehlen(7); sim.speicherzeit = 60000; e.aendern({ gain: 9 }); const lauf = e.speichern(7); await bis(() => plaetze(sim) === '8,7', 'geschrieben');
    sim.abziehen(); gleich(await lauf, false); gleich(e.aktuell.werte.gain, 9); gleich(e.laedt, null); sim.speicherzeit = 80; sim.anstecken(31); await bis(() => e.kannSpeichern, 'wieder da'); gleich(e.istGeaendert, true);
    gleich(await e.speichern(7), true); gleich(sim.bank[7][0], 9); x.zu();
  },
  'P10 Weiterdrehen während des Speicherns geht nicht verloren': async () => {
    const x = await auf(), { e, sim } = x; e.aendern({ gain: 9 }); const lauf = e.speichern(7, 'Neu'); await warte(60); e.aendern({ gain: 50 }); gleich(await lauf, true);
    gleich(sim.bank[7][0], 9); gleich(`${e.aktuell.werte.gain} ${e.aktuell.name} ${e.istGeaendert}`, '50 Neu true'); await bis(() => sim.puffer[0] === 50, 'nachgeholt'); gleich(sim.bank[7][0], 9); e.zurueck(); gleich(e.istGeaendert, false); x.zu();
  },
  'P11 Am Gerät umgeschaltet, bevor geschrieben wurde: nichts wird beschrieben': async () => {
    const x = await auf(), { e, sim } = x; x.sichern = () => warte(100); e.aendern({ gain: 9 }); const lauf = e.speichern(7); await warte(40); sim.tasteAmGeraet(30); gleich(await lauf, false); await bis(() => !e.laedt, 'ruhig');
    gleich(sim.geschrieben.length, 0); gleich(e.platz, 30); nur(sim, x.vorher); x.zu();
  },
  'P12 Zwanzig Speichervorgänge auf wechselnde Plätze': async () => {
    const x = await auf(), { e, sim } = x; for (let i = 0; i < 20; i++) { e.aendern({ gain: i + 1, bass: 127 - i }); gleich(await e.speichern(100 + i % 5, `Nr ${i}`), true); gleich(sim.bank[100 + i % 5][0], i + 1); }
    nur(sim, x.vorher, 100, 101, 102, 103, 104); gleich(sim.geschrieben.length, 20); x.zu();
  },
  'P13 Fenster: Name, Platz, Hinweis, Abbrechen, Speichern, Backup-Datei': async () => {
    const e = await gui(), { sim, editor } = e.v; e.$('#speichern').click(); gleich(`${e.$('#speicherName').value}|${e.$('#speicherPlatz').value}|${e.$('#speicherPlatz').options.length}`, 'Demo 1A|0|126'); gleich(e.$('#dialog p').textContent, 'Überschreibt „Demo 1A“ auf 1A.');
    e.d.querySelectorAll('#dialog .reihe .taste')[1].click(); gleich(e.$('#dialog').open, false); await warte(50); gleich(sim.geschrieben.length, 0);
    editor.aendern({ gain: 77 }); taste(e.d.body, 's', { ctrlKey: true }); gleich(e.$('#dialog').open, true); await absenden(e, { name: '', platz: 94 }); gleich(e.$('#dialog').open, true); // leerer Name
    gleich(e.$('#dialog p').textContent, 'Überschreibt „Demo 19E“ auf 19E.'); await absenden(e, { name: 'Süß' }); await ruhe(); gleich(e.$('#status').textContent, 'Sichere zuerst alle Presets …'); gleich(e.$('#speichern').disabled, true);
    await bis(() => editor.meldung?.art === 'gespeichert' && !editor.laedt, 'gespeichert'); await ruhe(); gleich(e.$('#status').textContent, 'Gespeichert auf 19E'); gleich(e.$('#status').className, ''); gleich(e.$('#name').value, 'Suess'); gleich(e.preset(94).querySelector('span').textContent, 'Suess'); gleich(e.preset(94).getAttribute('aria-current'), 'true');
    nur(sim, e.vorher, 94); const dateien = Object.entries(await (await fetch('/abgelegt')).json()).filter(([n]) => n.startsWith('backups/')); gleich(dateien.length, 1);
    const b = Uint8Array.from(dateien[0][1], (c) => c.charCodeAt(0)); gleich(S.dateiLesen(b).map((p) => p.daten.join()).join('|') === e.vorher.join('|'), true); gleich(e.v.fehlend.size, 0); e.weg();
  },
  'P14 Rückfrage beim Wechseln: erst speichern, dann wechseln': async () => {
    const e = await gui(), { sim, editor } = e.v; editor.aendern({ gain: 77 }); e.preset(5).click(); const b = [...e.d.querySelectorAll('#dialog .taste')]; gleich(b.map((x) => x.textContent).join('|'), 'Abbrechen|Erst speichern …|Verwerfen und wechseln');
    b[1].click(); await absenden(e, {}); try { await bis(() => editor.platz === 5 && !editor.laedt, 'gewechselt'); } catch (f) { throw new Error(`${f.message} (${JSON.stringify(editor.meldung)})`); } gleich(sim.bank[0][0], 77); nur(sim, e.vorher, 0); gleich(sim.puffer.join(), sim.bank[5].join()); e.weg();
  },
  'P15 Klang ohne Platz: Platz muss gewählt werden': async () => {
    const e = await gui(), { sim, editor } = e.v; sim.puffer = sim.puffer.slice(); sim.puffer[0] ^= 1; const klang = sim.puffer.join(); await editor.laden(); await e.bereit(); gleich(editor.platz, null);
    e.$('#speichern').click(); gleich(e.$('#speicherPlatz').value, ''); await absenden(e, {}); await warte(50); gleich(e.$('#dialog').open, true); gleich(sim.geschrieben.length, 0);
    await absenden(e, { platz: 60 }); await bis(() => editor.platz === 60 && !editor.laedt, 'gespeichert'); gleich(sim.bank[60].join(), klang); nur(sim, e.vorher, 60); e.weg();
  },
  'P17 Backup-Name schon vergeben: nächster freier Name': async () => {
    const e = await gui(), { sim, editor, geraet } = e.v, echt = geraet.sichern.bind(geraet); geraet.sichern = () => echt(new Date(2020, 0, 1));
    for (const n of [1, 2]) { await editor.sichern(); const d = Object.keys(await (await fetch('/abgelegt')).json()).filter((x) => x.startsWith('backups/')); gleich(d.filter((x) => x.includes('20200101')).length, 1); gleich(d.length >= n, true); }
    gleich(sim.geschrieben.length, 0); e.weg();
  },
  'P16 Fehlerfenster bietet das Zurückschreiben an, in beiden Sprachen': async () => {
    const e = await gui(), { sim, editor, geraet } = e.v; geraet.speicherzeit = 100; sim.speicherzeit = 5; e.$('#sprache').click(); sim.schreibStoerungen = Array(3).fill('byteFalsch'); editor.aendern({ gain: 77 });
    e.$('#speichern').click(); await absenden(e, { platz: 40 }); await bis(() => e.$('#dialog').open, 'Fehlerfenster'); gleich(e.$('#dialog h2').textContent, 'Saving to 9A failed'); nur(sim, e.vorher, 40);
    e.$('#dialog .silber').click(); await bis(() => editor.meldung?.art === 'zurueckgeschrieben' && !editor.laedt, 'zurück'); nur(sim, e.vorher); gleich(editor.istGeaendert, true); gleich(e.v.fehlend.size, 0); e.$('#sprache').click(); e.weg();
  },
};
