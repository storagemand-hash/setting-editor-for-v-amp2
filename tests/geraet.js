// Tests am echten V-AMP 2. Nur lesend.
import { midiOeffnen, anschluesse, Verbindung } from '/app/geraet/verbindung.js';
import { Geraet } from '/app/geraet/geraet.js';
import { eigeneDatei, gleich, hinweis, bis, seite, editorSeite } from './hilfe.js';
import { vergleiche } from './oberflaeche.js';
let v, bank;
const bytes = (d) => d.join();
export default {
  'G01 V-AMP 2 wird erkannt': async () => {
    for (const a of anschluesse(await midiOeffnen()).filter((a) => a.erlaubt && a.ein)) {
      const k = new Verbindung(a.ein, a.aus);
      try { await k.erkennen(); v = k; hinweis(`${a.name}: ${k.text}`); return; } catch {}
    }
    throw new Error('Kein V-AMP 2 gefunden');
  },
  'G02 Bank fünfmal gelesen, immer bytegleich': async () => {
    // Selten geht auf dem MIDI-Weg ein Byte verloren (24.12.2026). Erkannt und gemeldet ist das in Ordnung, unbemerkt nie.
    let gelesen = 0, verloren = 0;
    while (gelesen < 5) {
      try { const b = await v.bankLesen(); bank ??= b; gleich(bytes(b.roh) === bytes(bank.roh), true); gelesen++; }
      catch (f) { if (!/falscher Länge/.test(f.message) || ++verloren > 1) throw f; hinweis(`ACHTUNG, erkannt und wiederholt: ${f.message}`); }
    }
    if (v.stuecke.length) hinweis(`Bank kam in Stücken: ${v.stuecke.join(', ')}`);
    if (v.einzeln) hinweis('Bank kam nicht vollständig an, Presets einzeln gelesen');
  },
  'G03 Bank bytegleich mit dem letzten Vergleichsbackup': async () => {
    const d = await eigeneDatei('/backups/vor-geraetetest-20261225-085335.syx');
    gleich(bytes(d) === bytes(bank.roh), true);
  },
  'G04 Alle 125 Presets einzeln gelesen, gleich der Bank': async () => {
    let verloren = 0;
    for (let i = 0; i < 125; i++) {
      try { gleich(bytes((await v.presetLesen(i)).daten), bytes(bank.presets[i])); }
      catch (f) { if (!/falscher Länge|Keine Antwort/.test(f.message) || ++verloren > 1) throw f; hinweis(`ACHTUNG, erkannt und wiederholt: ${f.message}`); i--; }
    }
  },
  'G05 Arbeitsspeicher lesbar': async () => gleich((await v.presetLesen(127)).daten.length, 48),
  'G06 Seite: verbinden, Test, Backup-Datei': async () => {
    v.schliessen();
    const f = await seite('/app/test.html'), d = f.document;
    d.getElementById('verbinden').click(); await bis(() => d.getElementById('status').dataset.art === 'verbunden', 'verbunden');
    hinweis(d.getElementById('status').textContent);
    d.getElementById('los').click(); await bis(() => d.body.dataset.fertig, 'Test fertig', 20000);
    const z = [...d.querySelectorAll('li')]; z.forEach((l) => hinweis(l.textContent));
    gleich(z.map((l) => l.className).join(), 'ok,ok,ok');
    d.getElementById('backup').click(); await bis(() => !d.body.dataset.fertig, 'Backup läuft'); await bis(() => d.body.dataset.fertig, 'Backup fertig', 20000);
    const [name, inhalt] = Object.entries(await (await fetch('/abgelegt')).json()).find(([n]) => n.startsWith('backups/'));
    hinweis(d.querySelector('li').textContent); gleich(d.querySelector('li').textContent.includes(name), true);
    gleich([...inhalt].map((c) => c.charCodeAt(0)).join() === bytes(bank.roh), true);
    f.frameElement.remove();
  },
  'G07 Dreimal verbinden, trennen, neu verbinden': async () => {
    for (let i = 0; i < 3; i++) {
      const g = new Geraet({ darfNachfragen: async () => true, merker: null }); g.starten();
      await bis(() => g.zustand.art === 'verbunden', 'verbunden'); gleich((await g.presetLesen(i)).daten.length, 48); g.beenden();
    }
  },
  'G08 Backup bytegleich mit dem letzten Vergleichsbackup': async () => {
    const g = new Geraet({ darfNachfragen: async () => true, merker: null, puls: 500 }); g.starten();
    await bis(() => g.zustand.art === 'verbunden', 'verbunden');
    const d = await eigeneDatei('/backups/vor-geraetetest-20261225-085335.syx');
    gleich(bytes((await g.sichern()).bytes) === bytes(d), true); gleich(g.zustand.art, 'verbunden'); g.beenden();
  },
  'G09 Zwölf Presets über die Oberfläche wechseln, danach zurück': async () => {
    const e = await editorSeite(1440, 1036, 'x'); e.$('#verbinden').click(); await e.bereit(); const ed = e.v.editor, start = ed.platz;
    vergleiche(e, bank.presets[start ?? 0].length && (await e.v.geraet.presetLesen(127)).daten, 'Start');
    if (start === null) { hinweis('Übersprungen: Gerät hat ungespeicherte Änderungen'); e.weg(); return; }
    hinweis(`Aktiv: ${e.$('#name').value} auf Platz ${start}`);
    try {
      const zeiten = [];
      for (const i of [124, 100, 15, 100, 0, 60, 14, 95, 110, 18, 109, 117]) {
        const t = performance.now(); e.preset(i).click(); await bis(() => ed.platz === i && !ed.laedt, `Preset ${i}`, 8000); zeiten.push(Math.round(performance.now() - t));
        const echt = (await e.v.geraet.presetLesen(127)).daten; gleich(bytes(echt), bytes(bank.presets[i])); vergleiche(e, echt, i); gleich(ed.meldung, null);
      }
      hinweis(`Wechselzeiten in ms: ${zeiten.join(', ')}`);
    } finally { await ed.waehlen(start); }
    gleich(bytes((await e.v.geraet.presetLesen(127)).daten), bytes(bank.presets[start])); hinweis('Ursprüngliches Preset wieder aktiv'); e.weg();
  },
};
