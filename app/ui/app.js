// Oberfläche: verbindet Bedienelemente mit dem Zustand. Zeichnet nach jeder Änderung einmal neu.
import { Geraet, erlaubnisDauerhaft, sicherungsName } from '../geraet/geraet.js';
import { Editor } from '../zustand/editor.js';
import { INDEX, PARAMETER, alsText, delayWerte, DELAY_MAX_SCHRITTE } from '../protokoll/preset.js';
import { STANDARD_CABINET, BYPASS } from '../protokoll/namen.js';
import { presetName, platzName } from '../protokoll/sysex.js';
import { t, tName, sprache, spracheWechseln, inAllenSprachen, fehlend } from '../sprache/texte.js';
import { HILFE, MIDI_HILFE, INFO } from '../sprache/hilfe.js';
import { sicherungAblegen, sicherungen } from '../zustand/sicherungen.js';
import { log, senden, backupAblegen, fehlerMitschreiben, lokal } from '../log.js';
import { Einstellungen } from '../zustand/einstellungen.js';
import { geraetefenster } from './geraetefenster.js';
import { verwaltung } from './verwaltung.js';
import { Regler } from './regler.js';
import { ziffern, cabinet } from './bilder.js';

fehlerMitschreiben();
const $ = (id) => document.getElementById(id), alle = (s, wo = document) => [...wo.querySelectorAll(s)];
const simulation = new URLSearchParams(location.search).has('simulation');
const optionen = { log };
let sim = null;
if (simulation) {
  sim = new (await import('../geraet/simulator.js')).SimVamp();
  Object.assign(optionen, { oeffnen: sim.oeffnen, darfNachfragen: async () => true, merker: null });
}
/** Legt die ganze Bank in backups/ ab. Wirft, wenn das nicht nachweislich geklappt hat. */
async function bankSichern() {
  const b = await geraet.sichern(); let pfad;
  for (let i = 0; ; i++) { // Dateinamen sind sekundengenau; ist einer vergeben, den nächsten nehmen
    try { pfad = await backupAblegen(i ? sicherungsName(new Date(Date.now() + i * 1000)) : b.datei, b.bytes); break; }
    catch (f) { if (i === 5 || !f.message.includes('gibt es schon')) throw f; }
  }
  if (!pfad && lokal) throw new Error(t('keinBackup'));
  pfad ??= sicherungAblegen(b.datei, b.bytes);
  log('backupFertig', { datei: pfad, vor: 'speichern' });
}
const geraet = new Geraet(optionen), editor = new Editor(geraet, { log, sichern: bankSichern });

// ---- Regler ----
const einfach = (key, name, max = 127, mehr = {}) => ({ id: key, name, max, lesen: (w) => w[key], setzen: (x) => ({ [key]: x }),
  text: (x) => tName(alsText(key, { [key]: x })), ...mehr });
