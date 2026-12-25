// Nachgebauter V-AMP 2 für Tests und zum Ausprobieren ohne Gerät (Adresse mit ?simulation).
// Verhält sich bei Anschlüssen wie Firefox: Jeder Zugriff liefert neue Objekte, ein zweites open() kehrt nie zurück.
import * as S from '../protokoll/sysex.js';
import { INDEX, PARAMETER, presetSchreiben, vonController } from '../protokoll/preset.js';
import { EINSTELLUNGEN } from '../protokoll/global.js';
import { AMPS, STANDARD_CABINET } from '../protokoll/namen.js';

export function beispielBank() {
  return Array.from({ length: S.PRESET_ANZAHL }, (_, i) => {
    const werte = Object.fromEntries(PARAMETER.map((x) => [x.schluessel, 0]));
    Object.assign(werte, { gain: (i * 7) % 128, treble: 64, mid: 70, bass: 60, volume: 100, presence: 50, reverbMix: 30,
      amp: i % 33, cabinet: STANDARD_CABINET[i % 33], reverbAn: i % 2, reverbTyp: i % 9, delayTyp: i % 3, delayHi: 20, modTyp: i % 7 });
    return presetSchreiben({ werte, name: `Demo ${S.platzName(i)}` });
  });
}

class Anschluss extends EventTarget {
  state = 'connected'; connection = 'closed';
  constructor(id, name, beiSenden) { super(); Object.assign(this, { id, name, beiSenden }); }
  open() {
    if (this.connection === 'open') return new Promise(() => {});
    this.connection = 'open'; return Promise.resolve(this);
  }
  close() { this.connection = 'closed'; return Promise.resolve(this); }
  send(b) {
    if (this.state === 'disconnected') throw new DOMException('Anschluss getrennt', 'InvalidStateError');
    this.beiSenden(this, Uint8Array.from(b));
  }
}

export class SimVamp {
  usb = true; antwortet = true; nummer = 24; zugriffe = 0;
  gesendet = [];      // [Anschlussname, Bytes]
  ccTakt = 25; ccVerloren = 0; ccGesperrt = null; pufferzeit = 60; #schlange = []; #ccLaeuft = false;
  speicherzeit = 80; schreibStoerungen = []; // je Schreiben auf einen Platz: 'verloren' | 'byteFalsch' | null
  global = { 82: 0, 83: 40, 84: 0, 85: 64, 86: 64, 87: 64 }; tunerAn = false; abfrageStoerungen = []; // je CC 80: 'stumm' | 'luecke' | null
  programmVerschluckt = 0; ladezeit = 20;
  stoerungen = [];    // je Antwort ein Eintrag: 'stumm' | 'byteVerloren' | 'byteFalsch' | null
  stueck = 0; stueckVerlust = false; // lange Nachrichten in Stücken dieser Länge, bei Verlust kommt nur das erste an
  #eingaenge = new Set(); #ausgaenge = new Set(); #zugaenge = new Set();

  constructor({ bank = beispielBank(), weitere = ['Midi Through:Midi Through Port-0 14:0', 'Eleven Rack:Eleven Rack Rig 20:0'], bankDauer = 50 } = {}) {
    Object.assign(this, { bank, weitere, bankDauer, puffer: bank[0].slice() });
  }
  get name() { return `USB MIDI Interface:USB MIDI Interface MIDI 1 ${this.nummer}:0`; }

