// Verbindung zum V-AMP 2 über Web MIDI. Immer nur eine Anfrage gleichzeitig.
import * as S from '../protokoll/sysex.js';
import { einstellungAlsController, TUNER_PROGRAMM, ABFRAGE_CC, NAME_CC } from '../protokoll/global.js';
import { alsController } from '../protokoll/preset.js';

// An diese Anschlüsse wird nie etwas gesendet.
const AUSGESCHLOSSEN = /eleven rack|through|pipedal|^webmidi/i;

export async function midiOeffnen() {
  if (!navigator.requestMIDIAccess) throw new Error('Dieser Browser unterstützt kein Web MIDI.');
  return navigator.requestMIDIAccess({ sysex: true });
}

export function anschluesse(midi) {
  const ein = [...midi.inputs.values()], aus = [...midi.outputs.values()];
  return aus.map((a) => ({
    name: a.name, aus: a, ein: ein.find((e) => e.name === a.name) ?? null,
    erlaubt: !AUSGESCHLOSSEN.test(a.name),
  }));
}

export class Verbindung {
  #reihe = Promise.resolve();
  #offen = null;
  #warten = null;
  #sammeln = null;
  /** Bekommt Program Change (0-127) vom Gerät, z. B. nach Tastendruck am V-AMP. */
  beiProgramm = null;
  /** Bekommt Controller (Nummer, Wert) vom Gerät, z. B. beim Drehen am V-AMP. */
  beiController = null;
  // Firefox unter Windows liefert lange SysEx-Nachrichten in Stücken. Hier werden sie wieder zusammengesetzt.
  #teil = null;
  #teilUhr = 0;
  /** Längen der Stücke der letzten geteilten Nachricht, für Protokoll und Tests. */
  stuecke = [];
  #teilAbgeben() {
    clearTimeout(this.#teilUhr); const t = this.#teil; this.#teil = null;
    if (t) this.#warten?.(t);   // ohne Ende: wird als Fehler erkannt
  }
  #hoeren = (e) => {
    let d = e.data;
    if (this.#teil) {
      if (d[0] >= 0xF8) return;   // Echtzeit-Nachricht zwischendurch
      if (d[0] < 0x80 || d[0] === 0xF7) { this.stuecke.push(d.length); const g = new Uint8Array(this.#teil.length + d.length); g.set(this.#teil); g.set(d, this.#teil.length); d = g; this.#teil = null; clearTimeout(this.#teilUhr); }
      else this.#teilAbgeben();
    } else if (d[0] === 0xF0 && d[d.length - 1] !== 0xF7) this.stuecke = [d.length];
    if (d[0] === 0xF0 && d[d.length - 1] !== 0xF7) { this.#teil = d; this.#teilUhr = setTimeout(() => this.#teilAbgeben(), 1000); return; }   // 1024 Bytes dauern 0,33 s
    if (d[0] === (0xC0 | this.id) && this.id < 16) return this.beiProgramm?.(d[1]);
    if (d[0] === (0xB0 | this.id) && this.id < 16) return (this.#sammeln ?? this.beiController)?.(d[1], d[2]);
    this.#warten?.(d);
  };
  #abbruch = null;
  #zu = false;
  letzteAntwort = 0;
  constructor(ein, aus) { this.ein = ein; this.aus = aus; this.id = null; this.text = ''; }

  // Genau einmal öffnen: In Firefox bleibt ein zweites open() auf einem offenen Anschluss hängen.
  #oeffnen() {
    this.#offen ??= (async () => {
      this.ein.addEventListener('midimessage', this.#hoeren);
      await this.ein.open();
      await this.aus.open();
    })();
    return this.#offen;
  }

  /** Sendet und wartet auf die passende Antwort. */
  anfrage(bytes, passt, zeitlimit) {
    const lauf = this.#reihe.then(() => this.#eine(bytes, passt, zeitlimit));
    this.#reihe = lauf.catch(() => {});
    return lauf;
  }

  #eine(bytes, passt, zeitlimit) {
    if (this.#zu) return Promise.reject(new Error('Verbindung getrennt'));
    return new Promise((ok, nein) => {
      const ende = (f, wert) => { clearTimeout(uhr); this.#warten = this.#abbruch = null; f(wert); };
      this.#abbruch = () => ende(nein, new Error('Verbindung getrennt'));
      const uhr = setTimeout(() => ende(nein, new Error('Keine Antwort vom V-AMP 2')), zeitlimit);
      this.#oeffnen().then(() => {
        if (this.#zu || !this.#abbruch) return; // inzwischen getrennt oder Zeitlimit erreicht
        this.#warten = (d) => {
          const n = S.lesen(d);
          if (!n) return;
          if (n.fehler) return ende(nein, new Error(n.fehler));
          if (passt(n)) this.letzteAntwort = Date.now(), ende(ok, { ...n, roh: d.slice() });
        };
        this.aus.send(bytes);
      }).catch((f) => ende(nein, f));
    });
  }

