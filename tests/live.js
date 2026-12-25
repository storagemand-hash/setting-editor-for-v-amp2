// Live bearbeiten mit dem simulierten V-AMP.
import * as S from '/app/protokoll/sysex.js';
import { PARAMETER, INDEX } from '/app/protokoll/preset.js';
import { Geraet } from '/app/geraet/geraet.js';
import { Editor } from '/app/zustand/editor.js';
import { SimVamp } from '/app/geraet/simulator.js';
import { gleich, bis, warte } from './hilfe.js';

const alle = [];
async function auf(platz = 7, bank) {
  const sim = new SimVamp(bank ? { bank } : {}), log = [];
  const g = new Geraet({ oeffnen: sim.oeffnen, darfNachfragen: async () => true, merker: null, puls: 60000, suche: 40, zeitlimit: 100, wechselzeit: 200, log: (a, d) => log.push([a, d]) });
  const e = new Editor(g, { log: (a, d) => log.push([a, d]) }); alle.push([sim, sim.bank.map((p) => p.join()).join('|')]);
  g.starten(); await bis(() => e.aktuell && !e.laedt, 'geladen');
  if (platz) { await e.waehlen(platz); gleich(e.platz, platz); }
  sim.gesendet.length = 0; return { sim, g, e, log, zu: () => g.beenden() };
}
const ruhe = (x) => bis(() => x.e.abgleich.ruht && !x.e.abgleich.offen.length && !x.sim.schlange, 'Abgleich fertig');
const cc = (sim) => sim.gesendet.filter(([, b]) => b[0] === 0xB7).map(([, b]) => [b[1], b[2]]);
const klang = (sim) => sim.puffer.slice(0, 32).join();
const soll = (e) => PARAMETER.map((x) => e.aktuell.werte[x.schluessel]).join();

