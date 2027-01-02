/* =====================================================================
   TEST-GRAND-PUBLIC.MJS — catalogue, véhicules et guides (2 janvier 2027)
   ---------------------------------------------------------------------
   Sur le site CONSTRUIT (construire-grand-public.mjs) :
   — chaque page a sa jumelle dans l'autre langue, un titre, une description
     et un H1 uniques, son canonique, sa place au plan du site, et se trouve
     depuis l'accueil de sa langue ;
   — AUCUNE PAGE CREUSE : assez de texte à elle, peu de phrases partagées ;
   — LES PRIX du catalogue sont ceux de la page des tarifs, puis ceux du
     serveur ; sans réponse, ceux de config.js ;
   — chaque page de trajet a son étiquette d'origine, connue du moteur et
     de l'écran Trafic ;
   — « Paris » et « Gare du Nord » préparent le formulaire sans choisir une
     adresse à la place du client ;
   — rien ne déborde de 320 à 1440 px.
   Lancer :  node test-grand-public.mjs   (construit le site d'abord)
   ===================================================================== */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { execSync } from 'node:child_process';

execSync('sh construire.sh', { stdio: 'ignore' });
const TYPES = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const fichier = async c => { for (const f of [c, c + '.html', join(c, 'index.html')].map(x => join(process.cwd(), 'site', x))) try { if ((await stat(f)).isFile()) return f; } catch {} return null; };
const serveur = createServer(async (q, r) => {
  const f = await fichier(normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, ''));
  if (!f) return r.writeHead(404).end('non');
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }).end(await readFile(f));
});
await new Promise(r => serveur.listen(8168, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:8168', D = 'https://elatransfer.com';
const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d ? ' — ' + d : ''));
const J = b => ({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
const L = { fr: await import('./grand-public/fr.mjs'), en: await import('./grand-public/en.mjs') };
const PAGES = [...L.fr.pages.map(p => ({ ...p, lg: 'fr' })), ...L.en.pages.map(p => ({ ...p, lg: 'en' }))];
const lire = c => readFileSync('site' + c + 'index.html', 'utf8');
const plan = readFileSync('site/sitemap.xml', 'utf8'), moteur = readFileSync('site/index.html', 'utf8'), trafic = readFileSync('trafic.js', 'utf8');
const un = (h, r) => (h.match(r) || [, ''])[1].replace(/&amp;/g, '&');

/* 1. CHAQUE PAGE, EN SOI. */
const titres = new Set(), descs = new Set(), h1s = new Set();
for (const p of PAGES) {
  const h = lire(p.chemin), titre = un(h, /<title>([^<]*)/), desc = un(h, /name="description" content="([^"]*)/);
  titres.add(titre); descs.add(desc); h1s.add(un(h, /<h1>([^<]*)/));
  check(`${p.chemin} : titre 30-70, description 110-165`, titre.length >= 30 && titre.length <= 70 && desc.length >= 110 && desc.length <= 165, `${titre.length} / ${desc.length}`);
  check(`${p.chemin} : ni prix ni étoile dans ce que Google montre`, !/€|\d+\s*euros|★/i.test(titre + desc));
  check(`${p.chemin} : canonique et hreflang réciproques`, h.includes(`<link rel="canonical" href="${D}${p.chemin}">`) && h.includes(`href="${D}${p.autre}"`) && lire(p.autre).includes(`href="${D}${p.chemin}"`));
  check(`${p.chemin} : au plan du site, une fois`, plan.split(`<loc>${D}${p.chemin}</loc>`).length === 2);
  check(`${p.chemin} : aucun commentaire HTML`, !/<!--/.test(h));
  const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  check(`${p.chemin} : données structurées sans prix, note ni avis`, ld.length === 2 && ld[1]['@type'] === 'BreadcrumbList' && !/"(offers|price|priceRange|aggregateRating|review)"/.test(JSON.stringify(ld)));
  check(`${p.chemin} : origine « ${p.id} » connue du moteur et de Trafic`, h.includes(`data-ela-page="${p.id}"`) && moteur.includes(`"${p.id}":`) && trafic.includes(`"${p.id}":`));
  const corps = h.slice(h.indexOf('<main')).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');
  if (p.lg === 'fr') check(`${p.chemin} : aucun mot écarté`, !/\b(solution|mobilité|plateforme|conciergerie|canal|taxis?|cab|partenaires? officiel)\b/i.test(corps), (corps.match(/\b(solution|mobilité|plateforme|conciergerie|canal|taxis?)\b/i) || [''])[0]);
  else check(`${p.chemin} : aucun mot écarté`, !/\b(VTC|taxis?|cabs?|luxury|VIP|solution|platform|mobility|concierge|channel|real-time|fixed price|firm)\b/i.test(corps), (corps.match(/\b(VTC|taxis?|cabs?|luxury|VIP|solution|platform|firm)\b/i) || [''])[0]);
  for (const u of new Set([...h.matchAll(/href="(\/[^"?#]*)"/g)].map(m => m[1]))) if (!(await fichier(u))) check(`${p.chemin} : ${u} existe`, false);
}
check('titres, descriptions et H1 tous différents', titres.size === PAGES.length && descs.size === PAGES.length && h1s.size === PAGES.length);

/* 2. NI CREUSES NI JUMELLES : les phrases d'une page, hors pied et texte commun. */
const phrases = p => { const o = JSON.stringify([p.lead, p.blocs, p.faqs, p.groupes, p.fiches]); return new Set([...o.matchAll(/"([^"]{25,})"/g)].map(m => m[1])); };
for (const p of PAGES) {
  const a = phrases(p), mots = [...a].join(' ').split(/\s+/).length;
  check(`${p.chemin} : ${p.genre === 'hub' ? 'un catalogue de dix trajets au moins' : '180 mots à elle au moins'}`, p.genre === 'hub' ? p.groupes.flatMap(g => g.liens).length >= 10 : mots >= 180, String(mots));
  for (const q of PAGES) if (q !== p && q.lg === p.lg) check(`${p.chemin} et ${q.chemin} ne partagent pas leurs phrases`, [...phrases(q)].filter(x => a.has(x)).length === 0);
}

/* 3. ON LES TROUVE : hub et véhicules depuis l'accueil de la langue, guides depuis le hub. */
const en = readFileSync('site/en/index.html', 'utf8');
for (const c of ['/trajets/', '/vehicules/', '/tarifs-transferts-paris']) check(`l'accueil mène à ${c}`, moteur.includes(`href="${c}"`));
for (const c of ['/en/routes/', '/en/vehicles/', '/en/paris-transfer-rates/']) check(`/en/ mène à ${c}`, en.includes(`href="${c}"`));
for (const p of PAGES.filter(p => p.genre === 'guide')) check(`le catalogue mène à ${p.chemin}`, lire(p.lg === 'fr' ? '/trajets/' : '/en/routes/').includes(`href="${p.chemin}"`));

/* 4. UNE ÉTIQUETTE PAR PAGE DE TRAJET, sinon on ne sait pas laquelle amène. */
for (const c of ['cdg', 'orly', 'paris', 'beauvais', 'gare-du-nord']) for (const [lg, f] of [['fr', `transfert-${c}-disneyland.html`], ['en', `en/${c}-to-disneyland-paris-transfer/index.html`]]) {
  const h = readFileSync('site/' + f, 'utf8'), id = `${lg}-${c}-disneyland`;
  const liens = [...h.matchAll(/href="(\/\?[^"]*)" data-mesure="reserver"/g)].map(m => m[1]);
  check(`${f} : tous ses boutons portent « ${id} » et la destination`, h.includes(`data-ela-page="${id}"`) && liens.length >= 2 && liens.every(u => new RegExp(`src=${id}(&|$)`).test(u) && /(de|vers)=disneyland/.test(u)), liens.find(u => !/(de|vers)=disneyland/.test(u)) || '');
  check(`${id} : connue du moteur et de Trafic`, moteur.includes(`"${id}":`) && trafic.includes(`"${id}":`));
}

/* 5. LES PRIX, DANS LE NAVIGATEUR. */
const nav = await chromium.launch(), erreurs = [];
const GRILLE = { tranches_km:[12,22,27,32,42], berline:{ tranches_centimes:[3600,5100,6100,7100,9100], au_dela_km_centimes:250 }, van:{ tranches_centimes:[5100,8100,9600,11100,13100], au_dela_km_centimes:380 },
  forfaits:{ orly:{berline:7200,van:8200}, cdg:{berline:8200,van:11200}, disney:{berline:9200,van:13200} }, accueil_centimes:0 };
async function ouvrir(chemin, grille, w = 390) {
  const ctx = await nav.newContext({ viewport:{ width:w, height:844 }, locale:chemin.startsWith('/en') || /lang=en/.test(chemin) ? 'en-GB' : 'fr-FR', serviceWorkers:'block' });
  await ctx.route('**/*', r => { const u = r.request().url();
    if (u.startsWith(BASE)) return r.continue();
    if (u.includes('grille_publique')) return grille ? r.fulfill(J([{ valeur:grille }])) : r.abort();
    return u.includes('supabase.co') ? r.fulfill(J([])) : r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', e => erreurs.push(chemin + ' ' + e.message));
  await p.goto(BASE + chemin); await p.waitForTimeout(450); return { ctx, p };
}
const ligneDe = (p, url) => p.$eval(`.trajets a[href="${url}"]`, a => [...a.querySelectorAll('[data-gamme]')].map(e => e.textContent.replace(/\s/g, '')).join('/'));
const tarifDe = (p, url) => p.$eval(`tr:has(a[href="${url}"])`, t => [...t.querySelectorAll('[data-gamme]')].map(e => e.textContent.replace(/\s/g, '')).join('/'));
try {
  for (const [hub, tarifs, lg] of [['/trajets/', '/tarifs-transferts-paris', 'fr'], ['/en/routes/', '/en/paris-transfer-rates/', 'en']]) for (const grille of [null, GRILLE]) {
    const a = await ouvrir(hub, grille), b = await ouvrir(tarifs, grille);
    const avec = (await a.p.$$eval('.trajets a', l => l.filter(x => x.querySelector('[data-gamme]')).map(x => x.getAttribute('href'))));
    let pareil = avec.length >= 9;
    for (const u of avec) if (await ligneDe(a.p, u) !== await tarifDe(b.p, u)) pareil = false;
    check(`${hub} : neuf trajets au prix de la page des tarifs (${grille ? 'serveur' : 'repli'})`, pareil, avec.length + ' trajets');
    const cdg = await ligneDe(a.p, avec.find(u => /cdg/.test(u) && /paris\/?$/.test(u) && !/disneyland/.test(u)));
    check(`${hub} : CDG ↔ Paris ${grille ? 82 : 80} / ${grille ? 112 : 110}`, cdg.replace(/€/g, '') === (grille ? '82/112' : '80/110'), cdg);
    await a.ctx.close(); await b.ctx.close();
  }
  { const v = await ouvrir('/vehicules/', GRILLE);
    check('véhicules : « à partir de » suit le serveur (36 / 51 €)', (await v.p.$$eval('.vehicules [data-gamme]', l => l.map(e => parseInt(e.textContent, 10)))).join() === '36,51');
    await v.ctx.close(); }

  /* 6. L'ÉCO, avec ses photos, leurs auteurs et sa place. Le formulaire
     préparé est éprouvé par test-public-prefill. */
  for (const c of ['/vehicules/', '/en/vehicles/']) {
    const v = await ouvrir(c);
    const r = await v.p.evaluate(async () => { const a = [...document.querySelectorAll('[data-vehicules] .carte')]; const im = a.map(x => x.querySelector('img')); await Promise.all(im.map(i => i.decode().catch(() => {})));
      return { n: a.length, photos: new Set(im.map(i => i.src)).size, chargees: im.every(i => i.naturalWidth === 288), textes: a.map(x => x.textContent), credit: document.querySelectorAll('#credits a[href*="commons.wikimedia.org"]').length, licence: document.querySelectorAll('#credits a[rel~="license"]').length }; });
    check(`${c} : quatre gammes, quatre photos différentes et chargées`, r.n === 4 && r.photos === 4 && r.chargees, JSON.stringify(r));
    check(`${c} : Berline Éco 4 passagers, Van Éco 7`, /Berline Éco/.test(r.textes[2]) && /4 pass/.test(r.textes[2]) && /Van Éco/.test(r.textes[3]) && /7 pass/.test(r.textes[3]), r.textes.join(' | '));
    check(`${c} : les auteurs des photos éco et leur licence sont cités`, r.credit === 2 && r.licence === 2);
    await v.ctx.close(); }

  /* 7. LA MISE EN PAGE. */
  for (const p of PAGES) for (const w of [320, 390, 768, 1440]) {
    const o = await ouvrir(p.chemin, null, w);
    const d = await o.p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`${p.chemin} à ${w} px : rien ne déborde`, d <= 0, d + ' px');
    if (w === 390) {
      const petit = await o.p.$$eval('main a, .barre a', l => l.filter(a => a.offsetParent && !a.closest('p') && a.getBoundingClientRect().height < 44).map(a => a.textContent.trim()));
      check(`${p.chemin} : boutons et liens de 44 px`, petit.length === 0, petit.join(', '));
      const b = o.p.locator('.hero .sens a').first(), r = await b.boundingBox();
      check(`${p.chemin} : le bouton principal est visible d'emblée et reçoit le doigt`, r && r.y + r.height <= 844 - 75 && await o.p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.sens a'), [r.x + r.width / 2, r.y + r.height / 2]), JSON.stringify(r));
    }
    await o.ctx.close();
  }
  check('aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
} finally { await nav.close(); serveur.close(); }
console.log(`=== RÉUSSIS (${ok.length}) ===`);
if (ko.length) { console.log(`=== ÉCHECS (${ko.length}) ===`); ko.forEach(x => console.log('  ✘ ' + x)); console.log(''); }
process.exit(ko.length ? 1 : 0);
