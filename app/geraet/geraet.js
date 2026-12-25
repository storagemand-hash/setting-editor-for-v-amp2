// Findet den V-AMP 2, hält die Verbindung und stellt sie nach Umstecken wieder her.
// Beschreibt Presetplätze nur in presetSpeichern, immer einzeln und mit Zurücklesen.
import * as S from '../protokoll/sysex.js';
import { presetSchreiben } from '../protokoll/preset.js';
import { einstellungenAus } from '../protokoll/global.js';
import { midiOeffnen, anschluesse, Verbindung } from './verbindung.js';

const MERKER = 'vamp2.anschluss';
/** Anschlussname ohne die ALSA-Nummer am Ende, die sich nach dem Umstecken ändert. */
export const stammName = (name) => name.replace(/ \d+:\d+$/, '');

/** true, wenn der Browser ohne neue Nachfrage Zugriff gibt. */
export async function erlaubnisDauerhaft() {
  try { return (await navigator.permissions.query({ name: 'midi', sysex: true })).state === 'granted'; } catch { return false; }
}

/**
 * Ereignis 'zustand' bei jeder Änderung. zustand.art:
 * 'aus' | 'suche' | 'verbunden' | 'abgelehnt' (Browser gibt keinen MIDI-Zugriff; starten() versucht es neu)
 */
export class Geraet extends EventTarget {
  zustand = { art: 'aus', text: '' };
  verbindung = null;
  #lauf = 0;
  #midi = null;
  #wecken = null;
  #letzteListe = '';

  constructor({ oeffnen = midiOeffnen, darfNachfragen = erlaubnisDauerhaft, merker = globalThis.localStorage,
    puls = 4000, suche = 2000, zeitlimit = 1000, wechselzeit = 800, speicherzeit = 1500, log = () => {} } = {}) {
    super();
    Object.assign(this, { oeffnen, darfNachfragen, merker, puls, suche, zeitlimit, wechselzeit, speicherzeit, log });
  }

