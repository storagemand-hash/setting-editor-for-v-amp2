#!/usr/bin/env python3
"""Führt die Tests in einem unsichtbaren Firefox mit Wegwerf-Profil aus.
Aufruf: tests/lauf.py [server] [einheit] [verbindung] [live] [speichern] [verwalten] [funktionen] [verteilen] [oberflaeche] [geraet]   (ohne Angabe: alle, gleichzeitig)
server, einheit, verbindung, live, speichern, verwalten, funktionen, verteilen und oberflaeche brauchen kein Gerät, geraet liest vom angeschlossenen V-AMP 2 und wechselt Presets.
klang verändert Klangwerte im Arbeitsspeicher des V-AMP 2; läuft nur einzeln und auf ausdrücklichen Aufruf.
schreiben speichert am V-AMP 2 auf Platz 19E und schreibt den alten Inhalt zurück; ebenso nur einzeln.
ordnen kopiert, tauscht und verschiebt am V-AMP 2 auf 19A bis 19E und stellt den alten Stand wieder her; ebenso nur einzeln.
einstellen ändert am V-AMP 2 Ausgang, Live-EQ, Tuner und Tempo und stellt alles wieder her; ebenso nur einzeln.
Mit VAMP_CHROME=/pfad/zu/chrome laufen die Tests in Chrome statt in Firefox, VAMP_FIREFOX nennt ein anderes Firefox."""
import json, os, pathlib, shutil, subprocess, sys, tempfile, threading, time

sys.dont_write_bytecode = True
WURZEL = pathlib.Path(__file__).resolve().parent.parent
SNAP = pathlib.Path.home() / 'snap/firefox/common'
PREFS = {'midi.prompt.testing': True, 'media.navigator.permission.disabled': True,
         'browser.shell.checkDefaultBrowser': False, 'datareporting.policy.dataSubmissionEnabled': False}

FIREFOX = os.environ.get('VAMP_FIREFOX', 'firefox')
CHROME = os.environ.get('VAMP_CHROME')   # Pfad zu Chrome, Chromium oder Edge; ohne Angabe Firefox
sys.path.insert(0, str(WURZEL / 'werkzeug'))
import einzeldatei, server

def lauf(satz, ergebnisse, limit=90):
    fertig, stand = threading.Event(), ['Testseite wurde nie geladen']
    daten = tempfile.mkdtemp(prefix='vamp-daten-')
    class H(server.Handler):
        def do_GET(self):   # Tests dürfen nachsehen, was abgelegt wurde
            if self.path.startswith('/netz/'): self.server.netz_aus = self.path == '/netz/aus'; return self.antwort(200)
            if getattr(self.server, 'netz_aus', False) and self.path.startswith('/app/'): self.close_connection = True; return
            if self.path != '/abgelegt': return super().do_GET()
            self.antwort(200, **{p.relative_to(daten).as_posix(): p.read_bytes().decode('latin1') for p in pathlib.Path(daten).rglob('*') if p.is_file()})
        def do_POST(self):
            if self.path not in ('/ergebnis', '/stand'): return super().do_POST()
            inhalt = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            if self.path == '/stand': stand[0] = max(stand[0], inhalt, key=len); return self.antwort(200)
            ergebnisse[satz] = inhalt
            self.send_response(204); self.end_headers(); fertig.set()
    srv = server.starten(0, WURZEL, daten, H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    profil = tempfile.mkdtemp(prefix='vamp-test-', dir=SNAP if SNAP.is_dir() and not CHROME else None)
    pathlib.Path(profil, 'user.js').write_text(''.join(f'user_pref("{k}", {json.dumps(v)});\n' for k, v in PREFS.items()))
    if CHROME and satz in ('geraet', 'klang', 'schreiben', 'ordnen', 'einstellen', 'dateigeraet'):   # MIDI ohne Nachfrage, nur für diese Testadresse und nur im Wegwerf-Profil
        erlaubt = {f'http://localhost:{srv.server_port},*': {'setting': 1}, 'file:///*,*': {'setting': 1}}
        pathlib.Path(profil, 'Default').mkdir()
        pathlib.Path(profil, 'Default/Preferences').write_text(json.dumps({'profile': {'content_settings': {'exceptions': {'midi': erlaubt, 'midi_sysex': erlaubt}}}}))
    adresse = f'http://localhost:{srv.server_port}/tests/index.html?satz={satz}'
    if satz.startswith('datei'):   # Der Editor als eine Datei, der Test steckt mit darin und meldet sich beim Server
        test = {f'test/{n}': einzeldatei.modul(WURZEL / 'tests', n, 'test/') for n in ('hilfe.js', 'laufen.js', f'{satz}.js')}
        seite = pathlib.Path(profil, 'vamp2 Editor.html')
        seite.write_text(einzeldatei.bauen(zusatz=test, start=f"import 'vamp/ui/app.js'; import {{ laufen }} from 'test/laufen.js'; laufen('{satz}', () => import('test/{satz}.js'), 'http://localhost:{srv.server_port}');"), encoding='utf-8')
        adresse = seite.as_uri() + ('?test&simulation' if satz == 'datei' else '?test')
    p = subprocess.Popen([CHROME, '--headless=new', '--no-first-run', '--window-size=1700,1100', f'--user-data-dir={profil}', *os.environ.get('VAMP_CHROME_OPTIONEN', '').split(), adresse] if CHROME else
                         [FIREFOX, '--headless', '--no-remote', *(['--wait-for-browser'] if os.name == 'nt' else []), '--profile', profil, adresse],
                         env=None if CHROME else {**os.environ, 'ALSA_CONFIG_PATH': str(WURZEL / 'werkzeug/alsa.conf')},   # nur der Firefox-Snap braucht das
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not fertig.wait(limit):
        ergebnisse[satz] = {'fehler': 1, 'text': f'FEHLER  keine Rückmeldung nach {limit} s, letzter Stand:\n{stand[0]}'}
    if os.name == 'nt': subprocess.run(['taskkill', '/PID', str(p.pid), '/T', '/F'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)   # samt Unterprozessen, nur dieser Testbrowser
    p.terminate()
    try: p.wait(10)
    except subprocess.TimeoutExpired: p.kill(); p.wait()
    srv.shutdown(); shutil.rmtree(profil, ignore_errors=True); shutil.rmtree(daten, ignore_errors=True)

SAETZE = ['server', 'einheit', 'verbindung', 'live', 'speichern', 'verwalten', 'funktionen', 'verteilen', 'oberflaeche', 'datei', 'geraet']
saetze = sys.argv[1:] or SAETZE
if set(saetze) - {*SAETZE, 'klang', 'schreiben', 'ordnen', 'einstellen', 'dateigeraet'} or len({'geraet', 'klang', 'schreiben', 'ordnen', 'einstellen', 'dateigeraet'} & set(saetze)) > 1: sys.exit(__doc__)
erg = {}
from server_test import pruefen
faeden = [threading.Thread(target=pruefen if s == 'server' else lauf, args=(s, erg)) for s in saetze]
for f in faeden:
    f.start()
    if os.name == 'nt': time.sleep(4)   # zwei gleichzeitig startende Firefox: einer lud manchmal seine Seite nie
[f.join() for f in faeden]
for s in saetze: print(f'== {s} ==\n{erg[s]["text"]}\n')
n = sum(e['fehler'] for e in erg.values())
aus = sum(e['text'].count(': ausgelassen') for e in erg.values())
if aus: print(f'{aus} Test(s) ausgelassen.')
print('Alle Tests bestanden.' if not n else f'{n} Test(s) fehlgeschlagen.')
sys.exit(bool(n))
