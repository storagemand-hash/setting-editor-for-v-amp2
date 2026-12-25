// Zustand des Editors: Bank, aktuelles Preset, Rückgängig, Vergleich. Kennt keine Oberfläche.
// Änderungen gehen über den Abgleich sofort in den Arbeitsspeicher des Geräts, nie auf einen Presetplatz.
// Einen Presetplatz beschreibt nur speichern() (und platzZurueck() nach einem Fehler), mehrere Plätze nur plaetzeSchreiben().
import { presetLesen, presetSchreiben, geaendert, pruefen, nameSaeubern, vonController, delayWerte, delayMs, speedAusTempo } from '../protokoll/preset.js';
import { PRE_GRUNDWERTE, BYPASS, STANDARD_CABINET } from '../protokoll/namen.js';
import { sendbar } from '../protokoll/datei.js';
import { Tempo } from './tempo.js';
import { Abgleich } from '../geraet/abgleich.js';
import { ARBEITSSPEICHER } from '../protokoll/sysex.js';

const gleich = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const kern = (p) => JSON.stringify([p.werte, p.name]);
const SCHRITTE = 100, GRUPPENZEIT = 1000;

export class Editor extends EventTarget {
  bank = null;          // 125 x 48 Bytes
  platz = null;         // null = Gerät hat etwas geladen, das auf keinem Platz steht
  original = null;      // Preset, wie es im Gerät steht
  aktuell = null;       // Preset mit den Änderungen im Editor
  vergleich = false;
  laedt = null;         // 'bank' | 'preset' | 'sichern' | 'speichern' | null
  schreibt = null;      // { fertig, von, sichern, zurueck } solange plaetzeSchreiben läuft
  #abbruch = false; #gewechselt = null;
  meldung = null;       // { art, ...daten } für die Oberfläche
  #zurueck = []; #vor = []; #gruppe = null; #auftrag = 0; #gedreht = {}; #nachlesen = null; #gesichert = false; #alt = null;
  tunerAn = false;      // vom Editor eingeschaltet; die TUNER-Taste am V-AMP meldet das Gerät nicht
  #tempo = new Tempo();
  #ampVorBypass = null; // { amp, cabinet }, wie das Gerät: Bypass aus holt den letzten Amp zurück
  #preMerker = new Map(); // Pre-Effekt -> seine vier Werte, solange das Preset offen ist