  /** Bricht Laufendes ab und gibt die Anschlüsse frei. */
  schliessen() {
    if (this.#zu) return;
    this.#zu = true;
    this.#abbruch?.(); clearTimeout(this.#teilUhr); this.#teil = null;
    this.ein.removeEventListener('midimessage', this.#hoeren);
    for (const a of [this.ein, this.aus]) Promise.resolve(a.close()).catch(() => {});
  }

  async erkennen(zeitlimit = 1500) {
    const n = await this.anfrage(S.erkennen(), (n) => n.art === 'erkennung' && /V-AMP-2/.test(n.text), zeitlimit);
    this.id = n.id; this.text = n.text;
    return n;
  }
  presetLesen(platz) {
    return this.anfrage(S.presetAnfordern(this.id, platz), (n) => n.art === 'preset' && n.platz === platz, 1500);
  }
  /** Schaltet das Gerät auf einen Presetplatz um. Speichert nichts. */
  programmSenden(platz) {
    if (!Number.isInteger(platz) || platz < 0 || platz >= S.PRESET_ANZAHL) throw new Error(`Ungültiger Presetplatz: ${platz}`);
    return this.#nurSenden((kanal) => [0xC0 | kanal, platz]);
  }
  /** Ändert einen Klangwert im Arbeitsspeicher. Nur Werte aus der Parametertabelle, geprüft. */
  steuern(schluessel, wert) {
    const [cc, w] = alsController(schluessel, wert);
    return this.#nurSenden((kanal) => [0xB0 | kanal, cc, w]);
  }
  /** Ändert eine geräteweite Einstellung. Nur Werte aus der Tabelle, geprüft. */
  einstellen(schluessel, wert) {
    const [cc, w] = einstellungAlsController(schluessel, wert);
    return this.#nurSenden((kanal) => [0xB0 | kanal, cc, w]);
  }
  /** Schaltet das Stimmgerät ein. Aus geht es nur durch einen Presetwechsel. */
  tunerSenden() { return this.#nurSenden((kanal) => [0xC0 | kanal, TUNER_PROGRAMM]); }
  /** Fordert alle Controller an (CC 80 = 80) und liefert { cc: wert }. Die Antwort endet mit dem Namen (16 x Stelle und Zeichen auf CC 81). */
  controllerLesen(zeitlimit = 1500) {
    if (!(this.id < 16)) return Promise.reject(new Error('MIDI-Kanal unbekannt'));
    const lauf = this.#reihe.then(async () => {
      if (this.#zu) throw new Error('Verbindung getrennt');
      await this.#oeffnen();
      return new Promise((ok, nein) => {
        const werte = {}; let namensteile = 0;
        const ende = (f, wert) => { clearTimeout(uhr); this.#sammeln = this.#abbruch = null; f(wert); };
        const uhr = setTimeout(() => ende(nein, new Error('Keine Antwort vom V-AMP 2')), zeitlimit);
        this.#abbruch = () => ende(nein, new Error('Verbindung getrennt'));
        this.#sammeln = (cc, wert) => { werte[cc] = wert; if (cc === NAME_CC && ++namensteile === 32) { this.letzteAntwort = Date.now(); ende(ok, werte); } };
        try { this.aus.send([0xB0 | this.id, ABFRAGE_CC, 80]); } catch (f) { ende(nein, f); }
      });
    });
    this.#reihe = lauf.catch(() => {});
    return lauf;
  }
  /** Schreibt ein ganzes Preset in den Arbeitsspeicher. Der Platz ist fest, Presetplätze sind hier unerreichbar. */
  pufferSchreiben(preset) {
    const n = S.presetNachricht(this.id, S.ARBEITSSPEICHER, preset);
    return this.#nurSenden(() => n);
  }
  /** Beschreibt einen Presetplatz. Nur für Geraet.presetSpeichern, das danach zurückliest. */
  presetSpeichern(platz, preset) {
    if (!Number.isInteger(platz) || platz < 0 || platz >= S.PRESET_ANZAHL) throw new Error(`Ungültiger Presetplatz: ${platz}`);
    const n = S.presetNachricht(this.id, platz, preset);
    return this.#nurSenden(() => n);
  }
  #nurSenden(bauen) {
    if (!(this.id < 16)) throw new Error('MIDI-Kanal unbekannt');
    const lauf = this.#reihe.then(async () => {
      if (this.#zu) throw new Error('Verbindung getrennt');
      await this.#oeffnen(); this.aus.send(bauen(this.id));
    });
    this.#reihe = lauf.catch(() => {});
    return lauf;
  }
  /** true: Die Bank kommt hier nicht vollständig an, deshalb werden die 125 Presets einzeln gelesen. */
  einzeln = false;
  async bankLesen() {
    if (!this.einzeln) {
      try { return await this.anfrage(S.bankAnfordern(this.id), (n) => n.art === 'bank', 8000); }
      catch (f) { if (f.message !== 'Ende fehlt') throw f; this.einzeln = true; }
    }
    const presets = [];
    for (let i = 0; i < S.PRESET_ANZAHL; i++) presets.push((await this.presetLesen(i)).daten);
    return { id: this.id, art: 'bank', presets, roh: S.bankDatei(this.id, presets) };
  }
}
