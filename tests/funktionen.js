// Tap-Tempo, Stimmgerät und Ausgang mit dem simulierten V-AMP.
import { Tempo } from '/app/zustand/tempo.js';
import { einstellungAlsController, einstellungenAus } from '/app/protokoll/global.js';
import { presetLesen, speedAusTempo } from '/app/protokoll/preset.js';
import { gleich, bis, warte, wirft, editorSeite, zeiger, taste } from './hilfe.js';

const bank = (sim) => sim.bank.map((p) => p.join()).join('|');
const pcs = (sim) => sim.gesendet.filter(([, b]) => b[0] === 0xC7 && b[1] === 127).length;
const ccs = (sim, cc) => sim.gesendet.filter(([, b]) => b[0] === 0xB7 && b[1] === cc).map(([, b]) => b[2]);
async function auf(werte = {}) {
  const e = await editorSeite(1280, 760); await e.bereit(); await e.v.editor.waehlen(7); e.v.editor.aendern({ effekteAn: 1, delayMix: 40, modMix: 50, ...werte });
  await warte(20); await bis(() => e.v.editor.abgleich.ruht, 'ruhig'); e.vorher = bank(e.v.sim);
  e.dialog = () => e.$('#dialog').open; e.meldung = () => e.$('#dialog .gMeldung').textContent; e.knopf = (x) => [...e.d.querySelectorAll('#dialog .taste')].find((b) => b.textContent === x);
  e.gelesen = () => bis(() => e.v.einstellungen.werte, 'Einstellungen gelesen'); e.ruhig = () => bis(() => e.v.einstellungen.ruht, 'Einstellungen geprüft', 9000);
  return e;
}

