// ═══ LES PAGES EN HUIT LANGUES (29 décembre 2026) ═══
// Mémoire : memoire/seo-international.md. On éprouve le SITE CONSTRUIT :
//  · chaque langue a toutes ses pages, dans le plan du site, dans sa langue ;
//  · hreflang réciproque entre TOUTES les versions, français et anglais compris ;
//  · aucun texte resté dans une autre langue : deux langues ne partagent
//    jamais un titre, une description, un H1 ni un paragraphe ;
//  · aucun montant, aucun mot interdit ; la langue du service est dite ;
//  · chaque « Réserver » ouvre le moteur en anglais, avec une origine connue ;
//  · chaque page est liée depuis l'accueil de sa langue, lui-même lié de /en/ ;
//  · rien ne déborde de 320 à 1440 px, la barre ne recouvre rien, le menu ☰
//    parle la langue de la page et se ferme.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import vm from 'node:vm';
import { chargerLangues, chemin, PAGES, versions } from './.github/scripts/construire-langues.mjs';

let ok = 0, ko = 0;
const check = (nom, cond, detail) => { cond ? ok++ : ko++; if (!cond) console.log('  ECHEC  ' + nom + (detail ? '  -> ' + detail : '')); };

execSync('sh construire.sh', { stdio: 'pipe' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.xml': 'application/xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (p.endsWith('/')) p += 'index.html'; else if (!extname(p)) p += '.html';
  const f = join('site', p);
  try { await stat(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(await readFile(f)); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise(f => srv.listen(0, '127.0.0.1', f));
const SITE = `http://127.0.0.1:${srv.address().port}`;
const lireFichier = a => readFileSync('site' + (a.endsWith('/') ? a + 'index.html' : a + '.html'), 'utf8');

const langues = await chargerLangues();
const plan = readFileSync('site/sitemap.xml', 'utf8');
check('huit langues, cinq pages chacune', langues.length === 8 && langues.every(L => PAGES.every(p => L.p[p])));

/* Le moteur et l'écran Trafic connaissent chaque page : on EXÉCUTE leur liste. */
const index = readFileSync('site/index.html', 'utf8');
const bloc = index.slice(index.indexOf('var ORIGINES = {'), index.indexOf('var origineVisite = ""'));
const ORIGINES = vm.runInNewContext(bloc + ';ORIGINES');
const trafic = readFileSync('site/trafic.js', 'utf8');
const LIBELLES = vm.runInNewContext(trafic.slice(trafic.indexOf('var PAGES = {'), trafic.indexOf('var SOURCES = {')) + ';PAGES');

/* TAXI et VTC dans chaque écriture ; luxe, temps réel, partenaires. */
const INTERDITS = /\b(vtc|taxi|taxis|taks[iyó]\w*|luxury|lujo|luxo|luxus|lusso|luxe\b|luksus\w*|lüks|limo\b|real[- ]time)|такси|люкс|計程車|出租車|的士|豪華|tiempo real|tempo real|tempo reale|Echtzeit/i;
const MONTANT = /[€$£]|\d\s?(eur|euros?|евро|avro|歐元)\b/i;
const vus = { t: new Map(), d: new Map(), h: new Map() };
const paragraphes = new Map();

for (const L of langues) for (const page of PAGES) {
  const a = chemin(L, page), h = lireFichier(a), url = 'https://elatransfer.com' + a;
  const texte = h.replace(/<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ');
  check(`${a} : dans le plan du site, une seule fois`, plan.split(`<loc>${url}</loc>`).length === 2);
  check(`${a} : déclarée dans sa langue`, h.includes(`<html lang="${L.lang}" data-ela-page="${L.dossier}-${page}">`));
  check(`${a} : adresse lisible, en minuscules sans accent`, /^\/[a-z]{2}\/([a-z0-9-]+\/)?$/.test(a), a);
  for (const [c, v] of [['t', L.p[page].t], ['d', L.p[page].d], ['h', L.p[page].h]]) {
    check(`${a} : ${c} propre à cette page`, !vus[c].has(v), vus[c].get(v)); vus[c].set(v, a);
  }
  /* Google coupe un titre vers 600 px ; un caractère chinois en vaut deux. */
  const largeur = [...L.p[page].t].reduce((n, x) => n + (/\p{Script=Han}|｜/u.test(x) ? 2 : 1), 0);
  check(`${a} : titre de longueur utile`, largeur <= 68, `${largeur} : ${L.p[page].t}`);
  const d = [...L.p[page].d].length;
  check(`${a} : description de longueur utile`, L.dossier === 'zh' ? d >= 50 && d <= 100 : d >= 110 && d <= 165, String(d));
  check(`${a} : aucun mot interdit`, !INTERDITS.test(texte), (texte.match(INTERDITS) || [''])[0]);
  check(`${a} : aucun montant`, !MONTANT.test(texte), (texte.match(MONTANT) || [''])[0]);
  check(`${a} : pas de trou de gabarit`, !/undefined|\[object|null</.test(h), (h.match(/.{30}(undefined|\[object|null<).{10}/) || [''])[0]);
  check(`${a} : le moteur et Trafic connaissent sa clé`, !!ORIGINES[`${L.dossier}-${page}`] && !!LIBELLES[`${L.dossier}-${page}`]);

  const attendu = versions(langues, page).map(([c, v]) => `${c}=https://elatransfer.com${v}`).sort().join();
  const lu = [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => `${m[1]}=${m[2]}`);
  check(`${a} : hreflang vers chaque version`, lu.filter(x => !x.startsWith('x-default')).sort().join() === attendu && lu.some(x => x.startsWith('x-default=')), lu.join(' '));

  const books = [...h.matchAll(/href="([^"]+)" data-mesure="reserver"/g)].map(m => m[1].replace(/&amp;/g, '&'));
  check(`${a} : « Réserver » ouvre le moteur en anglais, avec son origine`, books.length >= 4 && books.every(b => b.startsWith(`/?lang=en&src=${L.dossier}-${page}`)), books.join(' '));
  if (page !== 'accueil') check(`${a} : liée depuis l'accueil de sa langue`, lireFichier(chemin(L, 'accueil')).includes(`href="${a}"`));
}

/* RIEN DE RECOPIÉ D'UNE LANGUE À L'AUTRE : une phrase identique dans deux
   langues est une phrase qu'on a oublié d'écrire. */
const feuilles = (o, f) => { if (typeof o === 'string') f(o); else if (o && typeof o === 'object') Object.values(o).forEach(x => feuilles(x, f)); };
for (const L of langues) feuilles([L.c, L.p], s => {
  if (s.length < 40) return; // un nom de lieu peut être le même
  const autre = paragraphes.get(s);
  check(`${L.dossier} : phrase propre à la langue`, !autre || autre === L.dossier, `${autre} / ${L.dossier} : ${s}`);
  paragraphes.set(s, L.dossier);
});
/* L'écriture attendue, sur les phrases longues. */
for (const [code, re] of [['ru', /\p{Script=Cyrillic}/u], ['zh', /\p{Script=Han}/u]])
  feuilles(langues.find(L => L.dossier === code).c, s => { if (s.length > 25) check(`${code} : écrit dans son alphabet`, re.test(s), s); });
/* Les règles du contrat (CGV) portent les mêmes nombres partout. */
for (const L of langues) {
  const n = s => (String(s).match(/\d+/g) || []).join();
  check(`${L.dossier} : attente 60 min à l'aéroport, 30 ailleurs`, n(L.c.inclus[2][0]) === '60,30', n(L.c.inclus[2][0]));
  check(`${L.dossier} : berline 4, van 7`, /4/.test(L.c.vehicules[2][1]) && /7/.test(L.c.vehicules[3][1]));
  check(`${L.dossier} : le vol en retard dit 60 minutes`, n(L.c.questions[0]) === '60' && n(L.c.vol) === '60');
}
/* LE SIÈGE ENFANT (Barbaros, 29/12/2026) : gratuit, et demandé par WhatsApp ou
   téléphone — le formulaire n'a pas de case pour lui. */
const GRATUIT = { pt: /grátis/, de: /kostenlos/, it: /gratis/, nl: /gratis/, pl: /bezpłatn/, ru: /бесплатно/, tr: /ücretsiz/, zh: /免費/ };
for (const L of langues) for (const s of [L.c.questions[3][1], L.p.disneyland.cartes[0][1]])
  check(`${L.dossier} : le siège enfant est gratuit, demandé par WhatsApp`, GRATUIT[L.dossier].test(s) && /WhatsApp/.test(s), s);
/* L'espagnol est écrit à la main (es/, test-seo-es) : il déclare aussi chaque langue. */
for (const page of PAGES) { const a = versions(langues, page).find(v => v[0] === 'es')[1], h = lireFichier(a);
  check(`${a} : hreflang vers chaque version, une fois`, versions(langues, page).every(([c, v]) => h.split(`hreflang="${c}" href="https://elatransfer.com${v}"`).length === 2));
  check(`${a} : dans le plan du site, une seule fois`, plan.split(`<loc>https://elatransfer.com${a}</loc>`).length === 2); }
/* Un hreflang parle à Google ; un visiteur, lui, a besoin d'un vrai lien. */
for (const page of PAGES) for (const l of ['en', 'es']) { const v = versions(langues, page).find(x => x[0] === l)[1], h = lireFichier(v);
  const sans = langues.filter(L => !h.includes(`<a href="${chemin(L, page)}"`)).map(L => L.dossier);
  check(`${v} : un lien visible vers chaque langue`, !sans.length, sans.join()); }
const enAccueil = lireFichier('/en/');
for (const L of langues) check(`/${L.dossier}/ : liée depuis /en/`, enAccueil.includes(`<a href="/${L.dossier}/"`));
/* L'accueil des hôtels, l'admin et la démo partent de l'accueil : ils ne doivent
   porter aucune de ces adresses. */
for (const f of ['ela-admin', 'easyhotel-client', 'easyhotel-reception', 'demo/hotel'])
  check(`/${f}/ : aucun hreflang vers les nouvelles langues`, !/<link[^>]*hreflang="(es|zh|ru)"/.test(readFileSync(`site/${f}/index.html`, 'utf8')));

/* Une page de navigateur par langue, en même temps : la suite tient en une minute. */
const b = await chromium.launch();
await Promise.all(langues.map(async (L) => {
  const erreurs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => erreurs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  for (const page of PAGES) {
    const a = chemin(L, page);
    for (const w of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width: w, height: 844 });
      await p.goto(SITE + a, { waitUntil: 'load' });
      const trop = await p.evaluate(() => {
        const W = document.documentElement.clientWidth;
        return [...document.querySelectorAll('body *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1) && !x.closest('.saut,svg,dialog'); })
          .slice(0, 3).map(x => x.tagName + '.' + x.className + ' ' + x.textContent.trim().slice(0, 30));
      });
      check(`${a} : rien ne déborde à ${w} px`, !trop.length, trop.join(' | '));
      if (w === 390) {
        const haut = await p.evaluate(() => { const c = document.querySelector('.barre .bouton').getBoundingClientRect(), x = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
          const s = document.querySelector('.hero .sens .bouton').getBoundingClientRect();
          return { barre: !!x.closest('.barre a'), bouton: s.bottom <= c.top, tete: document.querySelector('.tete').getBoundingClientRect().height }; });
        check(`${a} : la barre reçoit le doigt, le bouton principal est visible au premier écran`, haut.barre && haut.bouton && haut.tete <= 72, JSON.stringify(haut));
        /* Sans animation, et mesuré une fois ARRIVÉ : le défilement doux plus un
           délai fixe tombait au hasard sur une machine lente (2/01/2027). */
        await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
        await p.waitForFunction(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2, null, { timeout: 5000 }).catch(() => {});
        const pied = await p.evaluate(() => document.querySelector('footer').lastElementChild.getBoundingClientRect().bottom <= document.querySelector('.barre').getBoundingClientRect().top + 1);
        check(`${a} : la barre ne recouvre pas le pied de page`, pied);
      }
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(SITE + chemin(L, 'cdg'), { waitUntil: 'load' });
  await p.click('.mm-bouton');
  const menu = await p.$eval('dialog.mm', d => ({ ouvert: d.open, texte: d.innerText, liens: [...d.querySelectorAll('a')].map(a => a.getAttribute('href')) }));
  check(`${L.dossier} : le menu parle sa langue et mène à ses pages`, menu.ouvert && menu.texte.includes(L.c.reserver) && PAGES.slice(1).every(x => menu.liens.includes(chemin(L, x))) && !/undefined/.test(menu.texte + menu.liens), menu.texte.replace(/\n/g, ' / '));
  await p.keyboard.press('Escape');
  check(`${L.dossier} : la langue et l'anglais restent dans l'en-tête`, (await p.$eval('.mm-langues', x => x.innerText.replace(/\s+/g, ' ').trim())).toUpperCase() === `${L.dossier} EN`.toUpperCase());
  check(`${L.dossier} : aucune erreur JavaScript`, !erreurs.length, erreurs.join(' | '));
  await p.close();
}));
/* « Réserver » depuis une page étrangère : le vrai moteur, en anglais, départ rempli. */
{
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto(SITE + chemin(langues[0], 'beauvais'), { waitUntil: 'load' });
  await p.click('.hero .sens .bouton');
  await p.waitForLoadState('load'); await p.waitForTimeout(700);
  const lu = await p.evaluate(() => ({ lang: document.documentElement.lang, champs: [...document.querySelectorAll('input')].map(i => i.value).join(' ') }));
  check('parcours : le moteur s\'ouvre en anglais, départ Beauvais rempli', lu.lang === 'en' && /beauvais/i.test(lu.champs), JSON.stringify(lu).slice(0, 200));
  await p.close();
}
await b.close(); srv.close();
console.log(`\n${ok} réussis, ${ko} échec(s)`);
process.exit(ko ? 1 : 0);
