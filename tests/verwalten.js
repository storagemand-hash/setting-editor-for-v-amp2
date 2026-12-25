// Dateien, Bibliothek und Ordnen der Bank mit dem simulierten V-AMP.
import * as S from '/app/protokoll/sysex.js';
import * as D from '/app/protokoll/datei.js';
import { Bibliothek } from '/app/zustand/bibliothek.js';
import { eigeneDatei, gleich, bis, warte, wirft, editorSeite, taste } from './hilfe.js';

const hol = (p) => eigeneDatei(`/privat/VampDesign2_03/${encodeURI(p)}`);
const EINZELN = ['Brit_78_Solo.syx', 'ENGL_Rhythm.syx', 'sultans.syx', 'Jan24/Clean 2.syx', 'Jan24/Clean.syx', 'Jan24/Crunch.syx', 'Jan24/Ultra Gain.syx', 'Jan24/Uraea Ga o.syx', 'Jan24/lead.syx',
  ...['23a-CLEAN-23a', '23b-CRUNCH-23b', '23c-GAIN-23c', "23d-Parcival's Drum23d", '23e-Uraea Ga o23e', '24-aClean24a', '24b-Clean-c24b', '24c-BD Fat 24c', '24d-Clean 24d', '24e-Clean 24e', '25a-clean25a', '25b-crunch25b', '25d-Clean 2-25d', '25e-lead-25d', 'Clean 2', 'Clean', 'clunch', 'lead'].map((n) => `MW/${n}.syx`)];
const VLB = { 'Marian.vlb': 2, 'ausgangssetup.vlb': 1, 'vamp2-custom nach kauf.vlb': 1, 'Jan24/Mylib.vlb': 1, 'MW/25c-lead25c.syx': 1 };
const roh = (sim) => sim.bank.map((p) => p.join());
const nur = (sim, vorher, ...p) => gleich(roh(sim).flatMap((x, i) => (x === vorher[i] ? [] : [i])).join(), p.join());
const speicher = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }; };
async function auf() {
  localStorage.removeItem('vamp2.bibliothek');
  const e = await editorSeite(1280, 760); await e.bereit(); await e.v.editor.waehlen(7); e.v.geraet.speicherzeit = 150; e.v.sim.speicherzeit = 5; e.vorher = roh(e.v.sim);
  e.auf = () => { e.$('#verwalten').click(); gleich(e.$('#verwaltung').open, true); };
  e.knopf = (text) => { const b = [...e.d.querySelectorAll('#vAktionen .taste')].find((x) => x.textContent.startsWith(text)); if (!b) throw new Error(`Taste „${text}“ fehlt`); return b; };
  e.zeile = (text) => { const z = [...e.d.querySelectorAll('#vListe [role=option]')].find((x) => x.textContent.includes(text)); if (!z) throw new Error(`Zeile „${text}“ fehlt`); z.click(); };
  e.zeilen = () => e.d.querySelectorAll('#vListe [role=option]').length;
  e.wahl = (id, w) => { e.$(id).value = w; e.$(id).dispatchEvent(new e.f.Event('change')); };
  e.such = (q) => { e.$('#vSuche').value = q; e.$('#vSuche').dispatchEvent(new e.f.Event('input')); };
  e.ja = () => e.$('#dialog .silber').click();
  e.datei = async (...namen) => {
    const dt = new e.f.DataTransfer(); for (const [n, b] of namen) dt.items.add(new e.f.File([b], n)); e.$('#dateiWahl').files = dt.files; e.$('#dateiWahl').dispatchEvent(new e.f.Event('change')); await warte(80);
  };
  e.fertig = () => bis(() => !e.v.editor.schreibt && !e.v.editor.laedt && e.$('#vStatus').textContent && !e.$('#vStatus').textContent.endsWith('…'), 'fertig', 20000);
  e.status = () => e.$('#vStatus').textContent; return e;
}