  /** Ersatz für navigator.requestMIDIAccess. */
  oeffnen = async () => {
    this.zugriffe++;
    const namen = [...this.weitere, ...(this.usb ? [this.name] : [])];
    const bau = (menge, art) => new Map(namen.map((n) => {
      const a = new Anschluss(`${art}-${n}`, n, (_, b) => this.#empfangen(n, b)); menge.add(a); return [a.id, a];
    }));
    const m = { inputs: bau(this.#eingaenge, 'ein'), outputs: bau(this.#ausgaenge, 'aus'), onstatechange: null };
    this.#zugaenge.add(m);
    return m;
  };

  abziehen({ melden = true } = {}) {
    const n = this.name; this.usb = false;
    for (const a of [...this.#eingaenge, ...this.#ausgaenge]) if (a.name === n) {
      a.state = 'disconnected'; a.connection = 'closed';
      if (melden) for (const m of this.#zugaenge) if (m.inputs.get(a.id) === a || m.outputs.get(a.id) === a) m.onstatechange?.({ port: a });
    }
  }
  anstecken(nummer = this.nummer) { this.nummer = nummer; this.usb = true; }

  #empfangen(name, b) {
    this.gesendet.push([name, b]);
    if (name !== this.name || !this.antwortet || !this.usb) return;
    if (b[0] === 0xC7 && b.length === 2 && b[1] === 127) { this.tunerAn = true; return; } // schaltet nur ein, wie am Gerät
    if (b[0] === 0xC7 && b.length === 2 && b[1] < S.PRESET_ANZAHL) {

      if (this.programmVerschluckt > 0) { this.programmVerschluckt--; return; }
      this.tunerAn = false;
      setTimeout(() => { this.puffer = this.bank[b[1]].slice(); }, this.ladezeit);
      return;
    }
    if (b[0] === 0xB7 && b.length === 3) {
      if (b[1] === 80 && b[2] === 80) { setTimeout(() => this.#allesMelden(), 70); return; }
      if (this.ccVerloren > 0) { this.ccVerloren--; return; }
      this.#schlange.push([b[1], b[2]]); this.#abarbeiten(); return;
    }
    const fuerMich = S.KOPF.every((k, i) => b[i] === k) && b[5] === S.MODELL && (b[4] === 7 || b[4] === S.ALLE_GERAETE);
    if (!fuerMich) return;
    if (b[6] === 0x20 && b[7] === S.ARBEITSSPEICHER && b.length === 58) { setTimeout(() => { this.puffer = b.slice(9, 57); }, this.pufferzeit); return; }
    if (b[6] === 0x20 && b[7] < S.PRESET_ANZAHL && b.length === 58) {
      const st = this.schreibStoerungen.shift(), daten = b.slice(9, 57); if (st === 'verloren') return;
      if (st === 'byteFalsch') daten[5] ^= 1;
      setTimeout(() => { this.bank = this.bank.with(b[7], daten); }, this.speicherzeit); return;
    }
    const kopf = [...S.KOPF, 7, S.MODELL];
    let r = null, dauer = 5;
    if (b[6] === 0x01) r = [...kopf, 0x02, ...[...'BEHRINGER V-AMP-2 2.0.68'].map((c) => c.charCodeAt(0)), 0xF7];
    if (b[6] === 0x60) {
      const p = b[7] === S.ARBEITSSPEICHER ? this.puffer : this.bank[b[7]];
      if (p) r = [...kopf, 0x20, b[7], 48, ...p, 0xF7];
    }
    if (b[6] === 0x61) { r = [...S.bankDatei(7, this.bank)]; dauer = this.bankDauer; }
    if (!r) return;
    const st = this.stoerungen.shift();
    if (st === 'stumm') return;
    if (st === 'byteVerloren') r.splice(20, 1);
    if (st === 'byteFalsch') r[9 + INDEX.gain] ^= 1;
    setTimeout(() => {
      if (!this.usb || !this.antwortet) return;
      for (let i = 0, n = this.stueck || r.length; i < r.length && !(i && this.stueckVerlust); i += n) this.#melden(r.slice(i, i + n));
    }, dauer);
  }
  // Wie das echte Gerät: ein Controller je Takt, auch über einen Presetwechsel hinweg.
  async #abarbeiten() {
    if (this.#ccLaeuft) return;
    this.#ccLaeuft = true;
    while (this.#schlange.length) { await new Promise((r) => setTimeout(r, this.ccTakt)); this.#anwenden(...this.#schlange.shift()); }
    this.#ccLaeuft = false;
  }
  #anwenden(cc, wert) {
    if (cc === this.ccGesperrt) return;
    if (cc in this.global) { this.global[cc] = wert; return; }
    const w = vonController(cc, wert); if (!w) return;
    this.puffer = this.puffer.slice(); for (const [k, x] of Object.entries(w)) this.puffer[INDEX[k]] = x;
  }
  // Antwort auf CC 80 in der am Gerät gemessenen Reihenfolge: Klangwerte (ohne CC 19 und 20), Geräteeinstellungen, Name.
  #allesMelden() {
    const st = this.abfrageStoerungen.shift(); if (st === 'stumm' || !this.usb || !this.antwortet) return;
    const klang = PARAMETER.map((x) => [x.cc, x.schalter ? this.puffer[INDEX[x.schluessel]] * 127 : this.puffer[INDEX[x.schluessel]]]).sort((a, b) => a[0] - b[0]);
    const name = [...this.puffer.slice(32)].flatMap((z, i) => [[81, i], [81, z]]);
    for (const [cc, w] of [[1, 0], [7, 127], ...klang, ...Object.entries(this.global).map(([c, x]) => [+c, x]), ...name]) if (!(st === 'luecke' && cc === 84)) this.#melden([0xB7, cc, w]);
  }
  get schlange() { return this.#schlange.length; }
  #melden(d) {
    for (const a of this.#eingaenge) if (a.name === this.name && a.connection === 'open')
      a.dispatchEvent(Object.assign(new Event('midimessage'), { data: Uint8Array.from(d) }));
  }
  /** Drehen am Gerät. CC 20 (Effekttyp) setzt wie am echten Gerät weitere Werte. */
  drehenAmGeraet(cc, wert) {
    if (cc === 20) { this.puffer = this.puffer.slice(); this.puffer[INDEX.effektTyp] = wert; this.puffer[INDEX.modMix] = 84; this.puffer[INDEX.effekteAn] = 1; } else this.#anwenden(cc, wert);
    this.#melden([0xB7, cc, wert]);
  }
  /** Tastendruck am Gerät: Preset wechseln und Program Change melden. */
  tasteAmGeraet(platz) {
    this.puffer = this.bank[platz].slice();
    this.#melden([0xC7, platz]);
  }
  /** Alles außer Lesen, Presetwechsel, Klangwerten und Arbeitsspeicher. Also Schreiben auf Presetplätze: nur beim Speichern erlaubt. */
  get geschrieben() { return this.gesendet.filter(([, b]) => !(b[0] === 0xC7 && b.length === 2) && !(b[0] === 0xB7 && (vonController(b[1], b[2]) || b[1] === 80 || Object.values(EINSTELLUNGEN).some((e) => e.cc === b[1]))) && !(b[6] === 0x20 && b[7] === S.ARBEITSSPEICHER) && (b[0] !== 0xF0 || ![0x01, 0x60, 0x61].includes(b[6]))); }
}
