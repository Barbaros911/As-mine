// ═══ LE BOUTON « RETOUR » DU TÉLÉPHONE ET LA LISTE DES ADRESSES (12 décembre 2026) ═══
// Deux défauts MESURÉS sur le site construit, à 390 × 844 :
//  1. Sur l'écran des prix, « Retour » du téléphone QUITTAIT LE SITE : le
//     site change d'écran sans changer de page, et le navigateur n'en savait
//     rien. Le client qui voulait changer son heure perdait tout.
//  2. La flèche « suivant » du clavier de l'iPhone passe au champ d'arrivée
//     SANS clic : la liste du départ restait ouverte PAR-DESSUS, et le client
//     tapait son arrivée dans un champ qu'il ne voyait plus.
// Les règles éprouvées ici (pas des libellés) :
//  · « Retour » remonte d'un écran : prix → formulaire (rempli), récapitulatif
//    → prix, CGV → l'écran d'où on les a ouvertes ;
//  · un retour par un bouton du SITE ne laisse pas de marche fantôme : le
//    « Retour » suivant sort du site au lieu de rouvrir les prix ;
//  · après une demande envoyée, « Retour » mène à l'accueil, jamais sur un
//    « Confirmer » — une seule demande déposée ; « Suivant » ne rouvre pas
//    un écran de prix ;
//  · le focus qui passe à un autre champ ferme la liste des suggestions, et
//    le champ d'arrivée reçoit alors le doigt (elementFromPoint).
// Réseau extérieur simulé : aucune vraie demande ne part.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

execSync('sh construire.sh', { stdio: 'ignore' });
const TYPES = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png',
  '.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain','.xml':'application/xml'};
