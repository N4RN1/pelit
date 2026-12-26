#!/bin/bash
# Fragprintin (ent. CS2 Coach) asennus Debian 13 -palvelimelle. Aja kerran rootina. Voi ajaa uudelleen turvallisesti: tietoihin ei kosketa.
# Koodi tulee yksityisestä GitHub-reposta. Palvelin tekee itselleen avaimen, jolla repoa voi vain lukea.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Aja rootina"; exit 1; }
T="$(cd "$(dirname "$0")" && pwd)"
REPO=${REPO:-N4RN1/cs2-coach}; NIMI=${NIMI:-fragprint.org}; VANHA=${VANHA:-cs2.62-83-194-227.sslip.io}; IP=${IP:-62.83.194.227}; YLLAPITAJA=${YLLAPITAJA:-76561199470486302}
K=/opt/cs2coach; C=/etc/caddy/Caddyfile; export DEBIAN_FRONTEND=noninteractive
# Varmenteen saa vasta, kun nimi osoittaa tänne. Tarkistetaan ennen kuin mihinkään kosketaan: vanha osoite toimii siihen asti
N4=$(getent ahostsv4 "$NIMI" | awk '{print $1}' | sort -u | xargs || true); N6=$(getent ahostsv6 "$NIMI" | awk '$1 !~ /^::ffff:/{print $1}' | sort -u | xargs || true)
if [ "$N4" != "$IP" ] || [ -n "$N6" ]; then
  echo "$NIMI ei osoita vielä tänne. Nyt: ${N4:-ei mitään} $N6"; echo "Pitää olla vain: $IP. Mitään ei muutettu. Odota hetki ja aja uudelleen."; exit 1
fi
echo "1/6 ohjelmat"; apt-get -q update >/dev/null; apt-get -qy install --no-install-recommends python3-venv git openssh-client curl >/dev/null
echo "2/6 tunnukset ja kansiot"
getent group cs2jono >/dev/null || groupadd -r cs2jono
id cs2coach >/dev/null 2>&1 || useradd -r -U -d /nonexistent -s /usr/sbin/nologin -G cs2jono cs2coach
id cs2rakenna >/dev/null 2>&1 || useradd -r -U -d /nonexistent -s /usr/sbin/nologin cs2rakenna
id cs2lukija >/dev/null 2>&1 || useradd -r -g cs2jono -d /nonexistent -s /usr/sbin/nologin cs2lukija
install -d -m 755 $K $K/julkinen; install -d -m 755 -o cs2rakenna -g cs2rakenna $K/venvit; install -d -m 700 $K/avain; install -d -m 750 -o cs2coach -g cs2coach /var/lib/cs2coach
install -d -m 2770 -o cs2coach -g cs2jono /var/lib/cs2-jono /var/lib/cs2-jono/tulo /var/lib/cs2-jono/luku /var/lib/cs2-jono/lahto
install -d -m 755 /etc/cs2coach; printf 'OSOITE=https://%s\nYLLAPITAJA=%s\nPORTTI=8730\n' "$NIMI" "$YLLAPITAJA" > /etc/cs2coach/ymparisto; chown root:cs2coach /etc/cs2coach/ymparisto; chmod 640 /etc/cs2coach/ymparisto
echo "3/6 sivutustiedosto"
if [ -z "$(swapon --show --noheadings)" ]; then
  [ -f /swapfile ] || { fallocate -l 3G /swapfile; chmod 600 /swapfile; mkswap /swapfile >/dev/null; }
  swapon /swapfile; grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/60-cs2.conf; sysctl -q -p /etc/sysctl.d/60-cs2.conf
fi
echo "4/6 palvelut"
install -m 644 "$T"/cs2coach.service "$T"/cs2-lukija.service "$T"/cs2-paivita.service "$T"/cs2-paivita.timer /etc/systemd/system/; install -m 755 "$T"/cs2-paivita /usr/local/sbin/cs2-paivita
systemctl daemon-reload; systemctl -q enable cs2coach cs2-lukija
echo "5/6 osoite https://$NIMI"
caddy validate --adapter caddyfile --config "$C" >$K/caddy.log 2>&1 || { tail -n 3 $K/caddy.log; echo "VIRHE: Caddyn nykyinen asetus on jo rikki. En koske siihen."; exit 1; }
B=$(mktemp -d); cp -a "$C" "$B/Caddyfile"; [ -f /etc/caddy/cs2.caddy ] && cp -a /etc/caddy/cs2.caddy "$B/"
sed "s/@NIMI@/$NIMI/g; s/@VANHA@/$VANHA/g" "$T/cs2.caddy" > /etc/caddy/cs2.caddy; chmod 644 /etc/caddy/cs2.caddy
grep -q '^import /etc/caddy/cs2.caddy' "$C" || printf '\nimport /etc/caddy/cs2.caddy\n' >> "$C"
if ! caddy validate --adapter caddyfile --config "$C" >$K/caddy.log 2>&1; then
  tail -n 3 $K/caddy.log; cp -a "$B/Caddyfile" "$C"; if [ -f "$B/cs2.caddy" ]; then cp -a "$B/cs2.caddy" /etc/caddy/; else rm -f /etc/caddy/cs2.caddy; fi
  echo "VIRHE: Caddyn asetus palautettu siksi, mikä se oli ennen tätä ajoa"; exit 1
fi
rm -rf "$B"
systemctl reload caddy
echo "6/6 koodi reposta $REPO"
[ -f $K/avain/id ] || ssh-keygen -q -t ed25519 -N '' -C cs2-coach-palvelin -f $K/avain/id
# GitHubin julkinen avain (docs.github.com, "GitHub's SSH key fingerprints")
echo 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > $K/avain/github
export GIT_SSH_COMMAND="ssh -i $K/avain/id -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$K/avain/github" GIT_TERMINAL_PROMPT=0
if [ ! -d $K/repo/.git ]; then git init -q -b main $K/repo; git -C $K/repo remote add origin "git@github.com:$REPO.git"; fi
git -C $K/repo remote set-url origin "git@github.com:$REPO.git"
if ! git -C $K/repo ls-remote -q origin main >/dev/null 2>&1; then
  install -m 644 $K/avain/id.pub $K/julkinen/avain.txt
  echo; echo "Avaa selaimessa https://$NIMI/avain.txt ja lisää sen rivi GitHubiin:"; echo "github.com/$REPO -> Settings -> Deploy keys -> Add deploy key (ei Allow write access)."; echo "Odotan tässä enintään tunnin."
  for _ in $(seq 360); do sleep 10; git -C $K/repo ls-remote -q origin main >/dev/null 2>&1 && break; done
  git -C $K/repo ls-remote -q origin main >/dev/null 2>&1 || { echo "Avainta ei vielä ole. Aja tämä uudelleen, kun se on lisätty."; exit 1; }
fi
rm -f $K/julkinen/avain.txt
/usr/local/sbin/cs2-paivita --pakko
systemctl -q enable --now cs2-paivita.timer
curl -fsS -m 20 --retry 12 --retry-delay 5 --retry-all-errors "https://$NIMI/terve" >/dev/null 2>&1 || { echo; echo "Palvelu on käynnissä, mutta https://$NIMI ei vastaa vielä. Kokeile selaimella 5 minuutin päästä."; exit 1; }
echo; echo "VALMIS: https://$NIMI"; free -m | awk 'NR==2{print "muistia vapaana " $7 " Mt"} NR==3{print "sivutus " $2 " Mt"}'
