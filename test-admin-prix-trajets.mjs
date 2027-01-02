/* =====================================================================
   TEST-ADMIN-PRIX-TRAJETS.MJS — un prix changé dans l'admin se voit partout
   ---------------------------------------------------------------------
   2 janvier 2027, à sa demande : « un réglage assez facile pour régler les
   prix, il y a trop de choses dans l'admin ». Réglages → Prix : un tableau
   par trajet, les quatre catégories. On part de l'état RÉEL du serveur
   avant la migration (van Orly à 80 €, aucun « trajets »), on change des
   prix au doigt, et on relit ces prix sur le FORMULAIRE et sur les PAGES,
   servis par le même faux serveur, qui garde ce que l'admin a écrit.
   Lancer :  node test-admin-prix-trajets.mjs
   ===================================================================== */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { execSync } from 'node:child_process';

execSync('sh construire.sh', {stdio:'ignore'});
const TYPES = {'.html':'text/html','.css':'text/css','.js':'text/javascript',
  '.json':'application/json','.webmanifest':'application/manifest+json',
  '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const serveur = createServer(async (req, res) => {
  try {
    let chemin = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(process.cwd(), 'site', chemin);
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); }
    catch { res.writeHead(404).end('non'); return; }
    res.writeHead(200, {'Content-Type': TYPES[extname(f)] || 'application/octet-stream'});
    res.end(await readFile(f));
  } catch { res.writeHead(404).end('non'); }
});
await new Promise(r => serveur.listen(8137, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:8137';
const ok=[],ko=[]; const check=(n,c,d='')=>(c?ok:ko).push(n+(d?' — '+d:''));
const J = (b, s=200) => ({status:s, contentType:'application/json', body:JSON.stringify(b)});


const CAP = process.env.CAPTURES || '';
const nav = await chromium.launch();
const S = { valeur: { tranches_km:[12,22,27,32,42],
  berline:{ tranches_centimes:[3500,5000,6000,7000,9000], au_dela_km_centimes:250 },
  van:{ tranches_centimes:[5000,8000,9500,11000,13000], au_dela_km_centimes:380 },
  forfaits:{ orly:{ berline:7000, van:8000 }, cdg:{ berline:8000, van:11000 }, disney:{ berline:9000, van:13000 } },
  accueil_centimes:0 }, lecture:200, ecrits:[] };
const erreurs = [];
async function ouvrir(chemin, { w = 390, h = 844, admin = false } = {}) {
  const ctx = await nav.newContext({ viewport:{ width:w, height:h }, locale:'fr-FR', deviceScaleFactor: CAP ? 2 : 1, serviceWorkers:'block' });
  if (admin) await ctx.addInitScript(() => localStorage.setItem('ela_nuage_session', JSON.stringify({ access_token:'JETON', refresh_token:'R' })));
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => erreurs.push(chemin + ' : ' + e.message));
  await p.route('**/*', route => {
    const q = route.request(), u = q.url();
    if (u.startsWith(BASE)) return route.continue();
    if (u.includes('/rpc/est_exploitant') || u.includes('/rpc/est_admin')) return route.fulfill(J(true));
    if (u.includes('/grille_publique?')) return route.fulfill(J(S.lecture === 200 ? [{ valeur:S.valeur }] : {}, S.lecture));
    if (u.includes('/parametres_commerciaux?on_conflict=cle')) { const c = JSON.parse(q.postData()); S.ecrits.push(c);
      if (c.cle === 'grille_publique') S.valeur = c.valeur; return route.fulfill(J([], 201)); }
    if (u.includes('/rest/v1/')) return route.fulfill(J([]));
    if (u.includes('supabase.co')) return route.fulfill(J({}));
    if (u.includes('openrouteservice') || u.includes('heigit')) return route.fulfill(J({}, 503));
    if (u.includes('osrm')) return route.fulfill(J({ code:'Ok', routes:[{ distance:86000, duration:4800 }] }));
    if (u.includes('data.gouv')) return route.fulfill(J({ features:[] }));
    return route.abort();
  });
  await p.goto(BASE + chemin, { waitUntil:'load' });
  if (admin) { await p.waitForFunction(() => document.body.classList.contains('espace'), null, { timeout:10000 }); await p.click('#btnReglages'); await p.waitForTimeout(500); }
  return p;
}
const fermer = p => p.context().close();
const photo = async (p, nom, o = {}) => { if (CAP) await p.screenshot({ path:`${CAP}/${nom}.png`, ...o }); };
const ouvert = p => p.$$eval('#ecran-reglages > .bloc', l => l.filter(b => !b.classList.contains('rg-ferme')).map(b => b.id));
const val = (p, id) => p.inputValue('#' + id);
async function formulaire(q) {
  const p = await ouvrir('/?' + q); await p.waitForTimeout(400);
  for (const c of ['depart', 'arrivee']) { const o = p.locator(`#${c}List [role=option]`).first(); if (await o.isVisible().catch(() => false)) { await o.click(); await p.waitForTimeout(400); } }
  await p.click('#btnVoirPrix'); await p.waitForSelector('#ecran-vehicules.actif .veh-carte', { timeout:15000 });
  const prix = Object.fromEntries(await p.$$eval('.veh-carte', l => l.map(c => [c.dataset.cle, Number(c.querySelector('.veh-prix').textContent.replace(/\D*(\d+).*/, '$1'))])));
  const r = { prix, forfait:await p.locator('#resumeForfait').textContent(), peages:await p.locator('#resumePeages').isVisible() };
  await fermer(p); return r;
}
const lirePage = async (chemin, sel) => { const p = await ouvrir(chemin); await p.waitForTimeout(500);
  const t = await p.$$eval(sel, l => l.map(e => e.textContent.replace(/\s/g, ' '))); await fermer(p); return t; };
const BEAUVAIS = 'de=beauvais&vers=gare-du-nord', ORLY = 'de=orly&vers=gare-du-nord';

try {
  /* 1. LES RÉGLAGES SONT UNE LISTE COURTE. */
  let p = await ouvrir('/ela-admin/', { admin:true });
  check('à l\'ouverture, aucun sujet n\'est déplié', (await ouvert(p)).length === 0, (await ouvert(p)).join());
  const haut = await p.evaluate(() => { const l = [...document.querySelectorAll('#ecran-reglages > .bloc')]; return l[l.length - 1].getBoundingClientRect().bottom + scrollY; });
  check('tous les sujets tiennent en moins de deux hauteurs de téléphone', haut < 1688, String(haut));
  const titres = await p.$$eval('#ecran-reglages .rg-titre > span', l => l.map(x => x.textContent));
  check('« Prix » est le deuxième sujet, et aucun titre n\'est en double', titres[1] === 'Prix' && new Set(titres).size === titres.length, titres.join(', '));
  await photo(p, 'admin-1-reglages', { fullPage:true });
  await p.click('#blocTarifs .rg-titre'); await p.waitForTimeout(300);
  check('toucher « Prix » n\'ouvre que lui', (await ouvert(p)).join() === 'blocTarifs');

  /* 2. LE TABLEAU : neuf trajets, quatre prix, un seul endroit par prix. */
  const lignes = await p.$$eval('#prixTrajets .px-ligne', l => l.map(x => x.querySelector('.px-nom').textContent + ' ' + [...x.querySelectorAll('input')].map(i => i.value || '-').join('/')));
  check('neuf trajets principaux, quatre catégories chacun', lignes.length === 9 && lignes.every(l => l.split('/').length === 4), lignes.join(' | '));
  check('Orly ↔ Paris dit le prix du SERVEUR (80), pas celui de la page', lignes.includes('Orly ↔ Paris 55/70/80/80'), lignes[1]);
  check('Beauvais ↔ Paris : Éco et prix fixes', lignes.includes('Beauvais ↔ Paris 139/170/190/230'), lignes.join(' | '));
  check('CDG ↔ Disneyland : Berline et Van à la distance, cases vides', lignes.includes('CDG ↔ Disneyland 69/-/95/-'));
  const doublons = await p.$$eval('#ecran-reglages [id]', l => l.map(e => e.id).filter((x, i, t) => t.indexOf(x) !== i));
  check('aucune case en double', !doublons.length, doublons.join());
  check('un forfait de Paris ne se règle qu\'à un endroit', await p.locator('input[id="grille_forfait_orly_van"]').count() === 1 && !(await p.locator('#tarifGrille [id^="grille_forfait"]').count()));
  check('rien à enregistrer : pas de bouton', !(await p.locator('#btnGrilleEnregistrer').isVisible()));
  for (const w of [320, 390]) { await p.setViewportSize({ width:w, height:844 });
    const d = await p.evaluate(() => ({ page:document.documentElement.scrollWidth - innerWidth, petites:[...document.querySelectorAll('#prixTrajets input')].filter(i => { const r = i.getBoundingClientRect(); return r.width < 44 || r.height < 44 || i.scrollWidth > i.clientWidth + 1; }).length }));
    check(`à ${w} px : rien ne déborde, chaque case fait au moins 44 px`, d.page <= 0 && !d.petites, JSON.stringify(d)); }
  await p.evaluate(() => document.getElementById('blocTarifs').scrollIntoView()); await photo(p, 'admin-2-prix');

  /* 3. CE QUI CLOCHE SE DIT, ET NE PART PAS. */
  await p.fill('#grille_forfait_orly_van', '');
  await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(200);
  check('un forfait vide est refusé et nommé', /Orly ↔ Paris · Van/.test(await p.textContent('#grilleEtat')) && !S.ecrits.length, await p.textContent('#grilleEtat'));
  await p.fill('#grille_forfait_orly_van', '90');
  await p.fill('[id="prix_paris-orly_van_eco"]', '95'); await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(200);
  check('une Éco plus chère que la normale est refusée et expliquée', /moins cher/.test(await p.textContent('#grilleEtat')) && !S.ecrits.length, await p.textContent('#grilleEtat'));
  await p.fill('[id="prix_paris-orly_van_eco"]', '85');
  await p.fill('[id="prix_paris-beauvais_berline"]', '175'); await p.fill('[id="prix_paris-beauvais_berline_eco"]', '145');
  const resume = await p.textContent('#prixResume');
  check('avant d\'enregistrer, l\'ancien prix et le nouveau sont écrits', /Orly ↔ Paris · Van : 80 € → 90 €/.test(resume) && /Beauvais ↔ Paris · Berline : 170 € → 175 €/.test(resume), resume);
  check('le bouton compte les prix modifiés', /4 prix/.test(await p.textContent('#btnGrilleEnregistrer')));
  const atteint = await p.evaluate(() => { const r = document.getElementById('btnGrilleEnregistrer').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!e && !!e.closest('#btnGrilleEnregistrer'); });
  check('le bouton est sous le doigt sans défiler', atteint);
  await photo(p, 'admin-3-modifie');

  /* Serveur illisible : enregistrer réécrirait tous les autres prix. */
  S.lecture = 503; await p.evaluate(() => { document.getElementById('btnAdminBord').click(); });
  await p.click('#btnReglages'); await p.waitForTimeout(500); await p.click('#blocTarifs .rg-titre');
  await p.fill('#grille_forfait_orly_van', '90'); await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(300);
  check('prix du serveur non lus : rien ne part', !S.ecrits.length && /pas pu être lus/.test(await p.textContent('#grilleEtat')), await p.textContent('#grilleEtat'));
  S.lecture = 200; await p.evaluate(() => { document.getElementById('btnAdminBord').click(); });
  await p.click('#btnReglages'); await p.waitForTimeout(500); await p.click('#blocTarifs .rg-titre');

  /* 4. ON ENREGISTRE : un seul envoi, et le reste ne bouge pas. */
  const avant = JSON.parse(JSON.stringify(S.valeur));
  await p.fill('#grille_forfait_orly_van', '90'); await p.fill('[id="prix_paris-orly_van_eco"]', '85');
  await p.fill('[id="prix_paris-beauvais_berline"]', '175'); await p.fill('[id="prix_paris-beauvais_berline_eco"]', '145');
  await p.fill('[id="prix_cdg-disney_berline"]', '110');
  await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(500);
  const v = S.ecrits[0] && S.ecrits[0].valeur;
  check('un seul envoi, la grille publique', S.ecrits.length === 1 && S.ecrits[0].cle === 'grille_publique');
  check('les prix changés sont dans l\'envoi', v && v.forfaits.orly.van === 9000 && v.trajets['paris-beauvais'].berline === 17500 && v.trajets['cdg-disney'].berline === 11000, JSON.stringify(v && v.trajets));
  check('les autres n\'ont pas bougé', v && JSON.stringify([v.tranches_km, v.berline, v.van, v.forfaits.cdg, v.forfaits.disney, v.accueil_centimes]) === JSON.stringify([avant.tranches_km, avant.berline, avant.van, avant.forfaits.cdg, avant.forfaits.disney, avant.accueil_centimes]) && v.trajets['paris-beauvais'].van === 23000);
  check('l\'écran le confirme et le bouton s\'efface', /enregistré/.test(await p.textContent('#grilleEtat')) && await p.locator('#grilleEtat').isVisible() && !(await p.locator('#btnGrilleEnregistrer').isVisible()));
  await p.setViewportSize({ width:1280, height:900 }); await p.evaluate(() => document.getElementById('blocTarifs').scrollIntoView()); await photo(p, 'admin-4-ordinateur');
  await fermer(p);

  /* 5. LE CLIENT VOIT CES PRIX : au formulaire et sur les pages. */
  const o = await formulaire(ORLY), be = await formulaire(BEAUVAIS);
  check('formulaire Orly → Paris : 55 / 70 / 85 / 90', JSON.stringify([o.prix['berline-eco'], o.prix.berline, o.prix['van-eco'], o.prix.van]) === '[55,70,85,90]', JSON.stringify(o.prix));
  check('formulaire Beauvais → Paris : 145 / 175 / 190 / 230', JSON.stringify([be.prix['berline-eco'], be.prix.berline, be.prix['van-eco'], be.prix.van]) === '[145,175,190,230]', JSON.stringify(be.prix));
  check('Beauvais : « prix fixe, péages compris », et pas de péage en plus', /Prix fixe/.test(be.forfait) && !be.peages, be.forfait);
  const nb = l => l.map(x => Number(x.replace(/\D/g, '')));
  const pb = await lirePage('/transfert-beauvais-paris.html', '[data-trajet] [data-gamme="berline"],[data-eco="beauvais paris berline"]');
  check('page Beauvais : les prix de l\'admin', nb(pb).join() === '175,175,145', pb.join(' | '));
  check('page Orly en anglais : les prix de l\'admin', JSON.stringify(nb(await lirePage('/en/orly-airport-transfer-paris/', '[data-gamme="van"],[data-eco="orly paris van"]'))) === '[90,90,85]');
  check('page CDG – Disneyland : le prix fixe ajouté remplace la distance', (await lirePage('/transfert-cdg-disneyland.html', '[data-trajet] [data-gamme="berline"]')).join() === '110 €,110 €');
  const tarifs = await lirePage('/tarifs-transferts-paris.html', '[data-forfaits="orly"] [data-gamme="van"],[data-trajet="paris beauvais"] [data-gamme="berline"]');
  check('page des tarifs : les prix de l\'admin', nb(tarifs).join() === '90,175', tarifs.join(' | '));

  /* 6. UNE ÉCO RETIRÉE DISPARAÎT, UN PRIX FIXE RETIRÉ REVIENT À LA DISTANCE. */
  delete S.valeur.trajets['paris-beauvais'].berline_eco; delete S.valeur.trajets['paris-beauvais'].berline;
  const s2 = await formulaire(BEAUVAIS);
  check('Éco retirée : plus de carte Éco ; Berline revient à la distance (86 km : 200 €)', !('berline-eco' in s2.prix) && s2.prix.berline === 200 && s2.prix.van === 230, JSON.stringify(s2.prix));
  check('page : une Éco retirée affiche « — »', (await lirePage('/transfert-beauvais-paris.html', '[data-eco="beauvais paris berline"]')).join() === '—');
  check('aucune erreur JavaScript', !erreurs.length, erreurs.join(' | '));
} catch (x) { ko.push('PLANTAGE — ' + x.stack.split('\n').slice(0, 3).join(' ')); }
await nav.close(); serveur.close();
console.log(`\n=== test-admin-prix-trajets : ${ok.length} réussis, ${ko.length} échecs ===`);
ko.forEach(x => console.log('  ✘ ' + x));
process.exit(ko.length ? 1 : 0);
