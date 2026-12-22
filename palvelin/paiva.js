/* Päivän puzzle: jokaiselle päivälle lasketaan uusi loppupeli. Laskenta on omassa säikeessä,
   jotta nettipelit eivät nyi. Viikko vaikenee maanantaista sunnuntaihin. */
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const LEVEL = [[3, 1650, 2300], [1, 400, 800], [1, 750, 1100], [2, 850, 1200], [2, 1100, 1450], [2, 1300, 1900], [3, 1250, 1750]]; // su, ma, ti, ke, to, pe, la
if (!isMainThread) {
  const P = require('../ruskamaa/puzzle.js'), { d, key } = workerData, [L, lo, hi] = LEVEL[new Date(d + 'T12:00:00Z').getUTCDay()];
  let z = null; for (let i = 0; i < 4 && !(z && P.verify(z)); i++) z = P.make(crypto.createHash('sha256').update(key + d + i).digest().readUInt32LE(0), L, lo, hi, 90e3);
  parentPort.postMessage(z);
} else {
  const today = (add = 0) => new Date(Date.now() + add * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Helsinki' });
  module.exports = dir => {
    const F = path.join(dir, 'paivat.json'); let days = {}, busy = false; try { days = JSON.parse(fs.readFileSync(F, 'utf8')); } catch {}
    const make = d => new Promise(ok => { const w = new Worker(__filename, { workerData: { d, key: 'ruskamaa-' }, resourceLimits: { maxOldGenerationSizeMb: 160 } }); let z = null; w.on('message', m => z = m); w.on('error', e => console.error('puzzle:', e.message)); w.on('exit', () => ok(z)); });
    async function fill() { // tämä päivä, huominen ja edellinen viikko valmiiksi
      if (busy) return; busy = true;
      try { for (const a of [0, 1, -1, -2, -3, -4, -5, -6]) { const d = today(a); if (days[d]) continue; const z = await make(d); if (!z) continue; days[d] = { id: 'p' + d, ...z }; for (const k of Object.keys(days).sort().slice(0, -90)) delete days[k]; fs.writeFileSync(F + '.uusi', JSON.stringify(days)); fs.renameSync(F + '.uusi', F); } } catch (e) { console.error('puzzle:', e.message); } finally { busy = false; }
    }
    fill(); setInterval(fill, 10 * 60e3).unref();
    return { today, get: d => { const t = today(), k = d || t; return { tanaan: t, paivat: Object.keys(days).filter(q => q <= t).sort().slice(-31), pv: k, z: k <= t ? days[k] || null : null }; }, ok: () => !!days[today()] };
  };
}
