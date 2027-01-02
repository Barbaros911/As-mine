/* BERLINE ÉCO ET VAN ÉCO (2 janvier 2027)
   Ce que Barbaros a demandé : les prix d'Odyssée Transfer, à l'euro, et pas
   un centime de changé sur Berline et Van. Les prix ci-dessous sont écrits
   À LA MAIN, relevés sur leur page de tarifs le jour de la demande.
   Règles durables : une Éco n'existe que sur un trajet de la table, et
   seulement si elle est moins chère ; la clé reste « berline » / « van » ;
   jamais d'Éco sur une page d'hôtel ; l'admin annonce le prix du site.
   Lancer : npx http-server -p 8099 -s .   puis   node test-eco.mjs */
import { chromium } from 'playwright';
import fs from 'node:fs';
import vm from 'node:vm';
const BASE = 'http://127.0.0.1:8099';
const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d !== '' ? ' — ' + d : ''));
const w = {}; const cx = vm.createContext({ window: w, console, setTimeout, clearTimeout, AbortController, fetch });
for (const f of ['config.js', 'itineraire-partage.js', 'prix.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), cx);
const C = w.ELA_CONFIG, P = w.ELA_PRIX;
const T = { grille: C.GRILLE_PUBLIQUE, forfaits: C.FORFAITS_PUBLICS, accueil: C.ACCUEIL_EUR };
const t = (a, k) => ({ lat: C.AEROPORTS[a].terminaux[k][0], lon: C.AEROPORTS[a].terminaux[k][1], label: k });
const com = (ville, codePostal, lat, lon) => ({ ville, codePostal, lat, lon, label: ville, pays: 'FR' });
const L = { paris: com('Paris', '75001', 48.8583, 2.3470), paris16: com('Paris', '75016', 48.86, 2.27), cdg: t('cdg', 'Terminal 2E'), orly: t('orly', 'Orly 4'),
  beauvais: t('beauvais', 'Terminal unique'), disney: { lat: 48.8722, lon: 2.7758, label: 'Disneyland' }, versailles: com('Versailles', '78000', 48.8049, 2.1204),
  cergy: com('Cergy', '95000', 49.036, 2.063), asnieres: com('Asnières-sur-Seine', '92600', 48.915, 2.285), lyon: com('Lyon', '69002', 45.757, 4.832), villeparisis: com('Villeparisis', '77270', 48.942, 2.614),
  stdenis: com('Saint-Denis', '97400', -20.88, 55.45) };
const [B, V] = C.GAMMES_ECO;
/* de, vers, distance, Berline Éco, Van Éco ; null = la catégorie ne se montre pas. */
for (const [de, vers, km, b, v] of [
  ['cdg', 'paris', 33.4, 69, 90], ['paris', 'cdg', 32, 69, 90], ['orly', 'paris', 16.6, 55, 80], ['paris', 'orly', 18.8, 55, 80],
  ['disney', 'paris', 42, 75, 110], ['paris', 'disney', 42, 75, 110], ['cdg', 'disney', 37.9, 69, 95], ['disney', 'cdg', 33, 69, 95],
  ['orly', 'disney', 49.6, 79, 119], ['disney', 'orly', 48, 79, 119], ['cdg', 'orly', 41, 75, 110], ['orly', 'cdg', 41, 75, 110],
  ['beauvais', 'paris', 87.6, 139, 190], ['paris', 'beauvais', 86, 139, 190], ['beauvais', 'disney', 125, 169, 209], ['cdg', 'beauvais', 88, 139, 190],
  ['orly', 'beauvais', 110, 179, null], ['paris', 'cergy', 36, 70, 90], ['orly', 'asnieres', 30, 60, 85], ['orly', 'villeparisis', 41, 85, null],
  ['paris', 'versailles', 20, null, null], ['paris', 'versailles', 25, null, 85], ['paris', 'paris16', 6, null, null], ['paris', 'paris16', 13, 40, 55],
  ['paris', 'lyon', 465, null, null], ['cdg', 'stdenis', 20, null, null], ['lyon', 'cdg', 460, null, null],
]) {
  check(`${de} → ${vers} (${km} km) : Berline Éco ${b ?? 'absente'}`, P.prixEco(T, B, km, L[de], L[vers]) === b, String(P.prixEco(T, B, km, L[de], L[vers])));
  check(`${de} → ${vers} (${km} km) : Van Éco ${v ?? 'absent'}`, P.prixEco(T, V, km, L[de], L[vers]) === v, String(P.prixEco(T, V, km, L[de], L[vers])));
}
check('les prix normaux validés le 2/1/2027 (van Orly 90 €)', JSON.stringify([['cdg', 'paris', 33.4], ['orly', 'paris', 17], ['disney', 'paris', 42], ['cdg', 'disney', 37.9], ['paris', 'paris16', 6]].map(([a, b, km]) => C.GAMMES.map(g => P.prixSitePublic(T, g, km, L[a], L[b])))) === '[[80,110],[70,90],[90,130],[90,130],[35,50]]');
check('chaque trajet nomme des lieux connus, une seule fois', C.TRAJETS_ECO.every(x => C.LIEUX_ECO[x.de] && C.LIEUX_ECO[x.vers])
  && new Set(C.TRAJETS_ECO.flatMap(x => x.deuxSens && x.de !== x.vers ? [x.de + x.vers, x.vers + x.de] : [x.de + x.vers])).size === C.TRAJETS_ECO.reduce((n, x) => n + (x.deuxSens && x.de !== x.vers ? 2 : 1), 0));
/* Le serveur : chaque prix de la table passe son plancher bas. */
{ const src = fs.readFileSync('supabase/functions/deposer-course/index.ts', 'utf8');
  const pl = new Function('km', (src.match(/function plancherEco\(km:number\)\{([^}]*)\}/) || [, 'return 1e9'])[1]);
  for (const [a, b] of [['cdg', 'paris'], ['paris', 'cdg'], ['orly', 'disney'], ['cdg', 'disney'], ['orly', 'beauvais'], ['beauvais', 'paris'], ['orly', 'villeparisis'], ['paris', 'cergy'], ['orly', 'asnieres']]) {
    const d = w.ELA_ROUTE.volDoiseauKm(L[a], L[b]), x = C.TRAJETS_ECO.find(x => (x.de === a && x.vers === b) || (x.deuxSens && x.de === b && x.vers === a));
    check(`serveur : ${a} → ${b} à ${x.berline} € ne se signale pas`, x.berline >= Math.round(pl(d)), pl(d).toFixed(1)); } }

/* Un prix réglé dans l'admin ne se signale jamais, même sous la grille. */
{ const src = fs.readFileSync('supabase/functions/deposer-course/index.ts', 'utf8'), nu = s => s.replace(/:(Record<[^=]*>|number(\|null)?|any|string|boolean)(?=[,)={])/g, '');
  const prend = n => nu((src.match(new RegExp('^(?:function|const) ' + n + '\\b.*$', 'm')) || [''])[0]);
  const f = new Function(['ligneDroiteKm', 'ZONES_FIXES', 'zoneFixe', 'prixFixeTrajet', 'plancherGrille'].map(prend).join('\n') + '\nreturn { ligneDroiteKm, prixFixeTrajet, plancherGrille };')();
  const v = P.grilleEnCentimes(T, C.GAMMES), lieu = l => ({ latitude: l.lat, longitude: l.lon });
  for (const [a, b, g, prix] of [['beauvais', 'disney', 'van', 260], ['beauvais', 'paris', 'van', 230], ['cdg', 'beauvais', 'van', 230], ['paris', 'orly', 'van', 90]]) for (const [x, y] of [[a, b], [b, a]])
    check(`serveur : ${x} → ${y}, ${g} ${prix} € reconnu comme prix réglé`, f.prixFixeTrajet(v, lieu(L[x]), lieu(L[y]), g, false) === prix, String(f.prixFixeTrajet(v, lieu(L[x]), lieu(L[y]), g, false)));
  check('serveur : sans ce prix, Beauvais – Disneyland en van serait signalé à tort', f.plancherGrille(v, 'van', f.ligneDroiteKm(lieu(L.beauvais), lieu(L.disney))) > 260);
  check('serveur : un trajet quelconque n\'a pas de prix réglé', f.prixFixeTrajet(v, lieu(L.lyon), lieu(L.paris), 'van', false) === Infinity); }

// ─── Dans la page ────────────────────────────────────────────────────
const J = c => ({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }, body: JSON.stringify(c) });
const DISNEY = { geometry: { coordinates: [2.7758, 48.8722] }, properties: { name: 'Disneyland Park', osm_key: 'tourism', osm_value: 'theme_park', postcode: '77700', city: 'Chessy', countrycode: 'FR' } };
const b = await chromium.launch();
async function ouvrir(chemin, langue = 'fr-FR') {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: langue, serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.erreurs = []; p.depots = []; p.on('pageerror', e => p.erreurs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const u = decodeURIComponent(r.request().url());
    if (u.includes('deposer-course')) { if (r.request().method() === 'OPTIONS') return r.fulfill(J({})); p.depots.push(r.request().postDataJSON()); return r.fulfill(J({ ok: true, numero: 1 })); }
    if (u.includes('photon')) return r.fulfill(J({ features: /disney/i.test(u) ? [DISNEY] : [] }));
    if (u.includes('openrouteservice')) return r.request().method() === 'OPTIONS' ? r.fulfill(J({})) : r.fulfill(J({ features: [{ geometry: { type: 'LineString', coordinates: [[2.11, 49.45], [2.77, 48.87]] }, properties: { summary: { distance: 125000, duration: 5400 }, extras: { tollways: { values: [[0, 1, 1]], summary: [{ value: 1, distance: 50000, amount: 40 }] } } } }] }));
    if (u.includes('osrm')) return r.fulfill(J({ code: 'Ok', routes: [{ distance: 125000, duration: 5400 }] }));
    if (u.includes('data.gouv')) return r.fulfill(J({ features: [] }));
    return r.abort();
  });
  await p.goto(BASE + chemin, { waitUntil: 'load' }); await p.waitForTimeout(500); return p;
}
async function prixDe(p, pax) {
  if (pax) await p.evaluate(n => { const e = document.getElementById('passagers'); e.value = String(n); e.dispatchEvent(new Event('change', { bubbles: true })); }, pax);
  for (const c of ['depart', 'arrivee']) { const o = p.locator(`#${c}List [role=option]`).first(); if (await o.isVisible().catch(() => false)) { await o.click(); await p.waitForTimeout(600); } }
  await p.locator('#arriveeList [role=option]').first().click({ timeout: 800 }).catch(() => {});
  await p.click('#btnVoirPrix'); await p.waitForSelector('#ecran-vehicules.actif .veh-carte', { timeout: 15000 });
  return p.$$eval('.veh-carte', l => l.map(c => c.dataset.cle + ' ' + parseInt(c.querySelector('.veh-prix').textContent.replace(/\D*(\d+).*/, '$1'), 10)));
}
{ const p = await ouvrir('/index.html?aeroport=beauvais&sens=depart&vers=disneyland');
  const l = await prixDe(p);
  check('Beauvais → Disneyland : quatre catégories, Éco aux prix demandés', l.length === 4 && l.includes('berline-eco 169') && l.includes('van-eco 209') && l.some(x => /^berline \d/.test(x)), l.join(', '));
  await p.click('.veh-carte[data-cle="berline-eco"]');
  check('Éco choisie : plus de phrase « péages non compris »', !(await p.locator('#resumePeages').isVisible()));
  check('la carte dit ce qu\'est une Éco, sans surclassement', /péages compris/.test(await p.textContent('.veh-carte[data-cle="berline-eco"]')) && !/Surclassement/.test(await p.textContent('.veh-carte[data-cle="berline-eco"]')));
  check('chaque gamme a sa photo, chargée ; les auteurs des photos éco sont cités', await p.evaluate(async () => { const l = [...document.querySelectorAll('.veh-carte .veh-photo img, .veh-carte img.veh-photo')]; await Promise.all(l.map(i => i.decode().catch(() => {})));
    return l.length === document.querySelectorAll('.veh-carte').length && new Set(l.map(i => i.src)).size === l.length && l.every(i => i.naturalWidth > 0) && /CC BY-SA/.test(document.getElementById('listeVehicules').textContent); }));
  check('le prix Éco est fixe : jamais « ≈ »', !/≈/.test(await p.textContent('.veh-carte[data-cle="berline-eco"] .veh-prix')));
  check('Berline et Van Beauvais – Disneyland : prix fixes', l.includes('berline 200') && l.includes('van 260'), l.join(', '));
  await p.click('.veh-carte[data-cle="berline"]');
  check('Berline à prix fixe : pas de péages en plus, et c\'est dit', !(await p.locator('#resumePeages').isVisible()) && /péages compris/.test(await p.textContent('#resumeForfait')));
  await p.click('.veh-carte[data-cle="berline-eco"]'); await p.click('#btnContinuer'); await p.waitForSelector('#ecran-recap.actif');
  check('le récapitulatif : Berline Éco, 169 €', /Berline Éco/.test(await p.textContent('#recapVehicule')) && /^169,00/.test((await p.textContent('#recapTotal')).trim()), await p.textContent('#recapTotal'));
  check('aucune erreur dans la page', !p.erreurs.length, p.erreurs.join(' | ')); await p.context().close(); }
{ const p = await ouvrir('/index.html?aeroport=cdg&sens=depart&vers=disneyland&lang=en', 'en-GB'); const l = await prixDe(p, 4);
  check('à quatre passagers, Berline Éco (4 places) se propose', l.includes('berline-eco 69') && l.includes('van-eco 95'), l.join(', '));
  /* Une page neuve : après « Estimez le prix », le bouton n'est plus à l'écran. */
  const p5 = await ouvrir('/index.html?aeroport=cdg&sens=depart&vers=disneyland&lang=en', 'en-GB'); const l5 = await prixDe(p5, 5); await p5.context().close();
  check('à cinq passagers, Berline Éco ne se propose plus', !l5.some(x => x.startsWith('berline-eco')) && l5.includes('van-eco 95'), l5.join(', '));
  check('en anglais, la carte Éco est en anglais', /tolls included/.test(await p.textContent('.veh-carte[data-cle="van-eco"]'))); await p.context().close(); }
{ const p = await ouvrir('/index.html?h=easyhotel-cdg'); 
  const vendues = await p.evaluate(() => [...document.querySelectorAll('.veh-carte')].length);
  check('page d\'un hôtel : aucune carte Éco', vendues === 0 || !(await p.locator('.veh-carte[data-cle$="-eco"]').count())); await p.context().close(); }