export default {
  'L01 Jeder Wert kommt an und wird zurückgelesen': async () => {
    const x = await auf();
    for (const p of PARAMETER) {
      const neu = x.e.aktuell.werte[p.schluessel] === p.max ? 0 : p.max; x.e.aendern({ [p.schluessel]: neu });
      await bis(() => x.sim.puffer[p.index] === neu, p.schluessel);
    }
    await ruhe(x); gleich(klang(x.sim), soll(x.e)); gleich(x.sim.gesendet.some(([, b]) => b[6] === 0x60), true); x.zu();
  },
  'L02 Schnelles Ziehen: Takt, kurze Schlange, Endwert': async () => {
    const x = await auf(); let laengste = 0; const t = Date.now();
    for (let i = 0; i < 120; i++) { x.e.aendern({ gain: i, treble: 127 - i }, 'zug', true); await warte(3); laengste = Math.max(laengste, x.sim.schlange); }
    x.e.aendern({ gain: 77 }, 'zug', true); await ruhe(x); const n = cc(x.sim).length, dauer = Date.now() - t;
    gleich(klang(x.sim), soll(x.e)); gleich(x.sim.puffer[0], 77); gleich(laengste <= 2, true); if (n > dauer / 38) throw new Error(`${n} Controller in ${dauer} ms`); gleich(n > 5, true); x.zu();
  },
  'L03 Ziehen und sofort wechseln: nichts landet im neuen Preset': async () => {
    const x = await auf();
    for (const p of [20, 21, 22]) {
      for (let i = 0; i < 30; i++) { x.e.aendern({ gain: i * 3, bass: i, mid: i }, 'zug', true); await warte(2); }
      await x.e.waehlen(p); await warte(200); gleich(x.sim.puffer.join(), x.sim.bank[p].join()); gleich(x.e.platz, p); gleich(x.e.istGeaendert, false);
    }
    x.zu();
  },
  'L04 Verlorener Controller wird nachgesendet': async () => {
    const x = await auf(); x.sim.ccVerloren = 1; x.e.aendern({ mid: 33 }); await warte(20); await ruhe(x); gleich(x.sim.puffer[INDEX.mid], 33);
    gleich(x.log.some(([a]) => a === 'abgleich.wiederholt'), true); gleich(cc(x.sim).length, 2); gleich(x.e.meldung, null); x.zu();
  },
  'L05 Gerät übernimmt einen Wert nie: Meldung, kein Dauerfeuer': async () => {
    const x = await auf(); x.sim.ccGesperrt = 14; x.e.aendern({ mid: 33 }); await bis(() => x.e.meldung?.art === 'abgleichFehler', 'Meldung');
    const n = x.sim.gesendet.length; await warte(400); gleich(x.sim.gesendet.length, n); gleich(cc(x.sim).length, 4);
    x.sim.ccGesperrt = null; x.e.aendern({ mid: 34 }); await bis(() => x.sim.puffer[INDEX.mid] === 34, 'geht wieder'); gleich(x.e.meldung, null); x.zu();
  },
  'L06 Rückgängig, Wiederholen, Vergleichen sind hörbar': async () => {
    const x = await auf(), alt = klang(x.sim); x.e.aendern({ gain: 11 }); x.e.aendern({ drive: 1 }); await ruhe(x); const neu = klang(x.sim); gleich(neu === alt, false);
    x.e.vergleichen(); await warte(10); await ruhe(x); gleich(klang(x.sim), alt); x.e.vergleichen(); await warte(10); await ruhe(x); gleich(klang(x.sim), neu);
    x.e.zurueck(); x.e.zurueck(); await warte(10); await ruhe(x); gleich(klang(x.sim), alt); x.e.vor(); x.e.vor(); await warte(10); await ruhe(x); gleich(klang(x.sim), neu); x.zu();
  },
  'L07 Viele Änderungen gehen als ganzer Arbeitsspeicher': async () => {
    const x = await auf(); x.e.aendern(Object.fromEntries(['gain', 'treble', 'mid', 'bass', 'volume', 'presence', 'modSpeed', 'modMix', 'wah'].map((k, i) => [k, i + 1]))); await warte(10); await ruhe(x); gleich(klang(x.sim), soll(x.e)); gleich(cc(x.sim).length, 0);
    const n = x.sim.gesendet.filter(([, b]) => b[6] === 0x20); gleich(n.length, 1); gleich(n[0][1][7], 0x7F); x.zu();
  },
  'L08 Drehen am Gerät bewegt den Regler, nichts geht zurück': async () => {
    const x = await auf();
    for (let i = 0; i <= 40; i++) { x.sim.drehenAmGeraet(12, i); x.sim.drehenAmGeraet(26, i % 2 * 127); await warte(3); }
    gleich(x.e.aktuell.werte.gain, 40); gleich(x.e.aktuell.werte.drive, 0); await warte(450); gleich(cc(x.sim).length, 0); gleich(x.sim.gesendet.filter(([, b]) => b[6] === 0x20).length, 0);
    gleich(klang(x.sim), soll(x.e)); gleich(x.e.istGeaendert, true); gleich(x.log.filter(([a]) => a === 'geraet.gedreht').length, 1); x.zu();
  },
  'L09 Effekttyp am Gerät ändert weitere Werte': async () => {
    const x = await auf(); x.sim.drehenAmGeraet(20, 3); await bis(() => x.e.aktuell.werte.modMix === 84, 'nachgelesen'); gleich(klang(x.sim), soll(x.e)); gleich(x.e.aktuell.werte.effektTyp, 3);
    x.sim.drehenAmGeraet(19, 2); gleich(`${x.e.aktuell.werte.amp} ${x.e.aktuell.werte.cabinet}`, '2 1'); await warte(400); gleich(cc(x.sim).length, 0); x.zu();
  },
  'L10 Drehen am Gerät rückgängig machen': async () => {
    const x = await auf(), alt = klang(x.sim); for (let i = 0; i < 20; i++) { x.sim.drehenAmGeraet(13, i); await warte(2); } await warte(400);
    x.e.zurueck(); await warte(10); await ruhe(x); gleich(klang(x.sim), alt); gleich(x.e.kannZurueck, false); x.zu();
  },
  'L11 Trennen beim Drehen, danach kommt die Änderung an': async () => {
    const x = await auf(); x.e.aendern({ gain: 5 }); x.sim.abziehen(); await bis(() => !x.e.verbunden, 'getrennt'); x.e.aendern({ gain: 99 }); x.sim.puffer = x.sim.bank[7].slice(); // Gerät war aus
    x.sim.anstecken(28); await bis(() => x.sim.puffer[0] === 99, 'nachgeholt'); await ruhe(x); gleich(klang(x.sim), soll(x.e)); gleich(x.e.platz, 7);
    // Gerät hat inzwischen einen eigenen Klang: der bleibt, Rückgängig holt die Änderung zurück
    x.sim.abziehen(); await bis(() => !x.e.verbunden, 'getrennt'); x.sim.puffer = x.sim.puffer.slice(); x.sim.puffer[3] = 1; const eigen = klang(x.sim);
    x.sim.anstecken(29); await bis(() => x.e.verbunden && !x.e.laedt, 'wieder da'); await warte(100); gleich(klang(x.sim), eigen); gleich(soll(x.e), eigen);
    x.e.zurueck(); await warte(10); await ruhe(x); gleich(x.sim.puffer[3] === 1, false); x.zu();
  },
  'L12 Am Gerät und im Editor gleichzeitig drehen': async () => {
    const x = await auf(); for (let i = 0; i < 40; i++) { x.e.aendern({ gain: i }, 'zug', true); x.sim.drehenAmGeraet(15, i + 50); await warte(6); }
    await warte(700); await ruhe(x); gleich(x.sim.puffer[0], 39); gleich(x.sim.puffer[3], 89); gleich(klang(x.sim), soll(x.e)); x.zu();
  },
  'L13 Preset mit unlesbarem Namen bearbeiten': async () => {
    const bank = new SimVamp().bank; bank[7] = bank[7].slice(); bank[7][40] = 5; const x = await auf(7, bank);
    x.e.aendern(Object.fromEntries(['gain', 'treble', 'mid', 'bass', 'volume', 'presence', 'modSpeed', 'modMix', 'wah'].map((k, i) => [k, i + 1]))); await warte(10); await ruhe(x); gleich(klang(x.sim), soll(x.e)); gleich(x.sim.puffer[40], 5); x.zu();
  },
  'L15 Pre-Effekt wechseln: eigene Werte je Effekt, beim ersten Mal die Grundwerte, ein Rückgängig-Schritt': async () => {
    const x = await auf(), e = x.e, pre = () => ['preTyp', 'pre1', 'pre2', 'pre3', 'pre4'].map((k) => e.aktuell.werte[k]).join();
    e.aendern({ pre1: 9, pre2: 8, pre3: 7, pre4: 6 }); e.preWechseln(1); gleich(pre(), '1,66,48,64,64'); await warte(10); await ruhe(x); gleich([...x.sim.puffer.slice(16, 21)].join(), '1,66,48,64,64');
    e.zurueck(); gleich(pre(), '0,9,8,7,6'); e.vor(); e.aendern({ pre1: 42, pre2: 39 }); e.preWechseln(2); gleich(pre(), '2,55,83,71,66'); e.aendern({ pre1: 20, pre2: 21, pre3: 22, pre4: 23 }); e.preWechseln(1); gleich(pre(), '1,42,39,64,64');
    e.preWechseln(0); gleich(e.aktuell.werte.preTyp, 0); e.preWechseln(2); gleich(pre(), '2,20,21,22,23'); const n = e.aktuell; e.preWechseln(2); gleich(e.aktuell === n, true);
    await e.waehlen(8); e.preWechseln(1); gleich(pre(), '1,66,48,64,64'); x.zu(); // anderes Preset: nichts gemerkt
  },
  'L14 Nie ein Presetplatz beschrieben': () => {
    gleich(alle.length, 14); for (const [s, vorher] of alle) { gleich(s.geschrieben.length, 0); gleich(s.bank.map((p) => p.join()).join('|') === vorher, true); }
  },
};