const mod = { bereich: 'mod' }, dly = { bereich: 'dly' };
const FELDER = {
  amp: ['gain', 'bass', 'mid', 'treble', 'presence', 'volume'].map((k) => einfach(k, k, 127, { ohneWirkung: (w) => k !== 'volume' && w.amp === BYPASS })),
  pre: [einfach('noiseGate', 'noiseGate', 15), einfach('wah', 'wah', 127, { dunkel: (w) => !w.wah }),
    ...[['pre1', 'sense', 1], ['pre2', 'attack', 1], ['pre1', 'depth', 2], ['pre2', 'speed', 2], ['pre3', 'offset', 2], ['pre4', 'frequenz', 2]]
      .map(([k, n, typ]) => einfach(k, n, 127, { id: `${k}-${n}`, bereich: 'preEffekt', wenn: (w) => w.preTyp === typ, dunkel: (w) => n === 'sense' && !w[k] }))],
  mod: [einfach('modSpeed', 'speed', 127, mod), einfach('modDepth', 'depth', 127, { ...mod, wenn: (w) => w.modTyp !== 2 }),
    einfach('modFeedback', 'feedback', 127, { ...mod, wenn: (w) => w.modTyp === 1 || w.modTyp > 2 }), einfach('modMix', 'mix', 127, { ...mod, dunkel: (w) => !w.effekteAn || !w.modMix })],
  dly: [{ ...dly, id: 'delayZeit', name: 'zeit', max: DELAY_MAX_SCHRITTE, schritt: 8, lesen: (w) => w.delayHi * 128 + w.delayLo,
    setzen: (x) => ({ delayHi: x >> 7, delayLo: x & 127 }), text: (x) => alsText('delayHi', { delayHi: x >> 7, delayLo: x & 127 }),
    eingabe: { max: 1933, aus: (x) => Math.round(x * 0.128), zu: (ms) => { const w = delayWerte(ms); return w.delayHi * 128 + w.delayLo; } } },
  einfach('delaySpread', 'spread', 127, dly), einfach('delayFeedback', 'feedback', 127, dly), einfach('delayMix', 'mix', 127, { ...dly, dunkel: (w) => !w.effekteAn || !w.delayMix })],
  rev: [// Wie am Gerät: ganz links schaltet den Hall aus, Aufdrehen schaltet ihn ein.
    einfach('reverbMix', 'rev', 127, { setzen: (x) => ({ reverbMix: x, reverbAn: x ? 1 : 0 }), dunkel: (w) => !w.reverbAn || !w.reverbMix })],
};
const regler = alle('[data-regler-feld]').flatMap((feld) => FELDER[feld.dataset.reglerFeld].map((art) => {
  const r = new Regler(art, (w, gruppe, dauerhaft) => editor.aendern(w, gruppe, dauerhaft), genauEingeben);
  feld.append(r.el); return r;
}));

// ---- Fenster ----
const dialog = $('dialog');
const el = (tag, eigenschaften = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), eigenschaften); e.append(...kinder); return e; };
const taste = (text, onclick, klasse = 'taste') => el('button', { type: 'button', className: klasse, textContent: text, onclick });
function fenster(titel, klasse, ...inhalt) {
  const h = el('h2', { textContent: titel, id: 'dialogTitel' });
  dialog.className = klasse; dialog.setAttribute('aria-labelledby', 'dialogTitel');
  dialog.replaceChildren(h, ...inhalt); if (!dialog.open) dialog.showModal();
}
const zu = () => dialog.close();
dialog.addEventListener('click', (e) => { if (e.target === dialog) {
  const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) zu(); } });

/** Name und Platz wählen, dann speichern. danach() läuft nur nach geprüftem Speichern. */
function speichernFenster(danach = null, ziel = editor.platz) {
  if (!speichernBereit()) return;
  const name = el('input', { id: 'speicherName', className: 'feld', maxLength: 16, required: true, spellcheck: false, autocomplete: 'off', value: editor.aktuell.name.replace(/[^\x20-\x7e]/g, '?') });
  const platz = el('select', { id: 'speicherPlatz', className: 'feld', required: true }, new Option(t('platzWaehlen'), ''), ...editor.bank.map((p, i) => new Option(`${platzName(i)}  ${presetName(p)}`, i)));
  platz.value = ziel ?? '';
  const hinweis = el('p'), zeigen = () => { hinweis.textContent = platz.value === '' ? '' : t('ueberschreibt', { name: presetName(editor.bank[platz.value]), platz: platzName(+platz.value) }); };
  platz.onchange = zeigen; zeigen();
  const f = el('form', { onsubmit: async (ev) => {
    ev.preventDefault(); const p = +platz.value, n = name.value; zu(); log('klick', { knopf: 'speichern', platz: p, name: n });
    if (await editor.speichern(p, n)) danach?.(); else if (editor.alterInhalt && editor.verbunden) speicherFehler(danach);
  } }, el('div', { className: 'formular' }, el('label', { htmlFor: 'speicherName', textContent: t('nameFeld') }), name, el('label', { htmlFor: 'speicherPlatz', textContent: t('platzFeld') }), platz, hinweis),
    el('div', { className: 'reihe' }, el('button', { className: 'taste silber', textContent: t('speichernJetzt') }), taste(t('abbrechen'), zu)));
  fenster(t('speichernTitel'), 'klein', f); name.select();
}
function speicherFehler(danach) {
  const { platz } = editor.alterInhalt, p = { platz: platzName(platz) };
  fenster(t('speichernFehler', p), 'klein', el('p', { textContent: t('fehlerErklaerung', p) }), el('div', { className: 'reihe' },
    taste(t('altZurueck'), async () => { zu(); if (!await editor.platzZurueck() && editor.alterInhalt && editor.verbunden) speicherFehler(danach); }, 'taste silber'), taste(t('nochmal'), () => { zu(); speichernFenster(danach, platz); }), taste(t('abbrechen'), zu)));
}
const speichernBereit = () => editor.kannSpeichern;
$('speichern').onclick = () => speichernFenster();

