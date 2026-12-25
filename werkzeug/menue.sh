#!/bin/sh
# Trägt den Editor ins Startmenü von Linux ein. Mit Chrome: werkzeug/menue.sh chrome   Wieder entfernen: werkzeug/menue.sh entfernen
ORT=$(cd "$(dirname "$0")/.." && pwd)
ZIEL="${XDG_DATA_HOME:-$HOME/.local/share}/applications/vamp2-editor.desktop"
if [ "$1" = entfernen ]; then rm -f "$ZIEL"; echo "Eintrag entfernt."; exit 0; fi
case "$ORT" in *[\"\\\`\$%]*) echo "Der Ordnername enthält Sonderzeichen, die im Startmenü nicht gehen: $ORT"; exit 1;; esac
# Ohne eigenes Fenster (kein Firefox-Snap) braucht man ein Terminal, um den Editor zu beenden.
OPTION=; [ "$1" = chrome ] && OPTION=' --chrome'
TERMINAL=true; [ -n "$OPTION" ] && TERMINAL=false; [ -d "$HOME/snap/firefox/common" ] && [ -d /snap/firefox ] && TERMINAL=false
mkdir -p "$(dirname "$ZIEL")"
cat > "$ZIEL" <<ENDE
[Desktop Entry]
Type=Application
Name=Setting Editor für V-Amp2
Name[en]=Setting Editor for V-Amp2
Comment=Presets für den Behringer V-AMP 2 bearbeiten
Comment[en]=Edit presets of the Behringer V-AMP 2
Exec="$ORT/start.sh"$OPTION
Icon=$ORT/app/icon.svg
Terminal=$TERMINAL
Categories=AudioVideo;Audio;Midi;
ENDE
echo "Setting Editor für V-Amp2 steht jetzt im Startmenü."
