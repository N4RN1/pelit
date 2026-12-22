/* Ruskamaa – kampanja: maat, haastajat ja tavoitteet. Ei piirtämistä, joten toimii myös Nodessa. */
(function (root) {
'use strict';
const { C, R, F, M } = root.RM || require('./engine.js');
const made = (g, k) => g.done.filter(d => d.k === k && !d.recall && d.win.includes(0));
const lead = g => g.S.score[0] - g.S.score[1];
// live: tavoite voi täyttyä kesken pelin. Muut lasketaan, kun peli on ohi.
const city = n => ({ t: `Valmista vähintään ${n} laatan linnake`, live: 1, f: g => made(g, C).some(d => d.n >= n) });
const cities = n => ({ t: `Valmista ${n} linnaketta`, live: 1, f: g => made(g, C).length >= n });
const road = n => ({ t: `Valmista vähintään ${n} laatan tie`, live: 1, f: g => made(g, R).some(d => d.n >= n) });
const circle = () => ({ t: 'Ympäröi kirkko tai leikkipuisto kokonaan (9 p)', live: 1, f: g => g.done.some(d => d.k >= M && !d.recall && d.win.includes(0)) });
const field = n => ({ t: `Saa pelloista vähintään ${n} pistettä`, f: g => g.over && g.stats[0].field >= n });
const margin = n => ({ t: `Voita vähintään ${n} pisteellä`, f: g => g.over && lead(g) >= n });
const share = who => ({ t: `Saa pisteitä linnakkeesta, jossa on myös ${who} kulkija`, f: g => g.done.some(d => d.k === C && d.win.includes(0) && d.ps.includes(1)) || g.over && g.final.some(e => e.k === C && e.win.includes(0) && e.f.ps.some(q => q.p === 1)), live: 1 });

const hold = n => ({ t: `Pidä lopussa vähintään ${n} kulkijaa kädessä`, f: g => g.over && g.S.left[0] >= n });
const douse = n => ({ t: n > 1 ? `Pelasta ${n} savuavaa ruutua laatalla` : 'Aseta laatta savuavaan ruutuun', live: 1, f: g => g.doused[0] >= n });

const LANDS = [{
  id: 'jarvi', name: 'Järvimaa', ine: 'Järvimaan', river: 12, rule: '',
  foes: [
    { id: 'aino', name: 'Aino', gen: 'Ainon', job: 'Marjastaja', col: 'puna',
      style: 'Asettaa kulkijan heti, kun voi, ja tekee paljon pientä.', weak: 'Aino innostuu helposti ja unohtaa säästää kulkijoita loppupeliin.',
      hi: 'Oletko uusi täällä? Minäkin pelaan ihan mutulla.', win: 'Hups, ämpäri kaatui ja kulkijat loppuivat. Hyvin pelattu!', lose: 'Voitinko minä? Pelataan heti toinen!',
      cfg: { max: 24, river: true, hermit: false, farm: false }, goals: [city(4), margin(15)],
      ai: { w: { hand: 0, city: .8 }, opp: 0, sd: 3.4 } },
    { id: 'veikko', name: 'Veikko', gen: 'Veikon', job: 'Postinkantaja', col: 'kelta',
      style: 'Rakentaa pitkiä teitä ja valmistaa ne varmasti.', weak: 'Veikko katsoo vain tietä eteensä. Linnakkeet hän ohittaa olankohautuksella.',
      hi: 'Posti kulkee, kun tie on valmis. Aloitetaanko?', win: 'Tie oli pitkä, mutta sinä olit perillä ensin.', lose: 'Perillä ajoissa, niin kuin aina.',
      cfg: { max: 28, river: true, hermit: false, farm: true }, goals: [road(5), field(6)],
      ai: { w: { road: 2.2, city: .45, field: .5 }, opp: 0, sd: 1.6 } },
    { id: 'lempi', name: 'Lempi', gen: 'Lempin', job: 'Suntio', col: 'violetti',
      style: 'Kerää kirkot ja leikkipuistot ja täyttää niiden ympäristöä.', weak: 'Lempi viihtyy kirkkojen luona eikä juuri muista, että pellotkin tuottavat.',
      hi: 'Kellot soivat kuudelta. Ehdimme pelata yhden.', win: 'Sinulle soitetaan tänään kelloja.', lose: 'Rauhallinen käsi voittaa kiireisen.',
      cfg: { max: 32, river: true, hermit: true, farm: true }, goals: [circle(), cities(3)],
      ai: { w: { circle: 2.6, city: .8, road: .8, field: .3 }, opp: 0, sd: .8 } },
    { id: 'taisto', name: 'Taisto', gen: 'Taiston', job: 'Hirsimestari', col: 'musta',
      style: 'Rakentaa valtavia linnakkeita eikä tyydy pieneen.', weak: 'Taisto aloittaa aina uutta ja suurempaa. Vanhat linnat saattavat unohtua kesken.',
      hi: 'Pienet linnat ovat linnunpönttöjä. Katso ja opi.', win: 'Katto jäi puuttumaan. Taas.', lose: 'Kyllä siitä linna tuli!',
      cfg: { max: 36, river: true, hermit: true, farm: true }, goals: [city(5), share('Taiston')],
      ai: { w: { city: 1.4, road: .7, field: 1.1 }, opp: .3, sd: .1, max: 4 } },
    { id: 'ahti', name: 'Ahti', gen: 'Ahtin', job: 'Järven vartija', col: 'vihrea', boss: true,
      style: 'Laskee pussin laatat ja pelaa kaikkea hyvin.', weak: 'Ahti tuijottaa omaa kuvaansa vedenpinnasta. Muiden puuhia hän ei juuri huomaa.',
      hi: 'Neljä voitit, sanovat kaislat. Järvi ei hätäile.', win: 'Järvi on tyyni. Se on nyt sinun.', lose: 'Aallot palaavat aina rantaan. Palaa sinäkin.',
      cfg: { max: 45, river: true, hermit: true, farm: true }, goals: [field(12), margin(10)],
      ai: { opp: .12, sd: 0 } },
  ],
}, {
  id: 'aavikko', name: 'Aavikko', ine: 'Aavikon', river: 0, rule: 'Kummallakin on vain neljä kulkijaa. Mieti tarkkaan, minne ne lähetät.',
  foes: [
    { id: 'hilma', name: 'Hilma', gen: 'Hilman', job: 'Kasvitutkija', col: 'vihrea',
      style: 'Makaa mieluiten pellolla ja odottaa kukintaa.', weak: 'Hilma asettuu pellolle jo aamulla, eikä sieltä niin vain nousta.',
      hi: 'Hiljaa, tämä kukkii kerran vuodessa.', win: 'Sinulla on viherpeukalo. Täällä!', lose: 'Kärsivällisyys kukkii lopulta.',
      cfg: { max: 36, men: 4, hermit: false, farm: true }, goals: [field(9), margin(12)], ai: { w: { field: 1.9, road: .8 }, opp: 0, sd: .8 } },
    { id: 'urho', name: 'Urho', gen: 'Urhon', job: 'Karavaanari', col: 'puna',
      style: 'Vie tien vaikka maailman ääriin.', weak: 'Urho kulkee niin pitkälle, ettei huomaa mitä hänen takanaan rakennetaan.',
      hi: 'Seuraava kaivo on kolmen päivän päässä. Lähdetäänkö?', win: 'Oikaisit. Kunnioitan sitä.', lose: 'Karavaani kulkee aina perille.',
      cfg: { max: 40, men: 4, hermit: false, farm: true }, goals: [road(6), cities(3)], ai: { w: { road: 1.9, city: .75, field: .8 }, opp: .1, sd: .8 } },
    { id: 'selma', name: 'Selma', gen: 'Selman', job: 'Kelloseppä', col: 'violetti',
      style: 'Säästää kulkijansa ja odottaa oikeaa hetkeä.', weak: 'Selma odottaa täydellistä hetkeä. Joskus se menee ohi.',
      hi: 'Hiekka valuu. Minulla ei ole kiire, onko sinulla?', win: 'Aika loppui minulta kesken. Harvinaista.', lose: 'Kaikella on aikansa.',
      cfg: { max: 44, men: 4, hermit: true, farm: true }, goals: [hold(2), city(5)], ai: { w: { hand: 1.9 }, opp: .2, sd: .5 } },
    { id: 'jalo', name: 'Jalo', gen: 'Jalon', job: 'Kaivonkaivaja', col: 'musta',
      style: 'Sulkee linnat pieninä ja ottaa kulkijan heti takaisin.', weak: 'Jalo tyytyy vähään. Suuret suunnitelmat hän jättää muille.',
      hi: 'Pieni kuoppa kerrallaan, niin vesi löytyy.', win: 'Kaivoit syvemmältä kuin minä.', lose: 'Monta pientä on enemmän kuin yksi suuri.',
      cfg: { max: 48, men: 4, hermit: true, farm: true }, goals: [city(6), circle()], ai: { w: { city: .85 }, quick: 4, opp: .25, sd: .2 } },
    { id: 'dyyni', name: 'Dyyni', gen: 'Dyynin', job: 'Hiekan haltija', col: 'kelta', boss: true,
      style: 'Hiipii pelloille ja peittää jälkesi.', weak: 'Dyynin hiekka karttaa kirkkoja. Kellojen ääni häiritsee sen unta.',
      hi: 'Tuhat kulkijaa on kysynyt minulta tietä. Olen niellyt kaikki tiet.', win: 'Tuuli kääntyi. Aavikko muistaa nimesi.', lose: 'Jälkesi ovat jo kadonneet.',
      cfg: { max: 56, men: 4, hermit: true, farm: true }, goals: [field(12), margin(8)], ai: { w: { circle: .35, field: 1.15 }, opp: .8, sd: 0 } },
  ],
}, {
  id: 'tulivuori', name: 'Tulivuori', ine: 'Tulivuoren', river: 12, rule: 'Savuava ruutu sulkeutuu neljän siirron päästä, ellei siihen ehditä asettaa laattaa. Suljettuun ruutuun ei voi enää rakentaa.',
  foes: [
    { id: 'kerttu', name: 'Kerttu', gen: 'Kertun', job: 'Seppä', col: 'puna',
      style: 'Käy kimppuun heti ja takoo linnaa siinä sivussa.', weak: 'Kerttu lyö ensin ja laskee vasta sitten.',
      hi: 'Rauta on kuumaa. Alasimen ääreen!', win: 'Hyvä isku. Tuo tuntui.', lose: 'Taottu ja karkaistu.',
      cfg: { max: 28, lava: true, hermit: false, farm: true }, goals: [douse(1), cities(3)], ai: { w: { city: 1.15 }, opp: 1, sd: 1.5 } },
    { id: 'nestori', name: 'Nestori', gen: 'Nestorin', job: 'Nuohooja', col: 'vihrea',
      style: 'Tukkii linnasi ja nokeaa suunnitelmasi.', weak: 'Nestori näkee niin paljon vaivaa kiusaamiseen, että oma pesä jää nuohoamatta.',
      hi: 'Hups, taisin pudottaa nokea juuri siihen.', win: 'Puhtaaksi harjattu, minä siis.', lose: 'Mustaa valkoisella: voitin.',
      cfg: { max: 32, lava: true, hermit: true, farm: true }, goals: [road(5), margin(10)], ai: { w: { city: .75, road: .8, field: .8 }, opp: 1.7, sd: .5 } },
    { id: 'sade', name: 'Säde', gen: 'Säteen', job: 'Tulivuoritutkija', col: 'kelta',
      style: 'Valtaa tiet ja kiilaa väliin, kun silmä välttää.', weak: 'Säde ei malta jättää yhtään tietä tutkimatta, vaikka kannattaisi.',
      hi: 'Mittari on punaisella. Täydellinen päivä!', win: 'Tätä mallini ei ennustanut.', lose: 'Purkaus tuli täsmälleen ajallaan.',
      cfg: { max: 36, lava: true, hermit: true, farm: true }, goals: [douse(2), share('Säteen')], ai: { w: { road: 1.7, city: .9 }, opp: .9, sd: .25 } },
    { id: 'roihu', name: 'Roihu', gen: 'Roihun', job: 'Palomestari', col: 'violetti',
      style: 'Rynnii linnoihisi eikä pelkää kuumaa.', weak: 'Roihu tuijottaa liekkejä. Pellolla kytevää hän ei huomaa.',
      hi: 'Letkut suoriksi. Tänään sammutetaan sinut.', win: 'Pakko perääntyä. Hienoa työtä.', lose: 'Palo hallinnassa, pisteet myös.',
      cfg: { max: 40, lava: true, hermit: true, farm: true }, goals: [city(5), field(9)], ai: { w: { field: .3, city: 1.1 }, opp: .9, sd: 0 } },
    { id: 'hiisi', name: 'Hiisi', gen: 'Hiiden', job: 'Vuoren herra', col: 'hiili', boss: true,
      style: 'Näkee siirtosi ennen sinua ja iskee, kun olet varma voitosta.', weak: 'Hiisi hallitsee vuorta, muttei laavaa. Se kuumenee kummallekin.',
      hi: 'Järvi antoi periksi. Hiekka antoi periksi. Kivi ei anna.', win: 'Vuori vaikenee. Ensimmäistä kertaa.', lose: 'Tuhka laskeutuu. Tule takaisin, kun olet valmis.',
      cfg: { max: 46, lava: true, hermit: true, farm: true }, goals: [douse(2), margin(5)], ai: 3 },
  ],
}];
// Tähdet bitteinä: 1 = voitto, 2 ja 4 = lisätavoitteet
const starsOf = (foe, g) => (g.over && lead(g) > 0 ? 1 : 0) | (foe.goals[0].f(g) ? 2 : 0) | (foe.goals[1].f(g) ? 4 : 0);
const countStars = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
const config = (foe, seed) => ({ np: 2, short: false, aito: false, v: 2, river: false, ...(foe.cfg.lava ? { river: true } : {}), ...foe.cfg, seed });
const landOf = id => LANDS.find(l => l.foes.some(f => f.id === id));
root.KAMPANJA = { LANDS, landOf, starsOf, countStars, config, foe: id => LANDS.flatMap(l => l.foes).find(f => f.id === id) };
if (typeof module !== 'undefined') module.exports = root.KAMPANJA;
})(typeof self !== 'undefined' ? self : globalThis);