function genauEingeben(r) {
  const { art } = r, e = art.eingabe ?? { max: art.max, aus: (x) => x, zu: (x) => x };
  const feld = el('input', { type: 'number', className: 'feld', min: 0, max: e.max, step: 1, value: e.aus(r.wert), required: true });
  feld.setAttribute('aria-labelledby', 'dialogTitel');
  const f = el('form', { onsubmit: (ev) => { ev.preventDefault(); editor.aendern(art.setzen(e.zu(+feld.value))); zu(); r.eingang.focus(); } }, feld,
    el('div', { className: 'reihe', style: 'margin-top:16px' }, el('button', { className: 'taste silber', textContent: t('uebernehmenWert') }), taste(t('abbrechen'), zu)));
  fenster(t('genau', { name: r.eingang.getAttribute('aria-label'), min: 0, max: e.max }), 'klein', f); feld.select();
}

const WAHL = { amp: 'amp', cabinet: 'cab', preTyp: 'preEffekt', modTyp: 'mod', delayTyp: 'dly', reverbTyp: 'rev' };
const ampWerte = (amp) => ({ amp, cabinet: STANDARD_CABINET[amp] });
for (const w of alle('[data-wahl]')) {
  const key = w.dataset.wahl, namen = PARAMETER[INDEX[key]].namen;
  w.append(el('button', { type: 'button', className: 'auswahl', onclick: () => {
    const raster = el('div', { className: 'raster' }, ...namen.slice(0, key === 'amp' ? BYPASS : undefined).map((n, i) => { // Bypass hat einen eigenen Schalter
      const b = taste(tName(n), () => { if (key === 'preTyp') editor.preWechseln(i); else editor.aendern(key === 'amp' ? ampWerte(i) : { [key]: i }); zu(); });
      b.setAttribute('aria-current', editor.anzeige.werte[key] === i); return b;
    }));
    fenster(t('waehlen', { was: t(WAHL[key]) }), '', raster, el('div', { className: 'reihe' }, taste(t('abbrechen'), zu)));
    raster.querySelector('[aria-current=true]')?.focus();
  } }));
}
const bypassAn = () => editor.anzeige?.werte.amp === BYPASS;
$('bypass').append(el('span', { className: 'led' }), el('span')); $('bypass').onclick = () => editor.bypassWechseln();
const SCHALTER = { drive: 'drive', effekteAn: 'effekte', reverbAn: 'rev' };
for (const b of alle('[data-schalter]')) {
  b.append(el('span', { className: 'led' }), el('span'));
  b.onclick = () => editor.aendern({ [b.dataset.schalter]: editor.anzeige.werte[b.dataset.schalter] ? 0 : 1 });
}
const ampSchritt = (d) => editor.aendern(bypassAn() ? editor.ampOhneBypass : ampWerte((editor.anzeige.werte.amp + d + BYPASS) % BYPASS), 'ampschritt');
$('ampVor').onclick = () => ampSchritt(-1); $('ampNach').onclick = () => ampSchritt(1);

