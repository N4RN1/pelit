#!/bin/bash
# Sulkee tarpeettoman SSH:n ja lisää sivuille suojaotsakkeet. Aja rootina, voi ajaa uudelleen.
# SSH takaisin: rm /etc/ssh/sshd_config.d/00-kovennus.conf; systemctl enable --now ssh
set -e
[ "$(id -u)" = 0 ] || { echo "Aja rootina"; exit 1; }
# Jos SSH joskus avataan, root ja salasanat eivät silti kelpaa
mkdir -p /etc/ssh/sshd_config.d
printf 'PermitRootLogin no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\n' > /etc/ssh/sshd_config.d/00-kovennus.conf
sshd -t || { rm /etc/ssh/sshd_config.d/00-kovennus.conf; echo "VIRHE: ssh-asetus peruttu"; exit 1; }
systemctl disable --now ssh.service ssh.socket 2>/dev/null || true
C=/etc/caddy/Caddyfile
if ! grep -q X-Frame-Options "$C"; then
  cp "$C" "$C.ennen-kovennusta"
  sed -i 's/^\theader X-Content-Type-Options nosniff$/&\n\theader X-Frame-Options SAMEORIGIN\n\theader Referrer-Policy strict-origin-when-cross-origin\n\theader Strict-Transport-Security max-age=15552000/' "$C"
  if caddy validate --adapter caddyfile --config "$C" >/dev/null 2>&1; then systemctl reload caddy; else cp "$C.ennen-kovennusta" "$C"; echo "VIRHE: Caddyfile palautettu"; exit 1; fi
fi
sleep 2
echo "ssh: $(systemctl is-active ssh.service) / $(systemctl is-enabled ssh.service 2>/dev/null)"
echo "portti 22: $(ss -tlnH 'sport = :22' | wc -l) kuuntelijaa"
echo "caddy: $(systemctl is-active caddy), otsakkeita $(grep -cE 'X-Frame|Referrer|Strict' "$C")"
echo "pelipalvelin: $(systemctl is-active pelipalvelin)"
echo VALMIS
