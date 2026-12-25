// Tap-Tempo-Taste, Fenster für Stimmgerät und Ausgang.
import { t } from '../sprache/texte.js';
import { AUSGAENGE } from '../protokoll/global.js';
import { Regler } from './regler.js';

export function geraetefenster({ editor, einstellungen, el, taste, fenster, zu, log }) {
  const $ = (id) => document.getElementById(id);
  let neuZeichnen = null; // zeichnet das offene Fenster
  einstellungen.addEventListener('aenderung', () => neuZeichnen?.());
  editor.addEventListener('aenderung', () => neuZeichnen?.());
  const einfach = (key, name, mehr = {}) => ({ id: key, name, max: 127, lesen: (w) => w[key], setzen: (x) => ({ [key]: x }), text: String, ...mehr });
  const LEER = { tunerLaut: 0, stimmton: 40, ausgang: 0, eqTreble: 0, eqMid: 0, eqBass: 0 };
  const reglerFeld = (arten) => { const r = arten.map((a) => new Regler(a, (w) => einstellungen.setzen(w), () => {})); return [r, el('div', { className: 'regler-feld gross mitte' }, ...r.map((x) => x.el))]; };
  const meldung = () => { const p = el('p', { className: 'gMeldung' }); p.setAttribute('role', 'status'); return p; };
  const meldungZeigen = (p, sonst = '') => { const f = einstellungen.fehler; p.textContent = f ? t(f === 'lesen' ? 'eLesefehler' : 'eSchreibfehler') : einstellungen.werte ? sonst : t('eLaden'); p.classList.toggle('warnung', !!f); };
  const dialog = $('dialog');
  function oeffnen(titel, klasse, zeichnen, beimSchliessen, ...inhalt) {
    fenster(titel, klasse, ...inhalt); neuZeichnen = zeichnen; einstellungen.laden(); zeichnen();
    dialog.addEventListener('close', () => { neuZeichnen = null; beimSchliessen?.(); }, { once: true });
  }

  // ---- Tap-Tempo ---- Der Zeiger zählt beim Drücken, nicht beim Loslassen; Tastatur und Vorlesehilfen lösen nur 'click' aus.
  $('tap').addEventListener('pointerdown', (e) => { if (!e.button) editor.tippen(e.timeStamp); });
  $('tap').addEventListener('click', (e) => { if (!e.detail) editor.tippen(e.timeStamp); });

  // ---- Stimmgerät ----
  $('tuner').onclick = () => {
    log('klick', { knopf: 'tuner' });
    const [regler, feld] = reglerFeld([einfach('tunerLaut', 'tunerLaut'), einfach('stimmton', 'stimmton', { max: 30, lesen: (w) => w.stimmton - 25, setzen: (x) => ({ stimmton: x + 25 }), text: (x) => `${425 + x} Hz` })]);
    const p = meldung();
    const zeichnen = () => { for (const r of regler) r.zeigen(einstellungen.werte ?? LEER, !!einstellungen.werte); meldungZeigen(p, einstellungen.werte?.tunerLaut === 0 ? t('tunerStumm') : ''); if (!editor.verbunden) zu(); };
    editor.tuner(true); const selbst = editor.tunerAusMoeglich;
    oeffnen(t('tunerTitel'), 'klein', zeichnen, () => editor.tuner(false), el('p', { textContent: t('tunerHilfe') + (selbst ? '' : ` ${t('tunerVonHand')}`) }), feld, p, el('div', { className: 'reihe' }, taste(t(selbst ? 'tunerAus' : 'vSchliessen'), zu, 'taste silber')));
  };

  // ---- Ausgang ----
  $('ausgang').onclick = () => {
    log('klick', { knopf: 'ausgang' });
    const knoepfe = AUSGAENGE.map((a, i) => { const b = el('button', { type: 'button', className: 'taste modus', onclick: () => einstellungen.setzen({ ausgang: i }) }, el('b', { textContent: t(a) }), el('span', { textContent: t(`${a}Text`) })); b.dataset.modus = a; return b; });
    const [regler, feld] = reglerFeld([['eqBass', 'bass'], ['eqMid', 'mid'], ['eqTreble', 'treble']].map(([k, n]) => einfach(k, n)));
    const p = meldung(), zurueck = taste(t('wieVorher'), () => einstellungen.wieVorher());
    const zeichnen = () => {
      const w = einstellungen.werte, live = w?.ausgang >= 2;
      knoepfe.forEach((b, i) => { b.disabled = !w; b.setAttribute('aria-pressed', w?.ausgang === i); });
      for (const r of regler) r.zeigen(w ?? LEER, live); feld.classList.toggle('blass', !live);
      zurueck.disabled = !w || Object.keys(w).every((k) => w[k] === einstellungen.vorher[k]);
      meldungZeigen(p, t(live ? 'eqAn' : 'eqAus')); if (!editor.verbunden) zu();
    };
    oeffnen(t('ausgangTitel'), 'ausgang', zeichnen, null, el('p', { textContent: t('ausgangHilfe') }), el('div', { className: 'modi' }, ...knoepfe), el('h3', { textContent: t('eqTitel') }), feld, p,
      el('div', { className: 'reihe' }, taste(t('vSchliessen'), zu, 'taste silber'), zurueck));
  };

  return { zeichnen() {
    const an = editor.verbunden && !!editor.aktuell && !editor.laedt && !editor.schreibt;
    $('tuner').disabled = $('ausgang').disabled = !an;
    $('tap').disabled = !an || !editor.tempoZiel; $('tap').title = t(!an || editor.tempoZiel ? 'tapHilfe' : 'tapOhne');
  } };
}
