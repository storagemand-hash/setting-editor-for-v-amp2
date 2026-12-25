// Drehregler im Gerätelook. Ziehen, Tastatur, Mausrad (nur mit Fokus), Doppelklick für genaue Eingabe.
import { t } from '../sprache/texte.js';

// Wie am V-AMP 2: neun LEDs, es leuchtet eine allein oder zwei benachbarte, zusammen 17 gleich große Stellungen
// (Handbuch, Kap. 1; Wechsel bei 8, 16, 23, 31, 38 am Gerät abgelesen).
const LEDS = 9, BOGEN = 2 * Math.PI * 33 * 270 / 360 / (LEDS - 1);
const punkte = (n) => (n ? `${Array(n).fill(`0.01 ${(BOGEN - 0.01).toFixed(3)}`).join(' ').replace(/[\d.]+$/, '400')}` : '0 400');
const ring = (klasse, farbe, breite, deckkraft = 1) => `<circle class="${klasse}" cx="42" cy="42" r="33" fill="none" stroke="${farbe}" stroke-width="${breite}" stroke-opacity="${deckkraft}" stroke-linecap="round" stroke-dasharray="0 400" transform="rotate(135 42 42)"/>`;
const BILD = `<svg viewBox="0 0 84 84" aria-hidden="true">
<circle cx="42" cy="42" r="39.5" fill="url(#gCollar)" stroke="url(#gRim)" stroke-width="2"/>
${ring('alle', '#343843', 5)}${ring('hell', '#ff2a1c', 10, 0.35)}${ring('hell', '#ff5a4a', 6.2)}
<circle cx="44" cy="47" r="30" fill="url(#gShadow)"/><circle cx="42" cy="42" r="25" fill="url(#gSkirt)"/>
<g class="dreh"><circle cx="42" cy="42" r="22" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="6" stroke-dasharray="1.8 2.06"/></g>
<circle cx="42" cy="42" r="18.5" fill="url(#gCap)" stroke="#050608"/><path d="M27.5 36A16 16 0 0 1 42 25.8" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"/>
<g class="dreh"><path d="M42 18V33" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></g></svg>`;
let ziehNr = 0;

/**
 * art: { id, name, von?, max, schritt?, lesen(werte) -> Zahl, setzen(Zahl) -> werte, text(Zahl), wenn?(werte),
 *        ohneWirkung?(werte) -> true: steht auf null, keine LED, nicht bedienbar (Preamp Bypass),
 *        dunkel?(werte) -> true, wenn keine LED leuchtet (Effekt oder Hall aus),
 *        eingabe?: { max, aus(Zahl), zu(Zahl) } }   eingabe = andere Einheit bei genauer Eingabe (ms)
 * beiAenderung(werte, gruppe, dauerhaft), beiEingabe(regler)
 */
export class Regler {
  constructor(art, beiAenderung, beiEingabe) {
    this.art = art; this.wert = 0;
    const el = this.el = document.createElement('label');
    el.className = 'regler'; el.dataset.regler = art.id;
    el.innerHTML = `${BILD}<span class="wert"></span><span class="name"></span><input type="range" min="0" max="${art.max}">`;
    [this.wertEl, this.nameEl] = el.querySelectorAll('span');
    this.eingang = el.querySelector('input');
    el.querySelector('.alle').setAttribute('stroke-dasharray', punkte(LEDS));
    const senden = (x, gruppe, dauerhaft) => {
      if (this.eingang.disabled) return;
      const n = Math.max(0, Math.min(art.max, Math.round(x)));
      if (n !== this.wert) beiAenderung(art.setzen(n), gruppe, dauerhaft);
    };
    const s = art.schritt ?? 1;
    let zug = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button || this.eingang.disabled) return;
      e.preventDefault(); this.eingang.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId);
      zug = { x: e.clientX, y: e.clientY, start: this.wert, gruppe: `zug${++ziehNr}` };
    });
    el.addEventListener('pointermove', (e) => {
      if (!zug) return;
      const weg = (zug.y - e.clientY) + (e.clientX - zug.x);
      senden(zug.start + weg * art.max / (e.shiftKey ? 1000 : 180), zug.gruppe, true);
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { zug = null; });
    el.addEventListener('click', (e) => e.preventDefault());
    el.addEventListener('dblclick', (e) => { e.preventDefault(); if (!this.eingang.disabled) beiEingabe(this); });
    // Das Rad wirkt nur auf den angeklickten Regler, damit Scrollen nichts verstellt.
    el.addEventListener('wheel', (e) => {
      if (document.activeElement !== this.eingang) return;
      e.preventDefault(); senden(this.wert - Math.sign(e.deltaY) * s * (e.shiftKey ? 1 : 2), `rad-${art.id}`);
    }, { passive: false });
    this.eingang.addEventListener('keydown', (e) => {
      if (this.eingang.disabled) return;
      const weite = { ArrowUp: s, ArrowRight: s, ArrowDown: -s, ArrowLeft: -s, PageUp: 10 * s, PageDown: -10 * s, Home: -Infinity, End: Infinity }[e.key];
      if (e.key === 'Enter') { e.preventDefault(); beiEingabe(this); return; }
      if (!weite || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault(); senden(this.wert + weite, `taste-${art.id}`);
    });
    this.eingang.addEventListener('input', () => senden(+this.eingang.value, `taste-${art.id}`)); // Screenreader
  }
  zeigen(werte, aktiv) {
    const { art, el } = this;
    el.hidden = !!art.wenn && !art.wenn(werte);
    const tot = !!art.ohneWirkung?.(werte); el.classList.toggle('tot', tot);
    const v = this.wert = tot ? 0 : art.lesen(werte), f = Math.min(1, v / art.max), text = art.text(v);
    const stellung = Math.floor(f * 127 * (2 * LEDS - 1) / 128), led = stellung >> 1, anzahl = tot || art.dunkel?.(werte) ? 0 : 1 + stellung % 2;
    this.nameEl.textContent = t(art.name); this.wertEl.textContent = text;
    Object.assign(this.eingang, { value: v, disabled: !aktiv || tot });
    this.eingang.setAttribute('aria-label', art.bereich ? `${t(art.bereich)} ${t(art.name)}` : t(art.name));
    this.eingang.setAttribute('aria-valuetext', text);
    for (const h of el.querySelectorAll('.hell')) {
      h.setAttribute('visibility', anzahl ? 'visible' : 'hidden'); // ein Strich der Länge null wäre trotzdem als Punkt zu sehen
      h.setAttribute('stroke-dasharray', punkte(anzahl)); h.setAttribute('transform', `rotate(${(135 + led * 270 / (LEDS - 1)).toFixed(2)} 42 42)`);
    }
    for (const d of el.querySelectorAll('.dreh')) d.setAttribute('transform', `rotate(${(-135 + 270 * f).toFixed(1)} 42 42)`);
  }
}
