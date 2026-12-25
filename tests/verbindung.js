// Verbindung und Backup mit dem simulierten V-AMP.
import * as S from '/app/protokoll/sysex.js';
import { Geraet, sicherungsName, stammName } from '/app/geraet/geraet.js';
import { SimVamp } from '/app/geraet/simulator.js';
import { gleich, wirft, bis, seite, klickDatei, warte } from './hilfe.js';

const alle = [];
const merker = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
function aufbau(sim = {}, opt = {}) {
  const s = new SimVamp(sim); alle.push(s);
  const g = new Geraet({ oeffnen: s.oeffnen, darfNachfragen: async () => true, merker: merker(), puls: 60, suche: 40, zeitlimit: 60, ...opt });
  const folge = []; g.addEventListener('zustand', () => folge.push(g.zustand.art));
  return { s, g, folge };
}
const verbunden = (g) => bis(() => g.zustand.art === 'verbunden', 'verbunden');
const suche = (g) => bis(() => g.zustand.art === 'suche', 'suche');
const eigene = (s, ...n) => gleich([...new Set(s.gesendet.map(([x]) => stammName(x)))].join(), n.join());
const USB = 'USB MIDI Interface:USB MIDI Interface MIDI 1';

export default {
  'V01 Findet den V-AMP, gesperrte Anschlüsse bleiben still': async () => {
    const { s, g } = aufbau(); g.starten(); await verbunden(g);
    gleich(g.zustand.text, `BEHRINGER V-AMP-2 2.0.68 an ${USB}`); eigene(s, USB); g.beenden();
  },
  'V02 Merkt sich den Anschluss ohne ALSA-Nummer': async () => {
    const m = merker(), weitere = ['Anderes Interface:MIDI 1 30:0'];
    const a = aufbau({ weitere }, { merker: m }); a.g.starten(); await verbunden(a.g); a.g.beenden(); eigene(a.s, 'Anderes Interface:MIDI 1', USB);
    const b = aufbau({ weitere }, { merker: m }); b.s.nummer = 31; b.g.starten(); await verbunden(b.g); b.g.beenden(); eigene(b.s, USB);
  },
  'V03 USB abziehen und mit neuer Nummer anstecken': async () => {
    for (const melden of [true, false]) {
      const { s, g, folge } = aufbau(); g.starten(); await verbunden(g);
      s.abziehen({ melden }); await suche(g); await wirft(() => g.presetLesen(1), 'Kein V-AMP');
      await warte(100); s.anstecken(28); await verbunden(g);
      gleich((await g.presetLesen(3)).platz, 3); gleich(folge.join(), 'suche,verbunden,suche,verbunden'); g.beenden();
    }
  },
  'V04 MIDI-Kabel ab oder Gerät aus': async () => {
    const { s, g } = aufbau(); g.starten(); await verbunden(g);
    s.antwortet = false; await suche(g); await warte(150); s.antwortet = true; await verbunden(g);
    gleich((await g.presetLesen(127)).platz, 127); g.beenden();
  },
  'V05 Gerät wird erst später eingeschaltet': async () => {
    const { s, g } = aufbau(); s.antwortet = false; g.starten(); await warte(200); gleich(g.zustand.art, 'suche');
    s.antwortet = true; await verbunden(g); g.beenden();
  },
  'V06 Erlaubnis abgelehnt: keine weiteren Nachfragen, Neustart möglich': async () => {
    const { s, g } = aufbau(); let n = 0, erlaubt = false;
    g.oeffnen = async () => { n++; if (!erlaubt) throw new DOMException('nein', 'SecurityError'); return s.oeffnen(); };
    g.starten(); await bis(() => g.zustand.art === 'abgelehnt', 'abgelehnt'); await warte(150); gleich(n, 1);
    erlaubt = true; g.starten(); await verbunden(g); g.beenden();
  },
  'V07 Ohne dauerhafte Erlaubnis nie erneut fragen': async () => {
    const { s, g } = aufbau({}, { darfNachfragen: async () => false }); g.starten(); await verbunden(g);
    s.antwortet = false; await suche(g); await warte(200); s.antwortet = true; await verbunden(g); gleich(s.zugriffe, 1); g.beenden();
  },
  'V08 Verlorenes Byte und Stille: Wiederholung hilft': async () => {
    const { s, g } = aufbau({}, { puls: 60000 }); g.starten(); await verbunden(g);
    s.stoerungen = ['byteVerloren', null, 'stumm', null];
    for (const p of [5, 6]) { const n = await g.presetLesen(p); gleich(n.daten.join(), s.bank[p].join()); }
    gleich(s.stoerungen.length, 0); g.beenden();
  },
  'V09 Dauerhafter Fehler endet mit Fehler': async () => {
    const { s, g } = aufbau({}, { puls: 60000 }); g.starten(); await verbunden(g);
    s.stoerungen = Array(9).fill('byteVerloren'); await wirft(() => g.presetLesen(5), 'falscher Länge'); gleich(s.stoerungen.length, 6); g.beenden();
  },
  'V10 Backup bytegleich, Dateiname': async () => {
    const { s, g } = aufbau(); g.starten(); await verbunden(g);
    const b = await g.sichern(new Date(2026, 0, 5, 9, 7, 3));
    gleich(b.bytes.join(), S.bankDatei(7, s.bank).join()); gleich(b.datei, 'vamp2-20260105-090703.syx');
    gleich(s.gesendet.filter(([, x]) => x[6] === 0x61).length, 2); g.beenden();
  },
  'V11 Backup verwirft verfälschtes Lesen': async () => {
    const { s, g } = aufbau({}, { puls: 60000 }); g.starten(); await verbunden(g);
    s.stoerungen = ['byteFalsch']; gleich((await g.sichern()).bytes.join(), S.bankDatei(7, s.bank).join());
    gleich(s.gesendet.filter(([, x]) => x[6] === 0x61).length, 3);
    s.stoerungen = ['byteFalsch', null, 'byteFalsch', null]; await wirft(() => g.sichern(), 'nicht zuverlässig'); g.beenden();
  },
  'V12 Abbruch mitten im Backup': async () => {
    const { s, g } = aufbau({ bankDauer: 200 }); g.starten(); await verbunden(g);
    const b = g.sichern(); const t = Date.now(); setTimeout(() => s.abziehen(), 100); await wirft(() => b, 'Kein V-AMP');
    gleich(Date.now() - t < 1500, true); // sofort, nicht erst nach dem Zeitlimit von 8 s
    s.anstecken(29); await verbunden(g); gleich((await g.sichern()).bytes.length, 6010); g.beenden();
  },
  'V13 Lebenszeichen stört nicht und pausiert bei Betrieb': async () => {
    const { s, g } = aufbau({ bankDauer: 250 }); g.starten(); await verbunden(g);
    await g.sichern(); gleich(g.zustand.art, 'verbunden');
    const n = s.gesendet.length, ende = Date.now() + 200; let gelesen = 0;
    while (Date.now() < ende) { await g.presetLesen(1); gelesen++; }
    gleich(s.gesendet.slice(n).filter(([, x]) => x[6] === 1).length, 0); g.beenden();
  },
  'V14 Beenden: danach Ruhe': async () => {
    const { s, g } = aufbau(); g.starten(); await verbunden(g); g.beenden(); const n = s.gesendet.length;
    await warte(200); gleich(s.gesendet.length, n); gleich(g.zustand.art, 'aus'); await wirft(() => g.presetLesen(1), 'Kein V-AMP');
    g.starten(); g.beenden(); await warte(100); gleich(g.zustand.art, 'aus');
  },
  'V15 Seite in Simulation: verbinden, Test, Backup-Datei': async () => {
    const f = await seite('/app/test.html?simulation'), d = f.document; alle.push(f.sim);
    d.getElementById('verbinden').click(); await bis(() => d.getElementById('status').dataset.art === 'verbunden', 'verbunden');
    d.getElementById('los').click(); await bis(() => d.body.dataset.fertig, 'Test fertig');
    gleich(d.querySelectorAll('li.ok').length, 3); gleich(d.querySelectorAll('li.nein').length, 0);
    const { name, bytes } = await klickDatei(f, 'backup'); gleich(/^vamp2-\d{8}-\d{6}\.syx$/.test(name), true);
    gleich(bytes.join(), S.bankDatei(7, f.sim.bank).join());
    f.sim.abziehen(); await bis(() => d.getElementById('status').dataset.art === 'suche', 'suche'); gleich(d.getElementById('backup').disabled, true);
  },
  'V17 Protokoll beschreibt Abziehen, Anstecken und Kabel ab': async () => {
    const l = []; const { s, g } = aufbau({}, { log: (art, d) => l.push([art, d]) }); g.starten(); await verbunden(g);
    s.abziehen(); await suche(g); s.anstecken(28); await verbunden(g);
    s.antwortet = false; await suche(g); s.antwortet = true; await verbunden(g);
    s.stoerungen = ['byteVerloren']; await g.presetLesen(1); await g.sichern(); g.beenden();
    gleich(l.filter(([a]) => a === 'geraet.zustand').map(([, d]) => d.zustand).join(), 'suche,verbunden,suche,verbunden,suche,verbunden,aus');
    gleich(l.filter(([a]) => a === 'geraet.getrennt').map(([, d]) => d.grund.slice(0, 14)).join('|'), 'MIDI-Interface|keine Antwort |beendet');
    for (const a of ['midi.anschluesse', 'geraet.lebenszeichen', 'geraet.backup']) gleich(l.some(([x]) => x === a), true);
  },
  'V18 Seite schreibt Protokoll und Backup in Dateien': async () => {
    const f = await seite('/app/test.html?simulation'), d = f.document; alle.push(f.sim);
    d.getElementById('verbinden').click(); await bis(() => d.getElementById('status').dataset.art === 'verbunden', 'verbunden');
    d.getElementById('los').click(); await bis(() => d.body.dataset.fertig, 'Test fertig');
    f.setTimeout("throw new Error('Testfehler')", 0); // als Text, damit der Fehler im Fenster der Seite entsteht
    const lade = async () => (await fetch('/abgelegt')).json(); let t = '';
    for (let i = 0; i < 40 && !t.includes('Testfehler'); i++) { await warte(50); t = Object.entries(await lade()).find(([n]) => n.startsWith('logs/'))?.[1] ?? ''; }
    const z = t.trim().split('\n').map((x) => JSON.parse(x));
    for (const a of ['seite.start', 'klick', 'midi.anschluesse', 'geraet.zustand', 'geraet.backup', 'test.zeile', 'fehler']) if (!z.some((x) => x.art === a)) throw new Error(`fehlt im Protokoll: ${a}`);
    gleich(z.every((x) => /^\d{4}-\d\d-\d\dT/.test(x.zeit) && x.sitzung), true);
    const { backupAblegen } = await import('/app/log.js'), b = S.bankDatei(7, f.sim.bank);
    gleich(await backupAblegen('vamp2-20260101-000000.syx', b), 'backups/vamp2-20260101-000000.syx');
    gleich([...(await lade())['backups/vamp2-20260101-000000.syx']].map((c) => c.charCodeAt(0)).join(), b.join());
    await wirft(() => backupAblegen('vamp2-20260101-000000.syx', b), 'gibt es schon');
  },
  'V19 Lange Nachrichten in Stücken (Firefox unter Windows): zusammengesetzt, bytegleich': async () => {
    for (const n of [1024, 6009, 57, 7]) {
      const { s, g } = aufbau(); s.stueck = n; g.starten(); await verbunden(g);
      const v = g.verbindung, b = await v.bankLesen(); gleich([...b.roh].join(), [...S.bankDatei(7, s.bank)].join()); gleich(v.einzeln, false);
      gleich(v.stuecke.reduce((x, y) => x + y), 6010); gleich([...(await v.presetLesen(9)).daten].join(), [...s.bank[9]].join()); g.beenden();
    }
  },
  'V20 Nur das erste Stück kommt an: Presets einzeln gelesen, Backup bytegleich': async () => {
    const { s, g } = aufbau(); s.stueck = 1024; s.stueckVerlust = true; g.starten(); await verbunden(g);
    const { bytes } = await g.sichern(); gleich([...bytes].join(), [...S.bankDatei(7, s.bank)].join()); gleich(g.verbindung.einzeln, true); g.beenden();
  },
  'V16 Nie ein schreibender Befehl, nie an gesperrte Anschlüsse': () => {
    gleich(alle.length > 15, true); gleich(alle.flatMap((s) => s.geschrieben).length, 0);
    gleich(alle.flatMap((s) => s.gesendet).filter(([n]) => /Eleven|Through/.test(n)).length, 0);
  },
};
