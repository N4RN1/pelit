#!/bin/bash
# Turvatarkistus: vain lukee, ei muuta mitään. Aja rootina: bash /srv/sisalto/www/palvelin/tarkista.sh
export LC_ALL=C SYSTEMD_PAGER= PAGER=cat
o() { echo "== $1"; }
o "palomuuri"; ufw status verbose | grep -vE '^$|^--|^New|^Logging'
o "kuuntelevat portit"; ss -tulnpH | awk '{print $1,$5,$7}' | cut -c1-90
o "ssh"; sshd -T 2>/dev/null | grep -E '^(permitrootlogin|passwordauthentication|port) ' || echo "ei asennettu"
o "tunnukset, joilla on kuori tai uid 0"; awk -F: '$3==0||$7~/(ba|z|da)?sh$/{print $1,$3,$7}' /etc/passwd
o "tunnukset, joilla on salasana"; awk -F: '$2!~/^[!*]/{print $1}' /etc/shadow | xargs
o "ssh-avaimet"; find /root /home /srv -name authorized_keys -size +0 2>/dev/null | xargs -r wc -l
o "kirjautumiset"; journalctl -q -o short-iso _COMM=login _COMM=sshd _COMM=sshd-session 2>/dev/null | grep -E 'session opened|ROOT LOGIN|Accepted' | tail -n 6 | cut -c1-110
o "paivitykset"; echo "odottaa: $(apt-get -s upgrade 2>/dev/null | grep -c ^Inst)"; systemctl is-enabled unattended-upgrades apt-daily-upgrade.timer | xargs
grep -hE 'Packages that|No packages|ERROR' /var/log/unattended-upgrades/unattended-upgrades.log 2>/dev/null | tail -n 2 | cut -c1-140
o "ajastukset"; systemctl list-timers --no-legend | awk '{print $(NF-1)}' | xargs; ls /etc/cron.d /var/spool/cron/crontabs 2>/dev/null | xargs
o "kaatuneet palvelut"; systemctl --failed --no-legend | cut -c1-90
o "muuttuneet ohjelmatiedostot"; dpkg -V 2>/dev/null | grep -v ' c /' | head -n 6
o "oikeudet"; stat -c '%U %a %n' /etc/caddy/Caddyfile /usr/local/bin/* /usr/local/sbin/* /srv/sisalto/www
systemd-analyze security pelipalvelin hae-sisalto caddy --no-pager 2>/dev/null | grep -E 'Overall' | cut -c1-90
