# pelit

Aarnin pelit. Palvelin hakee tämän repon muutaman minuutin välein.

- `ruskamaa/` – laatanlaskupeli: yksin tietokonetta vastaan tai netissä 2–5 pelaajaa
  - `kampanja.js` – kampanjan maat, haastajat, pelityylit ja tavoitteet; `kartta.js` – kasvot ja kartat
  - `puzzle.js` – puzzlejen tarkka ratkaisija ja generaattori; `puzzlet.json` – 450 valmista puzzlea
- `impostori/` – seurapeli
- `palvelin/server.js` – nettipelien palvelin (Node, ei riippuvuuksia), osoitteissa `/api/*`
- `palvelin/paiva.js` – laskee joka päivälle uuden päivän puzzlen (`/api/ruskamaa/paiva`)
- `palvelin/push.js` – vuoroilmoitukset (Web Push)
- `palvelin/asenna.sh` – palvelimen kertaluonteinen asennus

Kun `server.js` tai `ruskamaa/engine.js` muuttuu, palvelin käynnistyy itse uudelleen, ja kesken olevat pelit jatkuvat.
Jos sääntöihin tai laattoihin tulee muutos, kesken olevat pelit eivät välttämättä aukea.

Kuntien vaakunat `ruskamaa/vaakunat.webp`: Wikimedia Commons, PD-Coa-Finland (Kempele, Tyrnävä, Liminka, Muhos, Ii, Kuusamo, Rovaniemi, Joensuu, Hailuoto, Kajaani).
