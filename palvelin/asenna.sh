#!/bin/bash
# Pelipalvelimen asennus. Aja kerran rootina: bash /srv/sisalto/www/palvelin/asenna.sh
# Voi ajaa uudelleen turvallisesti. Pelien paivitykset eivat tarvitse tata.
set -e
[ "$(id -u)" = 0 ] || { echo "Aja rootina"; exit 1; }
export DEBIAN_FRONTEND=noninteractive
apt-get -q update
apt-get -qy install --no-install-recommends nodejs
cat > /etc/systemd/system/pelipalvelin.service <<'X'
[Unit]
Description=Aarnin pelipalvelin
After=network.target
StartLimitIntervalSec=0
[Service]
ExecStart=/usr/bin/node /srv/sisalto/www/palvelin/server.js
Environment=PORT=8080
DynamicUser=yes
StateDirectory=pelipalvelin
Restart=always
RestartSec=2
MemoryMax=500M
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
[Install]
WantedBy=multi-user.target
X
systemctl daemon-reload
systemctl enable pelipalvelin
systemctl restart pelipalvelin
C=${CADDYFILE:-/etc/caddy/Caddyfile}
if ! grep -q 'handle /api/\*' "$C"; then
  cp "$C" "$C.vanha"
  sed -i '0,/^\thandle /s//\thandle \/api\/* {\n\t\treverse_proxy 127.0.0.1:8080\n\t}\n\thandle /' "$C"
  # Pakkaus pidattaisi pelin reaaliaikaisia viesteja, joten /api/* ohittaa sen
  sed -i 's/^\tencode gzip$/\t@pakkaa not path \/api\/*\n\tencode @pakkaa gzip/' "$C"
  if ! caddy validate --adapter caddyfile --config "$C" >/dev/null 2>&1; then cp "$C.vanha" "$C"; echo "VIRHE: Caddyfile palautettu"; exit 1; fi
fi
systemctl reload caddy
sleep 3
node -e 'fetch("http://127.0.0.1:8080/api/tila").then(r=>r.text()).then(t=>console.log(t+"\nVALMIS"))'
