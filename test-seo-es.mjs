// ═══ LES PAGES ESPAGNOLES (29 décembre 2026) ═══ memoire/mots-cles.md
// Lues dans le SITE CONSTRUIT. Des règles, pas des phrases : langue, adresse,
// hreflang réciproques, jamais « taxi », formulaire anglais ANNONCÉ, mêmes
// faits partout, aucun débordement, les gestes sous le doigt.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { execSync } from 'node:child_process';
execSync('sh construire.sh', { stdio: 'ignore' });
const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d !== '' ? ' — ' + d : ''));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' };
async function fichier(u) {
  const c = decodeURIComponent(u.split(/[?#]/)[0]);
  for (const f of [c, c + '.html', join(c, 'index.html')].map(x => join('site', x))) { try { if ((await stat(f)).isFile()) return f; } catch {} }
}
const s = createServer(async (q, r) => { const f = await fichier(q.url); if (!f) return r.writeHead(404).end();
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); });
await new Promise(r => s.listen(0, '127.0.0.1', r));
const SITE = `http://127.0.0.1:${s.address().port}`, D = 'https://elatransfer.com';
const plan = [...(await readFile('site/sitemap.xml', 'utf8')).matchAll(/<loc>https:\/\/elatransfer\.com(\/es\/[^<]*)<\/loc>/g)].map(m => m[1]);
check('le plan du site porte des pages espagnoles', plan.length >= 2, plan.length);
const origines = await readFile('index.html', 'utf8');
const b = await chromium.launch(), communs = [], vus = new Set();
const accueil = await readFile('site/index.html', 'utf8'), hub = await readFile('site/es/index.html', 'utf8');
check('l’accueil mène à /es/ par un vrai lien', accueil.includes('href="/es/"'));
for (const page of plan) {
  for (const [w, h] of [[390, 844], [320, 640], [1366, 768]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'es-ES', serviceWorkers: 'block' });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.goto(SITE + page, { waitUntil: 'load' });
    const m = await p.evaluate(H => { const L = document.documentElement.clientWidth, doigt = e => { const r = e.getBoundingClientRect();
        if (!r.height || r.top < 0 || r.bottom > H || r.height < 44) return false;
        const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); };
      return { deb: [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > L + 1 || r.left < -1); }).length,
        gestes: ['a[data-mesure="reserver"]', 'a[href^="tel:"]', 'a[href*="wa.me"]'].map(x => [...document.querySelectorAll(x)].some(doigt)) }; }, h);
    check(`${page} ${w}px : rien ne déborde, aucune erreur`, !m.deb && !errs.length, m.deb + ' ' + errs.join());
    check(`${page} ${w}px : réserver, appeler, WhatsApp sous le doigt`, m.gestes.every(Boolean), m.gestes.join());
    if (w < 900) {
      await p.click('.mm-bouton');
      const t = await p.locator('dialog.mm').innerText();
      check(`${page} ${w}px : le menu est en espagnol`, /Reservar un trayecto/.test(t) && !/Réserver|Book a ride/.test(t));
      for (const l of await p.$$eval('.mm a, .mm-langues a', a => a.map(x => x.getAttribute('href')).filter(x => x.startsWith('/')))) if (!await fichier(l)) check(`${page} : lien du menu ${l}`, false);
      await p.keyboard.press('Escape');
    }
    if (w === 390) {
      const lu = await p.evaluate(() => { const q = x => document.querySelector(x), qa = x => [...document.querySelectorAll(x)];
        return { lang: document.documentElement.lang, id: document.documentElement.dataset.elaPage, titre: document.title, desc: q('meta[name=description]').content,
          can: q('link[rel=canonical]').href, alt: Object.fromEntries(qa('link[hreflang][rel=alternate]').map(l => [l.hreflang, l.href])), h1: qa('h1').length,
          txt: document.body.innerText, ld: qa('script[type="application/ld+json"]').map(x => x.textContent).join(' '),
          commun: ['.inclus', '#how ol', '.savoir', '#faq'].map(x => q(x).textContent.replace(/\s+/g, ' ')).join('|'),
          book: qa('a[data-mesure=reserver]').map(a => a.getAttribute('href')), liens: qa('a[href^="/"]').map(a => a.getAttribute('href')) }; });
      check(`${page} : en espagnol, canonique sur elle-même, un seul H1`, lu.lang === 'es' && lu.can === D + page && lu.h1 === 1, lu.can);
      check(`${page} : titre et description uniques, à la bonne longueur`, !vus.has(lu.titre) && lu.titre.length <= 70 && lu.desc.length >= 110 && lu.desc.length <= 165, lu.desc.length); vus.add(lu.titre);
      check(`${page} : jamais « taxi » ni « cab »`, !/\btaxis?\b|\bcabs?\b|TaxiService/i.test(lu.titre + lu.desc + lu.txt + lu.ld));
      check(`${page} : dit que le formulaire est en anglais`, /formulario está en inglés/i.test(lu.txt));
      check(`${page} : « Reservar » porte une origine connue du moteur`, origines.includes(`"${lu.id}":`) && lu.book.every(x => x.startsWith(`/?lang=en&src=${lu.id}`)), lu.book[0]);
      for (const l of ['fr', 'en']) { const u = lu.alt[l] || '', f = await fichier(u.replace(D, '') || '/'); const x = f ? await readFile(f, 'utf8') : '';
        check(`${page} : hreflang ${l} réciproque`, lu.alt.es === D + page && x.includes(`hreflang="es" href="${D + page}"`), u); }
      for (const l of new Set(lu.liens)) if (!await fichier(l)) check(`${page} : lien cassé ${l}`, false);
      if (page !== '/es/') check(`${page} : liée depuis /es/`, hub.includes(`href="${page}"`));
      communs.push(lu.commun);
    }
    await ctx.close();
  }
}
check('les faits communs sont identiques sur toutes les pages espagnoles', communs.every(c => c === communs[0]));
/* LE SIÈGE ENFANT EST GRATUIT (Barbaros, 29/12/2026) : toute page qui le
   propose le dit, sinon le client demande ou croit à un supplément. */
{
  let n = 0;
  for (const [u] of (await readFile('site/sitemap.xml', 'utf8')).matchAll(/(?<=elatransfer\.com)\/[^<]*/g)) {
    const phrase = (await readFile(await fichier(u), 'utf8')).match(/(Siège bébé|A baby seat|Silla de bebé)[^:]*:/); if (!phrase) continue;
    n++; check(`${u} : le siège enfant est dit gratuit`, /gratuit|free of charge|gratis/.test(phrase[0]), phrase[0]);
  }
  /* Toute page de service française le propose : cinq l'avaient oublié. */
  for (const u of ['transfert-cdg-paris', 'transfert-orly-paris', 'transfert-beauvais-paris', 'transfert-disneyland-paris', 'transfert-cdg-orly', 'transfert-gare-paris', 'transfert-hotel-paris', 'transfert-salons-paris', 'chauffeur-a-l-heure-paris', 'transport-groupes-evenements-paris', 'chauffeur-prive-paris', 'vtc-autour-de-moi'])
    check(`/${u} : propose le siège enfant`, /Siège bébé ou rehausseur gratuit/.test(await readFile(`site/${u}.html`, 'utf8')));
  check('des pages proposent le siège enfant, dans les trois langues', n >= 3, n);
}
await b.close(); s.close();
console.log(`${ok.length} contrôles au vert`); ko.forEach(x => console.log('ÉCHEC : ' + x));
process.exit(ko.length ? 1 : 0);
