// Fenster "Presets verwalten": Quellen V-AMP 2, Bibliothek und geöffnete Dateien.
import { t, tName } from '../sprache/texte.js';
import { presetName, platzName } from '../protokoll/sysex.js';
import { presetLesen, alsText } from '../protokoll/preset.js';
import { presetsAusDatei, istBank, alsSyx, sendbar, kopieren, tauschen, verschieben } from '../protokoll/datei.js';
import { Bibliothek } from '../zustand/bibliothek.js';

export function verwaltung({ editor, el, taste, fenster, zu, log, herunterladen, sicherungen = () => [] }) {
  const d = document.getElementById('verwaltung'), bib = new Bibliothek(), dateien = []; // { name, presets }
  let quelle = 'geraet', gewaehlt = 0, status = '', warnung = false;
  const datei = el('input', { type: 'file', multiple: true, accept: '.syx,.vlb', hidden: true, id: 'dateiWahl' });
  const titel = el('h2', { id: 'verwaltungTitel' }), quellen = el('select', { className: 'feld', id: 'quelle' }), suche = el('input', { type: 'search', className: 'feld', id: 'vSuche', autocomplete: 'off' });
  const oeffnen = taste('', () => datei.click()), liste = el('div', { id: 'vListe', role: 'listbox', tabIndex: 0 }), aktionen = el('div', { className: 'reihe', id: 'vAktionen' });
  const meldung = el('p', { id: 'vStatus' }), schluss = taste('', () => d.close()); meldung.setAttribute('role', 'status'); schluss.id = 'vSchliessen';
  d.setAttribute('aria-labelledby', 'verwaltungTitel');
  d.append(el('div', { className: 'reihe', id: 'vKopf' }, titel, schluss), el('div', { className: 'reihe', id: 'vQuellen' }, quellen, suche, oeffnen), datei, liste, aktionen, meldung);
  d.addEventListener('cancel', (e) => { if (editor.schreibt) e.preventDefault(); });

  /** Einträge der Quelle: { key, daten, ort, tags } */
  function eintraege() {
    if (quelle === 'geraet') return (editor.bank ?? []).map((daten, i) => ({ key: i, daten, ort: platzName(i), tags: '' }));
    if (quelle === 'bibliothek') return bib.liste.map((e) => ({ key: e.id, daten: e.daten, ort: '', tags: e.tags, quelle: e.quelle })).sort((a, b) => presetName(a.daten).localeCompare(presetName(b.daten)) || a.key - b.key);
    return dateien[+quelle].presets.map((p, i) => ({ key: i, daten: p.daten, ort: p.platz === null ? '' : platzName(p.platz), tags: '' }));
  }
  const ampName = (daten) => tName(alsText('amp', presetLesen(daten).werte));
  const sagen = (text, schlecht = false) => { status = text; warnung = schlecht; zeichnen(); };
  const versuchen = (f) => { try { f(); } catch (e) { log('fehler', { text: e.message }); sagen(t('vSpeicherVoll'), true); } };

  async function schreiben(auftraege, fertigText, art) {
    log('klick', { knopf: art, plaetze: auftraege.length }); status = ''; warnung = false;
    const r = await editor.plaetzeSchreiben(auftraege);
    if (r.ok) return sagen(fertigText(r.geschrieben));
    const grund = r.fehler.art === 'abbruch' ? t('vAbgebrochen') : r.fehler.art === 'speichernVeraltet' ? t('speichernVeraltet', { platz: platzName(r.fehler.platz) }) : r.fehler.art === 'speichernUngueltig' ? t('speichernUngueltig') : t('speichernNichtBegonnen', { text: r.fehler.text });
    sagen(`${grund}. ${r.offen.length ? t('vNichtZurueck', { plaetze: r.offen.map(platzName).join(', ') }) : t('vWieVorher')}`, r.fehler.art !== 'abbruch' || r.offen.length > 0);
  }
  /** Fragt nach einem Zielplatz. text(platz) erklärt die Folge. */
  function platzFragen(ueberschrift, text, tun, start = editor.platz ?? 0) {
    const wahl = el('select', { id: 'vPlatz', className: 'feld' }, ...editor.bank.map((p, i) => new Option(`${platzName(i)}  ${presetName(p)}`, i))); wahl.value = start; wahl.setAttribute('aria-label', t('platzFeld'));
    const folge = el('p'), zeigen = () => { folge.textContent = text(+wahl.value); }; wahl.onchange = zeigen; zeigen();
    fenster(ueberschrift, 'klein', el('form', { onsubmit: (ev) => { ev.preventDefault(); const p = +wahl.value; zu(); tun(p); } }, el('div', { className: 'formular' }, wahl, folge),
      el('div', { className: 'reihe' }, el('button', { className: 'taste silber', textContent: t('vAusfuehren') }), taste(t('abbrechen'), zu))));
  }
  const bestaetigen = (ueberschrift, text, ja, tun) => fenster(ueberschrift, 'klein', el('p', { textContent: text }), el('div', { className: 'reihe' }, taste(t('abbrechen'), zu), taste(ja, () => { zu(); tun(); }, 'taste silber')));
  const dateiname = (n) => `${n.replace(/[^\w .-]/g, '_').trim() || 'Preset'}.syx`;
  const ueberschreibt = (p) => t('ueberschreibt', { name: presetName(editor.bank[p]), platz: platzName(p) });

  function anhoeren(e) {
    const p = sendbar(e.daten); if (!p) return sagen(t('vUngueltig'), true);
    editor.anhoeren(p); sagen(t('vHoerst', { name: p.name }));
  }
  function bankZurueck(f) {
    const gut = f.presets.filter((p) => sendbar(p.daten)), anders = gut.filter((p) => p.daten.join() !== editor.bank[p.platz].join()), aus = f.presets.length - gut.length;
    if (!anders.length) return sagen(t('vBankGleich'));
    bestaetigen(t('vBankTitel'), t('vBankText', { n: anders.length, datei: f.name }) + (aus ? ` ${t('vBankAusgelassen', { n: aus })}` : ''), t('vBankJa'), () => schreiben(anders, (n) => t('vBankFertig', { n }), 'bankZurueck'));
  }
  /** Tasten je Quelle: [Text, Funktion(Eintrag), Bedingung] */
  function tasten(e) {
    const schreib = editor.kannSpeichern, name = e ? presetName(e.daten) : '';
    const hoeren = [t('vAnhoeren'), () => anhoeren(e), !!e && !!editor.aktuell && !editor.laedt && !editor.schreibt];
    const export1 = [t('vExport'), () => herunterladen(dateiname(name), alsSyx([e.daten])), !!e];
    const inBib = (presets, q) => versuchen(() => { const n = bib.aufnehmen(presets, q); sagen(n ? t('vAufgenommen', { n }) : t('vSchonDa')); });
    const aufPlatz = [t('vAufPlatz'), () => platzFragen(t('vAufPlatzTitel', { name }), ueberschreibt, (p) => schreiben([{ platz: p, daten: e.daten }], () => t('gespeichert', { platz: platzName(p) }), 'aufPlatz')), !!e && schreib];
    if (quelle === 'geraet') {
      const k = e?.key, von = e && platzName(k), mehr = (i) => (i < 124 ? i + 1 : i - 1);
      return [[t('vKopieren'), () => platzFragen(t('vKopierenTitel', { name, von }), ueberschreibt, (p) => schreiben(kopieren(editor.bank, k, p), () => t('vKopiert', { von, nach: platzName(p) }), 'kopieren'), mehr(k)), !!e && schreib],
        [t('vTauschen'), () => platzFragen(t('vTauschenTitel', { name, von }), (p) => t('vTauschtMit', { name: presetName(editor.bank[p]), nach: platzName(p), von }), (p) => schreiben(tauschen(editor.bank, k, p), () => t('vGetauscht', { von, nach: platzName(p) }), 'tauschen'), mehr(k)), !!e && schreib],
        [t('vVerschieben'), () => platzFragen(t('vVerschiebenTitel', { name, von }), (p) => t('vRueckt', { nach: platzName(p) }), (p) => schreiben(verschieben(editor.bank, k, p), () => t('vVerschoben', { von, nach: platzName(p) }), 'verschieben'), mehr(k)), !!e && schreib],
        [t('vInBib'), () => inBib([e.daten], `V-AMP ${von}`), !!e], export1];
    }
    if (quelle === 'bibliothek') return [hoeren, aufPlatz, export1,
      [t('vTags'), () => tagsFragen(e), !!e],
      [t('vLoeschen'), () => bestaetigen(t('vLoeschenTitel'), t('vLoeschenText', { name }), t('vLoeschenJa'), () => versuchen(() => { bib.loeschen(e.key); gewaehlt = null; sagen(t('vGeloescht', { name })); })), !!e],
      [t('vAufnehmen'), () => inBib([editor.bytes()], ''), !!editor.aktuell && !!editor.bytes()],
      [t('vAlleExport'), () => herunterladen('Bibliothek.syx', alsSyx(bib.liste.map((x) => x.daten))), bib.liste.length > 0]];
    const f = dateien[+quelle];
    return [hoeren, aufPlatz, [t('vInBib'), () => inBib([e.daten], f.name), !!e], [t('vAlleInBib'), () => inBib(f.presets.map((p) => p.daten), f.name), true],
      ...(istBank(f.presets) ? [[t('vBank'), () => bankZurueck(f), schreib]] : [])];
  }
  function tagsFragen(e) {
    const feld = el('input', { className: 'feld', id: 'vTagFeld', value: e.tags, maxLength: 100 }); feld.setAttribute('aria-labelledby', 'dialogTitel');
    fenster(t('vTagsTitel', { name: presetName(e.daten) }), 'klein', el('form', { onsubmit: (ev) => { ev.preventDefault(); const x = feld.value; zu(); versuchen(() => { bib.schlagworte(e.key, x); sagen(''); }); } }, el('div', { className: 'formular' }, feld, el('p', { textContent: t('vTagsHilfe') })),
      el('div', { className: 'reihe' }, el('button', { className: 'taste silber', textContent: t('uebernehmenWert') }), taste(t('abbrechen'), zu)))); feld.select();
  }

  function beschriften() {
    titel.textContent = t('vTitel'); schluss.textContent = t('vSchliessen'); oeffnen.textContent = t('vOeffnen'); datei.setAttribute('aria-label', t('vOeffnen'));
    quellen.setAttribute('aria-label', t('vQuelle')); suche.placeholder = t('vSuchen'); suche.setAttribute('aria-label', t('vSuchen'));
  }
  function zeichnen() {
    if (!d.open) return;
    beschriften(); const s = editor.schreibt; schluss.disabled = oeffnen.disabled = quellen.disabled = !!s;
    quellen.replaceChildren(new Option('V-AMP 2', 'geraet'), new Option(`${t('vBibliothek')} (${bib.liste.length})`, 'bibliothek'), ...dateien.map((f, i) => new Option(`${f.name} (${f.presets.length})`, i))); quellen.value = quelle;
    const q = suche.value.trim().toLowerCase(), alle = eintraege(), sicht = alle.filter((e) => !q || `${e.ort} ${presetName(e.daten)} ${e.tags} ${ampName(e.daten)}`.toLowerCase().includes(q));
    if (!sicht.some((e) => e.key === gewaehlt)) gewaehlt = sicht[0]?.key ?? null;
    const oben = liste.scrollTop;
    liste.replaceChildren(...sicht.map((e) => {
      const z = el('div', { id: `v-${e.key}`, onclick: () => { gewaehlt = e.key; status = ''; zeichnen(); } }, el('b', { textContent: e.ort }), el('span', { textContent: presetName(e.daten) }), el('span', { textContent: ampName(e.daten) }), el('span', { textContent: e.tags || (e.quelle ?? '') }));
      z.setAttribute('role', 'option'); z.setAttribute('aria-selected', e.key === gewaehlt); return z;
    }), ...(sicht.length ? [] : [el('p', { textContent: t(q ? 'keinTreffer' : quelle === 'bibliothek' ? 'vBibLeer' : 'keineDaten') })]));
    liste.scrollTop = oben; liste.setAttribute('aria-label', t('presets')); if (gewaehlt === null) liste.removeAttribute('aria-activedescendant'); else liste.setAttribute('aria-activedescendant', `v-${gewaehlt}`);
    const e = sicht.find((x) => x.key === gewaehlt);
    if (s) aktionen.replaceChildren(Object.assign(taste(t('vStopp'), () => editor.schreibenAbbrechen()), { id: 'vStopp', disabled: s.zurueck }));
    else aktionen.replaceChildren(...tasten(e).map(([text, f, an]) => Object.assign(taste(text, f), { disabled: !an })));
    meldung.textContent = s ? t(s.zurueck ? 'vRollt' : s.sichern ? 'sichernLaeuft' : 'vSchreibt', { n: s.fertig, von: s.von }) : status; meldung.className = warnung && !s ? 'warnung' : '';
  }
  liste.addEventListener('keydown', (ev) => {
    const w = { ArrowDown: 1, ArrowUp: -1 }[ev.key]; if (!w) return; ev.preventDefault();
    const z = [...liste.querySelectorAll('[role=option]')], i = z.findIndex((x) => x.getAttribute('aria-selected') === 'true'), n = z[i + w]; if (!n) return;
    n.click(); document.getElementById(n.id).scrollIntoView({ block: 'nearest' });
  });
  quellen.onchange = () => { quelle = quellen.value; gewaehlt = quelle === 'geraet' ? editor.platz : null; status = ''; warnung = false; liste.scrollTop = 0; zeichnen(); };
  suche.oninput = zeichnen;
  datei.onchange = async () => {
    const fehler = [];
    for (const f of datei.files) {
      try { dateien.push({ name: f.name, presets: presetsAusDatei(new Uint8Array(await f.arrayBuffer())) }); quelle = String(dateien.length - 1); gewaehlt = 0; log('datei.geoeffnet', { presets: dateien.at(-1).presets.length }); }
      catch (e) { fehler.push(`${f.name}: ${e.message}`); log('datei.fehler', { text: e.message }); }
    }
    datei.value = ''; suche.value = ''; sagen(fehler.join(' '), fehler.length > 0);
  };
  beschriften(); editor.addEventListener('aenderung', zeichnen);
  /** Backups, die im Browser liegen, wie geöffnete Dateien anbieten. */
  function sicherungenZeigen() {
    for (const s of sicherungen()) if (!dateien.some((f) => f.name === s.datei)) try { dateien.push({ name: s.datei, presets: presetsAusDatei(s.bytes) }); } catch (e) { log('fehler', { text: e.message }); }
  }
  return { oeffnen() { sicherungenZeigen(); status = ''; warnung = false; if (quelle === 'geraet') gewaehlt = editor.platz; d.showModal(); zeichnen(); liste.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'center' }); } };
}
