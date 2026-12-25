// Oberfläche mit dem simulierten V-AMP. Erwartete Werte kommen aus den rohen Bytes, nicht aus der Parametertabelle.
import * as S from '/app/protokoll/sysex.js';
import * as N from '/app/protokoll/namen.js';
import { eigeneDatei, gleich, bis, warte, editorSeite, zeiger, taste } from './hilfe.js';

const datei = async (p) => S.dateiLesen(await eigeneDatei(p)).map((x) => x.daten);
const sims = [];
const de = (n) => ({ Off: 'Aus', 'No Amp': 'Preamp Bypass', 'No Cabinet': 'Ohne Cabinet' }[n] ?? n);
async function auf(breite, hoehe, bank) {
  const e = await editorSeite(breite, hoehe); sims.push(e.v.sim); await e.bereit();
  if (bank) { e.v.sim.bank = bank.slice(); e.v.sim.puffer = bank[0].slice(); await e.v.editor.laden(); await e.bereit(); }
  return e;
}
/** Vergleicht alles Sichtbare mit den 48 Bytes. */
export function vergleiche(e, b, platz) {
  const soll = { gain: b[0], treble: b[1], mid: b[2], bass: b[3], volume: b[4], presence: b[5], reverbMix: b[6], noiseGate: b[13], wah: b[15] || 'Aus',
    delayZeit: `${Math.round((b[22] * 128 + b[23]) * 0.128)} ms`, delaySpread: b[24], delayFeedback: b[25], delayMix: b[26], modSpeed: b[28], modMix: b[31] };
  if (b[7] === 32) for (const k of ['gain', 'treble', 'mid', 'bass', 'presence']) soll[k] = 0; // Preamp Bypass
  if (b[16] === 1) Object.assign(soll, { 'pre1-sense': b[17], 'pre2-attack': b[18] });
  if (b[16] === 2) Object.assign(soll, { 'pre1-depth': b[17], 'pre2-speed': b[18], 'pre3-offset': b[19], 'pre4-frequenz': b[20] });
  if (b[27] !== 2) soll.modDepth = b[29];
  if (b[27] === 1 || b[27] > 2) soll.modFeedback = b[30];
  const sichtbar = [...e.d.querySelectorAll('.regler')].filter((r) => !r.hidden).map((r) => r.dataset.regler).sort();
  gleich(`${platz} ${sichtbar}`, `${platz} ${Object.keys(soll).sort()}`);
  for (const [k, w] of Object.entries(soll)) gleich(`${platz} ${k} ${e.wert(k)}`, `${platz} ${k} ${w}`);
  const wahl = { amp: N.AMPS[b[7]], cabinet: N.CABINETS[b[11]], reverbTyp: N.REVERBS[b[12]], preTyp: N.PRE_EFFEKTE[b[16]], delayTyp: N.DELAYS[b[21]], modTyp: N.MODULATIONEN[b[27]] };
  for (const [k, w] of Object.entries(wahl)) gleich(`${platz} ${k} ${e.$(`[data-wahl=${k}]`).textContent}`, `${platz} ${k} ${de(w)}`);
  for (const [k, i] of [['effekteAn', 9], ['reverbAn', 10], ['drive', 14]]) gleich(`${platz} ${k} ${e.$(`[data-schalter=${k}]`).getAttribute('aria-pressed')}`, `${platz} ${k} ${!!b[i]}`);
  gleich(e.$('#name').value, S.presetName(b));
}
const ziehen = (el, weg) => { zeiger(el, 'pointerdown', 50, 500); for (let i = 1; i <= 10; i++) zeiger(el, 'pointermove', 50, 500 - weg * i / 10); zeiger(el, 'pointerup', 50, 500 - weg); };
const u2 = (e) => e.$('#presets').getBoundingClientRect();
const ruhe = () => warte(5);
/** Ort und Größe von allem, was sich beim Umschalten nicht bewegen darf. */
const masse = (e) => [...e.d.querySelectorAll('#leiste > *, #leiste .taste, main .taste, main .auswahl, main .platte, main h2, main h3, .regler:not([hidden]), .display, #name, #status, #kette button, #cabBild, footer, footer > *')].filter((x) => x.checkVisibility())
  .map((x, nr) => { const r = x.getBoundingClientRect(); return [x.id || x.dataset.regler || x.dataset.schalter || x.dataset.t || x.parentElement.dataset.wahl || `Nr. ${nr}`, ...[r.x, r.y, r.width, r.height].map((z) => Math.round(z * 10) / 10)].join(' '); });

