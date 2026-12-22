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

const LANDS = [{
  id: 'jarvi', name: 'Järvimaa', sub: 'Kesäyö, tyynet vedet ja rauhalliset vastustajat',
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
}];
// Tähdet bitteinä: 1 = voitto, 2 ja 4 = lisätavoitteet
const starsOf = (foe, g) => (g.over && lead(g) > 0 ? 1 : 0) | (foe.goals[0].f(g) ? 2 : 0) | (foe.goals[1].f(g) ? 4 : 0);
const countStars = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
const config = (foe, seed) => ({ np: 2, short: false, aito: false, v: 2, ...foe.cfg, seed });
root.KAMPANJA = { LANDS, starsOf, countStars, config, foe: id => LANDS.flatMap(l => l.foes).find(f => f.id === id) };
if (typeof module !== 'undefined') module.exports = root.KAMPANJA;
})(typeof self !== 'undefined' ? self : globalThis);
