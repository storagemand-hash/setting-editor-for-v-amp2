#!/usr/bin/env python3
"""Baut den ganzen Editor als eine HTML-Datei, die ohne Server und ohne Installation per Doppelklick läuft: werkzeug/einzeldatei.py [Zieldatei]
Die Module stehen als data:-Adressen in einer Import-Map, Stil und Symbol direkt in der Datei."""
import base64, json, pathlib, posixpath, re, sys

WURZEL = pathlib.Path(__file__).resolve().parent.parent
TYP = {'.js': 'text/javascript', '.svg': 'image/svg+xml'}
IMPORT = re.compile(r"""(\bfrom\s*|\bimport\s*\(?\s*)'(\.{1,2}/[^']+)'""")

def daten(inhalt, endung): return f'data:{TYP[endung]};base64,{base64.b64encode(inhalt).decode()}'

def modul(ordner, name, praefix):
    """Relative Importe werden zu festen Namen, denn in data:-Modulen gibt es keine relativen Adressen."""
    text = (ordner / name).read_text(encoding='utf-8')
    return IMPORT.sub(lambda m: f"{m[1]}'{praefix}{posixpath.normpath(posixpath.join(posixpath.dirname(name), m[2]))}'", text)

def bauen(app=WURZEL / 'app', zusatz=None, start="import 'vamp/ui/app.js';"):
    module = {f'vamp/{n}': modul(app, n, 'vamp/') for n in sorted(p.relative_to(app).as_posix() for p in app.rglob('*.js')) if n != 'sw.js'}
    karte = {n: daten(t.encode(), '.js') for n, t in {**module, **(zusatz or {})}.items()}
    stil = (app / 'style.css').read_text(encoding='utf-8')
    html = re.sub(r'\n<script>/\* per Doppelklick geöffnet \*/.*', '', (app / 'index.html').read_text(encoding='utf-8'))
    for alt, neu in [('<link rel="icon" href="icon.svg"><link rel="manifest" href="app.webmanifest">', f'<link rel="icon" href="{daten((app / "icon.svg").read_bytes(), ".svg")}">'),
                     ('<link rel="stylesheet" href="style.css">', f'<!-- Setting Editor for V-Amp2. GNU General Public License, version 3: https://www.gnu.org/licenses/gpl-3.0.html -->\n<style>\n{stil}</style>\n<script type="importmap">{json.dumps({"imports": karte})}</script>'),
                     ('<script type="module" src="ui/app.js"></script>', f'<script type="module">{start}</script>')]:
        if html.count(alt) != 1: raise SystemExit(f'index.html hat sich geändert, nicht gefunden: {alt}')
        html = html.replace(alt, neu)
    return html

if __name__ == '__main__':
    ziel = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else WURZEL / 'paket/setting-editor-for-v-amp2.html'
    ziel.parent.mkdir(parents=True, exist_ok=True); ziel.write_text(bauen(), encoding='utf-8', newline='\n'); print(ziel, ziel.stat().st_size // 1024, 'KB')
