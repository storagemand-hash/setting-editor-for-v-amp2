// Tests ohne Gerät: Protokoll und Verbindung mit nachgebauten Anschlüssen.
import * as S from '/app/protokoll/sysex.js';
import { Verbindung, anschluesse } from '/app/geraet/verbindung.js';
import * as P from '/app/protokoll/preset.js';
import * as N from '/app/protokoll/namen.js';
import { eigeneDatei, gleich, wirft } from './hilfe.js';

const hex = (d) => [...d].map((b) => b.toString(16).padStart(2, '0')).join(' ');
const datei = eigeneDatei;
const presetNachricht = (platz, fuell = 1) =>
  new Uint8Array([0xF0, 0, 0x20, 0x32, 7, 0x11, 0x20, platz, 48, ...Array(48).fill(fuell), 0xF7]);
const kennung = new Uint8Array([0xF0, 0, 0x20, 0x32, 7, 0x11, 2, ...[...'BEHRINGER V-AMP-2 2.0.68'].map((c) => c.charCodeAt(0)), 0xF7]);

// Verhält sich wie Firefox: Ein zweites open() kehrt nie zurück.
class Anschluss extends EventTarget {
  offen = false;
  open() { if (this.offen) return new Promise(() => {}); this.offen = true; return Promise.resolve(this); }
  close() { this.offen = false; return Promise.resolve(this); }
}
function geraet(antworte) {
  const ein = new Anschluss(), aus = new Anschluss(); aus.gesendet = [];
  aus.send = (b) => { aus.gesendet.push(hex(b)); setTimeout(() => {
    for (const d of antworte(b)) ein.dispatchEvent(Object.assign(new Event('midimessage'), { data: d }));
  }, 5); };
  return new Verbindung(ein, aus);
}

// Aus dem Handbuch S. 25 mit pdftotext übernommen, nicht aus dem Programm.
const HANDBUCH = `12 Y Amp Gain (0-127)
13 Y Amp Treble (0-127)
14 Y Amp Mid (0-127)
15 Y Amp Bass (0-127)
16 Y Amp Vol (0-127)
17 Y Presence (0-127)
18 Y Reverb Mix (0-127) *2
19 Y Amp Type (0-32) with default cabinet *3
20 Y Fx Type (0-15) with defaults *1
21 Y Fx off/on (0/127)
22 Y Reverb Send off/on (0/127)
23 Y Cabinet Type (0-15) *5
24 Y Reverb Type (0-8) *4
25 Y Noise Gate Level (0-15)
26 Y Drive off/on (0/127)
27 Y Wah off/position (0/1-127)
44 Y pre Effect Type (0-2) *6
45 Y pre Effect Par 1 *6
46 Y pre Effect Par 2 *6
47 Y pre Effect Par 3 *6
48 Y pre Effect Par 4 *6
49 Y Delay Type (0-2) *7
50 Y Delay Time hi (0-117) *8
51 Y Delay Time lo (0-127) *8
52 Y Delay Spread (0-127)
53 Y Delay Feedback (0-127)
54 Y Delay Mix (0-127) *9
55 Y post Fx Mode (0-6) *10
56 Y post Fx Par 1 *10
57 Y post Fx Par 2 *10
58 Y post Fx Par 3 *10
59 Y post Fx Mix (0-127) *11
60 Y Assign Effects Control (0-15) *1
61 Y Amp Type (0-32) w/o cabinet change *3`;
const EINZELN = ["/privat/VampDesign2_03/Brit_78_Solo.syx",
  "/privat/VampDesign2_03/ENGL_Rhythm.syx",
  "/privat/VampDesign2_03/Jan24/Clean%202.syx",
  "/privat/VampDesign2_03/Jan24/Clean.syx",
  "/privat/VampDesign2_03/Jan24/Crunch.syx",
  "/privat/VampDesign2_03/Jan24/Ultra%20Gain.syx",
  "/privat/VampDesign2_03/Jan24/Uraea%20Ga%20o.syx",
  "/privat/VampDesign2_03/Jan24/lead.syx",
  "/privat/VampDesign2_03/MW/23a-CLEAN-23a.syx",
  "/privat/VampDesign2_03/MW/23b-CRUNCH-23b.syx",
  "/privat/VampDesign2_03/MW/23c-GAIN-23c.syx",
  "/privat/VampDesign2_03/MW/23d-Parcival%27s%20Drum23d.syx",
  "/privat/VampDesign2_03/MW/23e-Uraea%20Ga%20o23e.syx",
  "/privat/VampDesign2_03/MW/24-aClean24a.syx",
  "/privat/VampDesign2_03/MW/24b-Clean-c24b.syx",
  "/privat/VampDesign2_03/MW/24c-BD%20Fat%2024c.syx",
  "/privat/VampDesign2_03/MW/24d-Clean%2024d.syx",
  "/privat/VampDesign2_03/MW/24e-Clean%2024e.syx",
  "/privat/VampDesign2_03/MW/25a-clean25a.syx",
  "/privat/VampDesign2_03/MW/25b-crunch25b.syx",
  "/privat/VampDesign2_03/MW/25d-Clean%202-25d.syx",
  "/privat/VampDesign2_03/MW/25e-lead-25d.syx",
  "/privat/VampDesign2_03/MW/Clean%202.syx",
  "/privat/VampDesign2_03/MW/Clean.syx",
  "/privat/VampDesign2_03/MW/clunch.syx",
  "/privat/VampDesign2_03/MW/lead.syx",
  "/privat/VampDesign2_03/sultans.syx"];