  constructor(geraet, { log = () => {}, sichern = async () => {} } = {}) {
    super(); this.sichern = sichern;
    this.geraet = geraet; this.log = log; this.abgleich = new Abgleich(geraet, { log });
    this.abgleich.addEventListener('fehler', () => { if (this.verbunden) { this.meldung = { art: 'abgleichFehler' }; this.#neu(); } });
    geraet.addEventListener('controller', (e) => this.#amGeraetGedreht(e.cc, e.wert));
    geraet.addEventListener('zustand', () => {
      if (geraet.zustand.art === 'verbunden') this.laden(); else { this.#gesichert = false; this.tunerAn = false; this.#auftrag++; this.laedt = null; clearTimeout(this.#nachlesen); this.abgleich.anhalten(); this.#neu(); }
    });
    geraet.addEventListener('programm', (e) => this.#amGeraetGewechselt(e.platz));
  }

  get verbunden() { return this.geraet.zustand.art === 'verbunden'; }
  get anzeige() { return this.vergleich ? this.original : this.aktuell; }
  get istGeaendert() { return !!this.aktuell && kern(this.aktuell) !== kern(this.original); }
  get kannZurueck() { return this.#zurueck.length > 0; }
  get kannVor() { return this.#vor.length > 0; }
  /** Was ein Presetwechsel verwerfen würde: 'editor' | 'geraet' | null. */
  get wuerdeVerwerfen() {
    if (this.istGeaendert) return 'editor';
    return this.verbunden && this.aktuell && this.platz === null ? 'geraet' : null;
  }

  #neu() {
    if (this.verbunden && !this.laedt && !this.schreibt && this.anzeige) this.abgleich.ziel(this.anzeige);
    this.dispatchEvent(new Event('aenderung'));
  }
  #setzen(platz, daten) {
    this.platz = platz; this.original = presetLesen(daten); this.aktuell = this.original;
    this.#zurueck = []; this.#vor = []; this.#gruppe = null; this.vergleich = false; this.#preMerker = new Map(); this.#ampMerken(this.aktuell.werte);
  }
  #finden(daten) {
    if (this.platz !== null && gleich(this.bank[this.platz], daten)) return this.platz;
    const i = this.bank.findIndex((p) => gleich(p, daten));
    return i < 0 ? null : i;
  }

  /** Liest Bank und aktuelles Preset. Änderungen im Editor bleiben erhalten. */
  async laden() {
    const nr = ++this.#auftrag; this.laedt = 'bank'; this.meldung = null; this.#neu();
    try {
      await this.abgleich.anhalten();
      const { presets } = await this.geraet.bankLesen();
      if (nr !== this.#auftrag) return;
      const { daten } = await this.geraet.presetLesen(ARBEITSSPEICHER);
      if (nr !== this.#auftrag) return;
      this.bank = presets;
      const platz = this.#finden(daten), geraetWerte = presetLesen(daten);
      if (!this.istGeaendert) this.#setzen(platz, daten);
      else if (platz === null && !this.abgleich.bekannt(geraetWerte.werte)) {
        // Das Gerät hat einen eigenen ungespeicherten Klang: der gilt, die Änderungen im Editor holt Rückgängig zurück.
        this.#zurueck = [...this.#zurueck, this.aktuell]; this.#vor = []; this.aktuell = geraetWerte; this.vergleich = false;
      }
      this.abgleich.setzen(geraetWerte.werte);
      this.log('editor.geladen', { platz: this.platz, geaendert: this.istGeaendert });
    } catch (f) {
      if (nr !== this.#auftrag) return;
      this.meldung = { art: 'ladefehler', text: f.message }; this.log('editor.fehler', { bei: 'laden', text: f.message });
    }
    this.laedt = null; this.#neu();
  }

  /** Wechselt das Preset, am Gerät wenn verbunden. Vorher wuerdeVerwerfen prüfen. */
  async waehlen(platz) {
    if (!this.bank || this.schreibt) return;
    const nr = ++this.#auftrag; this.tunerAn = false;
    this.meldung = null; this.#setzen(platz, this.bank[platz]);
    if (!this.verbunden) { this.laedt = null; this.#neu(); return; }
    this.laedt = 'preset'; this.#neu();
    try {
      await this.abgleich.anhalten();
      if (nr !== this.#auftrag) return;
      const r = await this.geraet.waehlen(platz, this.bank[platz], () => nr === this.#auftrag);
      if (!r || nr !== this.#auftrag) return;
      this.bank = this.bank.with(platz, r.gespeichert);
      if (!this.istGeaendert) this.#setzen(r.bestaetigt ? platz : this.#finden(r.daten), r.daten);
      this.abgleich.setzen(presetLesen(r.daten).werte);
      if (!r.bestaetigt) this.meldung = { art: 'wechselUnklar' };
      this.log('editor.gewechselt', { platz, bestaetigt: r.bestaetigt });
    } catch (f) {
      if (nr !== this.#auftrag) return;
      this.meldung = { art: 'ladefehler', text: f.message }; this.log('editor.fehler', { bei: 'wechseln', text: f.message });
    }
    this.laedt = null; this.#neu();
  }

  async #amGeraetGewechselt(platz) {
    if (!this.bank || platz >= this.bank.length) return;
    if (this.tunerAn) { // Stimmgerät verlassen: dasselbe Preset, ungespeicherte Änderungen bleiben
      this.tunerAn = false; if (platz === this.platz && !this.laedt && !this.schreibt) { await this.#pufferHolen(this.#auftrag); this.#neu(); return; }
    }
    if (this.schreibt) { this.#gewechselt = platz; return; } // wird nach dem Schreiben nachgeholt
    const nr = ++this.#auftrag;
    this.#setzen(platz, this.bank[platz]); this.meldung = { art: 'amGeraet' }; this.laedt = 'preset'; this.#neu();
    try {
      await this.abgleich.anhalten();
      const { daten } = await this.geraet.presetLesen(platz);
      if (nr !== this.#auftrag) return;
      this.bank = this.bank.with(platz, daten);
      if (!this.istGeaendert) this.#setzen(platz, daten);
      const puffer = (await this.geraet.presetLesen(ARBEITSSPEICHER)).daten;
      if (nr !== this.#auftrag) return;
      this.abgleich.setzen(presetLesen(puffer).werte);
    } catch (f) { if (nr !== this.#auftrag) return; this.meldung = { art: 'ladefehler', text: f.message }; }
    this.laedt = null; this.#neu();
  }

  get kannSpeichern() { return this.verbunden && !!this.bank && !!this.aktuell && !this.laedt && !this.schreibt; }
  /** Inhalt eines Platzes vor einem fehlgeschlagenen Speichern: { platz, daten } oder null. */
  get alterInhalt() { return this.#alt; }

  /**
   * Schreibt das aktuelle Preset auf einen Platz, liest zurück und schaltet das Gerät dorthin. true = geprüft gespeichert.
   * Vor dem ersten Schreiben nach dem Verbinden wird die ganze Bank gesichert (this.sichern, wirft = nichts wird geschrieben).
   */
  async speichern(platz, name = this.aktuell?.name ?? '') {
    if (!this.kannSpeichern) return false;
    const vorher = this.aktuell, preset = { ...vorher, name: nameSaeubern(name) }, verstoesse = pruefen(preset);
    this.vergleich = false; this.#alt = null;
    if (verstoesse.length) { this.log('editor.speichern.ungueltig', { platz, verstoesse }); this.meldung = { art: 'speichernUngueltig' }; this.#neu(); return false; }
    const nr = ++this.#auftrag, stufe = (s) => { if (nr === this.#auftrag) { this.laedt = s; this.#neu(); } };
    this.meldung = null; let begonnen = false, alt = null, daten = null, fehler = null;
    stufe(this.#gesichert ? 'speichern' : 'sichern');
    try {
      await this.abgleich.anhalten();
      if (!this.#gesichert) { await this.sichern(); this.#gesichert = this.verbunden; stufe('speichern'); }
      alt = (await this.geraet.presetLesen(platz)).daten;
      // Während der Vorbereitung am Gerät umgeschaltet oder getrennt: noch nichts geschrieben, also aufhören.
      if (nr !== this.#auftrag) return false;
      if (!gleich(alt, this.bank[platz])) { // zugestimmt wurde nur, den angezeigten Inhalt zu überschreiben
        this.bank = this.bank.with(platz, alt); fehler = { art: 'speichernVeraltet', platz };
      } else {
        begonnen = true; daten = await this.geraet.presetSpeichern(platz, preset);
        this.bank = this.bank.with(platz, daten); this.log('editor.gespeichert', { platz, name: preset.name });
      }
    } catch (f) {
      this.log('editor.fehler', { bei: 'speichern', platz, begonnen, text: f.message });
      fehler = { art: begonnen ? 'speichernFehler' : 'speichernNichtBegonnen', platz, text: f.message };
      if (begonnen) this.#alt = { platz, daten: alt };
    }
    if (nr !== this.#auftrag) { if (fehler && begonnen) { this.meldung = fehler; this.#neu(); } return !!daten; }
    if (daten) {
      // Was während des Speicherns verändert wurde, bleibt als neue Änderung stehen.
      const jetzt = this.aktuell, weiter = jetzt === vorher ? null : { ...jetzt, name: jetzt.name === vorher.name ? preset.name : jetzt.name };
      const merker = this.#preMerker; this.#setzen(platz, daten); this.#preMerker = merker;
      if (weiter) { this.#zurueck = [this.original]; this.aktuell = weiter; }
      this.meldung = { art: 'gespeichert', platz };
      try {
        const r = await this.geraet.waehlen(platz, daten, () => nr === this.#auftrag);
        if (!r || nr !== this.#auftrag) return true;
        this.abgleich.setzen(presetLesen(r.daten).werte);
      } catch (f) { this.log('editor.fehler', { bei: 'nach dem Speichern', text: f.message }); if (nr !== this.#auftrag) return true; }
    } else {
      this.meldung = fehler; await this.#pufferHolen(nr);
      if (nr !== this.#auftrag) return false;
    }
    this.laedt = null; this.#neu(); return !!daten;
  }
  // Der Abgleich war angehalten; wieder feststellen, was im Arbeitsspeicher steht.
  async #pufferHolen(nr) {
    try {
      const { daten } = await this.geraet.presetLesen(ARBEITSSPEICHER);
      if (nr === this.#auftrag) this.abgleich.setzen(presetLesen(daten).werte);
    } catch (f) { this.log('editor.fehler', { bei: 'arbeitsspeicher', text: f.message }); }
  }
  schreibenAbbrechen() { this.#abbruch = true; }
  /**
   * Beschreibt mehrere Plätze, ganz oder gar nicht: Bei Fehler oder Abbruch kommt der alte Inhalt zurück.
   * auftraege: [{ platz, daten }]. Gleiche Inhalte werden übersprungen.
   * Liefert { ok, geschrieben, fehler: { art, platz?, text } | null, offen: [Plätze, die nicht zurückgeschrieben werden konnten] }.
   */
  async plaetzeSchreiben(auftraege) {
    const nein = (art, text = '', platz) => ({ ok: false, geschrieben: 0, fehler: { art, text, platz }, offen: [] });
    if (!this.kannSpeichern) return nein('fehler', 'Kein V-AMP 2 verbunden');
    const liste = auftraege.filter((a) => !gleich(a.daten, this.bank[a.platz])).map((a) => ({ platz: a.platz, preset: sendbar(a.daten) }));
    if (liste.some((a) => !a.preset)) return nein('speichernUngueltig');
    if (!liste.length) return { ok: true, geschrieben: 0, fehler: null, offen: [] };
    this.#abbruch = false; this.#gewechselt = null; this.meldung = null;
    const stand = (x) => { this.schreibt = { fertig: 0, von: liste.length, sichern: false, zurueck: false, ...this.schreibt, ...x }; this.#neu(); };
    stand({ sichern: !this.#gesichert });
    const alt = [], offen = []; let fehler = null;
    try {
      await this.abgleich.anhalten();
      if (!this.#gesichert) { await this.sichern(); this.#gesichert = this.verbunden; stand({ sichern: false }); }
      for (const { platz, preset } of liste) {
        if (this.#abbruch) throw Object.assign(new Error('abgebrochen'), { art: 'abbruch' });
        const jetzt = (await this.geraet.presetLesen(platz)).daten;
        if (!gleich(jetzt, this.bank[platz])) { this.bank = this.bank.with(platz, jetzt); throw Object.assign(new Error('Platz geändert'), { art: 'speichernVeraltet', platz }); }
        alt.push({ platz, daten: jetzt });
        this.bank = this.bank.with(platz, await this.geraet.presetSpeichern(platz, preset));
        stand({ fertig: alt.length });
      }
      this.log('editor.plaetze.geschrieben', { plaetze: liste.map((a) => a.platz) });
    } catch (f) {
      fehler = { art: f.art ?? 'fehler', platz: f.platz, text: f.message }; this.log('editor.plaetze.fehler', { ...fehler, geschrieben: alt.map((a) => a.platz) });
      stand({ zurueck: true });
      for (const { platz, daten } of alt.reverse()) {
        try { this.bank = this.bank.with(platz, await this.geraet.presetSpeichern(platz, sendbar(daten))); }
        catch (g) { offen.push(platz); this.log('editor.plaetze.offen', { platz, text: g.message }); }
      }
    }
    this.schreibt = null; const neu = this.#gewechselt ?? this.platz;
    if (this.verbunden) {
      const veraltet = this.platz !== null && !this.istGeaendert && kern(presetLesen(this.bank[this.platz])) !== kern(this.original);
      if (this.#gewechselt !== null || veraltet) await this.waehlen(neu);
      else { const nr = ++this.#auftrag; this.laedt = null; await this.#pufferHolen(nr); }
    }
    this.#neu();
    return { ok: !fehler, geschrieben: fehler ? 0 : liste.length, fehler, offen };
  }
  /** Schreibt nach einem Fehler den alten Inhalt des Platzes zurück. */
  async platzZurueck() {
    if (!this.#alt || !this.kannSpeichern) return false;
    const { platz, daten } = this.#alt, nr = ++this.#auftrag; let ok = false;
    this.laedt = 'speichern'; this.meldung = null; this.#neu();
    try {
      await this.abgleich.anhalten();
      this.bank = this.bank.with(platz, await this.geraet.presetSpeichern(platz, presetLesen(daten)));
      ok = true; this.#alt = null; this.log('editor.zurueckgeschrieben', { platz });
      if (nr === this.#auftrag) this.meldung = { art: 'zurueckgeschrieben', platz };
    } catch (f) { this.log('editor.fehler', { bei: 'zurückschreiben', platz, text: f.message }); if (nr === this.#auftrag) this.meldung = { art: 'speichernFehler', platz, text: f.message }; }
    await this.#pufferHolen(nr);
    if (nr === this.#auftrag) { this.laedt = null; this.#neu(); }
    return ok;
  }

  // Drehen am V-AMP: sofort anzeigen, nach kurzer Ruhe den Arbeitsspeicher lesen, denn manche Regler ändern mehrere Werte.
  #amGeraetGedreht(cc, wert) {
    this.#gedreht[cc] = wert;
    if (this.bank && this.aktuell && !this.laedt && !this.schreibt) {
      const w = vonController(cc, wert), offen = this.abgleich.offen;
      if (w && !Object.keys(w).some((k) => offen.includes(k))) {
        this.abgleich.fremd(w); this.#uebernehmen(geaendert(this.aktuell, w), 'geraet');
      }
    }
    clearTimeout(this.#nachlesen); this.#nachlesen = setTimeout(() => this.#vomGeraetLesen(), 300);
  }
  async #vomGeraetLesen() {
    const gedreht = this.#gedreht; this.log('geraet.gedreht', { controller: gedreht }); this.#gedreht = {};
    if (!this.aktuell || this.laedt || this.schreibt || !this.verbunden) return;
    if (!this.abgleich.ruht) { this.#nachlesen = setTimeout(() => this.#vomGeraetLesen(), 300); return; }
    const nr = this.#auftrag, vorher = this.aktuell;
    try {
      const { daten } = await this.geraet.presetLesen(ARBEITSSPEICHER);
      if (nr !== this.#auftrag || this.aktuell !== vorher || !this.abgleich.ruht) return;
      const { werte } = presetLesen(daten);
      if (gedreht[20] !== undefined) this.log('geraet.effekt', Object.fromEntries(['effektTyp', 'preTyp', 'pre1', 'pre2', 'pre3', 'pre4'].map((k) => [k, werte[k]])));
      this.abgleich.setzen(werte); this.#uebernehmen({ ...this.aktuell, werte }, 'geraet');
    } catch (f) { this.log('editor.fehler', { bei: 'nachlesen', text: f.message }); }
  }

  /** Was Tap-Tempo einstellt, wie Tab. 5.1 im Handbuch: 'delay', sonst 'modulation', null = kein Effekt mit Tempo aktiv. */
  get tempoZiel() {
    const w = this.anzeige?.werte; if (!w?.effekteAn) return null;
    return w.delayMix ? 'delay' : w.modMix ? 'modulation' : null;
  }
  /** Ein Schlag im Takt, zeit in ms. Rechnet Delay-Zeit oder Modulation-Speed wie der V-AMP, aber unabhängig vom Effektregler am Gerät. */
  tippen(zeit) {
    const ziel = this.tempoZiel; if (!ziel || this.laedt || this.schreibt) return;
    const ms = this.#tempo.tippen(zeit); if (!ms) return;
    const d = delayWerte(ms), speed = speedAusTempo(this.anzeige.werte.modTyp, ms), bpm = Math.round(60000 / ms);
    this.aendern(ziel === 'delay' ? d : { modSpeed: speed }, 'tap', true); this.log('editor.tap', { ms: Math.round(ms), ziel });
    this.meldung = ziel === 'delay' ? { art: 'tempo', bpm, ms: Math.round(delayMs(d)) } : { art: 'tempoMod', bpm, speed }; this.#neu();
  }
  /** Das Ausschalten lädt das Preset neu. Ein Klang ohne Platz ginge dabei verloren, dann muss es am Gerät geschehen. */
  get tunerAusMoeglich() { return this.platz !== null; }
  /**
   * Stimmgerät im V-AMP ein- oder ausschalten. Program Change 127 schaltet nur ein (Firmware 2.0.68), aus geht es durch
   * einen Presetwechsel: Der Editor wählt dasselbe Preset noch einmal und sendet Ungespeichertes danach neu.
   */
  async tuner(an) {
    if (an === this.tunerAn || !this.verbunden || (an && (this.schreibt || this.laedt))) return;
    this.log('editor.tuner', { an, moeglich: this.tunerAusMoeglich });
    if (an) { this.tunerAn = true; try { await this.geraet.tunerUmschalten(); } catch (f) { this.log('editor.fehler', { bei: 'tuner', text: f.message }); } return; }
    this.tunerAn = false; if (!this.tunerAusMoeglich) return;
    for (let i = 0; i < 100 && this.laedt; i++) await new Promise((r) => setTimeout(r, 50));
    if (!this.verbunden || this.laedt || this.schreibt || this.platz === null) return;
    const nr = ++this.#auftrag, platz = this.platz, soll = this.bank[platz]; this.laedt = 'preset'; this.#neu();
    try {
      await this.abgleich.anhalten();
      // Einen verschluckten Wechsel erkennt waehlen() nur, wenn der Klang vorher anders war. Beim Stimmen ist das nicht zu hören.
      if (gleich((await this.geraet.presetLesen(ARBEITSSPEICHER)).daten, soll)) { await this.geraet.steuern('gain', soll[0] ^ 1); await new Promise((r) => setTimeout(r, 120)); }
      const r = await this.geraet.waehlen(platz, soll, () => nr === this.#auftrag);
      if (!r || nr !== this.#auftrag) return;
      this.abgleich.setzen(presetLesen(r.daten).werte); this.log('editor.tuner.aus', { platz, bestaetigt: r.bestaetigt });
    } catch (f) { if (nr !== this.#auftrag) return; this.log('editor.fehler', { bei: 'tuner', text: f.message }); }
    this.laedt = null; this.#neu();
  }

  /** Ändert Werte. Gleiche gruppe kurz nacheinander (oder dauerhaft, z. B. ein Ziehen) = ein Rückgängig-Schritt. */
  aendern(werte, gruppe = null, dauerhaft = false) {
    if (!this.aktuell) return;
    const n = geaendert(this.vergleich ? this.original : this.aktuell, werte);
    this.#uebernehmen(n, gruppe, dauerhaft);
  }
  /**
   * Pre-Effekt wählen. Compressor und Auto Wah teilen sich vier Werte mit verschiedener Bedeutung,
   * deshalb bekommt jeder Effekt seine eigenen: zuletzt benutzte, sonst die Grundwerte des Geräts.
   */
  preWechseln(typ) {
    const w = this.anzeige?.werte; if (!w || w.preTyp === typ) return;
    if (w.preTyp) this.#preMerker.set(w.preTyp, [w.pre1, w.pre2, w.pre3, w.pre4]);
    const neu = this.#preMerker.get(typ) ?? PRE_GRUNDWERTE[typ];
    this.aendern({ preTyp: typ, ...(neu && { pre1: neu[0], pre2: neu[1], pre3: neu[2], pre4: neu[3] }) });
  }
  /** Lädt ein fremdes Preset zum Probehören in den Editor und den Arbeitsspeicher. Mehrere nacheinander = ein Rückgängig-Schritt. */
  anhoeren(preset) { if (this.aktuell) this.#uebernehmen(preset, 'anhoeren', true); }
  #ampMerken({ amp, cabinet }) { if (amp !== BYPASS) this.#ampVorBypass = { amp, cabinet }; }
  /** Der Amp, der ohne Bypass aktiv ist oder wäre. */
  get ampOhneBypass() { return this.#ampVorBypass ?? { amp: 0, cabinet: STANDARD_CABINET[0] }; }
  /** Preamp Bypass ein- oder ausschalten. Alle Klangwerte bleiben im Preset stehen. */
  bypassWechseln() {
    if (!this.anzeige) return;
    this.aendern(this.anzeige.werte.amp === BYPASS ? this.ampOhneBypass : { amp: BYPASS, cabinet: STANDARD_CABINET[BYPASS] });
  }
  umbenennen(text) { if (this.aktuell) this.#uebernehmen({ ...this.aktuell, name: nameSaeubern(text) }, 'name'); }

  #uebernehmen(neu, gruppe, dauerhaft) {
    if (kern(neu) === kern(this.aktuell)) return;
    this.#ampMerken(this.anzeige.werte); this.#ampMerken(neu.werte);
    const jetzt = Date.now(), g = this.#gruppe;
    if (!(gruppe && g?.name === gruppe && (dauerhaft || jetzt - g.zeit < GRUPPENZEIT)))
      this.#zurueck = [...this.#zurueck.slice(1 - SCHRITTE), this.aktuell];
    this.#gruppe = gruppe ? { name: gruppe, zeit: jetzt } : null;
    this.#vor = []; this.aktuell = neu; this.vergleich = false; this.meldung = null; this.#neu();
  }
  zurueck() {
    if (!this.kannZurueck) return;
    this.#vor.push(this.aktuell); this.aktuell = this.#zurueck.at(-1); this.#zurueck = this.#zurueck.slice(0, -1);
    this.#gruppe = null; this.vergleich = false; this.#neu();
  }
  vor() {
    if (!this.kannVor) return;
    this.#zurueck = [...this.#zurueck, this.aktuell]; this.aktuell = this.#vor.pop();
    this.#gruppe = null; this.vergleich = false; this.#neu();
  }
  vergleichen() { if (this.istGeaendert) { this.vergleich = !this.vergleich; this.#neu(); } }

  /** Bytes des aktuellen Presets, null wenn Werte ungültig sind. */
  bytes() { return this.aktuell && !pruefen(this.aktuell).length ? presetSchreiben(this.aktuell) : null; }
}
