#!/bin/sh
# Startet Setting Editor für V-Amp2, nur auf diesem Rechner erreichbar. Beenden mit Strg+C.
# ./start.sh          Firefox
# ./start.sh chrome   oder edge: eigenes Fenster ohne Leisten, eigenes Profil
# Ist Firefox als Snap installiert, bekommt der Editor ein eigenes Firefox-Profil mit MIDI-Konfiguration.
ORT=$(cd "$(dirname "$0")" && pwd)
PORT=${PORT:-8765}
CHROME=
WAHL=${1#--}
case "$WAHL" in
  chrome) NAMEN="google-chrome-stable google-chrome";;
  edge) NAMEN="microsoft-edge-stable microsoft-edge";;
  *) NAMEN=;;
esac
case "$WAHL" in chrome|edge|firefox) shift;; esac
if [ -n "$NAMEN" ]; then
  for b in $NAMEN; do CHROME=$(command -v $b) && break; done
  [ -n "$CHROME" ] || { echo "$WAHL ist nicht installiert."; exit 1; }
fi
# Firefox als Snap findet MIDI nur, wenn "alsa" verbunden ist. Fehlt das, einmalig verbinden (bleibt gespeichert).
if [ -z "$CHROME" ] && [ -d /snap/firefox ] && snap connections firefox 2>/dev/null | grep -q 'firefox:alsa  *- '; then
  echo "Firefox (Snap) hat noch keinen MIDI-Zugriff. Er wird jetzt eingerichtet, dafür ist dein Passwort nötig."
  # Ohne Terminal (Startmenü) fragt snap selbst in einem Fenster nach dem Passwort.
  if [ -t 0 ]; then sudo snap connect firefox:alsa; else snap connect firefox:alsa; fi ||
    echo "Nicht verbunden, MIDI geht so nicht. Von Hand: sudo snap connect firefox:alsa"
fi
ADRESSE="http://localhost:$PORT/${1:-index.html}"
python3 "$ORT/werkzeug/server.py" "$PORT" &
SERVER=$!
FENSTER=
trap 'kill $SERVER $FENSTER 2>/dev/null' EXIT
trap 'exit 0' INT TERM
sleep 1
kill -0 $SERVER 2>/dev/null || { echo "Port $PORT ist belegt. Anderen wählen: PORT=8770 ./start.sh"; exit 1; }
if [ -n "$CHROME" ]; then
  echo "Protokoll: $ORT/logs/  Backups: $ORT/backups/"
  echo "Editor läuft. Zum Beenden das Editor-Fenster schließen oder hier Strg+C drücken."
  "$CHROME" --app="$ADRESSE" --user-data-dir="${XDG_CONFIG_HOME:-$HOME/.config}/vamp2-editor-$WAHL" --no-first-run --no-default-browser-check --window-size=1280,800 &
  FENSTER=$!
  wait $FENSTER
elif [ -d "$HOME/snap/firefox/common" ] && [ -d /snap/firefox ]; then
  PROFIL="$HOME/snap/firefox/common/vamp-editor"
  mkdir -p "$PROFIL"
  echo "Protokoll: $ORT/logs/  Backups: $ORT/backups/"
  echo "Editor läuft. Zum Beenden das Editor-Fenster schließen oder hier Strg+C drücken."
  ALSA_CONFIG_PATH="$ORT/werkzeug/alsa.conf" firefox --no-remote --profile "$PROFIL" "$ADRESSE" &
  FENSTER=$!
  wait $FENSTER
else
  xdg-open "$ADRESSE"
  echo "Editor läuft unter $ADRESSE. Beenden mit Strg+C."
  wait $SERVER
fi