export default {
  'M01 Alle passenden Dateien des alten Editors lesbar': async () => {
    for (const f of EINZELN) { const b = await hol(f), l = D.presetsAusDatei(b); gleich(`${f} ${l.length} ${l[0].platz}`, `${f} 1 null`); gleich(l[0].daten.join(), b.slice(9, 57).join()); gleich(!!D.sendbar(l[0].daten), true); }
    for (const [f, n] of Object.entries(VLB)) { const l = D.presetsAusDatei(await hol(f)); gleich(`${f} ${l.length}`, `${f} ${n}`); gleich(l.every((p) => D.sendbar(p.daten)), true); }
    gleich(D.presetsAusDatei(await hol('Marian.vlb')).map((p) => `${p.platz} ${S.presetName(p.daten)}`).join('|'), '118 Less is more|27 Crunch  Corus'); gleich(S.presetName(D.presetsAusDatei(await hol('ausgangssetup.vlb'))[0].daten), 'USER PRESET');
    for (const f of ['MW/Ultra Gain.syx', 'testsysex.syx']) gleich(D.istBank(D.presetsAusDatei(await hol(f))), true);
  },
  'M02 Fremde und beschädigte Dateien werden erkannt': async () => {
    await wirft(async () => D.presetsAusDatei(await hol('Warwick Streamer.syx')), 'anderen Behringer-Gerät'); const v = await hol('Marian.vlb');
    for (const x of [v.slice(0, 300), v.slice(0, -1), v.slice(0, 8), v.with(12, 0), v.with(12 + 224, 200)]) await wirft(() => D.presetsAusDatei(x), 'beschädigt'); await wirft(() => D.presetsAusDatei(v.slice(0, 288).with(24, 0x13).with(8, 0x14).with(9, 1)), 'beschädigt');
    const nurFremd = Uint8Array.from([...v.slice(0, 288), ...v.slice(-4)]).with(8, 0x14).with(9, 1).with(24, 0x13); await wirft(() => D.presetsAusDatei(nurFremd), 'keine Presets'); await wirft(() => D.presetsAusDatei(new Uint8Array()), 'leer');
  },
  'M03 Export lässt sich wieder öffnen': async () => {
    const l = (await Promise.all(EINZELN.slice(0, 5).map(hol))).map((b) => b.slice(9, 57)), z = D.presetsAusDatei(D.alsSyx(l)); gleich(z.map((p) => p.daten.join()).join('|'), l.map((p) => p.join()).join('|')); gleich(D.alsSyx([l[0]]).join(), (await hol(EINZELN[0])).join());
  },
  'M04 Bibliothek: aufnehmen, doppelte nur einmal, Schlagworte, löschen, neu laden, Speicher voll': () => {
    const s = speicher(), b = new Bibliothek(s), p = [1, 2, 3].map((x) => new Uint8Array(48).fill(x)); gleich(b.aufnehmen([p[0], p[1], p[0]], 'x'), 2); gleich(b.aufnehmen([p[1], p[2]]), 1); b.schlagworte(2, '  clean   live '); b.loeschen(1);
    gleich(new Bibliothek(s).liste.map((e) => `${e.id} ${e.tags} ${e.daten[0]} ${e.daten.length}`).join('|'), '2 clean live 2 48|3  3 48'); s.setItem = () => { throw new Error('voll'); }; let f = 0; try { b.loeschen(2); } catch { f = 1; } gleich(`${f} ${b.liste.length}`, '1 2');
  },
  'M05 Verschieben, Tauschen, Kopieren: Reihenfolge stimmt': () => {
    const bank = Array.from({ length: 125 }, (_, i) => new Uint8Array(48).fill(i)), wende = (a) => { const n = [...bank]; for (const x of a) n[x.platz] = x.daten; return n.map((p) => p[0]); };
    gleich(wende(D.verschieben(bank, 2, 5)).slice(0, 8).join(), '0,1,3,4,5,2,6,7'); gleich(wende(D.verschieben(bank, 5, 2)).slice(0, 8).join(), '0,1,5,2,3,4,6,7'); gleich(D.verschieben(bank, 2, 5).length, 4);
    gleich(wende(D.tauschen(bank, 0, 124)).filter((x, i) => x !== i).join(), '124,0'); gleich(wende(D.kopieren(bank, 3, 1)).slice(0, 5).join(), '0,3,2,3,4');
  },
  'M06 Fenster: Kopieren, Tauschen, Verschieben am V-AMP, aktives Preset folgt': async () => {
    const e = await auf(), { sim, editor } = e.v; e.auf(); gleich(e.zeilen(), 125); gleich(e.$('#vListe [aria-selected=true]').textContent.includes('Demo 2C'), true);
    e.zeile('Demo 4A'); e.knopf('Kopieren').click(); e.wahl('#vPlatz', 20); gleich(e.$('#dialog p').textContent, 'Überschreibt „Demo 5A“ auf 5A.'); e.ja(); await e.fertig(); gleich(e.status(), '4A nach 5A kopiert'); nur(sim, e.vorher, 20); gleich(roh(sim)[20], e.vorher[15]);
    e.zeile('Demo 2C'); e.knopf('Tauschen').click(); e.wahl('#vPlatz', 9); e.ja(); await e.fertig(); gleich(`${roh(sim)[7] === e.vorher[9]} ${roh(sim)[9] === e.vorher[7]}`, 'true true'); gleich(sim.puffer.join(), sim.bank[7].join()); gleich(editor.aktuell.name, 'Demo 2E');
    const v = roh(sim); e.zeile('Demo 1A'); e.knopf('Verschieben').click(); e.wahl('#vPlatz', 3); e.ja(); await e.fertig(); gleich(roh(sim).slice(0, 5).map((x) => v.indexOf(x)).join(), '1,2,3,0,4'); e.weg();
  },
  'M07 Backup vor dem ersten Schreiben, Backup scheitert: nichts geschrieben': async () => {
    const e = await auf(), { sim, editor } = e.v; const echt = editor.sichern; let n = 0; editor.sichern = async () => { n++; throw new Error('Platte voll'); };
    let r = await editor.plaetzeSchreiben([{ platz: 3, daten: sim.bank[4] }]); gleich(`${r.ok} ${sim.geschrieben.length} ${r.fehler.text}`, 'false 0 Platte voll'); editor.sichern = async () => { n++; await echt(); };
    r = await editor.plaetzeSchreiben([{ platz: 3, daten: sim.bank[4] }]); gleich(r.ok, true); await editor.plaetzeSchreiben([{ platz: 5, daten: sim.bank[4] }]); gleich(n, 2); nur(sim, e.vorher, 3, 5);
    const g = sim.geschrieben.length; r = await editor.plaetzeSchreiben([{ platz: 5, daten: sim.bank[4] }]); gleich(`${r.ok} ${r.geschrieben} ${sim.geschrieben.length - g}`, 'true 0 0'); e.weg();
  },
  'M08 Fehler mittendrin: alle Plätze wie vorher': async () => {
    const e = await auf(), { sim, editor } = e.v; sim.schreibStoerungen = [null, null, 'byteFalsch', 'byteFalsch', 'byteFalsch']; e.auf(); e.zeile('Demo 1A'); e.knopf('Verschieben').click(); e.wahl('#vPlatz', 6); e.ja(); await e.fertig();
    gleich(e.status().endsWith('Alle Plätze sind wie vorher.'), true); gleich(e.$('#vStatus').className, 'warnung'); nur(sim, e.vorher); gleich(editor.bank.map((p) => p.join()).join('|') === e.vorher.join('|'), true); gleich(editor.kannSpeichern, true); e.weg();
  },
  'M09 Platz am Gerät geändert oder ungültiger Inhalt: nichts überschrieben': async () => {
    const e = await auf(), { sim, editor } = e.v; const fremd = sim.bank[4].slice(); fremd[0] ^= 1; sim.bank = sim.bank.with(4, fremd); const jetzt = roh(sim);
    let r = await editor.plaetzeSchreiben([{ platz: 3, daten: sim.bank[9] }, { platz: 4, daten: sim.bank[9] }]); gleich(`${r.ok} ${r.fehler.art} ${r.fehler.platz}`, 'false speichernVeraltet 4'); nur(sim, jetzt);
    const n = sim.geschrieben.length; r = await editor.plaetzeSchreiben([{ platz: 3, daten: sim.bank[9] }, { platz: 5, daten: sim.bank[9].with(7, 99) }]); gleich(`${r.fehler.art} ${sim.geschrieben.length - n}`, 'speichernUngueltig 0'); e.weg();
  },
  'M10 Ganze Bank zurückspielen: Rückfrage, Fortschritt, nur Unterschiede': async () => {
    const e = await auf(), { sim } = e.v, bank = await hol('MW/Ultra Gain.syx'), ziel = S.dateiLesen(bank).map((p) => p.daten.join()); e.auf(); await e.datei(['Ultra Gain.syx', bank]); gleich(e.zeilen(), 125); gleich(e.$('#quelle').selectedOptions[0].textContent, 'Ultra Gain.syx (125)');
    e.knopf('Ganze Bank').click(); gleich(e.$('#dialog p').textContent.startsWith('125 Plätze'), true); e.d.querySelector('#dialog .reihe .taste').click(); await warte(30); gleich(sim.geschrieben.length, 0);
    e.knopf('Ganze Bank').click(); e.ja(); await bis(() => /Schreibe \d+ von 125/.test(e.status()), 'Fortschritt'); gleich(e.$('#vSchliessen').disabled, true); await e.fertig(); gleich(e.status(), '125 Plätze zurückgespielt und geprüft'); gleich(roh(sim).join('|') === ziel.join('|'), true); gleich(sim.puffer.join(), sim.bank[7].join());
    e.knopf('Ganze Bank').click(); gleich(e.status(), 'Im V-AMP steht schon genau diese Bank'); e.weg();
  },
  'M11 Zurückspielen abbrechen: alle Plätze wie vorher': async () => {
    const e = await auf(), { sim } = e.v; e.auf(); await e.datei(['b.syx', await hol('MW/Ultra Gain.syx')]); e.knopf('Ganze Bank').click(); e.ja(); await bis(() => sim.geschrieben.length > 10, 'läuft'); e.$('#vStopp').click(); await e.fertig();
    gleich(e.status(), 'Abgebrochen. Alle Plätze sind wie vorher.'); nur(sim, e.vorher); e.weg();
  },
  'M12 Getrennt beim Schreiben: Plätze genannt, danach geht es weiter': async () => {
    const e = await auf(), { sim, editor, geraet } = e.v; Object.assign(geraet, { suche: 40, puls: 60000 }); const lauf = editor.plaetzeSchreiben(sim.bank.slice(20, 60).map((daten, i) => ({ platz: 60 + i, daten })));
    await bis(() => sim.geschrieben.length > 5, 'läuft'); sim.abziehen(); const r = await lauf; gleich(r.ok, false); gleich(r.offen.length > 0, true); gleich(editor.schreibt, null);
    sim.anstecken(33); await bis(() => editor.kannSpeichern, 'wieder da'); gleich(editor.bank.map((p) => p.join()).join('|') === roh(sim).join('|'), true); gleich((await editor.plaetzeSchreiben([{ platz: 1, daten: sim.bank[2] }])).ok, true); e.weg();
  },
  'M13 Dateien öffnen, anhören, Rückgängig, auf Platz speichern': async () => {
    const e = await auf(), { sim, editor } = e.v, alt = sim.puffer.join(); e.auf(); await e.datei(['Marian.vlb', await hol('Marian.vlb')], ['kaputt.syx', new Uint8Array([1, 2])], ['Warwick Streamer.syx', await hol('Warwick Streamer.syx')]);
    gleich(e.zeilen(), 2); gleich(e.status().includes('kaputt.syx: Das ist keine SysEx-Datei.') && e.status().includes('anderen Behringer-Gerät'), true); const p = D.presetsAusDatei(await hol('Marian.vlb'));
    e.zeile('Crunch'); e.knopf('Anhören').click(); await bis(() => sim.puffer.slice(0, 32).join() === p[1].daten.slice(0, 32).join(), 'hörbar'); e.zeile('Less'); e.knopf('Anhören').click(); await bis(() => sim.puffer.slice(0, 32).join() === p[0].daten.slice(0, 32).join(), 'hörbar'); gleich(sim.geschrieben.length, 0);
    editor.zurueck(); await bis(() => sim.puffer.slice(0, 32).join() === alt.split(',').slice(0, 32).join(), 'alter Klang'); gleich(editor.istGeaendert, false);
    e.knopf('Auf Platz').click(); e.wahl('#vPlatz', 94); e.ja(); await e.fertig(); gleich(e.status(), 'Gespeichert auf 19E'); nur(sim, e.vorher, 94); gleich(roh(sim)[94], p[0].daten.join()); e.weg();
  },
  'M14 Bibliothek im Fenster: aufnehmen, Schlagworte, Suche, Export, löschen': async () => {
    const e = await auf(); let datei = null; e.d.addEventListener('click', (x) => { if (x.target.download) { x.preventDefault(); datei = x.target; } }, true); e.auf(); e.wahl('#quelle', 'bibliothek'); gleich(e.zeilen(), 0);
    e.knopf('Aktuellen Klang').click(); e.wahl('#quelle', 'geraet'); e.zeile('Demo 3A'); e.knopf('In Bibliothek').click(); e.knopf('In Bibliothek').click(); gleich(e.status(), 'Schon in der Bibliothek'); e.wahl('#quelle', 'bibliothek'); gleich(e.zeilen(), 2);
    e.zeile('Demo 3A'); e.knopf('Schlagworte').click(); e.$('#vTagFeld').value = 'solo laut'; e.ja(); e.such('LAUT'); gleich(e.zeilen(), 1); e.knopf('Exportieren').click(); gleich(datei.download, 'Demo 3A.syx'); const b = new Uint8Array(await (await fetch(datei.href)).arrayBuffer()); gleich(b.slice(9, 57).join(), e.vorher[10]);
    e.knopf('Löschen').click(); e.ja(); e.such(''); gleich(e.zeilen(), 1); gleich(JSON.parse(localStorage.getItem('vamp2.bibliothek')).length, 1); e.weg();
  },
  'M15 Ungespeicherte Änderungen überstehen das Ordnen': async () => {
    const e = await auf(), { sim, editor } = e.v; editor.aendern({ gain: 99 }); await bis(() => sim.puffer[0] === 99, 'Klang'); await editor.plaetzeSchreiben([{ platz: 30, daten: sim.bank[31] }]);
    gleich(`${editor.aktuell.werte.gain} ${editor.istGeaendert} ${editor.platz} ${sim.puffer[0]}`, '99 true 7 99'); nur(sim, e.vorher, 30); editor.aendern({ gain: 98 }); await bis(() => sim.puffer[0] === 98, 'Abgleich läuft weiter'); e.weg();
  },
  'M16 Am Gerät umgeschaltet während des Schreibens: Editor folgt danach': async () => {
    const e = await auf(), { sim, editor } = e.v; const l = editor.plaetzeSchreiben(sim.bank.slice(0, 10).map((daten, i) => ({ platz: 40 + i, daten }))); await bis(() => sim.geschrieben.length > 3, 'läuft'); sim.tasteAmGeraet(44); await warte(20); gleich(`${!!editor.schreibt} ${editor.platz} ${editor.laedt}`, 'true 7 null'); gleich((await l).ok, true); // erst nach dem Schreiben folgen
    gleich(editor.platz, 44); gleich(sim.puffer.join(), sim.bank[44].join()); gleich(roh(sim).slice(40, 50).join('|') === e.vorher.slice(0, 10).join('|'), true); e.weg();
  },
  'M17 Fenster passt, Tasten vollständig, beide Sprachen, Tastatur': async () => {
    const e = await auf(); for (let s = 0; s < 2; s++) {
      e.auf(); await e.datei(['Marian.vlb', await hol('Marian.vlb')], ['Bank.syx', await hol('MW/Ultra Gain.syx')]);
      for (const q of ['geraet', 'bibliothek', String(2 * s), String(2 * s + 1)]) {
        e.wahl('#quelle', q); const r = e.$('#verwaltung').getBoundingClientRect(); for (const x of e.d.querySelectorAll('#verwaltung .taste, #verwaltung .feld, #vListe, #vStatus')) { const z = x.getBoundingClientRect(); if (z.left < r.left || z.right > r.right || z.bottom > r.bottom + 1 || z.top < r.top || x.scrollWidth > x.clientWidth + 1) throw new Error(`${q}: „${x.textContent.slice(0, 30)}“ passt nicht`); }
        gleich(e.$('#vListe').getBoundingClientRect().height > 200, true);
      }
      e.wahl('#quelle', 'geraet'); e.zeile('Demo 1A'); taste(e.$('#vListe'), 'ArrowDown'); gleich(e.$('#vListe [aria-selected=true] b').textContent, '1B'); e.$('#vSchliessen').click(); gleich(e.$('#verwaltung').open, false); e.$('#sprache').click(); await warte(5);
    }
    gleich([...e.v.fehlend].join(), ''); e.weg();
  },
};