  starten() { this.beenden(); this.#schleife(++this.#lauf); }
  beenden() {
    this.#lauf++; this.#midi = null; this.#wecken?.();
    this.#trennen('beendet'); this.#melden('aus');
  }

  #melden(art, text = '') {
    if (art === this.zustand.art && text === this.zustand.text) return;
    this.zustand = { art, text };
    this.log('geraet.zustand', { zustand: art, text });
    this.dispatchEvent(new Event('zustand'));
  }
  #trennen(grund) {
    if (!this.verbindung) return;
    this.log('geraet.getrennt', { grund });
    this.verbindung.schliessen(); this.verbindung = null;
  }
  #warte(ms) {
    return new Promise((r) => {
      const uhr = setTimeout(r, ms);
      this.#wecken = () => { clearTimeout(uhr); r(); };
    });
  }

  async #schleife(nr) {
    const aktiv = () => this.#lauf === nr;
    while (aktiv()) {
      if (!this.verbindung) {
        this.#melden('suche');
        if (!await this.#suchen(aktiv)) return;
        if (aktiv() && !this.verbindung) await this.#warte(this.suche);
      } else {
        await this.#warte(this.puls);
        if (aktiv() && this.verbindung && !await this.#lebt(this.verbindung) && aktiv()) this.#trennen('keine Antwort (Kabel ab oder Gerät aus)');
      }
    }
  }

  // MIDI-Kabel ab oder Gerät aus meldet kein Browser. Deshalb regelmäßig nachfragen, aber nicht bei laufendem Betrieb.
  async #lebt(v) {
    for (let i = 0; i < 2; i++) {
      if (Date.now() - v.letzteAntwort < this.puls) return true;
      try { await v.erkennen(this.zeitlimit); return true; } catch (f) { this.log('geraet.lebenszeichen', { versuch: i + 1, fehler: f.message }); }
    }
    return false;
  }

  /** false = nicht weitersuchen. */
  async #suchen(aktiv) {
    // Firefox aktualisiert die Anschlussliste erst bei neuem Zugriff. Das nur, wenn dabei keine Nachfrage aufgeht.
    if (!this.#midi || await this.darfNachfragen()) {
      try {
        const midi = await this.oeffnen();
        if (!aktiv()) return false;
        this.#midi = midi;
        midi.onstatechange = (e) => {
          if (e.port?.state === 'disconnected' && e.port.id === this.verbindung?.aus.id) { this.#trennen('MIDI-Interface abgezogen'); this.#wecken?.(); }
        };
      } catch (f) {
        if (!aktiv()) return false;
        this.log('midi.zugriff', { fehler: `${f.name}: ${f.message}` });
        if (!this.#midi) { this.#melden('abgelehnt', f.message); return false; }
      }
    }
    const namen = anschluesse(this.#midi).map((a) => a.name + (a.erlaubt ? '' : ' (gesperrt)') + (a.ein ? '' : ' (ohne Eingang)'));
    if (namen.join() !== this.#letzteListe) { this.#letzteListe = namen.join(); this.log('midi.anschluesse', { anschluesse: namen }); }
    // Unter Linux gibt es immer „Midi Through“. Gar kein Anschluss heißt dort: Der Browser kommt nicht an MIDI heran (Firefox als Snap).
    if (this.ohneAnschluss !== !namen.length) { this.ohneAnschluss = !namen.length; this.dispatchEvent(new Event('anschluesse')); }
    const zuletzt = this.merker?.getItem(MERKER);
    const liste = anschluesse(this.#midi).filter((a) => a.erlaubt && a.ein && a.aus.state !== 'disconnected')
      .sort((a, b) => (stammName(b.name) === zuletzt) - (stammName(a.name) === zuletzt));
    for (const a of liste) {
      const v = new Verbindung(a.ein, a.aus);
      try { await v.erkennen(this.zeitlimit); } catch (f) {
        this.log('geraet.versuch', { anschluss: a.name, fehler: f.message });
        v.schliessen(); if (!aktiv()) return false; continue;
      }
      if (!aktiv()) { v.schliessen(); return false; }
      this.verbindung = v;
      v.beiController = (cc, wert) => this.dispatchEvent(Object.assign(new Event('controller'), { cc, wert }));
      v.beiProgramm = (platz) => {
        this.log('geraet.programm', { platz });
        this.dispatchEvent(Object.assign(new Event('programm'), { platz }));
      };
      this.merker?.setItem(MERKER, stammName(a.name));
      this.#melden('verbunden', `${v.text} an ${stammName(a.name)}`);
      break;
    }
    return true;
  }

  async #lesen(f) {
    let fehler;
    for (let i = 0; i < 3; i++) {
      const v = this.verbindung;
      if (!v) throw new Error('Kein V-AMP 2 verbunden');
      try { return await f(v); } catch (e) { fehler = e; this.log('geraet.lesefehler', { versuch: i + 1, fehler: e.message }); }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw fehler;
  }
  presetLesen(platz) { return this.#lesen((v) => v.presetLesen(platz)); }
  bankLesen() { return this.#lesen((v) => v.bankLesen()); }

  /**
   * Schaltet auf einen Presetplatz um und wartet, bis er wirklich geladen ist. Liefert { daten, bestaetigt, gespeichert }.
   * Das Gerät braucht bis zu 0,5 s und verschluckt den Befehl gelegentlich (gemessen am 24.12.2026), deshalb Kontrolle und Wiederholung.
   * aktuell() === false bricht ab, weil inzwischen etwas anderes gewählt wurde (Ergebnis null).
   */
  async waehlen(platz, soll, aktuell = () => true) {
    const gleich = (a, b) => a.every((x, i) => x === b[i]);
    let daten = null, gespeichert = soll;
    for (let versuch = 1; versuch <= 4; versuch++) {
      if (!aktuell()) return null;
      const v = this.verbindung;
      if (!v) throw new Error('Kein V-AMP 2 verbunden');
      await v.programmSenden(platz);
      const ende = Date.now() + this.wechselzeit;
      while (Date.now() < ende) {
        if (!aktuell()) return null;
        await new Promise((r) => setTimeout(r, 30));
        try { daten = (await v.anfrage(S.presetAnfordern(v.id, S.ARBEITSSPEICHER), (n) => n.art === 'preset' && n.platz === S.ARBEITSSPEICHER, this.wechselzeit)).daten; }
        catch (f) { if (this.verbindung !== v) throw f; continue; }
        if (gleich(daten, gespeichert)) return { daten, bestaetigt: true, gespeichert };
      }
      this.log('geraet.wechsel.wiederholt', { platz, versuch });
      // Vielleicht wurde der Platz am Gerät neu gespeichert und die Liste ist veraltet.
      gespeichert = (await this.presetLesen(platz)).daten;
      if (daten && gleich(daten, gespeichert)) return { daten, bestaetigt: true, gespeichert };
    }
    return { daten: daten ?? (await this.presetLesen(S.ARBEITSSPEICHER)).daten, bestaetigt: false, gespeichert };
  }

  async steuern(schluessel, wert) {
    if (!this.verbindung) throw new Error('Kein V-AMP 2 verbunden');
    await this.verbindung.steuern(schluessel, wert);
  }
  #verbunden() { if (!this.verbindung) throw new Error('Kein V-AMP 2 verbunden'); return this.verbindung; }
  async einstellen(schluessel, wert) { await this.#verbunden().einstellen(schluessel, wert); }
  async tunerUmschalten() { await this.#verbunden().tunerSenden(); }
  /** Geräteweite Einstellungen: { tunerLaut, stimmton, ausgang, eqTreble, eqMid, eqBass } */
  einstellungenLesen() { return this.#lesen(async (v) => einstellungenAus(await v.controllerLesen())); }

  /** Schreibt den Arbeitsspeicher und wartet, bis das Gerät ihn übernommen hat (gemessen 0,1 bis 0,4 s). Liefert, was dort steht. */
  async pufferSchreiben(preset) {
    const v = this.verbindung, soll = presetSchreiben(preset); let daten;
    if (!v) throw new Error('Kein V-AMP 2 verbunden');
    await v.pufferSchreiben(preset);
    const ende = Date.now() + this.wechselzeit;
    do { await new Promise((r) => setTimeout(r, 30)); daten = (await this.presetLesen(S.ARBEITSSPEICHER)).daten; }
    while (Date.now() < ende && daten.some((b, i) => b !== soll[i]));
    return daten;
  }

  /** Beschreibt einen Presetplatz und liest ihn zurück, bis er Byte für Byte stimmt. Liefert die 48 Bytes, wirft nach drei Versuchen. */
  async presetSpeichern(platz, preset) {
    const soll = presetSchreiben(preset), t = performance.now();
    for (let versuch = 1; versuch <= 3; versuch++) {
      const v = this.verbindung;
      if (!v) throw new Error('Kein V-AMP 2 verbunden');
      await v.presetSpeichern(platz, preset);
      const ende = Date.now() + this.speicherzeit; let daten;
      do {
        await new Promise((r) => setTimeout(r, 30));
        daten = (await this.presetLesen(platz)).daten;
        if (daten.every((b, i) => b === soll[i])) { this.log('geraet.gespeichert', { platz, versuch, ms: Math.round(performance.now() - t) }); return daten; }
      } while (Date.now() < ende);
      this.log('geraet.speichern.abweichung', { platz, versuch, stellen: [...daten.keys()].filter((i) => daten[i] !== soll[i]) });
    }
    throw new Error('Der Platz enthält nach dem Schreiben andere Daten');
  }

  /** Liest die Bank, bis zwei Durchgänge hintereinander bytegleich sind. */
  async sichern(jetzt = new Date()) {
    let vorher = null; const t = performance.now();
    for (let i = 0; i < 4; i++) {
      const { roh, presets } = await this.bankLesen();
      if (vorher && roh.every((b, k) => b === vorher[k])) {
        this.log('geraet.backup', { durchgaenge: i + 1, ms: Math.round(performance.now() - t) });
        return { bytes: roh, presets, datei: sicherungsName(jetzt) };
      }
      vorher = roh;
    }
    throw new Error('Das Backup ist nicht zuverlässig: Jeder Durchgang ergab andere Daten');
  }
}

export function sicherungsName(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `vamp2-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.syx`;
}
