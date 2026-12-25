#!/usr/bin/env python3
"""Lokaler Server des Editors: liefert app/ aus, schreibt das Protokoll nach logs/ und Backups nach backups/.
Nur auf diesem Rechner erreichbar. Aufruf: werkzeug/server.py [Port] [--oeffnen [chrome|edge|firefox]]   (--oeffnen startet den Browser, ohne Namen den Standardbrowser)"""
import datetime, functools, hashlib, http.server, json, os, pathlib, re, shutil, subprocess, sys, urllib.parse, webbrowser

WURZEL = pathlib.Path(__file__).resolve().parent.parent
LOG_MAX, BANK_LAENGE = 256 * 1024, 6010
BANK_KOPF = re.compile(rb'\xf0\x00\x20\x32[\x00-\x7f]\x11\x21\x7d\x30[\x00-\x7f]{6000}\xf7', re.S)

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128   # Voreinstellung 5: Windows weist weitere Verbindungen ab, dann fehlen der Seite Dateien
    allow_reuse_address = os.name != 'nt'   # unter Windows könnten sonst zwei Server denselben Port belegen

class Handler(http.server.SimpleHTTPRequestHandler):
    # Fest vorgegeben: Unter Windows bestimmt sonst die Registrierung, was .js ist, und Module laden nicht.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
                      '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json'}
    def __init__(self, *a, daten=WURZEL, **k):
        self.daten = pathlib.Path(daten); super().__init__(*a, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()

    def antwort(self, code, **inhalt):
        d = json.dumps(inhalt, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(d))); self.end_headers(); self.wfile.write(d)

    def eigene_seite(self):
        # Fremde Webseiten dürfen hier nichts ablegen: eigener Kopf nötig, Adresse und Herkunft müssen lokal sein.
        host = self.headers.get('Host', '')
        return (host in {f'{n}:{self.server.server_port}' for n in ('localhost', '127.0.0.1')}
                and self.headers.get('Origin') == f'http://{host}' and self.headers.get('X-Vamp') == '1')

    def do_POST(self):
        weg = urllib.parse.urlsplit(self.path)
        try: laenge = int(self.headers.get('Content-Length', ''))
        except ValueError: laenge = -1
        if not 0 <= laenge <= LOG_MAX: self.close_connection = True; return self.antwort(413, fehler='Zu groß oder ohne Länge')
        inhalt = self.rfile.read(laenge)
        if not self.eigene_seite(): return self.antwort(403, fehler='Nur für den Editor')
        if weg.path == '/api/log': return self.log_schreiben(inhalt)
        if weg.path == '/api/backup': return self.backup_schreiben(urllib.parse.parse_qs(weg.query).get('name', [''])[0], inhalt)
        self.antwort(404, fehler='Unbekannt')

    def log_schreiben(self, inhalt):
        try: zeilen = json.loads(inhalt); assert isinstance(zeilen, list)
        except (ValueError, AssertionError): return self.antwort(400, fehler='Liste erwartet')
        ziel = self.daten / 'logs' / f'editor-{datetime.date.today().isoformat()}.log'
        ziel.parent.mkdir(exist_ok=True)
        with ziel.open('a', encoding='utf-8') as f:
            f.write(''.join(json.dumps(z, ensure_ascii=False) + '\n' for z in zeilen))
        self.antwort(200, zeilen=len(zeilen))

    def backup_schreiben(self, name, inhalt):
        if not re.fullmatch(r'vamp2-\d{8}-\d{6}\.syx', name): return self.antwort(400, fehler='Ungültiger Dateiname')
        if not BANK_KOPF.fullmatch(inhalt): return self.antwort(400, fehler='Keine vollständige Bank')
        ziel = self.daten / 'backups' / name
        ziel.parent.mkdir(exist_ok=True)
        try:
            with ziel.open('xb') as f: f.write(inhalt)   # nie überschreiben
        except FileExistsError: return self.antwort(409, fehler='Datei gibt es schon')
        self.antwort(200, datei=f'backups/{name}', sha256=hashlib.sha256(ziel.read_bytes()).hexdigest())

    def log_message(self, *a): pass

def starten(port, ordner=WURZEL / 'app', daten=WURZEL, klasse=Handler):
    return Server(('127.0.0.1', port), functools.partial(klasse, directory=str(ordner), daten=daten))

BROWSER = {'chrome': (('Google', 'Chrome', 'Application', 'chrome.exe'), 'google-chrome-stable', 'google-chrome'),
           'edge': (('Microsoft', 'Edge', 'Application', 'msedge.exe'), 'microsoft-edge-stable', 'microsoft-edge'), 'firefox': (('Mozilla Firefox', 'firefox.exe'), 'firefox')}

def browser_finden(name):
    teile, *namen = BROWSER[name]
    for ort in filter(None, map(os.environ.get, ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'))):
        if (p := pathlib.Path(ort, *teile)).is_file(): return str(p)
    return next(filter(None, map(shutil.which, [*namen, teile[-1]])), None)   # firefox.exe: Firefox aus dem Microsoft Store

def browser_befehl(name, pfad, adresse):   # Chrome und Edge: eigenes Fenster ohne Leisten
    return [pfad, adresse] if name == 'firefox' else [pfad, f'--app={adresse}', '--window-size=1300,840']

if __name__ == '__main__':
    wahl = next((a.lower().lstrip('-') for a in sys.argv[1:] if a.lower().lstrip('-') in BROWSER), None)
    if fremd := [a for a in sys.argv[1:] if not a.isdigit() and a != '--oeffnen' and a.lower().lstrip('-') not in BROWSER]:
        sys.exit(f'Unbekannt / unknown: {" ".join(fremd)}. Möglich / possible: chrome, edge, firefox')
    if wahl and not (pfad := browser_finden(wahl)): sys.exit(f'{wahl} ist nicht installiert / is not installed.')
    zeigen = lambda a: subprocess.Popen(browser_befehl(wahl, pfad, a), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) if wahl else webbrowser.open(a)
    zahlen = [a for a in sys.argv[1:] if a.isdigit()]; port = int(zahlen[0]) if zahlen else 8765
    adresse, oeffnen = f'http://localhost:{port}/index.html', '--oeffnen' in sys.argv
    try: srv = starten(port)
    except OSError as f:
        if oeffnen: zeigen(adresse); sys.exit(f'Der Editor läuft vermutlich schon: {adresse} ({f})')
        sys.exit(f'Server startet nicht: {f}')
    if oeffnen: print(f'Setting Editor for V-Amp2: {adresse}  Beenden / stop: Strg+C, Ctrl+C', flush=True); zeigen(adresse)
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
