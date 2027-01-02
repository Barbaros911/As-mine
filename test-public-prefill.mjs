/* LE FORMULAIRE PRÉ-REMPLI DEPUIS N'IMPORTE QUEL DÉPART (2 janvier 2027)
   Barbaros : « il faut qu'il le fasse pour tout, pour les gares, pour tout ».
   Éprouvé sur les LIENS des pages, tels qu'un visiteur les suit. Règle qui
   ne change pas : une gare est un lieu unique, elle est choisie ; un
   aéroport ou Disneyland ouvre sa liste, le client y choisit ; « Paris »
   laisse le champ vide, curseur dedans.
   Lancer : npx http-server -p 8099 -s .   puis   node test-public-prefill.mjs */
import { chromium } from 'playwright';
import fs from 'node:fs';
import vm from 'node:vm';
const BASE = 'http://127.0.0.1:8099';
const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d !== '' ? ' — ' + d : ''));
const bac = {}; vm.runInNewContext(fs.readFileSync('config.js', 'utf8'), { window: bac });
const J = c => ({ contentType: 'application/json', body: JSON.stringify(c) });
const DISNEY = { geometry: { coordinates: [2.7758, 48.8722] }, properties: { name: 'Disneyland Park', osm_key: 'tourism', osm_value: 'theme_park', postcode: '77700', city: 'Chessy', countrycode: 'FR' } };
const b = await chromium.launch();
async function ouvrir(q) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.erreurs = []; p.on('pageerror', e => p.erreurs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const u = decodeURIComponent(r.request().url());
    if (u.includes('photon')) return r.fulfill(J({ features: /disney/i.test(u) ? [DISNEY] : [] }));
    if (u.includes('data.gouv')) return r.fulfill(J({ features: /rivoli/i.test(u) ? [{ geometry: { coordinates: [2.36, 48.855] }, properties: { label: '10 Rue de Rivoli 75004 Paris', name: '10 Rue de Rivoli', postcode: '75004', city: 'Paris', type: 'housenumber' } }] : [] }));
    if (u.includes('osrm')) return r.fulfill(J({ routes: [{ distance: 43000, duration: 3000 }] }));
    return r.abort();
  });
  await p.goto(BASE + '/index.html?' + q, { waitUntil: 'load' }); await p.waitForTimeout(700);
  p.etat = () => p.evaluate(() => ({ de: document.getElementById('depart').value, vers: document.getElementById('arrivee').value,
    foyer: document.activeElement && document.activeElement.id, url: location.search,
    liste: ['departList', 'arriveeList'].filter(i => !document.getElementById(i).hidden && document.querySelector('#' + i + ' [role=option]')).join() }));
  return p;
}
/* 1. Chaque gare liée par la page « gare » est choisie, au bon endroit. */
const gares = [...new Set([...fs.readFileSync('transfert-gare-paris.html', 'utf8').matchAll(/&amp;de=([a-z-]+)"/g)].map(m => m[1]))];
check('la page des gares lie les neuf grandes gares', gares.length === bac.ELA_CONFIG.GRANDES_GARES.length, gares.join(', '));
await Promise.all(gares.map(async g => {
  const p = await ouvrir('src=fr-gare&de=' + g), e = await p.etat();
  check(`${g} : le départ est posé, sans terminal ni liste à ouvrir`, e.de.length > 8 && !e.liste && e.url === '', JSON.stringify(e));
  check(`${g} : aucune erreur`, !p.erreurs.length, p.erreurs.join(' | ')); await p.context().close();
}));
/* 2. Gare du Nord → Disneyland, jusqu'au prix : le forfait, et l'accueil. */
{ const p = await ouvrir('src=fr-gare-du-nord-disneyland&de=gare-du-nord&vers=disneyland'), e = await p.etat();
  check('gare du Nord → Disneyland : les deux bouts, et la liste de Disneyland ouverte', /Gare du Nord/.test(e.de) && e.vers === 'Disneyland Paris' && e.liste === 'arriveeList', JSON.stringify(e));
  await p.locator('#arriveeList [role=option]').first().click(); await p.click('#btnVoirPrix'); await p.waitForTimeout(1500);
  const f = bac.ELA_CONFIG.FORFAITS_PUBLICS.find(x => x.cle === 'disney').prix.berline;
  const prix = await p.locator('.veh-carte[data-cle="berline"]:not([data-eco]) .veh-prix').first().textContent();
  check('le prix est le forfait de Paris, preuve que la gare est bien à Paris', parseInt(prix, 10) === f, prix);
  check('l\'accueil en gare est annoncé', await p.locator('#resumeAccueil').isVisible()); await p.context().close(); }
/* 3. Paris : le champ reste vide, curseur dedans, et Disneyland s'ouvre après. */
{ const p = await ouvrir('de=paris&vers=disneyland'); let e = await p.etat();
  check('Paris → Disneyland : départ vide, curseur dedans', e.de === '' && e.foyer === 'depart' && e.vers === 'Disneyland Paris' && !e.liste, JSON.stringify(e));
  await p.type('#depart', '10 rue de rivoli', { delay: 8 }); await p.waitForTimeout(900);
  await p.locator('#departList [role=option]').first().click(); await p.waitForTimeout(700); e = await p.etat();
  check('l\'adresse choisie, la liste de Disneyland s\'ouvre', e.liste === 'arriveeList' && /Rivoli/.test(e.de), JSON.stringify(e)); await p.context().close(); }
/* 4. Le retour, l'ancienne forme, et ce qu'on ne connaît pas. */
for (const [q, juge, nom] of [
  ['de=disneyland&vers=gare-du-nord', e => e.de === 'Disneyland Paris' && /Gare du Nord/.test(e.vers) && e.liste === 'departList', 'Disneyland → gare du Nord'],
  ['de=disneyland&vers=paris', e => e.de === 'Disneyland Paris' && e.vers === '' && e.liste === 'departList', 'Disneyland → Paris'],
  ['aeroport=cdg&sens=depart&vers=disneyland', e => e.de === 'CDG' && e.vers === 'Disneyland Paris' && e.liste === 'departList', 'ancienne forme, CDG → Disneyland'],
  ['aeroport=cdg&sens=arrivee&vers=disneyland', e => e.vers === 'CDG' && e.de === 'Disneyland Paris' && e.liste === 'arriveeList', 'ancienne forme, Disneyland → CDG'],
  ['de=<b>x</b>&vers=disneyland', e => e.de === '' && e.vers === '' && !e.liste && e.url === '', 'un lieu inconnu n\'écrit rien'],
  ['de=constructor&vers=disneyland', e => e.de === '' && e.vers === '', 'un mot du langage non plus'],
]) { const p = await ouvrir(q), e = await p.etat(); check(nom, juge(e) && !p.erreurs.length, JSON.stringify(e) + p.erreurs.join()); await p.context().close(); }
await b.close();
console.log(`\n=== test-public-prefill : ${ok.length} réussis, ${ko.length} échecs ===`);
ko.forEach(t => console.log('  ✘ ' + t)); process.exit(ko.length ? 1 : 0);
