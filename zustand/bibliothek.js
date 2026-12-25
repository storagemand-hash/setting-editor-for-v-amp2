// Presetbibliothek im Browser. Jeder Eintrag: { id, daten (48 Bytes), tags, quelle }.
const MERKER = 'vamp2.bibliothek';
export class Bibliothek {
  constructor(speicher = globalThis.localStorage) { this.speicher = speicher; this.laden(); }
  laden() {
    const roh = JSON.parse(this.speicher.getItem(MERKER) ?? '[]');
    this.liste = roh.map((e) => ({ ...e, daten: Uint8Array.from(e.daten) }));
  }
  // Erst schreiben, dann übernehmen: Ist der Speicher voll, bleibt alles beim Alten (wirft).
  #sichern(liste) { this.speicher.setItem(MERKER, JSON.stringify(liste.map((e) => ({ ...e, daten: [...e.daten] })))); this.liste = liste; }
  /** Nimmt Presets auf, bytegleiche nur einmal. Liefert die Zahl der neuen. */
  aufnehmen(presets, quelle = '') {
    const da = new Set(this.liste.map((e) => e.daten.join())), neu = [];
    let id = Math.max(0, ...this.liste.map((e) => e.id));
    for (const daten of presets) if (!da.has(daten.join())) { da.add(daten.join()); neu.push({ id: ++id, daten: Uint8Array.from(daten), tags: '', quelle }); }
    if (neu.length) this.#sichern([...this.liste, ...neu]);
    return neu.length;
  }
  schlagworte(id, tags) { this.#sichern(this.liste.map((e) => (e.id === id ? { ...e, tags: tags.trim().replace(/\s+/g, ' ') } : e))); }
  loeschen(id) { this.#sichern(this.liste.filter((e) => e.id !== id)); }
}
