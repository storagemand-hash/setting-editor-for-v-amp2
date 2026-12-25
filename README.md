# Setting Editor for V-Amp2

Unofficial editor for the Behringer V-AMP 2. It runs in the browser and keeps everything on your computer. The interface is in German and English.

> **Disclaimer:** This is an unofficial, private project. It was born from the desire to keep equipment alive that its manufacturer has abandoned. It has no connection whatsoever to Behringer: it is not made, endorsed or supported by them. The names Behringer and V-AMP belong to their owners and are used only to say which device the editor works with. Use it at your own risk.

![Setting Editor for V-Amp2](doku/bild.png)

**Use it online:** https://storagemand-hash.github.io/setting-editor-for-v-amp2/ (nothing to install, also works offline after the first visit). Tested with a real V-AMP in Chrome on Linux and in Firefox and Edge on Windows 10. Firefox as a snap (the Ubuntu default) finds no MIDI there; use Chrome, or `./start.sh`.

**Download:** [`setting-editor-for-v-amp2.html`](paket/setting-editor-for-v-amp2.html), one file, open the link and use the download button.

**You need** a V-AMP 2, a MIDI interface with both cables connected, and Chrome or Edge. Firefox also works, but needs Python 3 (see below). Safari has no MIDI.

**Start:** Open `setting-editor-for-v-amp2.html` in Chrome or Edge. Nothing else to install. Click **Connect** and allow MIDI.

**Start with Python 3 (needed for Firefox; writes logs and backups to files):** Linux `./start.sh`, Windows `start.bat` (or `start.bat chrome`, `edge`, `firefox`), macOS `start.command`. Click **Connect** and allow MIDI. With Firefox as a snap you may need `sudo snap connect firefox:alsa` once.

**Use:** You hear changes at once; **Save …** stores them. The first save backs up all 125 presets, in the browser or, when started with Python, to `backups/`. The **Help** button explains the rest.

Tested with a real V-AMP on Linux (Firefox and Chrome, `./start.sh chrome`) and on Windows 10 (Firefox, Chrome and Edge). macOS is untested.

**Files:** `app/` the editor (plain HTML, CSS and JavaScript, no build step), `werkzeug/` local server and packaging, `tests/` tests (`tests/lauf.py server einheit` and so on, no device needed for most), `doku/` development notes and test plan (in German), `ANLEITUNG.md` German manual. Tests that need private preset files are skipped.

**License:** GNU General Public License, version 3, see `LICENSE`. No warranty.
