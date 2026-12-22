# pelit

Aarnin pelit. Palvelin hakee tämän repon muutaman minuutin välein.

- `ruskamaa/` – laatanlaskupeli: yksin tietokonetta vastaan tai netissä 2–6 pelaajaa
- `impostori/` – seurapeli
- `palvelin/server.js` – nettipelien palvelin (Node, ei riippuvuuksia), osoitteissa `/api/*`
- `palvelin/asenna.sh` – palvelimen kertaluonteinen asennus

Kun `server.js` tai `ruskamaa/engine.js` muuttuu, palvelin käynnistyy itse uudelleen, ja kesken olevat pelit jatkuvat.
Jos sääntöihin tai laattoihin tulee muutos, kesken olevat pelit eivät välttämättä aukea.
