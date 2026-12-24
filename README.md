# pelit

Aarnin pelit. Palvelin hakee tämän repon muutaman minuutin välein.

- `ruskamaa/` – laatanlaskupeli: yksin tietokonetta vastaan tai netissä 2–5 pelaajaa
  - `kampanja.js` – Kulkijan polun maat, haastajat, pelityylit ja tavoitteet; `kartta.js` – kasvot ja kartat
  - `i18n.js` ja `kieli/` – kielet (suomi, englanti, kiina, hindi, espanja, ranska); suomi on lähdekieli
  - `aanet/` – äänet, jotka `tyokalut/aanet.py` laskee
  - `puzzle.js` – pulmien tarkka ratkaisija ja generaattori; `puzzlet.json` – 450 valmista pulmaa
- `impostori/` – seurapeli
- `molari/` – jääkiekon torjuntapeli (3D, yksin, loputon torjuntaputki: vaikeus kasvaa putken mukana). `peli.js` on koko peli, `three.min.js` on Three.js 0.188:sta koottu kirjasto. Nosta `?v=N` tiedostossa `molari/index.html`, kun `peli.js` muuttuu
- `kartturi/` – Suomen maakuntien, kuntien ja kaupunkien opettelupeli. `peli.js` on koko peli, `data.js` on valmiiksi laskettu kartta-aineisto, `vaakunat/` sisältää vaakunat kuntanumeroilla (`m` + numero = maakunta). Nosta `?v=N` tiedostossa `kartturi/index.html`, kun tiedostot muuttuvat
  - `maailma.js` on maailmankartta (tehdään skriptillä `tyokalut/kartturi/maailma.mjs`), ja se ladataan vasta Maailma-välilehdellä
  - `palvelin/tulokset.js` on tulostaulu. Tulokset ovat palvelimella tiedostossa `kartturi-tulokset.json`, eivät repossa
  - `tyokalut/kartturi/` – skriptit, joilla `data.js`, vaakunat ja kansi tehtiin; kuntaliitokset lisätään tiedostoon `geo.py`
- `palvelin/server.js` – nettipelien palvelin (Node, ei riippuvuuksia), osoitteissa `/api/*`
- `palvelin/paiva.js` – laskee joka päivälle uuden päivän pulman (`/api/ruskamaa/paiva`)
- `palvelin/push.js` – vuoroilmoitukset (Web Push)
- `palvelin/tarkista.sh` – turvatarkistus, joka vain lukee
- `palvelin/kovenna.sh` – sulkee SSH:n ja lisää suojaotsakkeet
- `palvelin/asenna.sh` – palvelimen kertaluonteinen asennus

Kun `server.js` tai `ruskamaa/engine.js` muuttuu, palvelin käynnistyy itse uudelleen, ja kesken olevat pelit jatkuvat.
Jos sääntöihin tai laattoihin tulee muutos, kesken olevat pelit eivät välttämättä aukea.

Kuntien vaakunat `ruskamaa/vaakunat.webp`: Wikimedia Commons, PD-Coa-Finland (Kempele, Tyrnävä, Liminka, Muhos, Ii, Kuusamo, Rovaniemi, Joensuu, Hailuoto, Kajaani).

Kartturin aineistot: kuntarajat ja järvet Maanmittauslaitos (CC BY 4.0; rajat paketista tomimick/mapcolorizer, MIT), kuntajako 2026 ja väkiluvut 2022 Tilastokeskus (paketista rOpenGov/geofi), naapurimaat Natural Earth, vaakunat Wikimedia Commons (PD-Coa-Finland). Oulun vaakuna puuttuu tarkoituksella, koska kaupunki vaatii sen käyttöön luvan. Maailman maat: Natural Earth (public domain).