// ---- Signalweg ----
const KETTE = {
  pre: (w) => [w.preTyp ? alsText('preTyp', w) : t('gate', { wert: w.noiseGate }), w.noiseGate > 0 || w.wah > 0 || w.preTyp > 0],
  amp: (w) => [alsText('amp', w), w.amp < 32], cab: (w) => [alsText('cabinet', w), w.cabinet > 0],
  mod: (w) => [alsText('modTyp', w), w.effekteAn && w.modMix > 0], dly: (w) => [alsText('delayTyp', w), w.effekteAn && w.delayMix > 0],
  rev: (w) => [alsText('reverbTyp', w), !!w.reverbAn],
};
const kette = Object.keys(KETTE).map((id) => {
  const text = el('span'), name = el('b'), b = el('button', { type: 'button' }, el('span', { className: 'led' }), el('span', {}, text, name));
  b.onclick = () => { $(id).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  $('kette').append(b); return { id, b, text, name };
});

// ---- Presetliste ----
const zeilen = Array.from({ length: 125 }, (_, i) => {
  const name = el('span'), b = el('button', { type: 'button', tabIndex: -1 }, el('b', { textContent: platzName(i) }), name);
  if (i && i % 5 === 0) b.dataset.gruppe = '';
  b.onclick = () => wechseln(i); return { b, name };
});
const leer = el('p');
$('presets').append(...zeilen.map((z) => z.b), leer);
$('presets').addEventListener('keydown', (e) => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
  e.preventDefault(); const da = zeilen.map((z) => z.b).filter((b) => !b.hidden); da[da.indexOf(document.activeElement) + d]?.focus();
});
function wechseln(i) {
  const los = () => { log('klick', { knopf: 'preset', platz: i }); editor.waehlen(i); };
  const grund = editor.wuerdeVerwerfen;
  if (!grund) return los();
  fenster(t('verwerfenTitel'), 'klein', el('p', { textContent: grund === 'editor' ? t('verwerfenEditor', { name: editor.aktuell.name }) : t('verwerfenGeraet') }),
    el('div', { className: 'reihe' }, taste(t('abbrechen'), zu), ...(speichernBereit() ? [taste(t('erstSpeichern'), () => { zu(); speichernFenster(() => editor.waehlen(i)); })] : []), taste(t('verwerfen'), () => { zu(); los(); }, 'taste silber')));
}
$('suche').oninput = () => zeichnen();
$('platz').onclick = () => {
  const z = zeilen[editor.platz ?? 0].b; z.scrollIntoView({ block: 'center' }); z.focus({ preventScroll: true });
};

