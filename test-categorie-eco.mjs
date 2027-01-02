/* =====================================================================
   TEST-CATEGORIE-ECO.MJS — la catégorie économique (2 janvier 2027)
   ---------------------------------------------------------------------
   Elle est ÉTEINTE, et aucun prix n'est écrit dans le site. Ce que la suite
   verrouille, avec une grille d'ESSAI (montants inventés pour l'épreuve) :
   — absente, inactive, incomplète ou pas moins chère que la berline
     partout : deux gammes, et les mêmes prix qu'avant ;
   — active : elle s'affiche, moins chère, et part jusqu'au bon et au
     message ; cinq passagers ne la voient pas ;
   — jamais sur la page d'un hôtel ;
   — deposer-course la refuse si le serveur ne la vend pas, pour un hôtel,
     et au-delà de ses places (le VRAI code de la fonction est exécuté) ;
   — l'admin ne propose aucun prix, refuse une grille fausse, enregistre la
     bonne, et garde le nom d'une course éco.
   Lancer :  node test-categorie-eco.mjs   (construit le site d'abord)
   ===================================================================== */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { execSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

execSync('sh construire.sh', { stdio: 'ignore' });
const TYPES = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const serveur = createServer(async (req, res) => {
  try {
    const chemin = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(process.cwd(), 'site', chemin);
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); } catch { res.writeHead(404).end('non'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404).end('non'); }
});
await new Promise(r => serveur.listen(8167, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:8167';
const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d ? ' — ' + d : ''));
const J = b => ({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
const erreurs = [];
const nav = await chromium.launch();

/* Les lieux, tels que Photon les rend : le TYPE (gare, aéroport, hôtel) et
   la COMMUNE viennent de ses champs, jamais du libellé. */
const P = (nom, lon, lat, cle, valeur, cp, ville) => ({ geometry:{ coordinates:[lon, lat] },
  properties:{ name:nom, osm_key:cle, osm_value:valeur, postcode:cp, city:ville, countrycode:'FR' } });
const LIEUX = {
  opera:      P('Opéra Garnier', 2.3316, 48.8720, 'tourism', 'attraction', '75009', 'Paris'),
  boulogne:   P('Mairie de Boulogne-Billancourt', 2.2399, 48.8353, 'amenity', 'townhall', '92100', 'Boulogne-Billancourt'),
  disneyland: P('Disneyland Park', 2.7758, 48.8722, 'tourism', 'theme_park', '77700', 'Chessy'),
  lyon:       P('Gare de Lyon', 2.373520, 48.844888, 'railway', 'station', '75012', 'Paris'),
  juvisy:     P('Juvisy', 2.3836, 48.6894, 'railway', 'station', '91260', 'Juvisy-sur-Orge'),
  hilton:     P('Hilton Paris Charles de Gaulle', 2.5600, 49.0040, 'tourism', 'hotel', '95700', 'Roissy-en-France'),
  versailles: P('Château de Versailles', 2.1204, 48.8049, 'tourism', 'attraction', '78000', 'Versailles'),
  bourget:    P('Aéroport de Paris-Le Bourget', 2.4414, 48.9694, 'aeroway', 'aerodrome', '93350', 'Le Bourget'),
};
/* grille : réponse de « grille_publique » (null = aucune ligne). */
async function client(grille = null, chemin = '/') {
  const km = { m: 10 };
  const ctx = await nav.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:1, locale:'fr-FR', timezoneId:'Europe/Paris' });
  const depots = [];
  await ctx.addInitScript(() => { window.__liens = []; window.open = u => { window.__liens.push(u); return null; }; });
  await ctx.route('**/*', async route => {
    const req = route.request(), u = req.url(), d = decodeURIComponent(u).toLowerCase();
    if (u.startsWith(BASE)) return route.continue();
    if (d.includes('api-adresse.data.gouv.fr')) return route.fulfill(J({ features: [] }));
    if (d.includes('photon.komoot.io')) {
      const q = (d.match(/[?&]q=([^&]*)/) || [, ''])[1];
      const k = Object.keys(LIEUX).find(k => q.includes(k.slice(0, 5)));
      return route.fulfill(J({ features: k ? [LIEUX[k]] : [] }));
    }
    if (d.includes('api.openrouteservice.org')) return route.abort();
    if (d.includes('router.project-osrm.org')) return route.fulfill(J({ routes:[{ distance:km.m * 1000, duration:km.m * 60 }] }));
    if (u.includes('/rest/v1/grille_publique')) return route.fulfill(J(grille ? [{ valeur: grille }] : []));
    if (u.includes('supabase.co') && req.method() === 'POST') {
      let c = {}; try { c = JSON.parse(req.postData() || '{}'); } catch {}
      if (c.bon) { depots.push(c.bon); return route.fulfill({ status:201, contentType:'application/json', body:'{"ok":true}' }); }
    }
    if (u.includes('supabase.co')) return route.fulfill(J([]));
    return route.abort();
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => erreurs.push(e.message.split('\n')[0]));
  await p.goto(BASE + chemin);
  await p.waitForTimeout(500);
  return { ctx, p, depots, km };
}
async function adresse(p, champ, q, choix) {
  await p.fill('#' + champ, ''); await p.type('#' + champ, q, { delay: 15 });
  /* On ATTEND la ligne (jusqu'à 5 s) au lieu d'une pause fixe : sur une
     machine de CI lente, la liste arrivait après 700 ms et la ligne était
     déclarée « manquante » à tort (Issue #439). */
  const l = p.locator('#' + champ + 'List [role=option]', { hasText: choix }).first();
  await l.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  if (await l.count()) await l.click(); else ko.push('« ' + q + ' » : la ligne « ' + choix + ' » manque dans la liste');
  await p.waitForTimeout(250);
}
const demain = () => new Date(Date.now() + 864e5).toLocaleString('sv-SE', { timeZone:'Europe/Paris' }).slice(0, 10);
const nombre = t => Number(String(t).replace(/[^\d,.-]/g, '').replace(',', '.'));
/* Un trajet jusqu'à l'écran des prix ; rend ce que le client y lit. */
async function trajet(c, km, dep, arr) {
  c.km.m = km;
  await c.p.locator('#btnRetourAccueil').click({ timeout: 800 }).catch(() => {});
  await c.p.waitForTimeout(150);
  await adresse(c.p, 'depart', dep[0], dep[1]);
  await adresse(c.p, 'arrivee', arr[0], arr[1]);
  await c.p.fill('#date', demain()); await c.p.fill('#heure', '10:00'); await c.p.waitForTimeout(150);
  await c.p.locator('#btnVoirPrix').click(); await c.p.waitForTimeout(1200);
  const prix = {};
  for (const carte of await c.p.locator('.veh-carte').all())
    prix[(await carte.locator('.veh-nom').innerText()).trim()] = nombre(await carte.locator('.veh-prix').innerText());
  const lire = async id => (await c.p.locator(id).isVisible()) ? (await c.p.locator(id).innerText()).trim() : '';
  return { berline: prix.Berline, van: prix.Van, forfait: await lire('#resumeForfait'), accueil: await lire('#resumeAccueil'),
           option: await c.p.locator('.veh-option').isVisible(), plus: await lire('.veh-carte .veh-plus') };
}
const OPERA = ['opera', 'Opéra'], ORLY1 = ['orly', 'Orly 1'], T2E = ['cdg', 'Terminal 2E'];

const GRILLE = { tranches_km:[12,22,27,32,42],
  berline:{ tranches_centimes:[3500,5000,6000,7000,9000], au_dela_km_centimes:250 },
  van:{ tranches_centimes:[5000,8000,9500,11000,13000], au_dela_km_centimes:380 },
  forfaits:{ orly:{berline:7000,van:8000}, cdg:{berline:8000,van:11000}, disney:{berline:9000,van:13000} }, accueil_centimes:0 };
const ECO = { actif:true, places:3, tranches_centimes:[3100,4100,5100,6100,8100], au_dela_km_centimes:210,
  forfaits:{ orly:6100, cdg:7100, disney:8100 } };
const avec = (patch = {}) => ({ ...structuredClone(GRILLE), options:{ eco:{ ...structuredClone(ECO), ...patch } } });
const JUVISY = ['juvisy', 'Juvisy'], VERSAILLES = ['versailles', 'Versailles'];
const noms = p => p.$$eval('.veh-carte .veh-nom', l => l.map(e => e.textContent.trim()));

try {
  /* 1. Tant qu'elle n'est pas réglée, rien ne change. */
  const refusees = { 'absente':structuredClone(GRILLE), 'inactive':avec({ actif:false }), 'sans prix au km':avec({ au_dela_km_centimes:null }),
    'au prix de la berline sur une tranche':avec({ tranches_centimes:[3100,4100,6000,6100,8100] }),
    'plus chère vers Disneyland':avec({ forfaits:{ orly:6100, cdg:7100, disney:9500 } }),
    'sans prix sur la dernière distance':avec({ tranches_centimes:[3100,4100,5100,6100,null] }),
    'avec cinq places':avec({ places:5 }) };
  for (const [nom, g] of Object.entries(refusees)) {
    const c = await client(g), r = await trajet(c, 25, JUVISY, VERSAILLES);
    check(`éco ${nom} : deux gammes, 60 € / 95 €`, r.berline === 60 && r.van === 95 && (await noms(c.p)).join() === 'Berline,Van', JSON.stringify(await noms(c.p)));
    await c.ctx.close();
  }
  for (const f of ['config.js', 'textes.js', 'prix.js', 'trajets/index.html', 'vehicules/index.html', 'en/vehicles/index.html'])
    check(`site/${f} ne vend pas l'éco d'office`, !/[ÉE]co\b.{0,60}\d+\s*€|tranches_centimes:\s*\[\d/.test(readFileSync('site/' + f, 'utf8')) && (f.endsWith('.js') || !/Berline Éco/.test(readFileSync('site/' + f, 'utf8'))));

  /* 2. Réglée, elle se vend, au prix du serveur, jusqu'au bon. */
  const c = await client(avec());
  let r = await trajet(c, 25, JUVISY, VERSAILLES);
  check('active : trois gammes, la moins chère d\'abord', (await noms(c.p)).join() === 'Berline Éco,Berline,Van', (await noms(c.p)).join());
  const prixEco = async () => nombre(await c.p.locator('.veh-carte[data-cle="eco"] .veh-prix').innerText());
  check('active : 51 € l\'éco, 60 € et 95 € inchangés', (await prixEco()) === 51 && r.berline === 60 && r.van === 95, JSON.stringify(r));
  await trajet(c, 21, OPERA, ORLY1);
  check('active : forfait Paris ↔ Orly à 61 €', (await prixEco()) === 61);
  await trajet(c, 60, JUVISY, VERSAILLES);
  check('active : au-delà, 81 + 18 × 2,10 = 118,8 → 120 €', (await prixEco()) === 120);
  await c.p.locator('.veh-carte[data-cle="eco"]').click();
  await c.p.locator('#btnContinuer').click(); await c.p.waitForTimeout(350);
  await c.p.fill('#clientNom', 'Jean Martin'); await c.p.fill('#clientTel', '06 12 34 56 78');
  await c.p.evaluate(() => { const b = [...document.querySelectorAll('#blocContact [data-contact]')].find(e => e.offsetParent); if (b) b.click(); });
  await c.p.locator('#btnConfirmer').click(); await c.p.waitForTimeout(1200);
  const b = c.depots[0] || {};
  check('la demande part en « eco », à 120 €', b.course?.vehiculeCle === 'eco' && b.course?.vehicule === 'Berline Éco' && b.prix?.total === 120, JSON.stringify(b.course));
  check('le bon du client dit « Berline Éco »', /Berline Éco/.test(await c.p.locator('body').innerText()));
  const message = await c.p.evaluate(() => { document.getElementById('btnRenvoyer').click(); return decodeURIComponent((window.__liens.pop() || '').split('text=')[1] || ''); });
const bac = { console }; bac.window = bac; vm.runInNewContext(readFileSync('intake-demande.js', 'utf8') + ';' + readFileSync('config.js', 'utf8'), bac);
  const lue = bac.ELA_INTAKE.lireDemande(message, bac.ELA_CONFIG.GAMMES.concat([{ cle:'eco', nom:'Berline Éco' }, { cle:'van_eco', nom:'Van Éco' }]));
  check('le message collé est relu en éco, pas en berline', lue.vehiculeCle === 'eco', JSON.stringify(lue));
  const lueVan = bac.ELA_INTAKE.lireDemande(message.replace(/Berline Éco/g, 'Van Éco'), bac.ELA_CONFIG.GAMMES.concat([{ cle:'eco', nom:'Berline Éco' }, { cle:'van_eco', nom:'Van Éco' }]));
  check('un Van Éco collé est relu en Van Éco, pas en van', lueVan.vehiculeCle === 'van_eco', JSON.stringify(lueVan));
  await c.ctx.close();
  { const g = await client(avec());
    await g.p.fill('#passagers', '4');
    await trajet(g, 25, JUVISY, VERSAILLES);
    check('quatre passagers : l\'éco à trois places n\'est pas proposée', (await noms(g.p)).join() === 'Berline,Van', (await noms(g.p)).join());
    await g.ctx.close(); }

  /* 2 bis. Une distance laissée vide : pas d'éco là, et seulement là. */
  const TROUEE = avec({ tranches_centimes:[null,null,null,6100,8100] });
  { const g = await client(TROUEE);
    let t = await trajet(g, 25, JUVISY, VERSAILLES);
    check('distance vide : deux gammes, et aucun prix à zéro', (await noms(g.p)).join() === 'Berline,Van' && t.berline === 60);
    await trajet(g, 30, JUVISY, VERSAILLES);
    check('distance remplie : l\'éco revient, à 61 €', nombre(await g.p.locator('.veh-carte[data-cle="eco"] .veh-prix').innerText()) === 61);
    await trajet(g, 13, OPERA, ORLY1);
    check('forfait : vendu même quand la distance est vide', nombre(await g.p.locator('.veh-carte[data-cle="eco"] .veh-prix').innerText()) === 61);
    await g.ctx.close(); }

  /* 2 ter. Le Van Éco, sous le van ; un forfait vide n'y est pas vendu. */
  const DEUX = avec(); DEUX.options.van_eco = { actif:true, places:7, tranches_centimes:[null,null,8100,9100,12100], au_dela_km_centimes:310, forfaits:{ orly:null, cdg:10100, disney:12100 } };
  { const g = await client(DEUX);
    await trajet(g, 25, JUVISY, VERSAILLES);
    const pv = () => g.p.locator('.veh-carte[data-cle="van_eco"] .veh-prix').innerText().then(nombre);
    check('les deux écos : quatre gammes dans l\'ordre', (await noms(g.p)).join() === 'Berline Éco,Berline,Van Éco,Van', (await noms(g.p)).join());
    check('chaque éco a sa photo, chargée, et son auteur est cité (CC BY)', await g.p.evaluate(async () => { const l = [...document.querySelectorAll('.veh-carte[data-cle$="eco"] img')]; await Promise.all(l.map(i => i.decode().catch(() => {})));
      return l.length === 2 && l.every(i => i.naturalWidth === 288) && /Vauxford \(CC BY-SA 4\.0\), M 93 \(CC BY 2\.0\)/.test(document.getElementById('listeVehicules').textContent); }));
    check('Van Éco : 81 €', (await pv()) === 81);
    await trajet(g, 21, OPERA, ORLY1);
    check('Van Éco : forfait vide, pas vendu vers Orly, même si la distance a un prix', (await noms(g.p)).join() === 'Berline Éco,Berline,Van', (await noms(g.p)).join());
    await trajet(g, 30, OPERA, T2E);
    check('Van Éco : forfait CDG à 101 €', (await pv()) === 101);
    await g.ctx.close();
    const n = await client(DEUX); await n.p.fill('#passagers', '6'); await trajet(n, 25, JUVISY, VERSAILLES);
    check('six passagers : Van Éco et Van seulement', (await noms(n.p)).join() === 'Van Éco,Van', (await noms(n.p)).join());
    await n.ctx.close();
    const cher = structuredClone(DEUX); cher.options.van_eco.forfaits.orly = 8000;
    const x = await client(cher); await trajet(x, 25, JUVISY, VERSAILLES);
    check('Van Éco au prix du van sur un forfait : lui seul disparaît', (await noms(x.p)).join() === 'Berline Éco,Berline,Van', (await noms(x.p)).join());
    await x.ctx.close(); }

  /* 3. La page des véhicules l'annonce le jour où elle se vend, pas avant. */
  for (const [g, n] of [[avec(), 1], [GRILLE, 0]]) {
    const v = await client(g, '/vehicules/');
    check(`page des véhicules, éco ${n ? 'active' : 'absente'}`, await v.p.locator('[data-eco]').count() === n);
    check(`page des véhicules, éco ${n ? 'active : auteur, source et licence cités' : 'absente : aucun crédit'}`, n ? await v.p.evaluate(() => document.querySelectorAll('#credits a').length === 2) : await v.p.locator('#credits').count() === 0);
    if (n) check('… « à partir de » 31 €, trois places', /Jusqu’à 3 passagers[\s\S]*31/.test(await v.p.locator('[data-eco]').innerText()));
    await v.ctx.close();
  }

  /* 4. Jamais chez un hôtel partenaire. */
  { const h = await client(avec(), '/?h=easyhotel-aeroville');
    const t = await h.p.evaluate(() => document.body.classList.contains('hotel'));
    check('page d\'un hôtel : ouverte en mode hôtel', t);
    await h.p.evaluate(() => { const s = document.getElementById('hotelDest'); if (s) { s.selectedIndex = 1; s.dispatchEvent(new Event('change', { bubbles:true })); } });
    check('page d\'un hôtel : « Berline Éco » nulle part', !/Berline Éco/.test(await h.p.locator('body').innerText()));
    await h.ctx.close(); }

  /* 5. deposer-course : le vrai code, avec un serveur joué. */
  { const ts = readFileSync('supabase/functions/deposer-course/index.ts', 'utf8');
    const bout = ts.slice(ts.indexOf('async function ecoRefusee'), ts.indexOf('\n', ts.indexOf('function plancherGrille')));
    const f = new Function('apiJson', stripTypeScriptTypes(bout) + ';return { ecoRefusee, plancherGrille };');
    const ici = v => f(async () => [{ valeur:v }]);
    check('dépôt : éco refusée si le serveur ne la vend pas', await ici(GRILLE).ecoRefusee('eco', '', 2) === true && await ici(avec({ actif:false })).ecoRefusee('eco', '', 2) === true);
    check('dépôt : éco refusée pour un hôtel partenaire', await ici(avec()).ecoRefusee('eco', 'easyhotel-aeroville', 2) === true);
    check('dépôt : éco refusée au-delà de ses places', await ici(avec()).ecoRefusee('eco', '', 4) === true);
    check('dépôt : éco acceptée sinon, et si la lecture tombe', await ici(avec()).ecoRefusee('eco', '', 3) === false && await f(async () => { throw new Error('panne'); }).ecoRefusee('eco', '', 2) === false);
    check('dépôt : le plancher est celui de l\'éco (51 €), la berline garde le sien (60 €)', ici(avec()).plancherGrille(avec(), 'eco', 25) === 51 && ici(avec()).plancherGrille(avec(), 'berline', 25) === 60);
    check('dépôt : distance vide, le plancher est le plus petit prix encore possible', ici(avec()).plancherGrille(TROUEE, 'eco', 13) === 61 && ici(avec()).plancherGrille(TROUEE, 'eco', 60) === 110 && ici(avec()).plancherGrille(TROUEE, 'berline', 13) === 50, String([13,60].map(k => ici(avec()).plancherGrille(TROUEE, 'eco', k))));
    check('dépôt : Van Éco jugé à part, avec son plancher', await ici(avec()).ecoRefusee('van_eco', '', 2) === true && await ici(DEUX).ecoRefusee('van_eco', '', 7) === false && ici(DEUX).plancherGrille(DEUX, 'van_eco', 25) === 81);
    check('dépôt : la fonction appelle bien ce contrôle', /vehiculeCle==="van_eco"\)&&await ecoRefusee\(vehiculeCle,provenanceCle,passagers\)/.test(ts)); }

  /* 6. L'admin : aucune suggestion, une porte, un enregistrement. */
  { const ecrits = []; const auj = new Date().toISOString().slice(0, 10);
    const bon = (ref, cle, nom) => ({ ref, statut:'attente', cree:new Date().toISOString(), version:1, course:{ depart:'Place Vendôme, Paris', arrivee:'Orly 1', date:auj, heure:'23:55', vehicule:nom, vehiculeCle:cle, passagers:'2 passagers' }, client:{ nom:'Client', telephone:'06 12 34 56 78' }, prix:{ total:61 } });
    const B = [bon('ELA-27-01-AAAAA', 'eco', 'Berline Éco'), bon('ELA-27-01-BBBBB', 'van', 'Van')];
    let grille = structuredClone(GRILLE);
    const ctx = await nav.newContext({ viewport:{ width:390, height:844 }, locale:'fr-FR' });
    await ctx.addInitScript(() => localStorage.setItem('ela_nuage_session', JSON.stringify({ access_token:'JETON', refresh_token:'R' })));
    const p = await ctx.newPage(); p.on('pageerror', e => erreurs.push('admin : ' + e.message));
    await p.route('**/*', async route => { const u = route.request().url(), m = route.request().method();
      if (u.startsWith(BASE)) return route.continue();
      if (!u.includes('supabase.co')) return route.abort();
      if (u.includes('/rpc/est_exploitant')) return route.fulfill(J(true));
      if (u.includes('/rpc/role_operateur')) return route.fulfill(J('admin'));
      if (u.includes('parametres_commerciaux') && m === 'POST') { const c = JSON.parse(route.request().postData()); ecrits.push(c); return route.fulfill({ status:201, body:'' }); }
      if (u.includes('/rest/v1/grille_publique')) return route.fulfill(J([{ valeur:grille }]));
      if (u.includes('/rest/v1/courses?select=ref')) return route.fulfill(J([{ ref:B[0].ref, version:1 }]));
      if (u.includes('/rest/v1/courses')) return route.fulfill(J(B.map(b => ({ bon:b, statut:b.statut, version:1 }))));
      if (u.includes('/rest/v1/')) return route.fulfill(J([]));
      return route.fulfill(J({})); });
    const ouvrir = async () => { await p.goto(BASE + '/ela-admin/'); await p.waitForFunction(() => document.body.classList.contains('espace'), null, { timeout:10000 }); await p.waitForTimeout(700); };
    await ouvrir(); await p.evaluate(() => document.getElementById('btnReglages').click()); await p.waitForTimeout(400);
    check('admin : case décochée, aucune case de prix montrée', !(await p.isChecked('#ecoActif')) && await p.locator('#tarifEco').isHidden());
    await p.check('#ecoActif');
    check('admin : cochée, toutes les cases sont VIDES (aucun prix suggéré)', (await p.$$eval('#tarifEco input', l => l.length === 10 && l.every(e => e.value === ''))));
    await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(300);
    check('admin : incomplète, rien ne part et l\'écran le dit', ecrits.length === 0 && /Berline Éco à corriger/.test(await p.locator('#grilleEtat').innerText()));
    const remplir = async (v) => { for (const [id, x] of Object.entries(v)) await p.fill('#' + id, String(x)); };
    await remplir({ eco_places:3, eco_0:31, eco_1:41, eco_2:60, eco_3:61, eco_4:81, eco_audela:'2,10', eco_forfait_orly:61, eco_forfait_cdg:71, eco_forfait_disney:81 });
    await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(300);
    check('admin : au prix de la berline, rien ne part', ecrits.length === 0);
    await remplir({ eco_2:51 }); await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(500);
    const e = (ecrits.find(x => x.cle === 'grille_publique') || {}).valeur || {};
    check('admin : juste, elle part, et les prix existants ne bougent pas', JSON.stringify(e.options?.eco) === JSON.stringify({ actif:true, places:3, forfaits:ECO.forfaits, au_dela_km_centimes:210, tranches_centimes:ECO.tranches_centimes })
      && JSON.stringify([e.berline, e.van, e.forfaits]) === JSON.stringify([GRILLE.berline, GRILLE.van, GRILLE.forfaits]), JSON.stringify(e));
    check('admin : tient dans 390 px', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
    await p.check('#vanEcoActif');
    check('admin : Van Éco, ses cases sont vides aussi', await p.$$eval('#tarifVanEco input', l => l.length === 10 && l.every(e => e.value === '')));
    await remplir({ van_eco_places:7, van_eco_2:81, van_eco_3:91, van_eco_4:121, van_eco_audela:'3,10', van_eco_forfait_orly:80, van_eco_forfait_cdg:101, van_eco_forfait_disney:121 });
    await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(300);
    check('admin : Van Éco au prix du van, rien ne part et l\'écran le nomme', ecrits.length === 1 && /Van Éco à corriger/.test(await p.locator('#grilleEtat').innerText()), await p.locator('#grilleEtat').innerText());
    await p.fill('#van_eco_forfait_orly', ''); await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(500);
    check('admin : case vide, Van Éco enregistré sans Orly', JSON.stringify(ecrits[1]?.valeur?.options?.van_eco) === JSON.stringify({ actif:true, places:7, forfaits:{ orly:null, cdg:10100, disney:12100 }, au_dela_km_centimes:310, tranches_centimes:[null,null,8100,9100,12100] }), JSON.stringify(ecrits[1]?.valeur?.options));
    await p.uncheck('#vanEcoActif'); await p.uncheck('#ecoActif'); await p.click('#btnGrilleEnregistrer'); await p.waitForTimeout(400);
    check('admin : décochée, aucun brouillon ne part au serveur (la vue est publique)', ecrits.length === 3 && !('options' in ecrits[2].valeur));
    await ouvrir();
    await p.locator('.demande', { hasText:'AAAAA' }).first().click().catch(() => {}); await p.waitForTimeout(400);
    check('admin : le bon dit « Berline Éco »', /Berline Éco/.test(await p.locator('body').innerText()));
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Modifier la course/i.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(300);
    check('admin : le menu de « Modifier la course » est sur éco', await p.locator('#mdVehicule').inputValue() === 'eco', await p.locator('#mdVehicule').inputValue());
    check('admin : « Saisir par téléphone » ne la propose pas tant qu\'elle n\'est pas vendue', await p.locator('#crVehicule option[value="eco"]').count() === 0);
    check('admin : la répartition compte l\'éco à part', /Berline Éco/.test(await p.locator('#legendeBord').textContent()), await p.locator('#legendeBord').textContent());
    grille = avec(); await ouvrir(); await p.evaluate(() => document.getElementById('btnSaisirCourse').click()); await p.waitForTimeout(300);
    check('admin : vendue, « Saisir par téléphone » la propose', await p.locator('#crVehicule option[value="eco"]').count() === 1);
    await ctx.close(); }
  check('aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
} finally { await nav.close(); serveur.close(); }
console.log(`=== RÉUSSIS (${ok.length}) ===`);
if (ko.length) { console.log(`=== ÉCHECS (${ko.length}) ===`); ko.forEach(x => console.log('  ✘ ' + x)); console.log(''); }
process.exit(ko.length ? 1 : 0);