const serveur = createServer(async (req, res) => {
  try {
    const chemin = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(process.cwd(), 'site', chemin);
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); }
    catch { res.writeHead(404, {'Content-Type':'text/html'}).end('<title>avant</title>avant'); return; }
    res.writeHead(200, {'Content-Type': TYPES[extname(f)] || 'application/octet-stream'});
    res.end(await readFile(f));
  } catch { res.writeHead(404).end('non'); }
});
await new Promise(r => serveur.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + serveur.address().port;

const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d ? ' — ' + d : ''));
const J = (b, s = 200) => ({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
const F = (lon, lat, label, name, type) => ({ geometry: { coordinates: [lon, lat] }, properties: { label, name, type, city: 'Paris', postcode: '75001', citycode: '75101' } });
const VENDOME = F(2.3292, 48.8675, 'Place Vendôme 75001 Paris', 'Place Vendôme', 'street');
const RUES = [F(2.33, 48.87, 'Rue de la Paix 75002 Paris', 'Rue de la Paix', 'street'), F(2.34, 48.86, 'Rue de Rivoli 75001 Paris', 'Rue de Rivoli', 'street'),
              F(2.35, 48.86, 'Rue du Bac 75007 Paris', 'Rue du Bac', 'street'), F(2.36, 48.86, 'Rue Royale 75008 Paris', 'Rue Royale', 'street')];
const ORLY = { geometry: { coordinates: [2.3652, 48.7262] }, properties: { label: "Aéroport d'Orly 94390 Paray-Vieille-Poste", name: "Aéroport d'Orly", type: 'poi', city: 'Paray-Vieille-Poste', postcode: '94390' } };

const nav = await chromium.launch();
async function contexte() {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', timezoneId: 'Europe/Paris', hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { window.open = () => null; });
  const depots = [];
  await ctx.route('**/*', async route => {
    const u = route.request().url(), d = decodeURIComponent(u).toLowerCase();
    if (u.startsWith(BASE)) return route.continue();
    if (d.includes('api-adresse.data.gouv.fr')) return route.fulfill(J({ features: d.includes('orly') ? [ORLY] : d.includes('vendome') ? [VENDOME] : RUES }));
    if (d.includes('photon.komoot.io')) return route.fulfill(J({ features: [] }));
    if (d.includes('openrouteservice')) return route.abort();
    if (d.includes('router.project-osrm.org')) return route.fulfill(J({ routes: [{ distance: 18300, duration: 1700 }] }));
    if (u.includes('/functions/v1/deposer-course')) { const b = JSON.parse(route.request().postData() || '{}'); depots.push(b.ref); return route.fulfill(J({ ok: true, ref: b.ref, numero: 42 }, 201)); }
    if (u.includes('/functions/v1/')) return route.fulfill(J({ ok: true }));
    if (u.includes('supabase.co')) return route.fulfill(J([]));
    return route.abort();
  });
  const p = await ctx.newPage(); const erreurs = []; p.on('pageerror', e => erreurs.push(e.message));
  return { ctx, p, depots, erreurs };
}
const actif = p => p.evaluate(() => (document.querySelector('.ecran.actif') || {}).id || '?').catch(() => 'page quittée');
const surLeSite = p => p.url() === BASE + '/';
const retour = async p => { await p.goBack({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(450); };
async function choisir(p, champ, q) {
  await p.fill('#' + champ, ''); await p.locator('#' + champ).pressSequentially(q, { delay: 20 }); await p.waitForTimeout(700);
  await p.locator('#' + champ + 'List [role=option]').first().click(); await p.waitForTimeout(250);
}
const demain = () => new Date(Date.now() + 864e5).toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).slice(0, 10);
async function voirPrix(p) {
  await choisir(p, 'depart', 'vendome'); await choisir(p, 'arrivee', 'orly');
  await p.fill('#date', demain()); await p.fill('#heure', '10:00'); await p.waitForTimeout(150);
  await p.locator('#btnVoirPrix').click(); await p.waitForSelector('#ecran-vehicules.actif', { timeout: 8000 }).catch(() => {});
}
const ouvrirCgvDuRecap = p => p.evaluate(() => { const b = [...document.querySelectorAll('#ecran-recap [data-doc=cgv]')].find(e => e.offsetParent); if (b) { b.scrollIntoView(); b.click(); } });

// Un parcours qui s'arrête (le site a été quitté, un écran manque) est un
// ÉCHEC NOMMÉ, jamais une suite qui plante sans dire quoi.
async function bloc(nom, fn) {
  const c = await contexte();
  c.p.setDefaultTimeout(5000);
  try { await fn(c); } catch (e) { check(nom + ' : le parcours s\'est arrêté', false, String(e.message).split('\n')[0]); }
  await c.ctx.close();
}

// ── 1. « Retour » dans le tunnel ──
await bloc('1', async ({ p, depots, erreurs }) => {
  await p.goto(BASE + '/page-d-avant'); // une page d'avant, hors du site
  await p.goto(BASE + '/'); await p.waitForTimeout(700);
  await voirPrix(p);
  check('1 l\'écran des prix est ouvert', await actif(p) === 'ecran-vehicules', await actif(p));
  await retour(p);
  check('1 prix → « Retour » du téléphone : le formulaire, SANS quitter le site', surLeSite(p) && await actif(p) === 'ecran-accueil', p.url() + ' ' + await actif(p));
  check('1 le formulaire est resté rempli', (await p.inputValue('#depart').catch(() => '')).includes('Vendôme'));
  await p.locator('#btnVoirPrix').click(); await p.waitForSelector('#ecran-vehicules.actif', { timeout: 8000 }).catch(() => {});
  await p.locator('#btnRetourAccueil').click(); await p.waitForTimeout(500);
  check('1 le bouton « Retour » du site ramène au formulaire', await actif(p) === 'ecran-accueil');
  await retour(p);
  check('1 puis « Retour » du téléphone sort du site (aucune marche fantôme)', !surLeSite(p), p.url());
  await p.goForward().catch(() => {}); await p.waitForTimeout(700);
  await voirPrix(p);
  await p.locator('.veh-carte').first().click(); await p.locator('#btnContinuer').click(); await p.waitForTimeout(400);
  check('1 le récapitulatif est ouvert', await actif(p) === 'ecran-recap', await actif(p));
  await retour(p);
  check('1 récapitulatif → « Retour » : les prix', await actif(p) === 'ecran-vehicules', await actif(p));
  await p.goForward().catch(() => {}); await p.waitForTimeout(450);
  check('1 « Suivant » du navigateur ne rouvre pas un récapitulatif : on reste sur les prix', await actif(p) === 'ecran-vehicules', await actif(p));
  await retour(p);
  check('1 et « Retour » ensuite mène bien au formulaire (pas de marche en double)', surLeSite(p) && await actif(p) === 'ecran-accueil', await actif(p));
  await p.locator('#btnVoirPrix').click(); await p.waitForSelector('#ecran-vehicules.actif', { timeout: 8000 }).catch(() => {});
  await p.locator('.veh-carte').first().click(); await p.locator('#btnContinuer').click(); await p.waitForTimeout(400);
  await ouvrirCgvDuRecap(p); await p.waitForTimeout(450);
  check('1 les CGV s\'ouvrent depuis le récapitulatif', await actif(p) === 'ecran-legal', await actif(p));
  await retour(p);
  check('1 CGV → « Retour » : le récapitulatif, pas l\'accueil', await actif(p) === 'ecran-recap', await actif(p));
  await ouvrirCgvDuRecap(p); await p.waitForTimeout(450);
  await p.locator('#btnRetourLegal').click(); await p.waitForTimeout(450);
  check('1 CGV → bouton « Retour » du site : le récapitulatif', await actif(p) === 'ecran-recap', await actif(p));
  await retour(p);
  check('1 puis « Retour » : les prix (les CGV n\'ont pas laissé de marche)', await actif(p) === 'ecran-vehicules', await actif(p));
  await p.locator('#btnContinuer').click(); await p.waitForTimeout(400);
  await p.fill('#clientNom', 'Jean Martin'); await p.fill('#clientTel', '06 12 34 56 78');
  await p.evaluate(() => { if (document.querySelector('#blocContact [aria-pressed="true"]')) return; const b = [...document.querySelectorAll('#blocContact [data-contact]')].find(e => e.offsetParent); if (b) b.click(); });
  await p.locator('#btnConfirmer').click(); await p.waitForTimeout(1500);
  check('1 la demande part, le bon s\'affiche', await actif(p) === 'ecran-bon' && depots.length === 1, await actif(p) + ', ' + depots.length + ' dépôt(s)');
  await retour(p);
  check('1 bon → « Retour » : l\'accueil, jamais le récapitulatif ni les prix', surLeSite(p) && await actif(p) === 'ecran-accueil', await actif(p));
  await p.goForward().catch(() => {}); await p.waitForTimeout(450);
  check('1 « Suivant » ne rouvre pas le tunnel', !['ecran-recap', 'ecran-vehicules'].includes(await actif(p)), await actif(p));
  check('1 une seule demande déposée', depots.length === 1, String(depots.length));
  check('1 aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
});

// ── 2. La flèche « suivant » du clavier ferme la liste du départ ──
await bloc('2', async ({ p, erreurs }) => {
  await p.goto(BASE + '/'); await p.waitForTimeout(700);
  const etat = () => p.evaluate(() => {
    const l = document.getElementById('departList'), a = document.getElementById('arrivee'), r = a.getBoundingClientRect();
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { ouverte: !!(l && !l.hidden && l.querySelector('[role=option]')), arriveeRecoit: e === a, focus: document.activeElement && document.activeElement.id };
  });
  await p.locator('#depart').tap(); await p.locator('#depart').pressSequentially('rue', { delay: 30 }); await p.waitForTimeout(900);
  const avant = await etat();
  check('2 la liste du départ s\'ouvre et couvre le champ d\'arrivée', avant.ouverte && !avant.arriveeRecoit, JSON.stringify(avant));
  await p.evaluate(() => document.getElementById('arrivee').focus()); await p.waitForTimeout(350);
  const apres = await etat();
  check('2 focus passé à l\'arrivée (flèche « suivant ») : la liste se ferme', !apres.ouverte, JSON.stringify(apres));
  check('2 et le champ d\'arrivée reçoit le doigt', apres.arriveeRecoit && apres.focus === 'arrivee', JSON.stringify(apres));
  check('2 le texte tapé au départ reste', await p.inputValue('#depart') === 'rue');
  await p.locator('#arrivee').pressSequentially('orly', { delay: 20 }); await p.waitForTimeout(700);
  check('2 la liste de l\'arrivée s\'ouvre normalement', await p.locator('#arriveeList [role=option]').first().isVisible());
  await p.locator('#arriveeList [role=option]').first().click(); await p.waitForTimeout(200);
  await p.locator('#btnVoirPrix').click(); await p.waitForTimeout(500);
  check('2 « Voir mon prix » rouvre la liste du départ non choisi', await p.locator('#departList [role=option]').first().isVisible());
  check('2 aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
});

// ── 3. L'admin n'est pas concerné ──
await bloc('3', async ({ p }) => {
  await p.goto(BASE + '/ela-admin/'); await p.waitForTimeout(800);
  const st = await p.evaluate(() => JSON.stringify(history.state));
  check('3 l\'admin ne pose aucune marche dans l\'historique', !/elaMarche/.test(st), st);
});

await nav.close(); serveur.close();
console.log('\n=== RÉUSSIS (' + ok.length + ') ===\n' + ok.map(x => '  ✔ ' + x).join('\n'));
if (ko.length) { console.log('\n=== ÉCHECS (' + ko.length + ') ===\n' + ko.map(x => '  ✘ ' + x).join('\n')); process.exit(1); }
console.log('\n=== ' + ok.length + ' réussis, 0 échecs ===');
