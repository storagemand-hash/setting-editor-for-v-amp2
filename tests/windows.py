"""Alle Tests unter Windows, nacheinander in Edge, Chrome und Firefox. Aufruf: python tests/windows.py Ergebnisordner [edge chrome firefox] [Testsatz+Testsatz ...]
Je Browser entsteht lauf-<browser>.txt, dazu uebersicht.txt. Die Gerätetests beschreiben keine Presetplätze."""
import os, pathlib, shutil, subprocess, sys, time

ZIEL = pathlib.Path(sys.argv[1]); LAUF = pathlib.Path(__file__).with_name('lauf.py')
ORTE = [os.environ.get(k, '') for k in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA')]
BROWSER = {'edge': r'Microsoft\Edge\Application\msedge.exe', 'chrome': r'Google\Chrome\Application\chrome.exe', 'firefox': r'Mozilla Firefox\firefox.exe'}
# Höchstens zwei Browser gleichzeitig, der Gerätetest allein
GRUPPEN = ['einheit verbindung', 'live speichern', 'verwalten funktionen', 'verteilen oberflaeche', 'datei', 'geraet', 'dateigeraet']

def finden(name):
    for ort in ORTE:
        p = pathlib.Path(ort, BROWSER[name])
        if ort and p.is_file(): return str(p)
    return shutil.which(pathlib.PureWindowsPath(BROWSER[name]).name)   # z. B. Firefox aus dem Microsoft Store

def version(pfad):
    r = subprocess.run(['powershell', '-NoProfile', '-Command', '(Get-Item -LiteralPath $env:VAMP_PFAD).VersionInfo.ProductVersion'], env={**os.environ, 'VAMP_PFAD': pfad}, capture_output=True, text=True)
    if r.stdout.strip(): return r.stdout.strip()
    r = subprocess.run(['powershell', '-NoProfile', '-Command', '(Get-AppxPackage *Firefox*).Version'], capture_output=True, text=True)   # aus dem Microsoft Store
    return r.stdout.strip() or 'unbekannt'

def main():
    uebersicht = []
    def melden(z):
        print(z, flush=True); uebersicht.append(z); (ZIEL / 'uebersicht.txt').write_text('\n'.join(uebersicht) + '\n', encoding='utf-8')
    def laufen(datei, saetze, umgebung):
        r = subprocess.run([sys.executable, '-B', str(LAUF), *saetze.split()], env={**os.environ, 'PYTHONUTF8': '1', **umgebung}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        t = r.stdout.decode('utf-8', 'replace')
        with open(datei, 'a', encoding='utf-8') as f: f.write(t)
        z = t.splitlines(); return sum(x.startswith('OK ') for x in z), sum(x.startswith('FEHLER ') for x in z), r.returncode
    def zeile(wer, was, e, start): melden(f'{wer:8} {was:24} {e[0]} OK, {e[1]} Fehler, Ende {e[2]}, {time.time() - start:.0f} s')
    auswahl = sys.argv[2:]; gruppen = [a.replace('+', ' ') for a in auswahl if a not in BROWSER] or GRUPPEN
    d = ZIEL / 'lauf-server.txt'; d.write_text(''); t = time.time(); zeile('server', 'server', laufen(d, 'server', {}), t)
    for name in [a for a in auswahl if a in BROWSER] or BROWSER:
        pfad = finden(name)
        if not pfad: melden(f'{name:8} NICHT GEFUNDEN'); continue
        melden(f'{name:8} Version {version(pfad)}, {pfad}')
        d = ZIEL / f'lauf-{name}.txt'; d.write_text('')
        for g in gruppen: t = time.time(); zeile(name, g, laufen(d, g, {'VAMP_FIREFOX' if name == 'firefox' else 'VAMP_CHROME': pfad}), t)
    melden('fertig')

if __name__ == '__main__': main()
