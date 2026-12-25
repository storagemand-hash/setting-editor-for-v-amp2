// Webseiten-Fassung ohne lokalen Server, Betrieb ohne Internet, Hilfe.
import { sicherungAblegen, sicherungen } from '/app/zustand/sicherungen.js';
import { HILFE, MIDI_HILFE, INFO } from '/app/sprache/hilfe.js';
import { SimVamp } from '/app/geraet/simulator.js';
import * as S from '/app/protokoll/sysex.js';
import { gleich, bis, warte, editorSeite } from './hilfe.js';
const speicher = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }; };
const bank = (n) => S.bankDatei(7, Array.from({ length: 125 }, () => new Uint8Array(48).fill(n)));

export default {
  'T01 Backups im Browser: bytegleich, neueste zuerst, höchstens 20, voll oder verfälscht fällt auf': () => {
    const s = speicher(); for (let i = 0; i < 25; i++) gleich(sicherungAblegen(`b${i}`, bank(i), s), `b${i}`); const l = sicherungen(s); gleich(`${l.length} ${l[0].datei} ${l.at(-1).datei} ${l[0].bytes.join() === bank(24).join()}`, '20 b24 b5 true');
    gleich(sicherungAblegen('gleich', bank(24), s), 'b24'); gleich(sicherungen(s).length, 20); const wirft = (x) => { try { sicherungAblegen('x', bank(99), x); return false; } catch { return true; } };
    gleich(wirft({ ...s, setItem() { throw new Error('voll'); } }), true); gleich(wirft({ ...s, setItem() {} }), true);
  },
  'T02 Webseite: Speichern sichert vorher im Browser, Backup erscheint in Verwalten und lässt sich zurückspielen': async () => {
    localStorage.removeItem('vamp2.backups'); const e = await editorSeite(1280, 760, 'simulation&ohneServer'); await e.bereit(); const { editor, sim } = e.v, vorher = sim.bank.map((p) => p.join()).join('|'); await editor.waehlen(7); editor.aendern({ gain: 99 }); gleich(await editor.speichern(7), true); gleich(sim.bank[7][0], 99);
    const l = sicherungen(); gleich(l.length, 1); gleich(S.dateiLesen(l[0].bytes).map((p) => p.daten.join()).join('|') === vorher, true); gleich(Object.keys(await (await fetch('/abgelegt')).json()).length, 0);
    e.$('#verwalten').click(); const o = [...e.$('#quelle').options].find((x) => x.textContent.startsWith(l[0].datei)); gleich(!!o, true); e.$('#quelle').value = o.value; e.$('#quelle').dispatchEvent(new e.f.Event('change')); [...e.d.querySelectorAll('#vAktionen .taste')].find((b) => b.textContent.startsWith('Ganze Bank')).click(); e.$('#dialog .silber').click();
    await bis(() => !editor.schreibt && sim.bank.map((p) => p.join()).join('|') === vorher, 'zurückgespielt'); localStorage.removeItem('vamp2.backups'); e.weg();
  },
  'T03 Webseite ohne Internet: startet, Klang und Speichern gehen': async () => {
    try {
      const a = await editorSeite(1280, 760, 'simulation&ohneServer'); const r = await a.f.navigator.serviceWorker.ready; gleich(new URL(r.scope).pathname, '/app/'); await bis(() => a.f.navigator.serviceWorker.controller, 'Vorrat aktiv', 20000); a.weg();
      await fetch('/netz/aus'); let tot = false; try { await fetch('/app/style.css'); } catch { tot = true; } gleich(tot, true);
      const e = await editorSeite(1280, 760, 'simulation&ohneServer'); await e.bereit(); gleich(e.f.getComputedStyle(e.$('#leiste')).display !== 'inline', true); await e.v.editor.waehlen(3); e.v.editor.aendern({ gain: 5 }); gleich(await e.v.editor.speichern(3), true); e.weg();
    } finally {
      await fetch('/netz/an'); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.removeItem('vamp2.backups');
    }
  },
  'T04 Mit start.sh kein Vorrat, der alte Fassungen festhält': async () => { const e = await editorSeite(); await e.bereit(); await warte(200); gleich((await navigator.serviceWorker.getRegistrations()).length, 0); e.weg(); },
  'T05 Browser ohne MIDI: verständlicher Hinweis': async () => {
    const e = await editorSeite(1280, 760, 'x'); e.f.navigator.requestMIDIAccess = undefined; e.$('#verbinden').click(); await bis(() => e.$('#verbindung').className === 'abgelehnt', 'abgelehnt'); await warte(10); gleich(e.$('#verbindungHilfe').textContent, 'Dieser Browser kann kein MIDI. Nimm Firefox, Chrome oder Edge.'); e.weg();
  },
  'T10 Firefox unter Linux ohne jeden Anschluss: Hinweis auf Chrome und start.sh, sonst nicht': async () => {
    for (const [kennung, anschluss, text] of [['X11; Linux x86_64; rv:154.0) Gecko/20100101 Firefox/154.0', false, 'Firefox findet kein MIDI. Nimm Chrome oder starte mit start.sh.'], ['X11; Linux x86_64; rv:154.0) Gecko/20100101 Firefox/154.0', true, 'Ist das Gerät an? Stecken beide MIDI-Kabel?'], ['Windows NT 10.0; rv:154.0) Gecko/20100101 Firefox/154.0', false, 'Ist das Gerät an? Stecken beide MIDI-Kabel?']]) {
      const e = await editorSeite(1280, 760, 'x'), aus = new Map(anschluss ? [['1', { id: '1', name: 'Midi Through:Midi Through Port-0 14:0', state: 'connected' }]] : []);
      Object.defineProperty(e.f.navigator, 'userAgent', { value: `Mozilla/5.0 (${kennung}` }); e.f.navigator.requestMIDIAccess = async () => ({ inputs: new Map(), outputs: aus, onstatechange: null });
      e.$('#verbinden').click(); await bis(() => e.v.geraet.ohneAnschluss === !anschluss, 'Liste gelesen'); await warte(30);
      gleich(e.$('#verbindungHilfe').textContent, text); const l = e.$('#leiste'); gleich(l.scrollWidth <= l.clientWidth, true); e.weg();
    }
  },
  'T11 Hilfefenster ohne MIDI: einmal je Versuch, Snap nur unter Linux, schließt sich beim Verbinden': async () => {
    gleich(MIDI_HILFE.de.map((x) => x[2]).join(), MIDI_HILFE.en.map((x) => x[2]).join());
    for (const [kennung, snap] of [['X11; Ubuntu; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0', true], ['Windows NT 10.0; rv:154.0) Gecko/20100101 Firefox/154.0', false]]) {
      const e = await editorSeite(1280, 760, 'x'), sim = new SimVamp(), d = e.$('#dialog'); Object.defineProperty(e.f.navigator, 'userAgent', { value: `Mozilla/5.0 (${kennung}` });
      const offen = () => d.open && d.className === 'midiHilfe', nochmal = () => e.$('#dialog .silber').click();
      e.f.navigator.requestMIDIAccess = async () => { throw new e.f.DOMException('gesperrt', 'SecurityError'); };
      gleich(d.open, false); e.$('#verbinden').click(); await bis(offen, 'Hilfe nach Ablehnung');
      gleich(d.textContent.includes('Browser als Snap'), snap); gleich(/Google Chrome oder Microsoft Edge/.test(d.textContent), true);
      const h = e.$('.hilfe'), r = d.getBoundingClientRect(); gleich(h.scrollWidth <= h.clientWidth && r.bottom < 760 && r.top > 0, true);
      e.f.navigator.requestMIDIAccess = async () => ({ inputs: new Map(), outputs: new Map(), onstatechange: null });
      nochmal(); await bis(() => e.v.geraet.ohneAnschluss === true && offen(), 'Hilfe ohne Anschluss'); d.close(); await warte(2500); gleich(d.open, false);
      e.v.geraet.beenden(); e.f.navigator.requestMIDIAccess = sim.oeffnen; e.$('#verbinden').click(); await e.bereit(); gleich(d.open, false); e.weg();
    }
  },
  'T12 Hilfefenster: V-AMP antwortet nicht, erst nach 8 s, schließt sich von selbst': async () => {
    const e = await editorSeite(1280, 760, 'x'), sim = new SimVamp(), d = e.$('#dialog'); let stumm = true;
    const leer = { inputs: new Map(), outputs: new Map([['1', { id: '1', name: 'Midi Through Port-0', state: 'connected' }]]), onstatechange: null };
    e.f.navigator.requestMIDIAccess = async () => (stumm ? leer : sim.oeffnen()); e.v.geraet.darfNachfragen = async () => true;
    const start = Date.now(); e.$('#verbinden').click(); await warte(5000); gleich(d.open, false);
    await bis(() => d.open && d.className === 'midiHilfe', 'Hilfe', 6000); gleich(Date.now() - start >= 7900, true);
    stumm = false; await bis(() => e.v.geraet.zustand.art === 'verbunden' && !d.open, 'von selbst zu', 6000); e.weg();
  },
  'T13 Info: beide Sprachen, Hinweis zu Behringer, Links zu Lizenz und GitHub, passt ins Fenster': async () => {
    gleich(INFO.de.map((x) => x[2]).join(), INFO.en.map((x) => x[2]).join());
    const e = await editorSeite(1280, 760); for (const [titel, text] of [['Über dieses Projekt', 'ohne jede Verbindung zu Behringer'], ['About this project', 'no connection whatsoever to Behringer']]) {
      gleich(e.$('#info').getAttribute('aria-label'), titel); e.$('#info').click(); const d = e.$('#dialog'), h = e.$('.hilfe'), r = d.getBoundingClientRect(); gleich(e.$('#dialogTitel').textContent, titel); gleich(h.textContent.includes(text), true);
      gleich([...h.querySelectorAll('a')].map((a) => `${a.href} ${a.target} ${a.rel}`).join(), 'https://www.gnu.org/licenses/gpl-3.0.html _blank noopener noreferrer,https://github.com/storagemand-hash/setting-editor-for-v-amp2 _blank noopener noreferrer');
      gleich(h.scrollWidth <= h.clientWidth && r.bottom < 760 && r.top > 0, true); d.close(); e.$('#sprache').click(); await warte(10);
    } e.weg();
  },
  'T06 Hilfe: beide Sprachen gleich aufgebaut, passt ins Fenster': async () => {
    gleich(HILFE.de.length, HILFE.en.length); for (const l of ['de', 'en']) gleich(HILFE[l].every((x) => x.length === 2 && x[1].length > 20), true);
    const e = await editorSeite(1280, 760); for (let i = 0; i < 2; i++) { e.$('#hilfe').click(); const h = e.$('.hilfe'), r = e.$('#dialog').getBoundingClientRect(); gleich(h.querySelectorAll('p').length, 9); gleich(h.scrollWidth <= h.clientWidth && r.bottom < 760 && r.top > 0, true); gleich(e.$('#dialogTitel').textContent, i ? 'Help' : 'Hilfe'); e.$('#dialog').close(); e.$('#sprache').click(); await warte(10); } e.weg();
  },
};
