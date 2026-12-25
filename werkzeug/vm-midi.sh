#!/bin/sh
# Reicht das USB-MIDI-Interface (fc02:0101) auf USB-Ebene an die Windows-VM durch und holt es zurück. Gilt nur, bis die VM ausgeht.
# Aufruf: werkzeug/vm-midi.sh an|aus|status      Andere VM: VM=name werkzeug/vm-midi.sh an
VM=${VM:-win10-tascam}
V="virsh -c qemu:///system"
DATEI=$(mktemp) || exit 1; trap 'rm -f "$DATEI"' EXIT
da() { $V dumpxml "$VM" | grep -q "$1"; }
# Wirklich drin? Der Eintrag allein genügt nicht: Manchmal behält Linux das Gerät trotzdem.
drin() { $V qemu-monitor-command "$VM" --hmp "info usb" | grep -q "Product USB MIDI Interface"; }
cat > "$DATEI" <<ENDE
<hostdev mode='subsystem' type='usb' managed='yes'><source><vendor id='0xfc02'/><product id='0x0101'/></source></hostdev>
ENDE
case "$1" in
  an) if pgrep -f 'vamp-editor|vamp2-editor-(chrome|edge)' >/dev/null; then echo "Bitte zuerst den Editor unter Linux schließen."; exit 1; fi
      for i in 1 2 3; do
        da "id='0xfc02'" && ! drin && $V detach-device "$VM" "$DATEI" --live >/dev/null && sleep 2
        drin || $V attach-device "$VM" "$DATEI" --live >/dev/null || { echo "Kein USB-Anschluss frei? Dann im VM-Fenster umleiten: Virtuelle Maschine > USB-Gerät umleiten."; exit 1; }
        sleep 3; drin && { echo "Interface ist in der VM $VM"; exit 0; }
      done
      echo "Das Interface kommt in der VM nicht an. Bitte einmal ab- und wieder anstecken."; exit 1;;
  aus) $V detach-device "$VM" "$DATEI" --live;;
  status) drin && echo "Interface ist in der VM $VM" || echo "Interface ist nicht in der VM $VM";;
  *) sed -n '2,3p' "$0"; exit 1;;
esac