const BANK2012 = '/privat/VampDesign2_03/MW/Ultra%20Gain.syx', BACKUP = '/backups/all-20261224-173503-1.syx';
const gut = async () => P.presetLesen(S.dateiLesen(await datei(BANK2012))[7].daten);

export default {
  'E01 Anfragen haben die richtigen Bytes': () => {
    gleich(hex(S.erkennen()), 'f0 00 20 32 7f 11 01 f7');
    gleich(hex(S.presetAnfordern(7, 10)), 'f0 00 20 32 07 11 60 0a f7');
    gleich(hex(S.bankAnfordern(7)), 'f0 00 20 32 07 11 61 f7');
  },
  'E02 Erkennungsantwort': () => { const n = S.lesen(kennung); gleich(n.text, 'BEHRINGER V-AMP-2 2.0.68'); gleich(n.id, 7); },
  'E03 Bank von 2012: 125 Presets, 1. Name lesbar': async () => {
    const n = S.lesen(await datei('/privat/VampDesign2_03/MW/Ultra%20Gain.syx'));
    gleich(n.art, 'bank'); gleich(n.presets.length, 125);
    gleich(n.presets.every((p) => p.length === 48 && [...p.slice(32)].every((b) => b >= 32 && b < 127)), true);
  },
  'E04 Fremdes Modell wird ignoriert': () => { const d = kennung.slice(); d[5] = 0x13; gleich(S.lesen(d), null); },
  'E05 Zu kurze Bank ist ein Fehler': async () => {
    const d = await datei('/privat/VampDesign2_03/MW/Ultra%20Gain.syx');
    gleich(!!S.lesen(new Uint8Array([...d.slice(0, 500), ...d.slice(501)])).fehler, true);
  },
  'E06 Preset mit fehlendem oder zusätzlichem Byte ist ein Fehler': () => {
    const d = presetNachricht(3);
    gleich(!!S.lesen(new Uint8Array([...d.slice(0, 20), ...d.slice(21)])).fehler, true);
    gleich(!!S.lesen(new Uint8Array([...d.slice(0, 20), 1, ...d.slice(20)])).fehler, true);
  },
  'E07 Fehlendes Ende und Byte über 7F sind Fehler': () => {
    gleich(S.lesen(presetNachricht(3).slice(0, -1)).fehler, 'Ende fehlt');
    const d = presetNachricht(3); d[20] = 0x90; gleich(S.lesen(d).fehler, 'ungültiges Byte');
  },
  'E08 Platznamen': () => gleich([0, 4, 5, 62, 124].map(S.platzName).join(), '1A,1E,2A,13C,25E'),
  'E09 Mehrere Anfragen nacheinander (Firefox: zweites open hängt)': async () => {
    const v = geraet((b) => b[6] === 1 ? [kennung] : [presetNachricht(b[7])]);
    await v.erkennen(); gleich(v.id, 7);
    gleich((await v.presetLesen(4)).platz, 4); gleich((await v.presetLesen(127)).platz, 127);
  },
  'E10 Gleichzeitige Anfragen laufen nacheinander und richtig zugeordnet': async () => {
    const v = geraet((b) => [presetNachricht(b[7], b[7])]); v.id = 7;
    const r = await Promise.all([1, 2, 3].map((p) => v.presetLesen(p)));
    gleich(r.map((n) => n.daten[0]).join(), '1,2,3');
  },
  'E11 Fremde Nachricht und falscher Platz werden übergangen': async () => {
    const v = geraet((b) => [new Uint8Array([0xF8]), presetNachricht(99), presetNachricht(b[7])]); v.id = 7;
    gleich((await v.presetLesen(5)).platz, 5);
  },
  'E12 Keine Antwort: Zeitlimit, danach geht es weiter': async () => {
    let n = 0; const v = geraet((b) => n++ ? [presetNachricht(b[7])] : []); v.id = 7;
    await wirft(() => v.presetLesen(5), 'Keine Antwort');
    gleich((await v.presetLesen(5)).platz, 5);
  },
  'E13 Beschädigte Antwort wird gemeldet': async () => {
    const v = geraet((b) => [presetNachricht(b[7]).slice(1, -1), presetNachricht(b[7]).slice(0, -1)]); v.id = 7;
    await wirft(() => v.presetLesen(5), 'Ende fehlt');
  },
  'E14 Eleven Rack und virtuelle Anschlüsse sind gesperrt': () => {
    const p = (...n) => new Map(n.map((name, i) => [i, { name }]));
    const namen = ['Eleven Rack:Eleven Rack Rig 20:0', 'Midi Through:Midi Through Port-0', 'PiPedal:in', 'WebMIDI input:Input connection 130:0', 'USB MIDI Interface:USB MIDI Interface MIDI 1'];
    gleich(anschluesse({ inputs: p(...namen), outputs: p(...namen) }).map((a) => a.erlaubt).join(), 'false,false,false,false,true');
  },
  'E15 Parametertabelle stimmt mit dem Handbuch überein': () => {
    const hb = new Map(HANDBUCH.split('\n').map((z) => {
      const b = z.match(/\((?:0|0\/1)-(\d+)\)|\((0\/127)\)/);
      // Ohne Angabe im Handbuch (Par 1-4) gilt der volle MIDI-Bereich.
      return [+z.split(' ')[0], { max: b?.[2] ? 1 : +(b?.[1] ?? 127), schalter: !!b?.[2] }];
    }));
    gleich(P.PARAMETER.length, 32); gleich(new Set(P.PARAMETER.map((x) => x.cc)).size, 32);
    for (const x of P.PARAMETER) {
      const h = hb.get(x.cc); if (!h) throw new Error(`CC ${x.cc} fehlt im Handbuch`);
      gleich(`${x.schluessel} ${x.max} ${!!x.schalter}`, `${x.schluessel} ${h.max} ${h.schalter}`); hb.delete(x.cc);
    }
    gleich([...hb.keys()].join(), '19,20'); // zweite Wege für Amp und Effekttyp
  },
  'E16 Namen und Standard-Cabinets': () => {
    for (const x of P.PARAMETER) if (x.namen) gleich(`${x.schluessel} ${x.namen.length}`, `${x.schluessel} ${x.max + 1}`);
    gleich(N.STANDARD_CABINET.length, 33);
    const cab = (amp) => N.CABINETS[N.STANDARD_CABINET[N.AMPS.indexOf(amp)]];
    for (const [a, c] of [['Tweed Combo', '1 x 8" Vintage Tweed'], ['Fuzz Box', '4 x 12" Off Axis'], ['Tube Preamp', 'No Cabinet'],
      ['Classic 50 W', "4 x 12\" Standard '78"], ['Brit. Class A 15 W', "1 x 12\" Brit '60"], ['Savage Beast', "4 x 12\" Standard '78"],
      ['Calif. Drive', '1 x 12" Mid Combo'], ['Custom Clean', '1 x 12" Blackface']]) gleich(cab(a), c);
  },
  'E17 Beide Banken: 250 Presets lesen und schreiben, bytegleich': async () => {
    for (const pfad of [BANK2012, BACKUP]) {
      const roh = await datei(pfad), liste = S.dateiLesen(roh);
      gleich(liste.length, 125);
      for (const { daten } of liste) {
        const q = P.presetLesen(daten);
        // Beschädigte Presets mit unlesbarem Namen dürfen nicht geschrieben werden.
        if (P.pruefen(q).length) { await wirft(() => P.presetSchreiben(q), 'Ungültig'); }
        else gleich(hex(P.presetSchreiben(q)), hex(daten));
      }
      gleich(hex(S.bankDatei(roh[4], liste.map((x) => x.daten))), hex(roh));
    }
  },
  'E18 Alle einzelnen .syx-Presets, bytegleich': async () => {
    gleich(EINZELN.length, 27);
    for (const f of EINZELN) {
      const roh = await datei(f), [x, ...rest] = S.dateiLesen(roh);
      gleich(rest.length, 0); gleich(x.platz, null);
      gleich(hex(S.presetNachricht(roh[4], 127, P.presetLesen(x.daten))), hex(roh));
    }
  },
  'E19 Schalter und Controller in beide Richtungen': () => {
    gleich(P.alsController('drive', 1).join(), '26,127'); gleich(P.alsController('drive', 0).join(), '26,0');
    for (const x of P.PARAMETER) for (const w of [0, x.max]) {
      const [cc, v] = P.alsController(x.schluessel, w); gleich(JSON.stringify(P.vonController(cc, v)), JSON.stringify({ [x.schluessel]: w }));
    }
    gleich(JSON.stringify(P.vonController(19, 2)), '{"amp":2,"cabinet":1}');
    gleich(P.vonController(19, 33), null); gleich(P.vonController(23, 16), null); gleich(P.vonController(7, 1), null); gleich(P.vonController(20, 1), null);
  },
  'E20 Delay-Zeit: alle Schritte hin und zurück, Grenzen': () => {
    for (let n = 0; n <= P.DELAY_MAX_SCHRITTE; n++) {
      const w = { delayHi: n >> 7, delayLo: n & 127 }, z = P.delayWerte(P.delayMs(w));
      if (z.delayHi !== w.delayHi || z.delayLo !== w.delayLo) throw new Error(`Schritt ${n}`);
    }
    gleich(Math.round(P.delayMs(P.delayWerte(99999))), 1933); gleich(P.delayMs(P.delayWerte(-5)), 0);
  },
  'E21 Namen': async () => {
    gleich(P.nameSaeubern('Größe Übung'), 'Groesse Uebung'); gleich(P.nameSaeubern('Café 🎸'), 'Cafe ?');
    gleich(P.nameSaeubern('12345678901234567890'), '1234567890123456'); gleich(P.nameSaeubern('a\u0308b'), 'aeb');
    const q = await gut();
    await wirft(() => P.presetSchreiben({ ...q, name: 'ä' }), 'ungültige Zeichen');
    await wirft(() => P.presetSchreiben({ ...q, name: 'x'.repeat(17) }), 'länger');
    gleich(P.presetLesen(P.presetSchreiben({ ...q, name: ' vorn' })).name, ' vorn');
  },
  'E22 Wertebereiche aller Parameter': async () => {
    const q = await gut();
    for (const x of P.PARAMETER) {
      for (const w of [0, x.max]) gleich(P.presetSchreiben(P.geaendert(q, { [x.schluessel]: w }))[x.index], w);
      for (const w of [-1, x.max + 1, 0.5, NaN, undefined, '1']) {
        await wirft(() => P.geaendert(q, { [x.schluessel]: w }), 'erlaubt');
        await wirft(() => P.presetSchreiben({ ...q, werte: { ...q.werte, [x.schluessel]: w } }), 'erlaubt');
      }
    }
    await wirft(() => P.geaendert(q, { gibtsnicht: 1 }), 'Unbekannt');
  },
  'E23 Schreibnachricht': async () => {
    const q = await gut(), n = S.presetNachricht(7, 124, q);
    gleich(n.length, 58); gleich(hex(n.slice(0, 9)), 'f0 00 20 32 07 11 20 7c 30'); gleich(n[57], 0xF7);
    for (const p of [125, 126, 128, -1, 1.5, undefined]) await wirft(() => S.presetNachricht(7, p, q), 'Presetplatz');
    for (const i of [128, null]) await wirft(() => S.presetNachricht(i, 0, q), 'Kennung');
    await wirft(() => P.presetLesen(new Uint8Array(47)), '47 statt 48');
    await wirft(() => S.bankDatei(7, Array(124).fill(new Uint8Array(48))), '125 Presets');
  },
  'E25 Fremde und kaputte Dateien': async () => {
    const d = await datei(BANK2012), f = async (x, t) => wirft(() => S.dateiLesen(x), t);
    await f(await datei('/privat/VampDesign2_03/Warwick%20Streamer.syx'), 'anderen Behringer-Gerät');
    await f(await datei('/privat/VampDesign2_03/MW/25c-lead25c.syx'), '.vlb');
    await f(new Uint8Array(), 'leer'); await f(d.slice(0, 3000), 'unvollständig');
    await f(new Uint8Array([1, 2, 3]), 'keine SysEx'); await f(new Uint8Array([0xF0, 0x41, 0x10, 0xF7]), 'nicht zum V-AMP 2');
    await f(new Uint8Array([...d, 0]), 'beschädigt'); await f(kennung, 'keine Presets');
    await f(new Uint8Array([...d.slice(0, 100), ...d.slice(101)]), 'falscher Länge');
  },
  'E26 Datei mit mehreren Einzelpresets': () => {
    const l = S.dateiLesen(new Uint8Array([...presetNachricht(3), ...presetNachricht(127, 2)]));
    gleich(l.map((x) => `${x.platz}:${x.daten[0]}`).join(), '3:1,null:2');
  },
  'E27 Klartextwerte am aktuellen Preset (Crunch)': async () => {
    const [x] = S.dateiLesen(await datei('/backups/editbuffer-20261224-173503.syx')), { werte, name } = P.presetLesen(x.daten);
    const t = (k) => P.alsText(k, werte);
    gleich([name, t('amp'), t('cabinet'), t('reverbTyp'), t('reverbAn'), t('drive'), t('wah'), t('gain'), t('delayTyp'), t('delayLo')].join('|'),
      'Crunch|Brit. Classic|4 x 12" Vintage 30|Medium Room|On|Off|Off|88|Echo|' + Math.round((9 * 128 + 0x67) * 0.128) + ' ms');
  },
  'E28 Ändern lässt das Original unverändert': async () => {
    const q = await gut(), vorher = JSON.stringify(q), n = P.geaendert(q, { gain: 1 });
    gleich(n.werte.gain, 1); gleich(JSON.stringify(q), vorher);
  },
  'E29 Reihenfolge im Preset (Free V-AMP und JSynthLib stimmen überein)': () => {
    const soll = [['gain', 12], ['treble', 13], ['mid', 14], ['bass', 15], ['volume', 16], ['presence', 17], ['reverbMix', 18],
      ['amp', 61], ['effektTyp', 60], ['effekteAn', 21], ['reverbAn', 22], ['cabinet', 23], ['reverbTyp', 24], ['noiseGate', 25],
      ['drive', 26], ['wah', 27], ['preTyp', 44], ['pre1', 45], ['pre2', 46], ['pre3', 47], ['pre4', 48], ['delayTyp', 49],
      ['delayHi', 50], ['delayLo', 51], ['delaySpread', 52], ['delayFeedback', 53], ['delayMix', 54], ['modTyp', 55],
      ['modSpeed', 56], ['modDepth', 57], ['modFeedback', 58], ['modMix', 59]];
    const q = P.presetLesen(Uint8Array.from({ length: 48 }, (_, i) => i));
    soll.forEach(([k, cc], i) => { gleich(`${k} ${q.werte[k]}`, `${k} ${i}`); gleich(P.PARAMETER[i].cc, cc); });
  },
};
