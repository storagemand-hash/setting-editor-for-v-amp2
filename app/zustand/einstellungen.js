// Geräteweite Einstellungen (Tuner, Ausgang, Live-EQ): lesen, ändern, durch Zurücklesen prüfen.
import { einstellungAlsController } from '../protokoll/global.js';
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const VERSUCHE = 3;

/** Ereignis 'aenderung'. werte = null, solange nichts gelesen ist. fehler: null | 'lesen' | 'schreiben' */
export class Einstellungen extends EventTarget {
  werte = null; vorher = null; fehler = null;
  #stand = null; #laeuft = false; #nr = 0;
  constructor(geraet, { takt = 40, ruhe = 250, log = () => {} } = {}) {
    super(); Object.assign(this, { geraet, takt, ruhe, log });
    geraet.addEventListener('zustand', () => { if (geraet.zustand.art !== 'verbunden') { this.#nr++; this.werte = this.#stand = null; this.#neu(); } });
  }
  #neu() { this.dispatchEvent(new Event('aenderung')); }
  get #offen() { return Object.keys(this.werte ?? {}).filter((k) => this.werte[k] !== this.#stand[k]); }
  /** true, wenn alles im Gerät angekommen und geprüft ist. */
  get ruht() { return !this.#laeuft; }

  /** Liest neu und merkt den Stand für wieVorher(). */
  async laden() {
    if (this.#laeuft) return; // läuft noch vom letzten Mal, liest am Ende selbst zurück
    const nr = ++this.#nr; this.werte = null; this.fehler = null; this.#neu();
    try {
      const w = await this.geraet.einstellungenLesen(); if (nr !== this.#nr) return;
      this.#stand = { ...w }; this.vorher = { ...w }; this.werte = w; this.log('geraet.einstellungen', w);
    } catch (f) { if (nr !== this.#nr) return; this.fehler = 'lesen'; this.log('einstellungen.fehler', { bei: 'lesen', text: f.message }); }
    this.#neu();
  }
  setzen(w) {
    if (!this.werte) return;
    for (const [k, x] of Object.entries(w)) einstellungAlsController(k, x);
    this.werte = { ...this.werte, ...w }; this.fehler = null; this.#neu();
    if (!this.#laeuft) this.#senden(this.#nr);
  }
  wieVorher() { if (this.vorher) this.setzen(this.vorher); }

  async #senden(nr) {
    this.#laeuft = true; const aktiv = () => nr === this.#nr; let versuche = 0;
    try {
      while (aktiv()) {
        const k = this.#offen[0];
        if (k) { const w = this.werte[k]; await this.geraet.einstellen(k, w); if (!aktiv()) break; this.#stand[k] = w; await warte(this.takt); continue; }
        await warte(this.ruhe); if (!aktiv()) break; if (this.#offen.length) continue;
        const ziel = this.werte, stand = await this.geraet.einstellungenLesen(); if (!aktiv()) break;
        this.#stand = { ...stand };
        if (!this.#offen.length) { this.log('geraet.einstellungen', stand); break; }
        if (ziel !== this.werte) continue; // inzwischen weitergedreht
        this.log('einstellungen.wiederholt', { werte: this.#offen });
        if (++versuche >= VERSUCHE) { this.werte = { ...stand }; throw new Error('nicht übernommen'); }
      }
    } catch (f) { this.log('einstellungen.fehler', { bei: 'schreiben', text: f.message }); if (aktiv()) this.fehler = 'schreiben'; }
    this.#laeuft = false; this.#neu();
  }
}
