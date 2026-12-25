// Tempo aus Tippen: Mittel der letzten Abstände. Reine Rechnung, ohne Uhr.
const PAUSE = 2000, PRELLEN = 100, ABWEICHUNG = 0.35, HOECHSTENS = 5;
export class Tempo {
  #zeiten = [];
  /** Zeitpunkt in ms. Liefert den Abstand in ms oder null, solange es nur ein Schlag ist. */
  tippen(zeit) {
    const z = this.#zeiten, abstand = zeit - z.at(-1);
    if (abstand < PRELLEN) return null;
    if (abstand > PAUSE) z.length = 0;
    // Deutlich anderes Tempo: mit den letzten beiden Schlägen neu anfangen
    if (z.length > 1 && Math.abs(abstand / ((z.at(-1) - z[0]) / (z.length - 1)) - 1) > ABWEICHUNG) z.splice(0, z.length - 1);
    z.push(zeit); if (z.length > HOECHSTENS) z.shift();
    return z.length > 1 ? (z.at(-1) - z[0]) / (z.length - 1) : null;
  }
  vergessen() { this.#zeiten = []; }
}