export default {
  'F01 Tempo: Mittel, Prellen, Pause, Tempowechsel': () => {
    const lauf = (...z) => { const t = new Tempo(); let r; for (const x of z) r = t.tippen(x); return r === null ? null : Math.round(r); };
    gleich(lauf(1000), null); gleich(lauf(1000, 1500), 500); gleich(lauf(1000, 1510, 1990, 2500), 500); gleich(lauf(1000, 1030, 1500), 500); gleich(lauf(1000, 1500, 5000), null);
    gleich(lauf(1000, 1500, 2000, 2300), 300); gleich(lauf(0, 100, 200, 300, 400, 510, 620, 730, 840), 110); gleich(lauf(0, 1933), 1933);
  },
  'F02 Einstellungen: nur gültige Werte, Lücken fallen auf': async () => {
    gleich(einstellungAlsController('stimmton', 42).join(), '83,42'); for (const [k, w] of [['stimmton', 24], ['stimmton', 56], ['ausgang', 5], ['eqMid', 128], ['eqMid', 1.5], ['gain', 1]]) await wirft(() => einstellungAlsController(k, w), 'Ungültige');
    gleich(JSON.stringify(einstellungenAus({ 82: 0, 83: 40, 84: 4, 85: 1, 86: 2, 87: 3, 12: 9 })), '{"tunerLaut":0,"stimmton":40,"ausgang":4,"eqTreble":1,"eqMid":2,"eqBass":3}'); await wirft(() => einstellungenAus({ 82: 0 }), 'unvollständig');
  },
  'F03 Tap: Delay-Zeit genau, Anzeige, ein Rückgängig-Schritt': async () => {
    const e = await auf(), { editor, sim } = e.v, vorher = JSON.stringify(editor.aktuell); for (const z of [0, 500, 1000, 1500]) editor.tippen(10000 + z); await warte(20);
    const w = editor.aktuell.werte; gleich(w.delayHi * 128 + w.delayLo, 3906); // 500 ms / 0,128 ms
    gleich(e.$('#status').textContent, 'Tempo 120 BPM, Delay 500 ms'); gleich(e.wert('delayZeit'), '500 ms'); await bis(() => sim.puffer[22] * 128 + sim.puffer[23] === 3906, 'im Gerät');
    editor.zurueck(); gleich(JSON.stringify(editor.aktuell), vorher); gleich(bank(sim), e.vorher); e.weg();
  },
  'F04 Tap: Taste zählt beim Drücken, Leertaste geht, Klick zählt nicht doppelt': async () => {
    const e = await auf(), { editor } = e.v, b = e.$('#tap'); let n = 0; const echt = editor.tippen.bind(editor); editor.tippen = (z) => { n++; gleich(z > 0, true); echt(z); };
    zeiger(b, 'pointerdown', 5, 5); b.dispatchEvent(new e.f.MouseEvent('click', { bubbles: true, detail: 1 })); gleich(n, 1); b.click(); gleich(n, 2); zeiger(b, 'pointerdown', 5, 5, { button: 2 }); gleich(n, 2); e.weg();
  },
  'F05 Tap bei reiner Modulation: Speed wie am Gerät gemessen, höchstens 1 daneben': async () => {
    const MS = [220, 300, 400, 500, 620, 760, 900, 1100, 1400, 1800, 2300], SOLL = { 0: [87, 74, 64, 58, 52, 46, 43, 39, 34, 30, 27], 1: [87, 74, 64, 57, 52, 47, 43, 39, 34, 30, 27], 2: [121, 103, 89, 80, 72, 65, 59, 54, 47, 42, 37], 4: [86, 72, 63, 56, 51, 46, 42, 38, 33, 29, 26], 6: [85, 72, 63, 56, 50, 46, 42, 38, 33, 29, 26] };
    for (const [typ, soll] of Object.entries(SOLL)) MS.forEach((ms, i) => { const s = speedAusTempo(+typ, ms); if (Math.abs(s - soll[i]) > 1) throw new Error(`Typ ${typ}, ${ms} ms: ${s} statt ${soll[i]}`); }); gleich(speedAusTempo(2, 100), 127);
    const e = await auf({ delayMix: 0, modTyp: 4, modSpeed: 5 }), { editor, sim } = e.v; gleich(editor.tempoZiel, 'modulation'); for (const z of [0, 500, 1000]) editor.tippen(1000 + z); await warte(20); gleich(e.$('#status').textContent, 'Tempo 120 BPM, Modulation Speed 56'); await bis(() => sim.puffer[28] === 56, 'im Gerät');
    editor.zurueck(); gleich(editor.aktuell.werte.modSpeed, 5); gleich(bank(sim), e.vorher); e.weg();
  },
  'F06 Tap ist aus, wenn kein Effekt mit Tempo aktiv ist': async () => {
    const e = await auf({ effekteAn: 0 }), { editor } = e.v; gleich(e.$('#tap').disabled, true); gleich(e.$('#tap').title, 'Kein Effekt mit Tempo aktiv'); const vorher = editor.aktuell; editor.tippen(1000); editor.tippen(1500); gleich(editor.aktuell === vorher, true);
    editor.aendern({ effekteAn: 1 }); await warte(20); gleich(e.$('#tap').disabled, false); editor.aendern({ delayMix: 0, modMix: 0 }); await warte(20); gleich(e.$('#tap').disabled, true); e.weg();
  },
  'F07 Stimmgerät: an, einstellen, aus auf jedem Weg': async () => {
    const e = await auf({ gain: 99 }), { sim, editor } = e.v;
    for (const weg of ['taste', 'escape', 'daneben']) {
      const n = pcs(sim); e.$('#tuner').click(); await bis(() => sim.tunerAn, 'Tuner an'); await e.gelesen(); gleich(editor.tunerAn, true); gleich(e.meldung(), 'Lautstärke 0: Beim Stimmen ist nichts zu hören.');
      if (weg === 'taste') { taste(e.regler('stimmton').querySelector('input'), 'ArrowUp'); taste(e.regler('stimmton').querySelector('input'), 'ArrowUp'); gleich(e.wert('stimmton'), '442 Hz'); await e.ruhig(); gleich(sim.global[83], 42); }
      if (weg === 'taste') e.knopf('Stimmgerät ausschalten').click(); if (weg === 'escape') { e.$('#dialog').dispatchEvent(new e.f.Event('cancel')); e.$('#dialog').close(); }
      if (weg === 'daneben') e.$('#dialog').dispatchEvent(new e.f.MouseEvent('click', { clientX: 1, clientY: 1 }));
      await bis(() => !sim.tunerAn, `Tuner aus: ${weg}`); gleich(e.dialog(), false); gleich(pcs(sim) - n, 1); await e.bereit(); await bis(() => sim.puffer[0] === 99, 'Ungespeichertes wieder da');
     
    }
    gleich(bank(sim), e.vorher); e.weg();
  },
  'F08 Stimmgerät: ungespeicherte Änderungen bleiben, auch wenn das Gerät sie vergisst': async () => {
    const e = await auf({ gain: 99 }), { sim, editor } = e.v; await editor.tuner(true); sim.puffer = sim.bank[7].slice(); await editor.tuner(false); gleich(editor.aktuell.werte.gain, 99); await bis(() => sim.puffer[0] === 99, 'neu gesendet');
    await editor.tuner(true); sim.tasteAmGeraet(7); await warte(100); gleich(`${editor.tunerAn} ${editor.aktuell.werte.gain} ${editor.istGeaendert}`, 'false 99 true'); await bis(() => sim.puffer[0] === 99, 'nach Verlassen am Gerät'); e.weg();
  },
  'F14 Stimmgerät aus: verschluckter Wechsel wird wiederholt, unverändertes Preset bleibt gleich': async () => {
    const e = await editorSeite(1280, 760); await e.bereit(); const { sim, editor } = e.v; await editor.waehlen(7); await editor.tuner(true); await bis(() => sim.tunerAn, 'an'); sim.programmVerschluckt = 1; await editor.tuner(false);
    gleich(`${sim.tunerAn} ${editor.istGeaendert} ${editor.platz} ${sim.puffer.join() === sim.bank[7].join()}`, 'false false 7 true'); e.weg();
  },
  'F15 Stimmgerät bei Klang ohne Platz: nichts wird überschrieben, Hinweis auf die Taste': async () => {
    const e = await editorSeite(1280, 760); await e.bereit(); const { sim, editor } = e.v; sim.puffer = sim.bank[7].with(0, 111); await editor.laden(); gleich(editor.platz, null); const klang = sim.puffer.join();
    e.$('#tuner').click(); await bis(() => sim.tunerAn, 'an'); gleich(e.$('#dialog').textContent.includes('TUNER-Taste am V-AMP'), true); [...e.d.querySelectorAll('#dialog .taste')].find((b) => b.textContent === 'Schließen').click(); await warte(300); gleich(sim.puffer.join(), klang); gleich(sim.tunerAn, true); e.weg();
  },
  'F09 Ausgang: lesen, umschalten, Live-EQ, wie vorher': async () => {
    const e = await auf(), { sim, einstellungen } = e.v; Object.assign(sim.global, { 84: 3, 85: 10, 86: 20, 87: 30 }); e.$('#ausgang').click(); gleich(e.meldung(), 'Lese Einstellungen …'); gleich(e.$('[data-modus=S1]').disabled, true); await e.gelesen(); await warte(10);
    const an = () => [...e.d.querySelectorAll('.modus[aria-pressed=true]')].map((x) => x.dataset.modus).join(); gleich(an(), 'L2'); gleich(['eqBass', 'eqMid', 'eqTreble'].map(e.wert).join(), '30,20,10'); gleich(e.knopf('Wie vorher').disabled, true);
    e.$('[data-modus=S2]').click(); gleich(an(), 'S2'); gleich(e.regler('eqBass').querySelector('input').disabled, true); await e.ruhig(); gleich(sim.global[84], 1); e.$('[data-modus=L1]').click();
    const r = e.regler('eqBass'); zeiger(r, 'pointerdown', 50, 500); for (let y = 0; y <= 60; y += 2) { zeiger(r, 'pointermove', 50, 500 - y); await warte(6); } zeiger(r, 'pointerup', 50, 440); await e.ruhig(); gleich(`${sim.global[84]} ${sim.global[87]}`, `2 ${einstellungen.werte.eqBass}`); gleich(sim.global[87] > 60, true); gleich(ccs(sim, 87).length < 20, true);
    e.knopf('Wie vorher').click(); await e.ruhig(); gleich(JSON.stringify(sim.global), '{"82":0,"83":40,"84":3,"85":10,"86":20,"87":30}'); gleich(bank(sim), e.vorher); gleich(sim.geschrieben.length, 0); e.weg();
  },
  'F10 Verlorene Antwort, Lücke, verlorener Befehl, taubes Gerät': async () => {
    const e = await auf(), { sim, einstellungen: x, geraet } = e.v; sim.abfrageStoerungen = ['luecke', 'stumm']; await x.laden(); gleich(x.werte.ausgang, 0); sim.ccVerloren = 1; x.setzen({ ausgang: 2 }); await e.ruhig(); gleich(`${sim.global[84]} ${x.fehler}`, '2 null');
    sim.ccGesperrt = 84; x.setzen({ ausgang: 4 }); await e.ruhig(); gleich(`${x.werte.ausgang} ${x.fehler}`, '2 schreiben'); sim.ccGesperrt = null; const echt = geraet.einstellungenLesen; geraet.einstellungenLesen = async () => { throw new Error('taub'); };
    e.$('#ausgang').click(); await bis(() => x.fehler === 'lesen', 'Fehler'); await warte(10); gleich(e.meldung().startsWith('Die Einstellungen konnten nicht'), true); gleich(e.$('[data-modus=L1]').disabled, true); geraet.einstellungenLesen = echt; e.weg();
  },
  'F11 Die Abfrage aller Controller stört Klang und Regler nicht': async () => {
    const e = await auf(), { sim, editor, einstellungen: x } = e.v, vorher = JSON.stringify(editor.aktuell); let n = 0; e.v.geraet.addEventListener('controller', () => n++); await x.laden(); gleich(`${n} ${JSON.stringify(editor.aktuell) === vorher}`, '0 true');
    sim.drehenAmGeraet(12, 33); await bis(() => editor.aktuell.werte.gain === 33, 'Drehen geht danach'); editor.aendern({ bass: 11 }); await x.laden(); await bis(() => sim.puffer[3] === 11, 'Klang geht danach'); gleich(presetLesen(sim.puffer).werte.gain, 33); e.weg();
  },
  'F12 Kabel ab bei offenem Fenster: es schließt, danach geht alles wieder': async () => {
    const e = await auf(), { sim, geraet, editor } = e.v; geraet.suche = 40; e.$('#tuner').click(); await e.gelesen(); sim.abziehen(); await bis(() => !e.dialog(), 'geschlossen'); await warte(20); gleich(`${editor.tunerAn} ${e.$('#tuner').disabled} ${e.$('#ausgang').disabled} ${e.$('#tap').disabled}`, 'false true true true');
    sim.tunerAn = false; sim.anstecken(31); await e.bereit(); await warte(20); e.$('#ausgang').click(); await e.gelesen(); await warte(10); gleich(e.$('.modus[aria-pressed=true]').dataset.modus, 'S1'); e.weg();
  },
  'F13 Fenster passen, beide Sprachen vollständig': async () => {
    const e = await auf(); for (let s = 0; s < 2; s++) {
      for (const id of ['tuner', 'ausgang']) {
        e.$(`#${id}`).click(); await e.gelesen(); await warte(20); const d = e.$('#dialog'), r = d.getBoundingClientRect(); gleich(`${id} ${d.scrollHeight <= d.clientHeight + 1} ${r.height < 740}`, `${id} true true`);
        for (const x of d.querySelectorAll('.taste, .regler, p')) { const z = x.getBoundingClientRect(); if (z.left < r.left || z.right > r.right || x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 2) throw new Error(`${id}: „${x.textContent.slice(0, 30)}“ passt nicht`); }
        for (const x of d.querySelectorAll('button, input')) if (!(x.getAttribute('aria-label') || x.textContent.trim())) throw new Error('ohne Namen'); d.close(); await warte(350);
      }
      e.$('#sprache').click(); await warte(10);
    }
    gleich([...e.v.fehlend].join(), ''); e.weg();
  },
};
