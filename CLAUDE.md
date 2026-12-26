# Aarnin pelit – ohjeet Claudelle

Säännöt koskevat aina kaikkea, mikä liittyy palvelimeen: palvelin, etusivu, kaikki nykyiset pelit (Impostori, Ruskamaa, Kartturi) ja kaikki uudet.

## Aliagentit
- Sonnet-aliagentteja saa käyttää kysymättä, enintään kolmea.
- Vain yksinkertaisiin tehtäviin, joista Sonnet selviää, ja vain kun se säästää usagea (esim. käännökset). Muuten ei yhtään.

## Julkaisu
- Push main-haaraan riittää: palvelin hakee muutokset noin 3 minuutin välein. Tarkista `tila.json`-tiedoston `versio`.
- Nosta `?v=N` tiedostossa `ruskamaa/index.html` aina, kun Ruskamaan tiedostot muuttuvat.
- Älä laita repoon salaisuuksia. Repo on julkinen.

## Ruskamaa
- Tekstit kirjoitetaan koodiin suomeksi. Lisää jokaiselle uudelle tekstille käännös kaikkiin tiedostoihin `ruskamaa/kieli/*.json`. Nimi Ruskamaa ei käänny.
- Tilojen nimet: Pelaa, Kulkijan polku, Pulmat.
- Kulkijan polulla käytetään vain aitoja laattoja (`aito: true`). Säännöt seuraavat alkuperäistä lautapeliä: siirrolla vapautuva kulkija on käytettävissä vasta seuraavalla omalla vuorolla.
- Uudet laatat lisätään `DEF`-listan loppuun, jotta tallennetut pelit ja pulmat toistuvat samoina.
- Äänet tehdään tiedostossa `tyokalut/aanet.py` ja soitetaan funktiolla `snd('nimi', kohta)`. Ei valmiita äänitteitä.

## Kartturi
- Kunnat harjoitellaan oletuksena maakunta kerrallaan, ja kartalla näkyy vain se maakunta (Aarnin siskon toive).
- Oulun vaakunaa ei lisätä ilman kaupungin lupaa.
- Tilojen nimet: Aseta kartalle, Yhdistä vaakunat, Etsi kartalta, Nimeä alue, Vaakuna kartalle, Tunnista vaakuna.
- Peli ei saa paljastaa vastausta: raahattavana on vain nimi ja nasta, ei alueen muotoa, ja vastauksen ei pidä selvitä poissulkemalla. Väärä arvaus ei näytä oikeaa vastausta eikä kerro, mikä väärä alue on. Vastauksen näkee vain painamalla Näytä.
- Nosta `?v=N` tiedostossa `kartturi/index.html`, kun pelin tiedostot muuttuvat.
- Maailma-välilehdellä on vain maat ja tilat Aseta kartalle, Nimeä alue ja Etsi kartalta. Kun `maailma.js` muuttuu, nosta sen `?v=N` tiedostossa `kartturi/peli.js`.
- Tulostaulu: palvelin arpoo kysymykset ja mittaa ajan. Selain ei saa koskaan lähettää aikaa eikä pisteitä. Jos vastausten väliset viiveet pelissä muuttuvat, tarkista `PACE` tiedostosta `palvelin/tulokset.js`.

## Fragprint (repo `cs2-coach`)
- Koodi on yksityisessä repossa `cs2-coach`. Tässä repossa on vain sen asennus (`palvelin/cs2.sh` ja `palvelin/cs2/`), eikä salaisuuksia.
- Palvelin hakee uuden version itse viiden minuutin välein ja palauttaa vanhan, jos uusi ei toimi. Asennusta ei tarvitse ajaa uudelleen, paitsi jos `palvelin/cs2/` muuttuu.