// ---- Kopf ----
$('name').onchange = (e) => { editor.umbenennen(e.target.value); zeichnen(); };
$('name').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { e.target.value = editor.aktuell?.name ?? ''; e.target.blur(); } };
$('zurueck').onclick = () => editor.zurueck(); $('vor').onclick = () => editor.vor(); $('vergleichen').onclick = () => editor.vergleichen();
addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || dialog.open || $('verwaltung').open || e.target.matches?.('input:not([type=range])')) return;
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); speichernFenster(); }
  if (k === 'z' || k === 'y') { e.preventDefault(); k === 'y' || e.shiftKey ? editor.vor() : editor.zurueck(); }
});
function herunterladen(name, bytes) {
  const a = el('a', { href: URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const verwalten = verwaltung({ editor, el, taste, fenster, zu, log, herunterladen, sicherungen: lokal ? () => [] : sicherungen });
$('verwalten').onclick = () => verwalten.oeffnen();
const einstellungen = new Einstellungen(geraet, { log }), funktionen = geraetefenster({ editor, einstellungen, el, taste, fenster, zu, log });
let backup = null; // null | { art, ...daten }
$('backup').onclick = async () => {
  log('klick', { knopf: 'backup' }); backup = { art: 'backupLaeuft' }; zeichnen();
  try {
    const b = await geraet.sichern(); let pfad = await backupAblegen(b.datei, b.bytes);
    if (!pfad) { herunterladen(b.datei, b.bytes); pfad = b.datei; }
    backup = { art: 'backupFertig', datei: pfad };
  } catch (f) { backup = { art: 'backupFehler', text: f.message }; }
  log(backup.art, backup); zeichnen(); setTimeout(() => { backup = null; zeichnen(); }, 10000);
};
const hilfetext = (eintraege) => {
  const text = el('div', { className: 'hilfe', tabIndex: 0 }, ...eintraege.flatMap(([h, x, mehr]) => [el('h3', { textContent: h }), el('p', { textContent: x }, ...(mehr?.startsWith('https://') ? [el('br'), el('a', { href: mehr, textContent: mehr.slice(8), target: '_blank', rel: 'noopener noreferrer' })] : []))])); text.setAttribute('role', 'region'); text.setAttribute('aria-labelledby', 'dialogTitel');
  return text;
};
$('hilfe').onclick = () => {
  fenster(t('hilfe'), '', hilfetext(HILFE[sprache()]), el('div', { className: 'reihe' }, taste(t('vSchliessen'), zu, 'taste silber')));
};
$('info').onclick = () => {
  fenster(t('info'), '', hilfetext(INFO[sprache()]), el('div', { className: 'reihe' }, taste(t('vSchliessen'), zu, 'taste silber')));
};
$('sprache').onclick = () => { spracheWechseln(); zeichnen(); };

// ---- Zeichnen ----
/** Setzt einen Text, hält aber Platz für alle möglichen Texte frei, damit die Taste ihre Breite behält. */
function festerText(e, text, moegliche) {
  const stand = JSON.stringify([text, moegliche]);
  if (e.dataset.fest === stand) return; // nicht unnötig neu aufbauen, sonst kann ein laufender Klick verloren gehen
  e.dataset.fest = stand; e.classList.add('fest');
  e.replaceChildren(el('span', { textContent: text }), ...moegliche.map((m) => { const i = el('i', { ariaHidden: 'true' }); i.dataset.text = m; return i; }));
}
function statusText() {
  const e = editor;
  if (backup) return [t(backup.art, backup), backup.art === 'backupFehler'];
  if (e.laedt === 'bank' && !e.aktuell) return [t('bankLaden')];
  if (e.schreibt) return [t('schreibtPlaetze')];
  if (e.laedt === 'sichern' || e.laedt === 'speichern') return [t(`${e.laedt}Laeuft`)];
  if (['tempo', 'tempoMod'].includes(e.meldung?.art)) return [t(e.meldung.art, e.meldung)];
  const gut = ['gespeichert', 'zurueckgeschrieben'].includes(e.meldung?.art), m = { ...e.meldung, platz: e.meldung?.platz === undefined ? '' : platzName(e.meldung.platz) };
  if (e.meldung && e.meldung.art !== 'amGeraet' && !(gut && e.istGeaendert)) return [t(m.art, m), !gut];
  if (!e.aktuell) return [t('keineDaten')];
  if (e.laedt) return [t(e.laedt === 'bank' ? 'bankLaden' : 'presetLaden')];
  if (e.vergleich) return [t('original')];
  if (e.istGeaendert) return [t(e.verbunden ? 'geaendert' : 'geaendertOhne')];
  if (e.platz === null) return [t('amGeraetGeaendert')];
  return [t(e.meldung?.art ?? 'unveraendert')];
}
let geplant = false;
function zeichnen() { if (!geplant) { geplant = true; queueMicrotask(() => { geplant = false; jetztZeichnen(); }); } }
let gezeigterPlatz;
function jetztZeichnen() {
  const e = editor, w = e.anzeige?.werte, bereit = !!w, z = geraet.zustand;
  document.documentElement.lang = sprache(); document.title = t('titel');
  for (const x of alle('[data-t]')) festerText(x, t(x.dataset.t), inAllenSprachen(x.dataset.t));
  for (const x of alle('[data-t-label]')) x.setAttribute('aria-label', t(x.dataset.tLabel));
  for (const x of alle('[data-t-platzhalter]')) { x.placeholder = t(x.dataset.tPlatzhalter); x.setAttribute('aria-label', x.placeholder); }
  funktionen.zeichnen();
  // Verbindung
  $('verbindung').className = z.art; const fremd = zweites && z.art === 'aus';
  $('verbindungText').textContent = (z.art === 'verbunden' ? t('verbunden', { kanal: geraet.verbindung.id + 1 }) : t({ aus: 'nichtVerbunden', suche: 'suche', abgelehnt: 'abgelehnt' }[z.art]));
  $('verbindungHilfe').textContent = fremd ? t('zweitesFenster') : z.art === 'suche' ? t(geraet.ohneAnschluss && /Linux.*Firefox/.test(navigator.userAgent) ? 'firefoxLinux' : 'sucheHilfe') : z.art === 'abgelehnt' ? t(!simulation && !navigator.requestMIDIAccess ? (location.protocol === 'file:' && /Firefox/.test(navigator.userAgent) ? 'keinMidiDatei' : 'keinMidi') : 'abgelehntHilfe') : simulation ? t('simulation') : '';
  $('verbinden').hidden = z.art === 'suche' || z.art === 'verbunden'; $('verbinden').textContent = t(fremd ? 'uebernehmen' : 'verbinden');
  $('backup').disabled = z.art !== 'verbunden' || backup?.art === 'backupLaeuft';
  // Kopf
  const platz = e.platz === null ? null : platzName(e.platz);
  $('platz').innerHTML = ziffern(platz ?? '--'); $('platz').setAttribute('aria-label', t('listeOeffnen', { platz: platz ?? t('keinPlatz') }));
  if (document.activeElement !== $('name')) $('name').value = bereit ? e.anzeige.name.replace(/[^\x20-\x7e]/g, '?') : '';
  $('name').disabled = !bereit;
  const [text, warnung] = statusText(); if ($('status').textContent !== text) $('status').textContent = text; $('status').className = warnung ? 'warnung' : '';
  $('speichern').disabled = !speichernBereit();
  $('zurueck').disabled = !e.kannZurueck; $('vor').disabled = !e.kannVor;
  $('vergleichen').disabled = !e.istGeaendert; festerText($('vergleichen').firstElementChild, t(e.vergleich ? 'zurBearbeitung' : 'vergleichen'), [...inAllenSprachen('zurBearbeitung'), ...inAllenSprachen('vergleichen')]); $('vergleichen').setAttribute('aria-pressed', e.vergleich);
  // Liste
  const q = $('suche').value.trim().toLowerCase(); let treffer = 0;
  zeilen.forEach(({ b, name }, i) => {
    const n = e.bank ? presetName(e.bank[i]) : ''; name.textContent = n; b.disabled = !e.bank;
    b.hidden = !!q && !`${platzName(i)} ${n}`.toLowerCase().includes(q); if (!b.hidden) treffer++;
    b.setAttribute('aria-current', i === e.platz); b.tabIndex = i === (e.platz ?? 0) ? 0 : -1;
  });
  if (q && treffer) (zeilen.find((x) => !x.b.hidden)).b.tabIndex = 0;
  leer.textContent = t('keinTreffer'); leer.hidden = treffer > 0;
  if (e.platz !== null && e.platz !== gezeigterPlatz) { gezeigterPlatz = e.platz; const l = $('presets'), b = zeilen[e.platz].b; if (b.offsetTop - l.offsetTop < l.scrollTop || b.offsetTop - l.offsetTop + b.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = b.offsetTop - l.offsetTop - l.clientHeight / 2; }
  // Klang
  const leereWerte = w ?? Object.fromEntries(PARAMETER.map((x) => [x.schluessel, 0]));
  for (const r of regler) r.zeigen(leereWerte, bereit);
  for (const x of alle('[data-wahl]')) { const b = x.firstChild, key = x.dataset.wahl, wert = bereit ? tName(alsText(key, w)) : '–'; b.textContent = wert; b.disabled = !bereit; b.setAttribute('aria-label', `${t(WAHL[key])}: ${wert}`); }
  const schalterZeigen = (b, key, an) => {
    b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); b.disabled = !bereit;
    festerText(b.lastElementChild, `${t(key)} ${tName(an ? 'On' : 'Off')}`, inAllenSprachen(key).flatMap((s, i) => ['On', 'Off'].map((x) => `${s} ${inAllenSprachen(x)[i]}`)));
  };
  for (const b of alle('[data-schalter]')) schalterZeigen(b, SCHALTER[b.dataset.schalter], !!w?.[b.dataset.schalter]);
  schalterZeigen($('bypass'), 'bypass', bypassAn()); $('bypass').title = t('bypassHilfe');
  $('ampVor').disabled = $('ampNach').disabled = !bereit;
  $('cabBild').innerHTML = cabinet(alsText('cabinet', leereWerte));
  for (const k of kette) {
    const [n, an] = bereit ? KETTE[k.id](w) : ['–', false];
    k.text.textContent = t(k.id); k.name.textContent = tName(n); k.b.classList.toggle('an', !!an);
    k.b.setAttribute('aria-label', `${t(k.id)}: ${tName(n)}, ${t(an ? 'aktiv' : 'inaktiv')}`);
  }
  document.body.dataset.zustand = e.schreibt ? 'schreiben' : e.laedt ?? (bereit ? 'bereit' : 'leer');
}
editor.addEventListener('aenderung', zeichnen); geraet.addEventListener('zustand', zeichnen); geraet.addEventListener('anschluesse', zeichnen);

// ---- Start: nur ein Fenster spricht mit dem Gerät ----
let zweites = false, sperreHier = false;
// Klappt die Verbindung nicht, erscheint einmal je Versuch ein Hilfefenster: sofort ohne MIDI-Zugriff oder ohne jeden Anschluss, sonst nach 8 s.
let hilfeOffen = false, hilfeUhr = 0;
function midiHilfe() {
  if (!hilfeOffen || !['suche', 'abgelehnt'].includes(geraet.zustand.art) || dialog.open || $('verwaltung').open) return;
  hilfeOffen = false; log('midi.hilfe', { zustand: geraet.zustand.art, ohneAnschluss: !!geraet.ohneAnschluss });
  const linux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
  fenster(t('midiHilfe'), 'midiHilfe', hilfetext(MIDI_HILFE[sprache()].filter((x) => x[2] !== 'linux' || linux)),
    el('div', { className: 'reihe' }, taste(t('vSchliessen'), zu), taste(t('erneut'), () => { zu(); starten(zweites); }, 'taste silber')));
}
geraet.addEventListener('zustand', () => {
  const { art } = geraet.zustand;
  if (art === 'abgelehnt') midiHilfe();
  if (art === 'verbunden') { hilfeOffen = false; clearTimeout(hilfeUhr); if (dialog.open && dialog.className === 'midiHilfe') zu(); }
});
// Kommt erst, wenn der Browser MIDI erlaubt hat. Die Zeit für die Nachfrage zählt also nicht mit.
geraet.addEventListener('anschluesse', () => { clearTimeout(hilfeUhr); hilfeUhr = setTimeout(midiHilfe, geraet.ohneAnschluss ? 0 : 8000); });
async function starten(uebernehmen = false) {
  hilfeOffen = true; clearTimeout(hilfeUhr); geraet.ohneAnschluss = undefined;
  if (simulation || !navigator.locks || sperreHier) return geraet.starten();   // eigene Sperre: neuer Versuch im selben Fenster
  navigator.locks.request('vamp2-editor', uebernehmen ? { steal: true } : { ifAvailable: true }, (sperre) => {
    zweites = !sperre; zeichnen(); if (!sperre) return; sperreHier = true; geraet.starten(); return new Promise(() => {});
  }).catch(() => { sperreHier = false; zweites = true; geraet.beenden(); zeichnen(); log('fenster.uebernommen'); });
}
$('verbinden').onclick = () => { log('klick', { knopf: 'verbinden' }); starten(zweites); };
if (new URLSearchParams(location.search).has('test')) window.vamp = { geraet, editor, einstellungen, sim, regler, fehlend, zeichnen: jetztZeichnen, senden };
// Als Webseite auch ohne Internet benutzbar. Mit start.sh ist der Server immer da, dort wäre ein Vorrat nur eine Quelle für alte Fassungen.
if (!lokal && location.protocol !== 'file:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((f) => log('fehler', { text: `Offline-Vorrat: ${f.message}` }));
jetztZeichnen(); document.body.dataset.bereit = '1';
if (simulation || await erlaubnisDauerhaft()) starten();