// ─── Une demande collée dans l'admin ─────────────────────────────────
const wi = { ELA_TEL: { telValide: () => true } }; vm.runInNewContext(fs.readFileSync('intake-demande.js', 'utf8'), { window: wi, console });
const message = v => `ELA-27-01-ABCDE\n03/01/2027 10:00\nDépart : Terminal 2E — Aéroport Roissy-Charles de Gaulle\nArrivée : 10 Rue de Rivoli 75004 Paris\nVéhicule : ${v}\n2 passagers · 2 bagages\nPaiement : carte à bord\nPrix : 60,00 €\nMarie Test — 0600000000`;
for (const [v, cle, eco] of [['Berline Éco', 'berline', true], ['Van Éco', 'van', true], ['Berline', 'berline', false], ['Van', 'van', false]]) {
  const d = wi.ELA_INTAKE.lireDemande(message(v), C.GAMMES);
  check(`demande collée « ${v} »`, d && d.vehicule === v && d.vehiculeCle === cle && !!d.eco === eco, JSON.stringify(d && [d.vehicule, d.vehiculeCle, d.eco]));
}
await b.close();
console.log(`\n=== test-eco : ${ok.length} réussis, ${ko.length} échecs ===`);
ko.forEach(x => console.log('  ✘ ' + x)); process.exit(ko.length ? 1 : 0);
