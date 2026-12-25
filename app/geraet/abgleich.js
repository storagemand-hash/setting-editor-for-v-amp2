// Hält den Arbeitsspeicher des V-AMP auf dem Stand des Editors. Schreibt nie auf einen Presetplatz.
//
// Das Gerät reiht Controller in eine Warteschlange und verarbeitet nur etwa einen je 25-35 ms (gemessen am 24.12.2026).
// Schneller gesendete Werte laufen hinterher und landen sogar im nächsten Preset. Deshalb: fester Takt, je Regler nur
// der neueste Wert, danach zurücklesen und Fehlendes erneut senden.
import { PARAMETER, presetLesen, pruefen } from '../protokoll/preset.js';

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const PUFFER_AB = 7;   // ab so vielen geänderten Werten ist ein ganzer Arbeitsspeicher schneller als einzelne Controller
const VERSUCHE = 3;

/** Ereignis 'fehler', wenn das Gerät einen Wert trotz Wiederholung nicht übernimmt. */
export class Abgleich extends EventTarget {
  #stand = null;      // Werte, die das Gerät hat (oder nach dem Senden haben muss)
  #ziel = null; #geprueft = true; #versuche = 0; #aufgegeben = null;
  #nr = 0; #lauf = Promise.resolve(); #laeuft = false; #zuletzt = {}; #zaehler = 0;
  #gesehen = new Map(); // je Regler alle Werte seit dem Laden, auch Zwischenwerte

  constructor(geraet, { takt = 40, ruhe = 250, log = () => {} } = {}) { super(); Object.assign(this, { geraet, takt, ruhe, log }); }

  /** Das Gerät hat gerade diese Werte. Beendet alles Laufende. */
  setzen(werte) { this.#nr++; this.#gesehen.clear(); this.#merken(werte); this.#stand = { ...werte }; this.#ziel = null; this.#geprueft = true; this.#aufgegeben = null; }
  /** Werte, die das Gerät von sich aus geändert hat. */
  fremd(werte) { if (this.#stand) { Object.assign(this.#stand, werte); this.#merken(werte); } }
  #merken(werte) { for (const [k, w] of Object.entries(werte)) this.#gesehen.set(k, (this.#gesehen.get(k) ?? new Set()).add(w)); }
  /** Kann dieser Gerätestand aus dem entstanden sein, was hier gesendet wurde? Sonst wurde am Gerät etwas eingestellt. */
  bekannt(werte) { return Object.entries(werte).every(([k, w]) => this.#gesehen.get(k)?.has(w)); }
  /** Bricht ab und wartet, bis im Gerät nichts mehr in der Schlange steht. Vor jedem Presetwechsel. */
  async anhalten() {
    const war = this.#laeuft; this.#nr++; this.#stand = this.#ziel = null; this.#geprueft = true;
    await this.#lauf; if (war) await warte(this.takt * 2);
  }
  get offen() {
    if (!this.#stand || !this.#ziel) return [];
    return PARAMETER.map((x) => x.schluessel).filter((k) => this.#stand[k] !== this.#ziel.werte[k]);
  }
  get ruht() { return !this.#laeuft; }

  /** Neues Ziel. Mehrfache Aufrufe mit demselben Preset sind harmlos. */
  ziel(preset) {
    if (!this.#stand || preset === this.#aufgegeben) return;
    if (preset !== this.#ziel) this.#versuche = 0;
    this.#ziel = preset; this.#aufgegeben = null;
    if (this.offen.length) this.#geprueft = false;
    if (!this.#geprueft && !this.#laeuft) { this.#laeuft = true; this.#lauf = this.#schleife(this.#nr); }
  }

  async #schleife(nr) {
    const aktiv = () => nr === this.#nr;
    try {
      while (aktiv() && !this.#geprueft) {
        const offen = this.offen;
        if (offen.length >= PUFFER_AB && !pruefen(this.#ziel).length) {
          const ziel = this.#ziel; this.#merken(ziel.werte);
          const daten = await this.geraet.pufferSchreiben(ziel);
          if (aktiv()) this.#stand = presetLesen(daten).werte;
          if (aktiv() && ziel === this.#ziel && this.offen.length >= PUFFER_AB && ++this.#versuche > VERSUCHE) return this.#aufgeben();
        } else if (offen.length) {
          const k = offen.reduce((a, b) => ((this.#zuletzt[b] ?? 0) < (this.#zuletzt[a] ?? 0) ? b : a)), wert = this.#ziel.werte[k];
          this.#merken({ [k]: wert }); await this.geraet.steuern(k, wert);
          if (aktiv()) this.#stand[k] = wert;
          this.#zuletzt[k] = ++this.#zaehler; await warte(this.takt);
        } else {
          for (let t = 0; t < this.ruhe && aktiv() && !this.offen.length; t += this.takt) await warte(this.takt);
          if (!aktiv() || this.offen.length) continue;
          const { daten } = await this.geraet.presetLesen(0x7F);
          if (!aktiv()) return;
          if (this.offen.length) continue; // inzwischen weitergedreht
          this.#stand = presetLesen(daten).werte;
          if (!this.offen.length) { this.#geprueft = true; break; }
          this.log('abgleich.wiederholt', { werte: this.offen, versuch: this.#versuche + 1 });
          if (++this.#versuche > VERSUCHE) return this.#aufgeben();
        }
      }
    } catch (f) {
      this.log('abgleich.fehler', { text: f.message });
      if (aktiv()) { this.#stand = null; this.dispatchEvent(new Event('fehler')); }
    } finally {
      this.#laeuft = false;
      // Während des Auslaufens kam schon ein neues Ziel
      if (!aktiv() && this.#ziel && !this.#geprueft) this.ziel(this.#ziel);
    }
  }
  #aufgeben() {
    this.log('abgleich.aufgegeben', { werte: this.offen });
    this.#geprueft = true; this.#aufgegeben = this.#ziel; this.dispatchEvent(new Event('fehler'));
  }
}