export default {
  'U01 Start: 125 Presets und aktuelles Preset': async () => {
    const e = await auf(); gleich(e.d.querySelectorAll('#presets button').length, 125); gleich(e.$('#verbindungText').textContent, 'Verbunden, Kanal 8');
    vergleiche(e, e.v.sim.puffer, 'Start'); gleich(e.preset(0).getAttribute('aria-current'), 'true'); gleich(e.$('#status').textContent, 'Unverändert'); e.weg();
  },
  'U02 Alle 125 Presets: jede Anzeige gleich den Bytes': async () => {
    const bank = await datei('/privat/VampDesign2_03/MW/Ultra%20Gain.syx'), e = await auf(1440, 1036, bank); e.v.sim.ladezeit = 1;
    for (let i = 124; i >= 0; i--) {
      e.preset(i).click(); await bis(() => e.v.editor.platz === i && !e.v.editor.laedt, `Preset ${i}`);
      gleich(e.v.sim.puffer.join(), bank[i].join()); vergleiche(e, bank[i], S.platzName(i)); gleich(e.d.querySelectorAll('#presets [aria-current=true]').length, 1);
    }
    e.weg();
  },
  'U03 Verschluckter Wechsel und schnelles Klicken': async () => {
    const e = await auf(); const { sim, editor } = e.v; e.v.geraet.wechselzeit = 120;
    sim.programmVerschluckt = 2; e.preset(9).click(); await bis(() => sim.puffer.join() === sim.bank[9].join(), 'Gerät gewechselt'); await e.bereit(); gleich(e.$('#status').textContent, 'Unverändert');
    for (const i of [3, 50, 77, 12]) { e.preset(i).click(); await warte(12); }
    await warte(300); await e.bereit(); gleich(editor.platz, 12); gleich(sim.puffer.join(), sim.bank[12].join()); vergleiche(e, sim.bank[12], '3C');
    sim.programmVerschluckt = 99; e.preset(20).click(); await warte(50); await e.bereit(); gleich(e.$('#status').className, 'warnung'); gleich(editor.platz, 12); // zeigt, was wirklich geladen ist
    e.weg();
  },
  'U04 Presetwechsel am Gerät': async () => {
    const e = await auf(); e.v.sim.tasteAmGeraet(33); await bis(() => e.v.editor.platz === 33, 'Anzeige folgt'); await e.bereit();
    vergleiche(e, e.v.sim.bank[33], '7D'); gleich(e.$('#status').textContent, 'Am Gerät gewechselt'); gleich(e.v.sim.gesendet.filter(([, b]) => b[0] === 0xC7).length, 0); e.weg();
  },
  'U05 Ungespeicherter Klang am Gerät: Rückfrage': async () => {
    const e = await auf(); const { sim, editor } = e.v; sim.puffer = sim.bank[4].slice(); sim.puffer[0] ^= 1; const klang = sim.puffer.join();
    await editor.laden(); await e.bereit(); gleich(editor.platz, null); gleich(e.$('#status').textContent, 'Am Gerät geändert, nicht gespeichert');
    e.preset(8).click(); gleich(e.$('#dialog').open, true); e.$('#dialog .taste').click(); await warte(60); gleich(sim.puffer.join(), klang); gleich(editor.platz, null);
    e.preset(8).click(); e.$('#dialog .silber').click(); await bis(() => editor.platz === 8, 'gewechselt'); await e.bereit(); gleich(sim.puffer.join(), sim.bank[8].join()); e.weg();
  },
  'U06 Regler: Ziehen, Tastatur, Rad, genaue Eingabe, Grenzen': async () => {
    const e = await auf(); const w = () => e.v.editor.aktuell.werte, g = e.regler('gain'), i = g.querySelector('input');
    ziehen(g, 90); await ruhe(); gleich(w().gain, 64); ziehen(g, 900); await ruhe(); gleich(w().gain, 127); ziehen(g, -900); await ruhe(); gleich(w().gain, 0);
    for (const [k, s] of [['ArrowUp', 1], ['PageUp', 11], ['ArrowDown', 10], ['End', 127], ['ArrowRight', 127], ['Home', 0]]) { taste(i, k); await ruhe(); gleich(`${k} ${w().gain}`, `${k} ${s}`); }
    const rad = () => g.dispatchEvent(new e.f.WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    e.f.focus(); i.focus(); gleich(e.d.activeElement === i, true); rad(); await ruhe(); gleich(w().gain, 2); i.blur(); gleich(rad(), true); await ruhe(); gleich(w().gain, 2);
    g.dispatchEvent(new e.f.MouseEvent('dblclick', { bubbles: true, cancelable: true })); const n = () => e.$('#dialog input'); n().value = 99; e.$('#dialog .silber').click(); await ruhe(); gleich(w().gain, 99); gleich(e.wert('gain'), '99');
    taste(e.regler('delayZeit').querySelector('input'), 'Enter'); n().value = 500; e.$('#dialog .silber').click(); await ruhe(); gleich(e.wert('delayZeit'), '500 ms');
    taste(i, 'Enter'); n().value = 200; e.$('#dialog .silber').click(); await ruhe(); gleich(e.$('#dialog').open, true); gleich(w().gain, 99); // ungültig: Fenster bleibt
    e.weg();
  },
  'U07 Rückgängig, Wiederholen, Vergleichen': async () => {
    const e = await auf(); const ed = e.v.editor, w = () => ed.anzeige.werte, start = w().mid;
    gleich(e.$('#zurueck').disabled, true); ziehen(e.regler('mid'), 40); await ruhe(); const a = w().mid; ziehen(e.regler('bass'), 40); await ruhe(); gleich(e.$('#status').textContent, 'Geändert, nicht gespeichert');
    e.$('#vergleichen').click(); await ruhe(); gleich(e.wert('mid'), String(start)); gleich(e.$('#status').textContent, 'Du hörst das Original'); e.$('#vergleichen').click(); await ruhe(); gleich(e.wert('mid'), String(a));
    e.$('#zurueck').click(); e.$('#zurueck').click(); await ruhe(); gleich(w().mid, start); gleich(e.$('#zurueck').disabled, true); gleich(e.$('#status').textContent, 'Unverändert');
    e.$('#vor').click(); await ruhe(); gleich(w().mid, a); taste(e.d.body, 'z', { ctrlKey: true }); gleich(w().mid, start); taste(e.d.body, 'Z', { ctrlKey: true, shiftKey: true }); gleich(w().mid, a);
    e.$('[data-schalter=drive]').click(); e.$('[data-schalter=drive]').click(); await ruhe(); gleich(w().drive, 0); e.weg();
  },
  'U08 Auswahl: Amp mit Cabinet, Abbrechen, vor und zurück': async () => {
    const e = await auf(); const w = () => e.v.editor.aktuell.werte, offen = () => e.$('#dialog').open;
    e.$('[data-wahl=amp] button').click(); gleich(e.d.querySelectorAll('.raster button').length, 32); gleich(e.$('.raster [aria-current=true]').textContent, 'American Blues');
    e.d.querySelectorAll('.raster button')[2].click(); await ruhe(); gleich(`${w().amp} ${w().cabinet} ${offen()}`, '2 1 false');
    e.$('[data-wahl=cabinet] button').click(); e.d.querySelectorAll('.raster button')[12].click(); await ruhe(); gleich(`${w().amp} ${w().cabinet}`, '2 12'); gleich(e.d.querySelectorAll('#cabBild circle').length, 32);
    e.$('[data-wahl=modTyp] button').click(); const vor = w().modTyp; e.$('#dialog > .reihe .taste').click(); gleich(`${offen()} ${w().modTyp === vor}`, 'false true');
    for (let i = 0; i < 3; i++) { e.$('#ampVor').click(); await ruhe(); } gleich(w().amp, 31); gleich(e.$('[data-wahl=amp]').textContent, 'Custom Clean'); e.$('#ampNach').click(); await ruhe(); gleich(w().amp, 0); e.weg();
  },
  'U09 Suche': async () => {
    const e = await auf(); const such = async (q) => { e.$('#suche').value = q; e.$('#suche').dispatchEvent(new e.f.Event('input')); await ruhe(); return [...e.d.querySelectorAll('#presets button')].filter((b) => !b.hidden).length; };
    gleich(await such('demo 3'), 5); gleich(await such('25e'), 1); gleich(await such('gibtsnicht'), 0); gleich(e.$('#presets p').hidden, false); gleich(await such(''), 125); gleich(e.$('#presets p').hidden, true); e.weg();
  },
  'U10 Name ändern': async () => {
    const e = await auf(); const n = e.$('#name'); n.value = 'Größe für Übung'; n.dispatchEvent(new e.f.Event('change')); await ruhe();
    gleich(e.v.editor.aktuell.name, 'Groesse fuer Ueb'); gleich(e.$('#name').value, 'Groesse fuer Ueb'); gleich(n.maxLength, 16); e.weg();
  },
  'U11 Trennen und Wiederverbinden behält Änderungen': async () => {
    const e = await auf(); const g = e.v.geraet; Object.assign(g, { puls: 60, suche: 40, zeitlimit: 60 }); ziehen(e.regler('gain'), 60); await ruhe(); const gain = e.wert('gain');
    e.v.sim.abziehen(); await bis(() => e.$('#verbindung').className === 'suche', 'suche'); gleich(e.wert('gain'), gain); gleich(e.$('#backup').disabled, true);
    e.v.sim.anstecken(29); await e.bereit(); gleich(e.wert('gain'), gain); gleich(e.$('#status').textContent, 'Geändert, nicht gespeichert');
    e.preset(3).click(); gleich(e.$('#dialog').open, true); e.$('#dialog .silber').click(); await bis(() => e.v.editor.platz === 3, 'gewechselt'); await e.bereit(); e.weg();
  },
  'U12 Kein Warnhinweis an Presets, egal welche Werte sie haben': async () => {
    const bank = await datei('/backups/all-20261224-173503-1.syx'), e = await auf(1440, 1036, bank);
    for (const i of [0, 40, 94, 109]) {
      await e.v.editor.waehlen(i); await e.bereit(); await ruhe(); gleich(`${i} ${e.$('#status').textContent}|${e.$('#status').className}`, `${i} Unverändert|`);
      gleich(e.preset(i).textContent, `${S.platzName(i)}${S.presetName(bank[i])}`);
    }
    gleich([...e.d.querySelectorAll('#presets button')].some((b) => b.childElementCount !== 2), false); e.weg();
  },
  'U13 Breiten: nichts ragt heraus, Regler ganz sichtbar': async () => {
    const bank = await datei('/privat/VampDesign2_03/MW/Ultra%20Gain.syx');
    for (const [b, h] of [[1440, 1036], [1000, 900], [760, 1100], [641, 900]]) {
      const e = await auf(b, h, bank); e.preset(7).click(); await warte(60); await e.bereit(); const D = e.d.documentElement;
      for (const tab of ['pre', 'amp', 'cab', 'mod', 'dly', 'rev']) { // Klick im Signalweg darf nichts verschieben
        e.d.querySelectorAll('#kette button')[['pre', 'amp', 'cab', 'mod', 'dly', 'rev'].indexOf(tab)].click(); await ruhe();
        gleich(`${b} ${tab} ${D.scrollWidth}`, `${b} ${tab} ${D.clientWidth}`);
        const sicht = [...e.d.querySelectorAll('main .regler, main .auswahl, main .taste, main .platte, #cabBild svg')].filter((x) => x.checkVisibility());
        for (const x of sicht) {
          const r = x.getBoundingClientRect(), p = (x.closest('.platte') ?? D).getBoundingClientRect(), was = `${b} ${tab} ${x.dataset.regler ?? x.id ?? ''} ${x.textContent.slice(0, 20)}`;
          if (r.left < p.left - 1 || r.right > p.right + 1 || r.width < 20 || r.height < 20) throw new Error(`${was}: ragt heraus oder zu klein (${Math.round(r.width)}x${Math.round(r.height)})`);
          if (x.matches('.regler') && r.width < 50) throw new Error(`${was}: Regler nur ${Math.round(r.width)} px`);
        }
        const rs = sicht.filter((x) => x.matches('.regler')).map((x) => x.getBoundingClientRect());
        for (let i = 0; i < rs.length; i++) for (let k = i + 1; k < rs.length; k++) if (Math.min(rs[i].right, rs[k].right) - Math.max(rs[i].left, rs[k].left) > 1 && Math.min(rs[i].bottom, rs[k].bottom) - Math.max(rs[i].top, rs[k].top) > 1) throw new Error(`${b} ${tab}: Regler überlappen`);
        gleich(rs.length, 19);
      }
      e.weg();
    }
  },
  'U14 Namen für alle Bedienelemente, alles lokal': async () => {
    const e = await auf(); for (const x of e.d.querySelectorAll('button, input')) if (!(x.getAttribute('aria-label') || x.textContent.trim())) throw new Error(`ohne Namen: ${x.outerHTML.slice(0, 80)}`);
    gleich(e.d.fonts.size, 0); gleich(e.f.getComputedStyle(e.d.body).fontFamily.startsWith('Arial'), true);
    const fremd = e.f.performance.getEntriesByType('resource').filter((r) => new URL(r.name).origin !== location.origin); gleich(fremd.length, 0); e.weg();
  },
  'U15 Deutsch und Englisch vollständig': async () => {
    const e = await auf(); e.$('#sprache').click(); await ruhe(); gleich(e.$('#speichernText')?.textContent ?? e.$('#zurueck').textContent, 'Undo'); gleich(e.$('[data-schalter=drive]').textContent, 'Drive Off'); gleich(e.d.documentElement.lang, 'en');
    e.$('#sprache').click(); await ruhe(); gleich(e.$('#zurueck').textContent, 'Rückgängig'); gleich([...e.v.fehlend].join(), '');
    const { t } = await import('/app/sprache/texte.js'); gleich(t('platz', { platz: '2C' }), 'Platz 2C'); e.weg();
  },
  'U16 Zweites Fenster verbindet sich nicht doppelt': async () => {
    const a = await editorSeite(900, 700, 'x'); a.$('#verbinden').click(); await bis(() => a.v.geraet.zustand.art !== 'aus', 'erstes Fenster aktiv');
    const b = await editorSeite(900, 700, 'x'); b.$('#verbinden').click(); await bis(() => b.$('#verbindungHilfe').textContent.includes('anderen Fenster'), 'Hinweis'); gleich(b.v.geraet.zustand.art, 'aus');
    b.$('#verbinden').click(); await bis(() => b.v.geraet.zustand.art !== 'aus' && a.v.geraet.zustand.art === 'aus', 'übernommen'); a.weg(); b.weg();
  },
  'U18 Tasten und Felder ändern beim Umschalten weder Breite noch Ort': async () => {
    const bank = await datei('/privat/VampDesign2_03/MW/Ultra%20Gain.syx');
    for (const [b, h, englisch] of [[1280, 800], [1280, 800, true], [1680, 900], [1000, 900]]) {
      const e = await auf(b, h, bank); if (englisch) e.$('#sprache').click(); await e.d.fonts.ready; await ruhe();
      const maß = () => masse(e);
      const soll = maß(), pruefe = async (was) => { await ruhe(); maß().forEach((m, i) => gleich(`${b} ${was}: ${m}`, `${b} ${was}: ${soll[i]}`)); };
      for (const s of ['drive', 'effekteAn', 'reverbAn']) for (let i = 0; i < 2; i++) { e.$(`[data-schalter=${s}]`).click(); await pruefe(`${s} ${i}`); }
      ziehen(e.regler('gain'), 30); await pruefe('geändert'); e.$('#vergleichen').click(); await pruefe('Vergleich an'); e.$('#vergleichen').click(); await pruefe('Vergleich aus');
      for (const [k, n] of [['delayTyp', 3], ['reverbTyp', 9], ['cabinet', 16], ['amp', 33]]) for (let i = 0; i < n; i++) { e.v.editor.aendern({ [k]: i }); await pruefe(`${k} ${i}`); }
      e.weg();
    }
  },
  'U20 Sprache umschalten verändert keine Größe und keinen Ort': async () => {
    for (const [b, h] of [[1280, 800], [1680, 900], [1000, 900], [760, 1100]]) {
      const e = await auf(b, h); await e.d.fonts.ready;
      const zustaende = [['Start', () => {}], ['Auto Wah', () => e.v.editor.aendern({ preTyp: 2 })], ['Compressor', () => e.v.editor.aendern({ preTyp: 1, effekteAn: 1 })],
        ['Vergleich', () => e.$('#vergleichen').click()], ['ohne Amp', () => { e.$('#vergleichen').click(); e.v.editor.aendern({ amp: 32, cabinet: 0, drive: 1, reverbAn: 1 }); }],
        ['getrennt', async () => { Object.assign(e.v.geraet, { suche: 60000 }); e.v.sim.abziehen(); await bis(() => e.$('#verbindung').className === 'suche', 'suche'); }]];
      for (const [was, f] of zustaende) {
        await f(); await ruhe(); const de = masse(e), text = e.$('#zurueck').textContent;
        e.$('#sprache').click(); await ruhe(); gleich(e.$('#zurueck').textContent !== text, true); masse(e).forEach((m, i) => gleich(`${b} ${was}: ${m}`, `${b} ${was}: ${de[i]}`));
        e.$('#sprache').click(); await ruhe(); gleich(masse(e).join(), de.join());
      }
      e.weg();
    }
  },
  'U21 Linke Spalte endet genau wie der Bereich rechts': async () => {
    for (const [b, h] of [[1280, 800], [1366, 700], [1680, 1000], [1000, 900]]) {
      const e = await auf(b, h); await e.d.fonts.ready;
      for (const preTyp of [0, 1, 2]) {
        e.v.editor.aendern({ preTyp }); await ruhe(); const u = (s) => e.$(s).getBoundingClientRect();
        for (const [l, r, k] of [['#leiste', 'main', 'bottom'], ['#backup', '#sprache', 'bottom'], ['.marke', '.display', 'top']]) if (Math.abs(u(l)[k] - u(r)[k]) > 1) throw new Error(`${b}x${h} preTyp ${preTyp}: ${l} ${k} ${u(l)[k]}, ${r} ${u(r)[k]}`);
        gleich(u('#presets').height > 300, true);
      }
      // Auswahl im unteren Teil der Liste bleibt sichtbar
      e.v.sim.tasteAmGeraet(124); await bis(() => e.v.editor.platz === 124, '25E'); await warte(60); const p = e.preset(124).getBoundingClientRect(), n = u2(e); if (p.bottom > n.bottom + 1 || p.top < n.top - 1) throw new Error('25E nicht sichtbar');
      e.weg();
    }
  },
  'U19 Alles passt ohne Scrollen in 1280 x 800': async () => {
    for (const [b, h] of [[1280, 800], [1366, 768], [1680, 900]]) for (const englisch of [false, true]) {
      const e = await auf(b, h); if (englisch) e.$('#sprache').click(); e.v.editor.aendern({ preTyp: 2 }); await e.d.fonts.ready; await ruhe(); // Auto Wah: die meisten Regler
      const D = e.d.documentElement; if (D.scrollHeight > h) throw new Error(`${b}x${h}: braucht ${D.scrollHeight} px Höhe`); e.weg();
    }
  },
  'U22 LED-Kranz wie am Gerät: neun LEDs, eine oder zwei benachbarte, 17 Stellungen': async () => {
    const e = await auf(1280, 800), punkte = (x) => (x.getAttribute('stroke-dasharray').match(/0\.01/g) ?? []).length;
    const leds = (id) => { // leuchtende LEDs als Nummern 1 bis 9, aus dem gezeichneten Bild
      const [a, b] = e.regler(id).querySelectorAll('.hell'); gleich(a.getAttribute('stroke-dasharray') + a.getAttribute('transform'), b.getAttribute('stroke-dasharray') + b.getAttribute('transform'));
      const zu = [a, b].map((x) => getComputedStyle(x).visibility === 'hidden'); gleich(zu[0], zu[1]); if (zu[0]) return '';
      gleich(punkte(a) > 0, true); // Länge null zeichnet der Browser als Punkt
      const erste = (parseFloat(a.getAttribute('transform').slice(7)) - 135) / 33.75 + 1; return Array.from({ length: punkte(a) }, (_, i) => Math.round((erste + i) * 100) / 100).join('+');
    };
    const setze = async (w) => { e.v.editor.aendern(w); await ruhe(); };
    for (const r of e.d.querySelectorAll('.regler')) gleich(punkte(r.querySelector('.alle')), 9);
    const folge = [], wechsel = []; for (let i = 0; i < 128; i++) { await setze({ gain: i }); const l = leds('gain'); if (folge.at(-1) !== l) { folge.push(l); wechsel.push(i); } }
    gleich(wechsel.join(), '0,8,16,23,31,38,46,53,61,68,76,83,91,98,106,113,121'); // 8, 16, 23, 31, 38 vom Anwender am Gerät abgelesen
    await setze({ noiseGate: 15 }); gleich(leds('noiseGate'), '9');
    gleich(folge.join(' '), '1 1+2 2 2+3 3 3+4 4 4+5 5 5+6 6 6+7 7 7+8 8 8+9 9');
    await setze({ gain: 64 }); gleich(leds('gain'), '5'); await setze({ gain: 126 }); gleich(leds('gain'), '9'); // 126 ist der Anschlag am Gerät
    await setze({ effekteAn: 1, reverbAn: 1, preTyp: 1 });
    for (const [id, key] of [['modMix', 'modMix'], ['delayMix', 'delayMix'], ['reverbMix', 'reverbMix'], ['wah', 'wah'], ['pre1-sense', 'pre1']]) {
      await setze({ [key]: 1 }); gleich(`${id} ${leds(id)}`, `${id} 1`); await setze({ [key]: 0 }); gleich(`${id} ${leds(id)}`, `${id} `); await setze({ [key]: 127 }); gleich(`${id} ${leds(id)}`, `${id} 9`);
    }
    await setze({ gain: 0, reverbAn: 0 }); gleich([leds('gain'), leds('reverbMix'), leds('modMix')].join(), '1,,9');
    await setze({ effekteAn: 0 }); gleich([leds('modMix'), leds('delayMix'), leds('wah')].join(), ',,9'); e.weg();
  },
  'U23 Reverb-Regler heißt Reverb und schaltet den Hall wie am Gerät': async () => {
    const e = await auf(1280, 800), r = e.regler('reverbMix'), an = () => e.$('[data-schalter=reverbAn]').getAttribute('aria-pressed'), w = () => e.v.editor.aktuell.werte;
    gleich(r.querySelector('.name').textContent, 'Reverb'); gleich(r.querySelector('input').getAttribute('aria-label'), 'Reverb');
    e.v.editor.aendern({ reverbMix: 40, reverbAn: 1 }); await ruhe();
    ziehen(r, -400); await ruhe(); gleich(`${w().reverbMix} ${w().reverbAn} ${an()}`, '0 0 false'); await bis(() => e.v.sim.puffer[6] === 0 && e.v.sim.puffer[10] === 0, 'Gerät aus');
    ziehen(r, 30); await ruhe(); gleich(w().reverbMix > 0, true); gleich(an(), 'true'); await bis(() => e.v.sim.puffer[10] === 1 && e.v.sim.puffer[6] === w().reverbMix, 'Gerät an');
    e.$('#zurueck').click(); await ruhe(); gleich(`${w().reverbMix} ${w().reverbAn}`, '0 0'); e.$('#zurueck').click(); await ruhe(); gleich(`${w().reverbMix} ${w().reverbAn}`, '40 1');
    e.$('[data-schalter=reverbAn]').click(); await ruhe(); gleich(`${w().reverbMix} ${an()}`, '40 false'); // Taste merkt sich den Wert
    r.querySelector('input').focus(); taste(r.querySelector('input'), 'ArrowUp'); await ruhe(); gleich(`${w().reverbMix} ${an()}`, '41 true'); e.weg();
  },
  'U24 Keine Auswahl für den Effekttyp, sein Wert bleibt beim Bearbeiten und Speichern erhalten': async () => {
    const e = await auf(1280, 800), { sim, editor } = e.v; gleich(e.d.querySelectorAll('[data-wahl]').length, 6); gleich(e.$('[data-wahl=effektTyp]'), null);
    const bank = sim.bank.slice(); bank[3] = bank[3].slice(); bank[3][8] = 11; sim.bank = bank; await editor.laden(); await editor.waehlen(3); editor.aendern({ modTyp: 5, delayTyp: 2 }); gleich(await editor.speichern(3), true);
    gleich(sim.bank[3][8], 11); sims.splice(sims.indexOf(sim), 1); e.weg(); // dieser Simulator wurde absichtlich beschrieben
  },
  'U25 Eingang: Noise Gate und Wah immer in Zeile 1, Compressor in Zeile 2, Auto Wah in Zeile 2 und 3': async () => {
    const soll = [['noiseGate wah'], ['noiseGate wah', 'pre1-sense pre2-attack'], ['noiseGate wah', 'pre1-depth pre2-speed', 'pre3-offset pre4-frequenz']];
    for (const [b, h] of [[1280, 760], [1680, 900], [1000, 900], [760, 1100]]) {
      const e = await auf(b, h); await e.d.fonts.ready; const orte = {}, r = (s) => e.$(s).getBoundingClientRect(); let platte;
      for (const typ of [0, 1, 2, 0]) {
        e.v.editor.aendern({ preTyp: typ }); await ruhe(); const zeilen = new Map();
        for (const x of [...e.d.querySelectorAll('#pre .regler')].filter((k) => !k.hidden)) {
          const q = x.getBoundingClientRect(), y = Math.round(q.y); zeilen.set(y, [...(zeilen.get(y) ?? []), [q.x, x.dataset.regler]]);
          const ort = `${q.x} ${q.y}`; gleich(`${x.dataset.regler} ${orte[x.dataset.regler] ??= ort}`, `${x.dataset.regler} ${ort}`);
          if (x.querySelector('.name').getBoundingClientRect().bottom > r('#pre').bottom - 6) throw new Error(`${b}: ${x.dataset.regler} ragt unten heraus`);
        }
        gleich([...zeilen].sort((p, q) => p[0] - q[0]).map(([, z]) => z.sort((p, q) => p[0] - q[0]).map((k) => k[1]).join(' ')).join('/'), soll[typ].join('/'));
        const p = r('#pre'), m = `${p.y} ${p.height}`; gleich(platte ??= m, m); // Gruppe behält ihre Größe
      }
      if (b >= 1280) { gleich(Math.abs(r('#pre').bottom - r('#sprache').bottom) < 1, true); gleich(e.d.documentElement.scrollHeight <= h, true); }
      e.weg();
    }
  },
  'U26 Auswahl Compressor lädt dessen Grundwerte, eigene Werte kommen wieder': async () => {
    const e = await auf(1280, 800), wahl = async (i) => { e.$('[data-wahl=preTyp] button').click(); e.d.querySelectorAll('.raster button')[i].click(); await ruhe(); };
    await wahl(1); gleich(`${e.wert('pre1-sense')} ${e.wert('pre2-attack')}`, '66 48'); ziehen(e.regler('pre1-sense'), 40); await ruhe(); const s = e.wert('pre1-sense'); gleich(s !== '66', true);
    await wahl(0); await wahl(1); gleich(`${e.wert('pre1-sense')} ${e.wert('pre2-attack')}`, `${s} 48`); e.weg();
  },
  'U27 Bypass-Schalter: Gain, Bass, Mid, Treble, Presence auf null und ohne Wirkung, Volume geht weiter': async () => {
    const e = await auf(1280, 760), { editor, sim } = e.v, w = () => editor.aktuell.werte, b = e.$('#bypass'), aus = ['gain', 'bass', 'mid', 'treble', 'presence']; await e.d.fonts.ready;
    editor.aendern({ amp: 5, cabinet: 12, gain: 40, bass: 41, mid: 42, treble: 43, presence: 44, volume: 45 }); await ruhe(); const orte = masse(e).filter((x) => !x.startsWith('Nr')).map((x) => x), vorher = JSON.stringify(w());
    b.click(); await ruhe(); gleich(`${w().amp} ${w().cabinet} ${b.getAttribute('aria-pressed')} ${b.classList.contains('an')} ${e.$('[data-wahl=amp]').textContent}`, '32 0 true true Preamp Bypass'); await bis(() => sim.puffer[7] === 32 && sim.puffer[11] === 0, 'Gerät im Bypass');
    masse(e).filter((x) => !x.startsWith('Nr')).forEach((m, i) => gleich(m, orte[i]));
    for (const k of aus) {
      const r = e.regler(k), i = r.querySelector('input'); gleich(`${k} ${e.wert(k)} ${getComputedStyle(r.querySelector('.hell')).visibility} ${i.disabled}`, `${k} 0 hidden true`);
      ziehen(r, 50); taste(i, 'ArrowUp'); taste(i, 'Enter'); r.dispatchEvent(new e.f.MouseEvent('dblclick', { bubbles: true })); i.value = 9; i.dispatchEvent(new e.f.Event('input')); await ruhe(); gleich(e.$('#dialog').open, false);
    }
    gleich(['gain', 'bass', 'mid', 'treble', 'presence'].map((k) => w()[k]).join(), '40,41,42,43,44'); ziehen(e.regler('volume'), 20); await ruhe(); gleich(w().volume > 45, true); gleich(e.regler('reverbMix').querySelector('input').disabled, false); e.$('#zurueck').click(); await ruhe();
    b.click(); await ruhe(); gleich(JSON.stringify(w()), vorher); gleich(e.wert('gain'), '40'); gleich(b.getAttribute('aria-pressed'), 'false'); gleich(e.regler('gain').querySelector('input').disabled, false);
    b.click(); await ruhe(); e.$('#ampNach').click(); await ruhe(); gleich(`${w().amp} ${w().cabinet}`, '5 12'); // Pfeil verlässt den Bypass
    await bis(() => editor.abgleich.ruht && !editor.abgleich.offen.length, 'Abgleich fertig'); await warte(80); // Am Gerät geschaltet, genau so wie der V-AMP es meldet (Protokoll 22:45 Uhr)
    sim.drehenAmGeraet(19, 32); await ruhe(); gleich(b.getAttribute('aria-pressed'), 'true'); sim.drehenAmGeraet(23, 15); sim.drehenAmGeraet(61, 9); await ruhe(); gleich(`${b.getAttribute('aria-pressed')} ${w().amp} ${w().cabinet}`, 'false 9 15'); gleich(e.v.fehlend.size, 0); e.weg();
  },
  'U17 Nie ein schreibender Befehl': () => { gleich(sims.length > 15, true); gleich(sims.flatMap((s) => s.geschrieben).length, 0); },
};
