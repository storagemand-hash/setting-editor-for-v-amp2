"""Tests des lokalen Servers, ohne Browser und Gerät."""
import http.client, json, os, pathlib, re, shutil, subprocess, sys, tempfile, threading, time, zipfile
import server

BANK = bytes([0xF0, 0, 0x20, 0x32, 7, 0x11, 0x21, 0x7D, 0x30]) + bytes(6000) + b'\xf7'

def pruefen(satz, ergebnisse):
    daten = pathlib.Path(tempfile.mkdtemp(prefix='vamp-server-'))
    srv = server.starten(0, daten=daten); port = srv.server_port
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    gut = {'Origin': f'http://localhost:{port}', 'X-Vamp': '1', 'Host': f'localhost:{port}'}
    def anfrage(weg, inhalt=None, kopf=gut, methode=None):
        c = http.client.HTTPConnection('127.0.0.1', port, timeout=5)
        c.request(methode or ('GET' if inhalt is None else 'POST'), weg, inhalt, kopf); r = c.getresponse(); d = r.read(); c.close()
        return r.status, d, r
    def log():
        assert anfrage('/api/log', json.dumps([{'art': 'ä'}, {'art': 'b\nc'}]).encode())[0] == 200
        assert anfrage('/api/log', b'[{"art":"c"}]')[0] == 200
        [f] = (daten / 'logs').iterdir()
        assert [json.loads(z)['art'] for z in f.read_text().splitlines()] == ['ä', 'b\nc', 'c']
        for kaputt in (b'{}', b'xx', b''): assert anfrage('/api/log', kaputt)[0] == 400
    def backup():
        s, d, _ = anfrage('/api/backup?name=vamp2-20260101-000000.syx', BANK)
        assert s == 200 and json.loads(d)['datei'] == 'backups/vamp2-20260101-000000.syx'
        assert (daten / 'backups/vamp2-20260101-000000.syx').read_bytes() == BANK
        assert anfrage('/api/backup?name=vamp2-20260101-000000.syx', BANK[:20] + b'\x01' + BANK[21:])[0] == 409
        assert (daten / 'backups/vamp2-20260101-000000.syx').read_bytes() == BANK
    def abgelehnt():
        for n in ('../x.syx', 'x.syx', '', 'vamp2-20260101-000000.syx/../../a', 'vamp2-20260101-000000.syx%0a'):
            assert anfrage(f'/api/backup?name={n}', BANK)[0] == 400, n
        for b in (BANK[:-1], BANK + b'\0', b'\0' * 6010, BANK[:50] + b'\x90' + BANK[51:]):
            assert anfrage('/api/backup?name=vamp2-20260102-000000.syx', b)[0] == 400
        assert len(list((daten / 'backups').iterdir())) == 1
    def fremd():
        n = sum(f.stat().st_size for f in (daten / 'logs').iterdir())
        for k in ({**gut, 'Origin': 'https://example.com'}, {**gut, 'Host': f'example.com:{port}'}, {'Host': gut['Host'], 'Origin': gut['Origin']},
                  {'Host': gut['Host'], 'X-Vamp': '1'}): assert anfrage('/api/log', b'[1]', k)[0] == 403
        assert sum(f.stat().st_size for f in (daten / 'logs').iterdir()) == n
    def gross():
        c = http.client.HTTPConnection('127.0.0.1', port, timeout=5); c.putrequest('POST', '/api/log')
        c.putheader('Content-Length', str(10**9)); c.endheaders(); assert c.getresponse().status == 413
    def nur_app():
        s, _, r = anfrage('/test.html'); assert s == 200 and r.headers['Cache-Control'] == 'no-store'
        for w in ('/../PLAN.md', '/%2e%2e/PLAN.md', '/backups/', '/logs/', '/werkzeug/server.py'): assert anfrage(w)[0] == 404, w
        assert srv.server_address[0] == '127.0.0.1'
    def typen():
        assert server.Server.request_queue_size >= 64   # sonst weist Windows Verbindungen ab
        for w, typ in (('/ui/app.js', 'text/javascript'), ('/style.css', 'text/css'), ('/app.webmanifest', 'application/manifest+json'), ('/icon.svg', 'image/svg+xml'), ('/icon-512.png', 'image/png')):
            s, d, r = anfrage(w); assert s == 200 and r.headers['Content-Type'].startswith(typ), (w, r.headers['Content-Type'])
        for n in (192, 512): d = anfrage(f'/icon-{n}.png')[1]; assert d[:4] == b'\x89PNG' and int.from_bytes(d[16:20]) == int.from_bytes(d[20:24]) == n
        for i in json.loads(anfrage('/app.webmanifest')[1])['icons']: assert anfrage('/' + i['src'])[0] == 200
    def vorrat():
        app = server.WURZEL / 'app'; liste = re.findall(r"'([^']+)'", re.search(r'DATEIEN = \[(.*?)\]', (app / 'sw.js').read_text(), re.S)[1])
        da = {f.relative_to(app).as_posix() for f in app.rglob('*') if f.is_file()} - {'sw.js', 'test.html'}
        assert set(liste) == da and len(liste) == len(da), set(liste) ^ da
    def paket():
        sys.path.insert(0, str(server.WURZEL / 'werkzeug')); import packen
        z = zipfile.ZipFile(packen.packen(daten / 'zip')); namen = z.namelist(); oben = {n.split('/')[1] for n in namen}
        assert oben == {'app', 'werkzeug', 'start.sh', 'start.bat', 'start.command', 'ANLEITUNG.md', 'README.md', 'LICENSE', 'setting-editor-for-v-amp2.html'}, oben
        assert not [n for n in namen if re.search(r'backup|logs/|\.syx|\.vlb|\.pdf|\.exe|\.jpg|__pycache__', n)]
        assert b'nicht per Doppelklick' in z.read('setting-editor-for-v-amp2/app/index.html') and 'nicht per Doppelklick'.encode() not in z.read('setting-editor-for-v-amp2/setting-editor-for-v-amp2.html')
        for n in namen: assert str(pathlib.Path.home()).encode() not in z.read(n), n
        assert z.getinfo('setting-editor-for-v-amp2/start.sh').external_attr >> 16 & 0o111 and z.read('setting-editor-for-v-amp2/start.bat').count(b'\r\n') > 5
        z.extractall(daten / 'neu'); p = subprocess.Popen([sys.executable, '-B', str(daten / 'neu/setting-editor-for-v-amp2/werkzeug/server.py'), str(port + 1)], stderr=subprocess.DEVNULL)
        try:
            for _ in range(50):
                try: c = http.client.HTTPConnection('127.0.0.1', port + 1, timeout=2); c.request('GET', '/index.html'); assert b'Setting Editor' in c.getresponse().read(); break
                except ConnectionError: time.sleep(.1)
            else: raise AssertionError('Server aus dem Paket antwortet nicht')
        finally: p.terminate(); p.wait()
    def menue():
        u = {**os.environ, 'XDG_DATA_HOME': str(daten / 'xdg')}; s = str(server.WURZEL / 'werkzeug/menue.sh'); d = daten / 'xdg/applications/vamp2-editor.desktop'
        subprocess.run([s], env=u, check=True, stdout=subprocess.DEVNULL); t = d.read_text(); assert f'Exec="{server.WURZEL}/start.sh"' in t and pathlib.Path(re.search('Icon=(.*)', t)[1]).is_file()
        if shutil.which('desktop-file-validate'): subprocess.run(['desktop-file-validate', str(d)], check=True)
        subprocess.run([s, 'chrome'], env=u, check=True, stdout=subprocess.DEVNULL); assert f'Exec="{server.WURZEL}/start.sh" --chrome\n' in d.read_text() and 'Terminal=false' in d.read_text()
        subprocess.run([s, 'entfernen'], env=u, check=True, stdout=subprocess.DEVNULL); assert not d.exists()
        for f in ('start.sh', 'start.command', 'werkzeug/menue.sh'): subprocess.run(['sh', '-n', str(server.WURZEL / f)], check=True)
    def chrome():
        b = daten / 'bin'; b.mkdir(); f = b / 'google-chrome-stable'; f.write_text('#!/bin/sh\nprintf "%s\\n" "$@" > "$(dirname "$0")/args"\nsleep 1\n'); f.chmod(0o755)
        u = {**os.environ, 'PATH': f'{b}:' + os.environ['PATH'], 'PORT': str(port + 2), 'XDG_CONFIG_HOME': str(daten)}
        subprocess.run([str(server.WURZEL / 'start.sh'), '--chrome'], env=u, check=True, stdout=subprocess.DEVNULL, timeout=20); a = (b / 'args').read_text().split('\n')
        assert f'--app=http://localhost:{port + 2}/index.html' in a and f'--user-data-dir={daten}/vamp2-editor-chrome' in a, a
        try: http.client.HTTPConnection('127.0.0.1', port + 2, timeout=1).connect(); raise AssertionError('Server läuft weiter')
        except ConnectionRefusedError: pass
    def wahl():
        for name, ort in (('chrome', 'ProgramFiles'), ('edge', 'ProgramFiles(x86)'), ('firefox', 'LOCALAPPDATA')):
            alt = {k: os.environ.pop(k, None) for k in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA')}
            try:
                os.environ[ort] = str(daten / name); p = daten.joinpath(name, *server.BROWSER[name][0]); p.parent.mkdir(parents=True); p.write_text(''); assert server.browser_finden(name) == str(p)
            finally:
                os.environ.pop(ort); os.environ.update({k: v for k, v in alt.items() if v is not None})
        assert server.browser_befehl('edge', 'p', 'a') == ['p', '--app=a', '--window-size=1300,840'] and server.browser_befehl('firefox', 'p', 'a') == ['p', 'a']
        r = subprocess.run([sys.executable, '-B', str(server.WURZEL / 'werkzeug/server.py'), str(port + 3), '--oeffnen', 'opera'], capture_output=True, timeout=10); assert r.returncode == 1 and b'chrome, edge, firefox' in r.stderr
        t = (server.WURZEL / 'start.bat').read_bytes(); assert t.count(b'--oeffnen %1 ') == 2 and t.count(b'\n') == t.count(b'\r\n')
    z, fehler = [], 0
    for name, f in [('S01 Protokoll wird angehängt', log), ('S02 Backup gespeichert, nie überschrieben', backup), ('S03 Falsche Namen und Daten abgelehnt', abgelehnt),
                    ('S04 Fremde Webseiten abgelehnt', fremd), ('S05 Zu große Anfrage abgelehnt', gross), ('S06 Liefert nur app/ aus, nur lokal', nur_app),
                    ('S07 Dateitypen und Symbole, auch für Windows', typen), ('S08 Offline-Liste vollständig', vorrat), ('S09 Paket: vollständig, nichts Privates, läuft', paket), ('S10 Startmenü eintragen und entfernen', menue), ('S11 Start mit Chrome: eigenes Fenster und Profil, Server endet mit', chrome), ('S12 Browser als Parameter: gefunden, richtig gestartet, Unbekanntes abgelehnt', wahl)]:
        if os.name == 'nt' and f in (menue, chrome): z.append(f'--      {name}: nur Linux, übersprungen'); continue
        t = time.time()
        try: f(); z.append(f'OK      {name} ({round((time.time() - t) * 1000)} ms)')
        except Exception as e: fehler += 1; z.append(f'FEHLER  {name}: {type(e).__name__} {e} (Zeile {e.__traceback__.tb_next.tb_lineno if e.__traceback__.tb_next else "?"})')
    srv.shutdown(); shutil.rmtree(daten, ignore_errors=True)
    ergebnisse[satz] = {'fehler': fehler, 'text': '\n'.join(z)}
