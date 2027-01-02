// ═══ LE MENU ☰ DU TÉLÉPHONE (24 décembre 2026) ═══
// Éprouvé sur le site CONSTRUIT : chaque entrée mène quelque part, il ne
// pousse pas « Voir mon prix », et il n'existe que sur le site public.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

execSync('sh construire.sh', { stdio: 'ignore' });
const TYPES = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const fichier = async url => {
  const c = normalize(decodeURIComponent(url.split(/[?#]/)[0]));
  for (const f of [c, c + '.html', join(c, 'index.html')]) {
    const p = join(process.cwd(), 'site', f);
    try { if ((await stat(p)).isFile()) return p; } catch {}
  }
  return null;
};
const serveur = createServer(async (req, res) => {
  const f = await fichier(req.url);
  if (!f) return res.writeHead(404).end('non');
  res.writeHead(200, {'Content-Type': TYPES[extname(f)] || 'application/octet-stream'}).end(await readFile(f));
});
await new Promise(r => serveur.listen(0, '127.0.0.1', r));
const SITE = `http://127.0.0.1:${serveur.address().port}`;
const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d !== '' ? ' — ' + d : ''));
const b = await chromium.launch();
async function ouvrir(url, w = 390, h = 844) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'fr-FR', serviceWorkers: 'block' });
  const p = await ctx.newPage(); p._errs = []; p.on('pageerror', e => p._errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto(SITE + url, { waitUntil: 'load' }); await p.waitForTimeout(250);
  return p;
}
const ouvert = p => p.evaluate(() => !!document.querySelector('dialog.mm[open]'));

/* LES PAGES DE SERVICE sont celles du plan du site, pas une liste recopiée :
   une page ajoutée sans menu ou sans lien des autres tombe ici. */
const PAGES = [...(await readFile('sitemap.xml', 'utf8')).matchAll(/<loc>https:\/\/elatransfer\.com(\/[a-z-]+)<\/loc>/g)].map(m => m[1]);
check('le plan du site porte des pages de service', PAGES.length >= 2, PAGES.length);
/* Les pages anglaises : même menu, mêmes règles, dans leur langue. */
const EN = [...(await readFile('sitemap.xml', 'utf8')).matchAll(/<loc>https:\/\/elatransfer\.com(\/en\/[a-z-]*\/?)<\/loc>/g)].map(m => m[1]);
check('le plan du site porte des pages anglaises', EN.length >= 2, EN.length);
const TOUTES = [...PAGES, ...EN];
/* Professionnels et les pages introuvables : même menu, sans adresse de réservation à elles. */
const AUTRES = ['/professionnels/', '/404', '/en/404'];
/* LES ITINÉRAIRES VERS DISNEYLAND (2 janvier 2027) sont les filles d'une page
   mère : elle les lie toutes, chacune lie la mère et ses sœurs. Les lier
   depuis les douze autres pages noierait les liens utiles. */
const MERE = { fr:'/transfert-disneyland-paris', en:'/en/disneyland-paris-airport-transfer/' };
const fille = x => /^\/transfert-.+-disneyland$|^\/en\/.+-to-disneyland-paris-transfer\/$/.test(x);
for (const [l, liste] of [['fr', PAGES], ['en', EN]]) {
  const filles = liste.filter(fille);
  check(`${l} : les itinéraires Disneyland sont dans le plan`, filles.length === 5, filles.join(', '));
  for (const page of [MERE[l], ...filles]) {
    const html = (await readFile(await fichier(page), 'utf8')).split('<main')[1];
    const absents = [MERE[l], ...filles].filter(x => x !== page && !html.includes(`href="${x}"`));
    check(`${page} : liée à la page mère et aux autres itinéraires`, !absents.length, absents.join(', '));
  }
}
for (const page of PAGES) {
  const nav = ((await readFile(await fichier(page), 'utf8')).match(/<nav class="links"[\s\S]*?<\/nav>/) || [''])[0];
  const absents = PAGES.filter(x => x !== page && !fille(x) && !nav.includes(`href="${x}"`));
  check(`${page} : liée à toutes les autres pages de service`, !absents.length, absents.join(', '));
  check(`${page} : ne se lie pas à elle-même`, !nav.includes(`href="${page}"`));
}

