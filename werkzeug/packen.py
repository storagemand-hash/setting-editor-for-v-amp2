#!/usr/bin/env python3
"""Packt den Editor zum Weitergeben: werkzeug/packen.py [Zielordner]. Nur die Dateien aus INHALT, also nie Backups, Protokolle oder eigene Presets."""
import pathlib, sys, zipfile
import einzeldatei

WURZEL = pathlib.Path(__file__).resolve().parent.parent
INHALT = ['app', 'start.sh', 'start.bat', 'start.command', 'ANLEITUNG.md', 'README.md', 'LICENSE', 'werkzeug/server.py', 'werkzeug/alsa.conf', 'werkzeug/menue.sh']
NAME = 'setting-editor-for-v-amp2'
AUSFUEHRBAR = {'.sh', '.command', '.py'}

def packen(ziel):
    ziel = pathlib.Path(ziel); ziel.mkdir(parents=True, exist_ok=True); datei = ziel / f'{NAME}.zip'
    with zipfile.ZipFile(datei, 'w', zipfile.ZIP_DEFLATED) as z:
        for e in INHALT:
            p = WURZEL / e
            for f in sorted(p.rglob('*')) if p.is_dir() else [p]:
                if not f.is_file(): continue
                i = zipfile.ZipInfo.from_file(f, f'{NAME}/{f.relative_to(WURZEL).as_posix()}')
                i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = (0o100755 if f.suffix in AUSFUEHRBAR else 0o100644) << 16
                z.writestr(i, f.read_bytes())
        i = zipfile.ZipInfo(f'{NAME}/{NAME}.html', max(x.date_time for x in z.infolist())); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o100644 << 16
        html = einzeldatei.bauen().encode(); z.writestr(i, html)
    (ziel / f'{NAME}.html').write_bytes(html)   # auch einzeln, zum direkten Weitergeben
    return datei

if __name__ == '__main__': print(packen(sys.argv[1] if len(sys.argv) > 1 else WURZEL / 'paket'))
