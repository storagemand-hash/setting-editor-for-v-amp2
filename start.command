#!/bin/sh
# Startet Setting Editor für V-Amp2 unter macOS. Braucht Python 3.
cd "$(dirname "$0")" || exit 1
command -v python3 >/dev/null || { echo "Python 3 fehlt / is missing: https://www.python.org"; exit 1; }
exec python3 werkzeug/server.py --oeffnen "$@"