for (const [nom, url] of [['accueil', '/'], ...[...TOUTES, ...AUTRES].map(x => [x, x])]) for (const [w, h] of [[390, 844], [320, 568]]) {
  const p = await ouvrir(url, w, h), t = `${nom} ${w}px`;
  await p.click('.mm-bouton'); await p.waitForTimeout(250);
  check(`${t} : le menu s'ouvre`, await ouvert(p));
  const m = await p.evaluate(() => {
    const d = document.querySelector('dialog.mm');
    return { dehors: d.scrollWidth - d.clientWidth, bas: d.scrollHeight - d.clientHeight,
      petits: [...d.querySelectorAll('a,button')].filter(e => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map(e => e.textContent),
      liens: [...d.querySelectorAll('a')].map(a => a.getAttribute('href')) };
  });
  check(`${t} : rien ne déborde en largeur`, m.dehors <= 0, m.dehors);
  if (h === 844) check(`${t} : tout tient sans descendre`, m.bas <= 0, m.bas);
  check(`${t} : chaque entrée se touche (44 px)`, !m.petits.length, m.petits.join(', '));
  for (const l of m.liens.filter(x => x.startsWith('/'))) check(`${t} : ${l} existe`, !!(await fichier(l)));
  check(`${t} : téléphone et e-mail présents`, m.liens.some(x => x.startsWith('tel:')) && m.liens.some(x => x.startsWith('mailto:')));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  check(`${t} : Échap ferme et rend la main au bouton`, !(await ouvert(p)) && await p.evaluate(() => document.activeElement.className === 'mm-bouton'));
  await p.click('.mm-bouton'); await p.click('.mm-fermer');
  check(`${t} : la croix ferme`, !(await ouvert(p)));
  check(`${t} : aucune erreur`, !p._errs.length, p._errs.join(' | '));
  await p.context().close();
}

{ const p = await ouvrir('/');
  const bas = await p.evaluate(() => [document.querySelector('#btnVoirPrix').getBoundingClientRect().bottom, document.querySelector('.barre').getBoundingClientRect().top]);
  check('« Voir mon prix » reste entier au-dessus de la barre', bas[0] <= bas[1], bas.join(' / '));
  const aller = async txt => { await p.click('.mm-bouton'); await p.click(`.mm a:text-is("${txt}")`); await p.waitForTimeout(700); };
  const actif = () => p.evaluate(() => document.querySelector('.ecran.actif').id);
  await aller('Informations légales'); check('Informations légales ouvre son écran', await actif() === 'ecran-contact', await actif());
  await aller('Questions fréquentes');
  const y = await p.evaluate(() => { const r = document.querySelector('#questions').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
  check('Questions ramène à l\'accueil et y descend', await actif() === 'ecran-accueil' && y);
  await aller('Réserver un trajet'); check('Réserver remonte au formulaire', await actif() === 'ecran-accueil' && await p.evaluate(() => scrollY) === 0);
  await aller('WhatsApp'); 
  check('WhatsApp ouvre le choix de la barre, sans quitter la page', p.url().startsWith(SITE) && await p.locator('text=Réserver un trajet').first().isVisible());
  await p.reload(); await p.waitForTimeout(250);
  await p.click('.langues [data-langue="en"]'); await p.waitForTimeout(300); check('EN de l\'en-tête traduit la page', await p.evaluate(() => document.documentElement.lang) === 'en');
  await p.click('.mm-bouton'); check('et le menu avec', await p.locator('.mm a:text-is("Book a ride")').isVisible());
  for (const l of await p.$$eval('.mm a', a => a.map(x => x.getAttribute('href')).filter(x => x.startsWith('/')))) check(`anglais : ${l} existe`, !!(await fichier(l)));
  await p.click('.mm-fermer'); await p.click('.langues [data-langue="fr"]'); await p.waitForTimeout(300); check('Français revient', await p.evaluate(() => document.documentElement.lang) === 'fr');
  await p.context().close(); }

/* Douze pages remplissent le menu français à 844 px : les prix et le guide
   se trouvent dans le pied de chaque page (vérifié plus haut par le nav). */
const PIED = ['/tarifs-transferts-paris', '/guide-aeroport-paris-disneyland'];
for (const page of TOUTES) { const en = page.startsWith('/en/'); const p = await ouvrir(page); await p.click('.mm-bouton');
  const [menu, haut] = await p.evaluate(() => ['.mm-reserver', '.topbar .nav-cta, .tete .tete-cta'].map(s => document.querySelector(s).getAttribute('href')));
  check(`${page} : Réserver du menu est celui de la page (aéroport, origine)`, menu === haut && (en ? /lang=en&src=en-/ : /src=fr-/).test(menu), menu);
  check(`${page} : le menu dit où l'on est`, await p.evaluate(() => [...document.querySelectorAll('.mm [aria-current="page"]')].map(a => a.getAttribute('href')).join()) === (page === '/en/' || fille(page) || PIED.includes(page) ? '' : page));
  if (fille(page)) check(`${page} : le menu montre sa page mère`, await p.evaluate(() => [...document.querySelectorAll('.mm [aria-current="true"]')].map(a => a.getAttribute('href')).join()) === MERE[en ? 'en' : 'fr']);
  if (en) {
    const t = await p.locator('.mm').innerText(); check(`${page} : menu en anglais`, /Book a ride/.test(t) && /Legal information/.test(t) && !/Réserver|Nos transferts|légales/.test(t));
    await p.click('.mm a:text-is("FAQ")');
    /* La page défile en douceur : on mesure à l'arrêt, jamais en route. */
    await p.waitForFunction(() => { const y = scrollY, a = window.__y; window.__y = y; return y > 0 && y === a; }, null, { polling: 150, timeout: 5000 }).catch(() => {});
    const y = await p.evaluate(() => [document.querySelector('#t-faq').getBoundingClientRect().top, document.querySelector('.tete').getBoundingClientRect().bottom]);
    check(`${page} : FAQ y descend, titre visible sous l'en-tête`, y[0] >= y[1] && y[0] < 700, y.join(' / '));
  }
  await p.context().close(); }

/* LA LANGUE EST À GAUCHE DU ☰, hors du menu : on mesure les rectangles et ce
   que reçoit le doigt, aux largeurs de téléphone courantes. */
for (const url of ['/', ...TOUTES, ...AUTRES]) for (const w of [320, 360, 375, 390]) {
  const p = await ouvrir(url, w);
  const m = await p.evaluate(() => {
    const r = e => e.getBoundingClientRect(), vu = e => e && r(e).width > 0;
    const lg = [...document.querySelectorAll('.langues, .mm-langues')].filter(vu);
    const rang = [document.querySelector('.topbar .brand, .entete .logo, .tete-logo'), document.querySelector('.topbar .nav-cta, .tete .tete-cta, .tete .tete-demo'), lg[0], document.querySelector('.mm-bouton')].filter(vu).map(r);
    const en = lg[0] && (lg[0].querySelector('a') || lg[0].lastElementChild), c = en && r(en);
    lg.push(...[...document.querySelectorAll('.tete-langue, .tete .langue')].filter(vu));
    return { n: lg.length, bord: innerWidth - rang[rang.length - 1].right, ecarts: rang.slice(1).map((x, i) => Math.round(x.left - rang[i].right)),
      doigt: !!en && en.contains(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)), vers: en && en.getAttribute('href'),
      deb: document.documentElement.scrollWidth - innerWidth };
  });
  check(`${url} ${w}px : FR / EN une fois, à gauche du ☰, sans rien toucher`, m.n === 1 && m.ecarts.every(e => e >= 4) && m.bord >= 8 && m.deb <= 0 && m.doigt, JSON.stringify(m));
  if (w === 390 && m.vers) check(`${url} : l'autre langue mène à une page qui existe`, (/lang=en/.test(m.vers) || m.vers.startsWith('/en/') !== url.startsWith('/en/')) && !!(await fichier(m.vers)), m.vers);
  if (w === 390) { await p.click('.mm-bouton'); check(`${url} : la langue n'est pas répétée dans le menu`, !(await p.locator('.mm a:text-is("English"), .mm a:text-is("Français")').count())); }
  await p.context().close();
}

/* PROFESSIONNELS se traduit sur place : l'en-tête et le menu suivent, la démo
   reste à portée, et « For business » y arrive en anglais. */
{ const p = await ouvrir('/professionnels/');
  await p.click('.mm-langues a'); await p.waitForTimeout(200);
  check('Professionnels : EN traduit sans quitter la page', new URL(p.url()).pathname === '/professionnels/' && await p.evaluate(() => document.documentElement.lang) === 'en');
  check('Professionnels : EN devient la langue active', await p.innerText('.mm-langues [aria-current]') === 'EN');
  await p.click('.mm-bouton');
  check('Professionnels : le menu suit la langue', /Try the demo[\s\S]*Our transfers[\s\S]*Book a ride/.test(await p.innerText('.mm')));
  check('Professionnels : le menu dit où l\'on est', (await p.getAttribute('.mm [aria-current="page"]', 'href')).startsWith('/professionnels/'));
  await p.click('.mm-reserver'); await p.waitForFunction(() => { const y = scrollY, avant = window.__y; window.__y = y; return y > 0 && y === avant; }, null, { polling: 200 });
  const y = await p.evaluate(() => document.querySelector('#demo').getBoundingClientRect().top);
  check('Professionnels : « Try the demo » descend à la démo', !(await ouvert(p)) && y > -20 && y < 400, y);
  await p.context().close(); }
{ const p = await ouvrir('/en/cdg-airport-transfer-paris/'); await p.click('.mm-bouton'); await p.click('.mm a:text-is("For business")'); await p.waitForTimeout(700);
  check('page anglaise : « For business » s\'ouvre en anglais', new URL(p.url()).pathname === '/professionnels/' && await p.evaluate(() => document.documentElement.lang) === 'en');
  await p.context().close(); }

{ const p = await ouvrir('/transfert-cdg-paris'); await p.click('.mm-bouton');
  const h = await p.getAttribute('.mm-reserver', 'href');
  check('CDG : Réserver garde l\'aéroport et l\'origine', /aeroport=cdg/.test(h) && /src=fr-cdg/.test(h), h);
  await p.context().close(); }

for (const [n, u, w] of [['accueil ordinateur', '/', 1366], ...[...TOUTES, ...AUTRES].map(x => [x + ' ordinateur', x, 1366]),
  ['hôtel', '/easyhotel-client/', 390], ['réception', '/easyhotel-reception/', 390], ['admin', '/ela-admin/', 390]]) {
  const p = await ouvrir(u, w); check(`${n} : pas de ☰`, !(await p.locator('.mm-bouton').isVisible())); await p.context().close(); }

/* La démo sans session renvoie à Professionnels, qui a le menu : on lit ses fichiers. */
for (const f of ['/demo/hotel/', '/demo/hotel/reception/'])
  check(`${f} : pas de ☰`, !/menu-mobile\.js/.test(await readFile(await fichier(f), 'utf8')));

await b.close(); serveur.close();
console.log(`=== ${ok.length} réussis, ${ko.length} échecs ===`);
for (const k of ko) console.log('  ÉCHEC : ' + k);
process.exit(ko.length ? 1 : 0);
