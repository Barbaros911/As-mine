// ═══ LA PAGE DES PROFESSIONNELS — /professionnels/ (8 octobre 2026) ═══
// Mission « Démo professionnels », bloc 1. Éprouvée sur le SITE CONSTRUIT :
// un fichier oublié par construire.sh marche en local et manque en ligne.
// Ce qui est vérifié, ce sont les règles, pas les phrases du jour :
//  · indexable (title, description, canonique, au plan du site) ;
//  · aucun débordement horizontal, de 320 à 1440 px ;
//  · les ancres #demo et #contact existent, et le bouton principal y mène ;
//  · le français et l'anglais diffèrent vraiment, et rien ne reste en
//    français une fois l'anglais choisi ;
//  · aucun mot interdit par « LE POSITIONNEMENT » ni par la mission ;
//  · les liens de contact composent le bon numéro ;
//  · l'accueil y mène depuis l'encart des professionnels.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

execSync('sh construire.sh', { stdio: 'ignore' });
const TYPES = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png',
  '.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain','.xml':'application/xml','.mp4':'video/mp4'};
const serveur = createServer(async (req, res) => {
  try {
    const chemin = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(process.cwd(), 'site', chemin);
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); }
    catch { res.writeHead(404).end('non'); return; }
    res.writeHead(200, {'Content-Type': TYPES[extname(f)] || 'application/octet-stream'});
    res.end(await readFile(f));
  } catch { res.writeHead(404).end('non'); }
});
await new Promise(r => serveur.listen(8141, '127.0.0.1', r));
const SITE = 'http://127.0.0.1:8141/';
const PAGE = SITE + 'professionnels/';

const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d ? ' — ' + d : ''));
const b = await chromium.launch();

async function ouvrir(w, h = 900, langue = 'fr', url = PAGE) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: langue === 'en' ? 'en-US' : 'fr-FR' });
  await ctx.addInitScript(l => { try { localStorage.setItem('ela_langue', l); } catch (e) {} }, langue);
  const p = await ctx.newPage();
  p._errs = []; p.on('pageerror', e => p._errs.push(e.message));
  p._404 = []; p.on('response', r => { if (r.url().startsWith(SITE) && r.status() >= 400) p._404.push(r.url()); });
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(200);
  return p;
}

// 1. La page publiée existe, et elle est indexable.
const brut = await (await fetch(PAGE)).text();
check('la page est publiée par construire.sh', /Elatransfer gère tout le reste/.test(brut), brut.slice(0, 60));
// La marque et le public, dans n'importe quel ordre (28/10/2026 : le titre suit
// la forme des pages d'acquisition, « Transferts … pour hôtels … | Elatransfer »).
const titrePage = (brut.match(/<title>([^<]*)<\/title>/) || [, ''])[1];
check('le titre nomme la marque et le public', /Elatransfer/.test(titrePage) && /hôtel/i.test(titrePage), titrePage);
check('elle a une description', /<meta name="description" content="[^"]{80,}"/.test(brut));
check('elle est indexable', /<meta name="robots" content="index/.test(brut) && !/noindex/i.test(brut));
check('sa canonique est son adresse', brut.includes('<link rel="canonical" href="https://elatransfer.com/professionnels/">'));
check('aucune note de travail n\'est publiée', !brut.includes('<!--') && !/LA PAGE DES PROFESSIONNELS|Deux langues, sans dépendance/.test(brut));
const plan = await (await fetch(SITE + 'sitemap.xml')).text();
check('elle est au plan du site', plan.includes('<loc>https://elatransfer.com/professionnels/</loc>'));
let ld = {}; try { ld = JSON.parse((brut.match(/<script type="application\/ld\+json">([^<]+)<\/script>/) || [, '{}'])[1]); } catch (e) {}
check('ses données désignent l\'entreprise #organisation', (ld.provider || {})['@id'] === 'https://elatransfer.com/#organisation');
// Les vidéos décrites à Google (28/10/2026) existent sur le site construit, et
// rattachées à la même entreprise : une adresse morte dans les données serait
// une vidéo fantôme dans les résultats.
{
  const vids = (ld.subjectOf || []).filter(v => v['@type'] === 'VideoObject');
  const morts = [];
  for (const v of vids) for (const u of [v.contentUrl, v.thumbnailUrl]) {
    const chemin = String(u || '').replace('https://elatransfer.com/', '');
    const r = await fetch(SITE + chemin); if (r.status !== 200 || !/^professionnels\/(video|affiche)-/.test(chemin)) morts.push(u);
  }
  check('les vidéos décrites à Google existent, avec leur image, et désignent #organisation',
    vids.length >= 2 && morts.length === 0 && vids.every(v => (v.publisher || {})['@id'] === 'https://elatransfer.com/#organisation' && /^PT\d+S$/.test(v.duration) && v.uploadDate),
    morts.join(' ') || String(vids.length));
}
const constr = await readFile('construire.sh', 'utf8');
const lignesCmd = constr.split('\n').filter(l => !/^\s*#/.test(l)).join('\n');
check('construire.sh réserve les noms « professionnels » et « demo »', /reserves="[^"]*\bprofessionnels\b[^"]*\bdemo\b/.test(lignesCmd));
check('construire.sh retire ses commentaires', /masquer-commentaires[\s\S]*site\/professionnels\/index\.html/.test(lignesCmd));

// 2. Aucun débordement, aucune erreur, à toutes les largeurs.
for (const w of [320, 375, 390, 430, 768, 820, 1280, 1366, 1440]) {
  for (const langue of ['fr', 'en']) {
    const p = await ouvrir(w, 900, langue);
    const m = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vue: innerWidth,
      /* Ce qui dépasse DANS un cadre qu'on fait glisser (les trois étapes de
         l'aperçu, sur téléphone) n'est pas un débordement : le cadre, lui,
         doit tenir dans l'écran — il est contrôlé comme le reste. */
      fautif: [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1
        && !(function(){ for (let x = e.parentElement; x && x !== document.body; x = x.parentElement)
          if (/auto|scroll/.test(getComputedStyle(x).overflowX) && x.getBoundingClientRect().right <= innerWidth + 1) return true; return false; })())
        .slice(0, 3).map(e => e.tagName + '.' + e.className + ' [' + Math.round(e.getBoundingClientRect().right) + ']') }));
    check(`${w} px ${langue.toUpperCase()} : aucun débordement horizontal`, m.doc <= m.vue && m.fautif.length === 0, JSON.stringify(m));
    // Un numéro ou une adresse coupés en deux ne se relisent plus d'un trait.
    const coupes = await p.evaluate(() => [...document.querySelectorAll('.moyen span')]
      .filter(e => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) * 1.5).map(e => e.textContent));
    check(`${w} px ${langue.toUpperCase()} : le numéro et l'e-mail du contact tiennent sur une ligne`, coupes.length === 0, coupes.join(' | '));
    check(`${w} px ${langue.toUpperCase()} : aucune erreur, aucun fichier manquant`, p._errs.length === 0 && p._404.length === 0, p._errs.concat(p._404).join(' | '));
    await p.context().close();
  }
}

// 3. Les ancres, et le bouton principal qui mène au formulaire à venir.
{
  const p = await ouvrir(390, 844);
  const a = await p.evaluate(() => ({ demo: !!document.getElementById('demo'), contact: !!document.getElementById('contact'),
    cta: (document.querySelector('.hero a.bouton') || {}).getAttribute?.('href'),
    ctaTexte: (document.querySelector('.hero a.bouton') || {}).textContent }));
  check('l\'ancre #demo existe', a.demo);
  check('l\'ancre #contact existe', a.contact);
  // Son libellé nomme la démo, sans la réserver aux hôtels (23/10/2026, Barbaros : la
  // page parle à tous les professionnels ; le mot exact, lui, peut changer).
  check('le bouton principal ouvre la démo et mène à #demo', a.cta === '#demo' && /démo/i.test(a.ctaTexte) && !/hôtel/i.test(a.ctaTexte), a.cta + ' / ' + a.ctaTexte);
  // Le bouton est visible sans défiler, et c'est bien lui qui reçoit le doigt.
  const recu = await p.evaluate(() => { const e = document.querySelector('.hero a.bouton'); const r = e.getBoundingClientRect();
    return { bas: r.bottom, ok: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e }; });
  check('390×844 : le bouton de la démo est à l\'écran et reçoit l\'appui', recu.ok && recu.bas <= 844, JSON.stringify(recu));
  await p.click('.hero a.bouton');
  // LE DÉFILEMENT EST DOUX (scroll-behavior:smooth) : sa durée croît avec la
  // distance. On lit la position une fois qu'il s'est ARRÊTÉ, plus à 700 ms
  // fixes — la page s'est allongée le 23/10/2026 et la lecture tombait en
  // plein mouvement (905 px à 700 ms, 84 px à l'arrêt). La règle ne change pas.
  for (let i = 0, y = -1; i < 50; i++) { await p.waitForTimeout(100); const z = await p.evaluate(() => scrollY); if (z === y) break; y = z; }
  const haut = await p.evaluate(() => Math.round(document.getElementById('demo').getBoundingClientRect().top));
  check('un appui amène à la section #demo, sous l\'en-tête collant', haut >= 0 && haut < 200, String(haut));
  // Rien de mort : chaque lien mène quelque part.
  const liens = await p.$$eval('a[href]', l => l.map(a => a.getAttribute('href')));
  const morts = await p.$$eval('a[href]', l => l.map(a => a.getAttribute('href'))
    .filter(h => !h || h === '#' || (h.startsWith('#') && !document.getElementById(h.slice(1)))));
  check('aucun lien mort dans la page', morts.length === 0, morts.join(', '));
  // Les liens de contact.
  const tel = liens.filter(h => h.startsWith('tel:'));
  check('les appels composent +33 7 59 31 24 33', tel.length >= 2 && tel.every(h => h === 'tel:+33759312433'), tel.join(', '));
  const wa = liens.filter(h => /wa\.me|whatsapp/i.test(h));
  check('WhatsApp ouvre le numéro du site', wa.length >= 1 && wa.every(h => h === 'https://wa.me/33759312433'), wa.join(', '));
  check('l\'e-mail est contact@elatransfer.com', liens.includes('mailto:contact@elatransfer.com'));
  const contact = await p.evaluate(() => document.getElementById('contact').innerText);
  check('#contact écrit le numéro et l\'e-mail en clair', /\+33 7 59 31 24 33/.test(contact) && /contact@elatransfer\.com/.test(contact));
  // Aucune image dont on ne connaît pas la source : le logo du site, et depuis le
  // 21/10/2026 les captures de NOTRE démonstration (données fictives), rangées
  // dans professionnels/ sous le nom apercu-… — jamais une photo d'ailleurs.
  // Depuis le 23/10/2026, sur trois écrans ; depuis le 25/10/2026, en trois étapes :
  // apercu-<client|reservation|equipe>-<écran>-<langue>.
  const imgs = await p.$$eval('img', l => l.map(i => i.getAttribute('src')));
  check('aucune image hors du logo du site et des captures de la démo', imgs.every(s => /^\/brand-logo|^\/professionnels\/apercu-(client|reservation|equipe)-(telephone|tablette|ordinateur)-(fr|en)\.webp$/.test(s)), imgs.join(', '));
  // Les captures : dimensions déclarées (la page ne saute pas), chargement
  // différé, un texte de remplacement qui décrit.
  const ap = await p.$$eval('.apercu img', l => l.map(i => ({ src: i.getAttribute('src'), w: i.getAttribute('width'), h: i.getAttribute('height'),
    lazy: i.loading === 'lazy', alt: i.alt.length })));
  check('les captures de la démo (page du QR code, réservation, espace équipe, sur trois écrans), chacune avec dimensions, chargement différé et texte de remplacement',
    ap.length === 9 && ap.every(i => i.w && i.h && i.lazy && i.alt >= 60), JSON.stringify(ap));
  /* LES TROIS ÉTAPES, DANS L'ORDRE (25/10/2026, Barbaros : « bien expliquer
     que la landing page est associée au QR code […] et montrer aussi la page
     où les réservations se font ») : sur chaque écran, 1 la page du QR code,
     2 la réservation, 3 l'équipe, et la première légende dit d'où vient le
     client — le QR code de l'accueil ou du flyer. */
  const etapes = await p.$$eval('.apercu-grille[data-ecran]', l => l.map(g => [...g.querySelectorAll('figure')].map(f => ({
    vue: (/apercu-(\w+)-/.exec(f.querySelector('img').getAttribute('src')) || [])[1], legende: f.querySelector('figcaption').textContent.trim() }))));
  check('chaque écran raconte les trois étapes dans l\'ordre : 1 page du QR code, 2 réservation, 3 équipe',
    etapes.length === 3 && etapes.every(e => e.map(f => f.vue).join() === 'client,reservation,equipe' && e.every((f, i) => f.legende.startsWith(`${i + 1}. `))),
    JSON.stringify(etapes));
  check('la première étape dit que la page s\'ouvre au QR code, de l\'accueil ou du flyer',
    etapes.every(e => /QR code[\s\S]*accueil[\s\S]*flyer/.test(e[0].legende)), etapes[0] && etapes[0][0].legende);
  // TROIS ÉCRANS (23/10/2026, Barbaros : « qu'ils puissent voir la version
  // ordinateur, téléphone, tablette ») : un bouton par écran, un seul écran
  // visible à la fois, et chaque bouton montre SES trois captures, qui
  // s'affichent vraiment. Sur un téléphone, on ouvre sur le téléphone.
  await p.evaluate(() => document.querySelector('.apercu').scrollIntoView());
  const etat = () => p.evaluate(() => ({
    presse: [...document.querySelectorAll('.ecrans button[aria-pressed="true"]')].map(b => b.dataset.ecran),
    visibles: [...document.querySelectorAll('.apercu-grille[data-ecran]')].filter(g => g.offsetHeight > 0).map(g => g.dataset.ecran),
    imgs: [...document.querySelectorAll('.apercu-grille[data-ecran] img')].filter(i => i.offsetHeight > 0).map(i => ({ src: i.getAttribute('src'), vu: i.naturalWidth })) }));
  const e0 = await etat();
  check('390 px : l\'aperçu s\'ouvre sur le téléphone, et sur lui seul', e0.presse.join() === 'telephone' && e0.visibles.join() === 'telephone', JSON.stringify(e0));
  for (const ecran of ['tablette', 'ordinateur', 'telephone']) {
    const bouton = p.locator(`.ecrans button[data-ecran="${ecran}"]`);
    if (!(await bouton.count())) { check(`« ${ecran} » : un bouton pour cet écran`, false, 'absent'); continue; }
    // Au milieu de l'écran, d'un coup : la page défile en douceur (scroll-behavior),
    // et une lecture faite pendant le mouvement trouve le bouton encore hors de l'écran.
    await p.evaluate(() => document.querySelector('.ecrans').scrollIntoView({ block: 'center', behavior: 'instant' }));
    const recoit = await bouton.evaluate(e => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; });
    await bouton.click();
    await p.waitForFunction(() => [...document.querySelectorAll('.apercu-grille[data-ecran] img')].filter(i => i.offsetHeight > 0).every(i => i.complete && i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
    const e = await etat();
    check(`« ${ecran} » : le bouton reçoit l'appui, et seules ses trois captures s'affichent`,
      recoit && e.presse.join() === ecran && e.visibles.join() === ecran && e.imgs.length === 3
      && e.imgs.every(i => i.vu > 0 && i.src.includes(`-${ecran}-`)), JSON.stringify(e));
  }
  check('390 px : aucun débordement horizontal avec l\'aperçu', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  /* Sur un téléphone, les trois étapes se font glisser : la première est
     entière à l'écran, la troisième s'atteint du doigt et s'affiche. */
  const glisse = await p.evaluate(async () => {
    const g = document.querySelector('.apercu-grille[data-ecran="telephone"]'); const f = g.querySelectorAll('figure');
    const premiere = f[0].getBoundingClientRect(); g.scrollLeft = g.scrollWidth;
    await new Promise(r => setTimeout(r, 400));
    const derniere = f[f.length - 1].getBoundingClientRect(), img = f[f.length - 1].querySelector('img');
    return { premiere: premiere.left >= 0 && premiere.right <= innerWidth, derniere: derniere.left >= 0 && derniere.right <= innerWidth + 1,
      chargee: img.complete && img.naturalWidth > 0, glisse: g.scrollWidth > g.clientWidth };
  });
  check('390 px : les trois étapes se font glisser, la première entière, la troisième atteinte et affichée',
    glisse.premiere && glisse.derniere && glisse.glisse && glisse.chargee, JSON.stringify(glisse));
  await p.context().close();
}

// 4. Français et anglais, et les mots interdits.
const textes = {};
for (const langue of ['fr', 'en']) {
  const p = await ouvrir(1280, 900, langue);
  textes[langue] = await p.evaluate(() => { document.querySelectorAll('details').forEach(d => d.open = true);
    return { corps: document.body.innerText, titre: document.title, lang: document.documentElement.lang,
      desc: document.querySelector('meta[name=description]').content,
      partenaire: (document.getElementById('partenaire') || {}).innerText || '',
      aria: [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')),
      ecran: (document.querySelector('.ecrans [aria-pressed="true"]') || {}).dataset?.ecran,
      images: [...document.querySelectorAll('.apercu img')].map(i => i.getAttribute('src')),
      alts: [...document.querySelectorAll('.apercu img')].map(i => i.alt) }; });
  await p.context().close();
}
check('FR : la page dit « Votre équipe réserve. Elatransfer gère tout le reste. »', textes.fr.corps.includes('Votre équipe réserve. Elatransfer gère tout le reste.'));
check('1280 px : l\'aperçu s\'ouvre sur l\'ordinateur', textes.fr.ecran === 'ordinateur' && textes.en.ecran === 'ordinateur', textes.fr.ecran + ' / ' + textes.en.ecran);
check('EN : la page passe en anglais (lang, titre, description)', textes.en.lang === 'en' && textes.en.titre !== textes.fr.titre && textes.en.desc !== textes.fr.desc);
const lignesFr = new Set(textes.fr.corps.split('\n').map(s => s.trim()).filter(s => s.length > 12 && !/@|\+33/.test(s)));
const restes = textes.en.corps.split('\n').map(s => s.trim()).filter(s => lignesFr.has(s));
check('EN : aucune ligne ne reste en français', restes.length === 0, restes.join(' | '));
check('EN : les captures de la démo passent en anglais (image et texte de remplacement)',
  textes.en.images.length === 9 && textes.en.images.every((s, i) => /-en\.webp$/.test(s) && textes.en.alts[i] !== textes.fr.alts[i])
  && textes.fr.images.every(s => /-fr\.webp$/.test(s)), JSON.stringify([textes.fr.images, textes.en.images]));
check('EN : aucun libellé de lecteur d\'écran ne reste en français', !textes.en.aria.some(a => /accueil|Lire en/.test(a) && !/français/.test(a)), textes.en.aria.join(' | '));
const INTERDITS = {
  fr: /\bsolutions?\b|plateformes?\b|mobilité|conciergerie|\bcanal\b|\bcanaux\b|\bVTC\b|\btaxis?\b|prix ferme|\bferme\b|temps réel|nos partenaires|easyhotel/i,
  en: /\bsolutions?\b|platforms?\b|mobility|concierge|\bchannels?\b|\bVTC\b|\btaxis?\b|\bfirm\b|real[- ]time|our partners|easyhotel/i };
for (const l of ['fr', 'en']) {
  const t = textes[l].corps + ' ' + textes[l].titre + ' ' + textes[l].desc;
  const m = t.match(INTERDITS[l]);
  check(`${l.toUpperCase()} : aucun mot interdit (positionnement, VTC, taxi, prix ferme, temps réel, partenaires, easyHotel)`, !m, m ? m[0] : '');
  // Aucun chiffre promis : hors du numéro, de l'heure du récit, des 60 min de la FAQ (CGV art. 7)
  // et de la durée d'accès à la démonstration (une limite, pas une promesse — bloc 4).
  const chiffres = t.replace(/\+33 7 59 31 24 33/g, '').replace(/\b[57] (h|am)\b/g, '').replace(/60 minutes/g, '')
    .replace(/valable 7 jours sur cet appareil|valid for 7 days on this device/g, '')
    .replace(/Roissy-CDG/g, '').match(/\d+\s*(%|€|jours?|days?|heures?|hours?|min)/i);
  check(`${l.toUpperCase()} : aucun chiffre ni délai promis`, !chiffres, chiffres ? chiffres[0] : '');
  // « DEVENEZ PARTENAIRE » NE PROMET AUCUN REVENU (18/10/2026, consigne de Barbaros).
  // Sans SIRET, aucune rémunération ne peut être facturée ni versée : la phrase qui en
  // parle reste au conditionnel, sans montant ni mot de gain. Le jour où le programme
  // est activé (SIRET, contrat), cette règle se rouvre avec lui — pas avant.
  const part = textes[l].partenaire;
  check(`${l.toUpperCase()} : le bloc « Devenez partenaire » existe`, part.length > 40, part.slice(0, 60));
  const gain = part.match(l === 'fr' ? /gagn|commission|cashback|\bprimes?\b|parrainage|revenu garanti|\d/i
                                     : /\bearn|commission|cashback|\bbonus|referral|guaranteed|\d/i);
  check(`${l.toUpperCase()} : le bloc partenaire ne porte ni montant ni mot de gain`, !gain, gain ? gain[0] : '');
  const remun = part.split('\n').filter(s => (l === 'fr' ? /rémunér/i : /remunerat|\bpaid\b/i).test(s));
  check(`${l.toUpperCase()} : la rémunération partenaire est dite au conditionnel, jamais promise`,
    remun.length >= 1 && remun.every(s => (l === 'fr' ? /\bpeut\b|\bpourra\b/ : /\bmay\b|\bcan\b/).test(s)), remun.join(' | '));
}

// 5. L'accueil y mène, depuis l'encart des professionnels seulement.
for (const langue of ['fr', 'en']) {
  const p = await ouvrir(390, 844, langue, SITE);
  const cta = await p.evaluate(() => { const a = document.querySelector('#modele .modele-cta');
    return a ? { href: a.getAttribute('href'), texte: a.textContent.trim(), mail: !!document.querySelector('#modele a[href="mailto:contact@elatransfer.com"]') } : null; });
  check(`accueil ${langue.toUpperCase()} : le bouton de l'encart mène au formulaire de la démo (/professionnels/#demo), sans la réserver aux hôtels`,
    cta && cta.href === '/professionnels/#demo' && /d[ée]mo/i.test(cta.texte) && !/h[ôo]tel/i.test(cta.texte), JSON.stringify(cta));
  check(`accueil ${langue.toUpperCase()} : l'encart garde son lien e-mail`, cta && cta.mail);
  if (langue === 'fr') {
    await p.evaluate(() => document.querySelector('#modele').scrollIntoView());
    await p.click('#modele .modele-cta'); await p.waitForLoadState('load');
    check('accueil : un appui ouvre vraiment le formulaire /professionnels/#demo', p.url() === PAGE + '#demo', p.url());
  }
  await p.context().close();
}

// 6. L'ESPACE PROFESSIONNELS PREMIUM (28/10/2026, audit de Barbaros). Trois
//    règles : la démo reste à portée depuis l'en-tête collant, à toutes les
//    largeurs (sur téléphone, il ne gardait que le logo et EN) ; le bandeau
//    montre le produit, nos captures de la démo, en le disant ; le pied relie
//    les pages des voyageurs, en anglais quand la page l'est.
for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1366, 768]]) {
  const p = await ouvrir(w, h);
  const d = await p.evaluate(() => {
    const a = document.querySelector('.tete a[href="#demo"]'); if (!a) return null;
    const r = a.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { haut: r.height, recoit: !!x && a.contains(x), dedans: r.left >= 0 && r.right <= innerWidth, texte: a.innerText.trim() };
  });
  check(`${w} px : l'en-tête garde un accès à la démo, visible, d'au moins 44 px, qui reçoit l'appui`,
    !!d && d.haut >= 44 && d.recoit && d.dedans && /d[ée]mo/i.test(d.texte), JSON.stringify(d));
  // On descend loin, puis on touche le bouton de l'en-tête : il mène au formulaire.
  if (d && d.recoit) {
    await p.evaluate(() => scrollTo({ top: document.body.scrollHeight * 0.6, behavior: 'instant' }));
    await p.click('.tete a[href="#demo"]');
    for (let i = 0, y = -1; i < 50; i++) { await p.waitForTimeout(100); const z = await p.evaluate(() => scrollY); if (z === y) break; y = z; }
  }
  const haut = d && d.recoit ? await p.evaluate(() => Math.round(document.getElementById('demo').getBoundingClientRect().top)) : null;
  check(`${w} px : depuis le bas de la page, l'en-tête ramène au formulaire de la démo`, haut !== null && haut >= 0 && haut < 200, String(haut));
  if (w === 1366) {
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await p.waitForFunction(() => [...document.querySelectorAll('.hero img')].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
    const v = await p.evaluate(() => ({ imgs: [...document.querySelectorAll('.hero img')].map(i => { const r = i.getBoundingClientRect();
      return { src: i.getAttribute('src'), vue: r.top < innerHeight && r.bottom > 0 && r.width >= 100, chargee: i.naturalWidth > 0, alt: i.alt.length }; }),
      legende: (document.querySelector('.hero figcaption') || {}).textContent || '' }));
    check('1366 px : le bandeau montre le produit — les captures de la démo, dans le premier écran, chargées et décrites',
      v.imgs.length >= 2 && v.imgs.every(i => /^\/professionnels\/apercu-[a-z]+-[a-z]+-fr\.webp$/.test(i.src) && i.vue && i.chargee && i.alt >= 40), JSON.stringify(v.imgs));
    check('le bandeau dit que ces captures viennent de la démonstration, avec des données fictives', /démonstration/i.test(v.legende) && /fictive/i.test(v.legende), v.legende);
  }
  await p.context().close();
}
for (const langue of ['fr', 'en']) {
  const p = await ouvrir(1280, 900, langue);
  const pied = await p.$$eval('footer a[href]', l => l.map(a => a.getAttribute('href')));
  const attendus = langue === 'fr' ? ['/transfert-cdg-paris', '/transfert-orly-paris', '/chauffeur-prive-paris']
    : ['/en/cdg-airport-transfer-paris/', '/en/orly-airport-transfer-paris/', '/en/'];
  check(`${langue.toUpperCase()} : le pied relie les pages des voyageurs${langue === 'en' ? ', en anglais' : ''}`, attendus.every(h => pied.includes(h)), pied.join(' '));
  await p.context().close();
}

// 7. VOIR L'OUTIL EN VIDÉO (28/10/2026, Barbaros : « une vidéo de l'outil de
//    réception aussi », « version ordinateur aussi »). Nos vidéos seulement,
//    rien de téléchargé avant l'appui (une vidéo pèse 2 à 3 Mo), le format de
//    l'écran (portrait sur téléphone), la langue de la page, et chaque fichier
//    publié : une vidéo oubliée par construire.sh serait une 404 en ligne.
{
  const publies = new Set();
  for (const [w, h, ecran] of [[390, 844, 'telephone'], [1366, 768, 'ordinateur']]) for (const langue of ['fr', 'en']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: langue === 'en' ? 'en-US' : 'fr-FR' });
    await ctx.addInitScript(l => { try { localStorage.setItem('ela_langue', l); } catch (e) {} }, langue);
    const p = await ctx.newPage();
    const videos = []; p.on('request', r => { if (/\.(mp4|webm|mov)(\?|$)/.test(r.url())) videos.push(r.url()); });
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.goto(PAGE, { waitUntil: 'load' });
    const lire = () => p.evaluate(() => { const e = document.getElementById('videoDemo'); return e && { src: e.getAttribute('src'), affiche: e.getAttribute('poster'),
      preload: e.getAttribute('preload'), controls: e.controls, inline: e.hasAttribute('playsinline'), label: e.getAttribute('aria-label'),
      presse: [...document.querySelectorAll('.choix-video button[aria-pressed="true"]')].map(x => x.dataset.video).join() }; });
    const nom = (parcours) => new RegExp(`^/professionnels/video-${parcours}-${ecran}-${langue}\\.mp4$`);
    const v1 = await lire();
    check(`${w} px ${langue.toUpperCase()} : la vidéo du client, au format ${ecran}, dans la langue de la page`,
      !!v1 && nom('client').test(v1.src) && v1.affiche === v1.src.replace('/video-', '/affiche-').replace('.mp4', '.webp') && v1.presse === 'client', JSON.stringify(v1));
    check(`${w} px ${langue.toUpperCase()} : commandes visibles, lecture dans la page, rien de chargé d'avance`,
      !!v1 && v1.controls && v1.inline && v1.preload === 'none', JSON.stringify(v1));
    check(`${w} px ${langue.toUpperCase()} : le lecteur d'écran entend ce que montre la vidéo, dans la langue de la page`,
      !!v1 && (langue === 'en' ? /^Demonstration video/ : /^Vidéo de la démonstration/).test(v1.label), v1 && v1.label);
    const bouton = p.locator('.choix-video button[data-video="reception"]');
    let recoit = false;
    if (await bouton.count()) {
      await p.evaluate(() => document.querySelector('.choix-video').scrollIntoView({ block: 'center', behavior: 'instant' }));
      recoit = await bouton.evaluate(e => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; });
      await bouton.click(); await p.waitForTimeout(200);
    }
    const v2 = await lire();
    check(`${w} px ${langue.toUpperCase()} : « réception » reçoit l'appui et met sa vidéo, au même format`,
      recoit && !!v2 && nom('reception').test(v2.src) && v2.presse === 'reception' && v2.affiche === v2.src.replace('/video-', '/affiche-').replace('.mp4', '.webp'), JSON.stringify(v2));
    const dims = await p.evaluate(() => { const v = document.getElementById('videoDemo'); if (!v) return { l: 0, h: 0, droite: Infinity }; const e = v.getBoundingClientRect(); return { l: e.width, h: e.height, droite: e.right }; });
    check(`${w} px ${langue.toUpperCase()} : la vidéo tient dans l'écran, ${ecran === 'telephone' ? 'en portrait' : 'en paysage'}`,
      dims.droite <= w && (ecran === 'telephone' ? dims.h > dims.l : dims.l > dims.h), JSON.stringify(dims));
    check(`${w} px ${langue.toUpperCase()} : aucune vidéo téléchargée sans appui`, videos.length === 0, videos.join(' '));
    for (const v of [v1, v2]) if (v) { publies.add(v.src); publies.add(v.affiche); }
    // Elle se lit vraiment : un appui, et le temps avance (une seule fois, sur
    // ordinateur en français — le décodeur est le même pour les huit).
    // SEULEMENT LÀ OÙ LE NAVIGATEUR A UN DÉCODEUR H.264 (31/10/2026) : le
    // Chromium libre de la CI n'en a pas (« no supported source »), alors que
    // Chrome, Safari, Edge et Firefox lisent ce format. Sans décodeur, on
    // éprouve le FICHIER à la place (H.264, « faststart » : de quoi démarrer
    // avant la fin du téléchargement) — et le contrôle le dit dans son nom.
    if (w === 1366 && langue === 'fr') {
      const l = await p.evaluate(async () => { const e = document.getElementById('videoDemo'); if (!e) return null;
        const decodeur = e.canPlayType('video/mp4; codecs="avc1.640032"') !== '';
        if (!decodeur) return { decodeur, src: e.getAttribute('src') };
        try { await e.play(); } catch (x) { return { decodeur, t: 'refus : ' + x.message }; }
        await new Promise(r => setTimeout(r, 2000)); e.pause(); return { decodeur, t: e.currentTime }; });
      if (l && l.decodeur) check('la vidéo se lit vraiment (le temps avance après l\'appui)', typeof l.t === 'number' && l.t > 0.8, String(l.t));
      else {
        const o = l && l.src ? Buffer.from(await (await fetch(SITE + l.src.slice(1))).arrayBuffer()) : Buffer.alloc(0);
        const moov = o.indexOf('moov'), mdat = o.indexOf('mdat'), avcC = o.indexOf('avcC');
        check('sans décodeur H.264 dans ce navigateur : la vidéo est un MP4 H.264 « faststart » (lisible par Chrome, Safari, Edge, Firefox)',
          o.toString('latin1', 4, 8) === 'ftyp' && moov > 0 && mdat > moov && avcC > moov && avcC < mdat, JSON.stringify({ src: l && l.src, moov, mdat, avcC }));
      }
    }
    await ctx.close();
  }
  check('les huit vidéos et leurs images d\'attente sont nommées', publies.size === 16, [...publies].join(' '));
  const manquent = [];
  for (const f of publies) { const r = await fetch(SITE + f.slice(1)); const n = (await r.arrayBuffer()).byteLength;
    if (r.status !== 200 || n < (f.endsWith('.mp4') ? 200e3 : 5e3)) manquent.push(`${f} (${r.status}, ${n} o)`); }
  check('chaque vidéo et chaque image d\'attente est publiée par construire.sh', manquent.length === 0, manquent.join(' | '));
}

// 8. SUR ORDINATEUR, LA PAGE N'EST PLUS UNE FEUILLE BLANCHE (29/10/2026,
//    Barbaros : « beaucoup trop blanche et vide » ; validé sur capture). Le
//    papier du site, jamais le blanc ; « Comment ça marche » sur un bandeau
//    bleu nuit qui va d'un bord à l'autre ; les questions en deux colonnes.
//    Sur téléphone, rien ne change.
for (const [w, h] of [[1440, 900], [1100, 800], [390, 844]]) {
  const p = await ouvrir(w, h); const ctx = p.context();
  const r = await p.evaluate(() => { const fond = getComputedStyle(document.body).backgroundColor;
    const c = document.getElementById('comment'), cs = getComputedStyle(c);
    const h2 = document.querySelector('#questions > h2').getBoundingClientRect(), q = document.querySelector('#questions > details').getBoundingClientRect();
    document.documentElement.style.scrollBehavior = 'auto'; c.scrollIntoView({ block: 'center' });
    const rc = c.getBoundingClientRect();
    return { fond, bandeau: cs.backgroundColor, milieu: Math.round(rc.top + rc.height / 2), titreBlanc: getComputedStyle(c.querySelector('h2')).color,
      faqDeuxCol: h2.right <= q.left && Math.abs(h2.top - q.top) < 30 }; });
  /* Le bandeau d'un bord à l'autre : la couleur VUE à 2 px du bord gauche de
     l'écran, lue sur une capture (une ombre ne se touche pas du doigt). */
  const png = await p.screenshot({ clip: { x: 0, y: r.milieu, width: 8, height: 1 } });
  const lecteur = await ctx.newPage();
  r.bord = await lecteur.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const d = x.getImageData(2, 0, 1, 1).data; return `rgb(${d[0]}, ${d[1]}, ${d[2]})`; }, png.toString('base64'));
  const sombre = c => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c); return !!m && (+m[1] + +m[2] + +m[3]) < 200; };
  if (w >= 1000) {
    check(`${w} px : le fond est le papier du site (#F2F5F9), pas le blanc`, r.fond === 'rgb(242, 245, 249)', r.fond);
    check(`${w} px : « Comment ça marche » sur un bandeau bleu nuit, d'un bord à l'autre, titre en blanc`, sombre(r.bandeau) && sombre(r.bord) && r.titreBlanc === 'rgb(255, 255, 255)', JSON.stringify(r));
    check(`${w} px : les questions en deux colonnes, le titre à gauche`, r.faqDeuxCol, JSON.stringify(r));
  } else {
    check(`${w} px : sur téléphone, le fond reste blanc (inchangé)`, r.fond === 'rgb(255, 255, 255)', r.fond);
    check(`${w} px : sur téléphone, les questions restent sous leur titre (inchangé)`, !r.faqDeuxCol, JSON.stringify(r));
  }
  check(`${w} px : aucune erreur`, p._errs.length === 0, p._errs.join(' ; '));
  await ctx.close();
}

// 9. LA NUIT SE DIT AVANT LA DÉMO (2/11/2026, audit conversion, Barbaros :
//    « Oui »). La règle de nuit (« entre 22 h et 7 h, personne ne confirme »,
//    décidée le matin même) n'arrivait qu'en sixième question, à 87 % de la
//    page, et la carte « Un interlocuteur unique » promettait un numéro à
//    appeler sans dire quand quelqu'un décroche. Un hôtel d'aéroport, avec des
//    départs à 5 h, doit le lire là où il apprend comment ça marche. Deux
//    règles, en français et en anglais : les horaires de confirmation et la
//    consigne du départ avant 8 h sont écrits dans « Comment ça marche »,
//    qui est AU-DESSUS de la démo (mesuré) ; et toute phrase qui promet un
//    numéro à appeler porte une plage d'heures. Sur la page du 2/11 au matin,
//    les quatre contrôles tombent.
//    DÉCEMBRE 2026 (Barbaros) : l'assistance répond 24 h/24. « Comment ça
//    marche » le dit, avec la seule réserve vraie (la confirmation dépend de
//    la disponibilité d'un chauffeur : réserver tôt), et la plage d'heures de
//    chaque promesse d'appel est « 24 h/24 ».
for (const langue of ['fr', 'en']) {
  const p = await ouvrir(390, 844, langue);
  const plat = t => (t || '').replace(/⁠/g, '').replace(/\s+/g, ' ');
  const r = await p.evaluate(() => {
    const c = document.getElementById('comment'), d = document.getElementById('demo');
    const phrases = [...document.querySelectorAll('main p, main li, main summary')]
      .filter(e => e.offsetParent !== null).map(e => e.innerText);
    return { comment: c ? c.innerText : '', dessus: !!c && !!d && c.getBoundingClientRect().bottom < d.getBoundingClientRect().top, phrases };
  });
  const L = langue.toUpperCase();
  const plage = langue === 'fr' ? /24 ?h ?\/ ?24, la nuit comprise/ : /24\/7, nights included/;
  const veille = langue === 'fr' ? /disponibilité d'un chauffeur.{0,40}départ très tôt, réservez dès que possible/ : /chauffeur being available.{0,40}very early departure, book as soon as you can/;
  const comment = plat(r.comment);
  check(`${L} : « Comment ça marche » dit que l'on confirme 24 h/24, nuit comprise`, plage.test(comment), comment.slice(-200));
  check(`${L} : « Comment ça marche » dit quoi faire pour un départ très tôt`, veille.test(comment), comment.slice(-200));
  check(`${L} : et cette section est au-dessus de la démo`, r.dessus);
  // Une promesse, c'est « appeler un numéro » ; « Un numéro, et ses propres
  // disponibilités » (la colonne du chauffeur en direct) n'en est pas une.
  const promesse = langue === 'fr' ? /\bappel(?:le|lez|er)\b[^.]{0,40}\bnuméro\b/i : /\bcalls?\b[^.]{0,40}\bnumber\b/i;
  const heures = langue === 'fr' ? /24 ?h ?\/ ?24/ : /24\/7/;
  const sansHeures = r.phrases.map(plat).filter(t => promesse.test(t) && !heures.test(t));
  check(`${L} : toute promesse d'un numéro à appeler dit à quelles heures on décroche`, sansHeures.length === 0, sansHeures.join(' | '));
  // L'INTERLOCUTEUR A UN NOM (2/11/2026, Barbaros : « L'interlocuteur c'est
  // assistance », puis « ton avis expert » : la marque en un mot, pas « ELA »
  // seul, qui n'existe que dans le logo). « Un interlocuteur unique » sans nom,
  // le directeur ne sait pas qui répond. Le nom est le MÊME partout où la page
  // promet qu'on répond : le titre et le texte de la carte, le bloc de la démo.
  const nom = langue === 'fr' ? /Assistance Elatransfer/ : /Elatransfer Assistance/;
  const endroits = await p.$$eval('[data-t="cree3_t"],[data-t="cree3"],[data-t="demo_autres"]', l => l.map(e => e.innerText));
  check(`${L} : l'interlocuteur unique porte un nom, le même sur la carte et au bloc de la démo`,
    endroits.length === 3 && endroits.every(t => nom.test(t)), endroits.map(t => t.slice(0, 48)).join(' | '));
  await p.context().close();
}

// 10. L'ORDRE DE LECTURE, LE POIDS DU BANDEAU, LES GROUPES (2/11/2026, audit
//     conversion, suite P2, Barbaros : « fais-le comme un expert »). Mesuré le
//     matin, à 390 px : « Plus qu'un numéro de chauffeur » — la réponse à
//     l'objection n° 1, « pourquoi pas le numéro d'un chauffeur ? » — n'arrivait
//     qu'au sixième écran, après la vidéo et les captures ; le sous-titre du
//     bandeau faisait 36 mots, six lignes sur téléphone ; aucune question ne
//     répondait à un groupe de plusieurs établissements. Trois règles, dans les
//     deux langues : la comparaison se lit juste après « Comment ça marche »,
//     avant toute preuve visuelle ; le sous-titre tient en 30 mots au plus ;
//     une question traite plusieurs établissements et dit qu'à chacun sa page,
//     son QR code et son espace. Les six contrôles tombaient sur la page du matin.
for (const langue of ['fr', 'en']) {
  const p = await ouvrir(390, 844, langue);
  const r = await p.evaluate(() => {
    const y = sel => { const e = document.querySelector(sel); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; };
    return { comment: y('#comment'), versus: y('.versus'), video: y('#videoDemo'), apercu: y('.apercu'),
      lead: (document.querySelector('.hero .lead') || {}).textContent || '',
      questions: [...document.querySelectorAll('#questions details')].map(d => ({ q: d.querySelector('summary').textContent, r: d.querySelector('p').textContent })) };
  });
  const L = langue.toUpperCase();
  check(`${L} : la comparaison « chauffeur en direct / Elatransfer » se lit juste après « Comment ça marche », avant la vidéo et les captures`,
    r.comment !== null && r.versus !== null && r.video !== null && r.apercu !== null && r.comment < r.versus && r.versus < r.video && r.versus < r.apercu,
    JSON.stringify([r.comment, r.versus, r.video, r.apercu]));
  const mots = r.lead.trim().split(/\s+/).length;
  check(`${L} : le sous-titre du bandeau tient en 30 mots au plus`, mots > 0 && mots <= 30, `${mots} mots`);
  const multi = r.questions.find(x => (langue === 'fr' ? /plusieurs établissements/i : /several properties|multiple properties/i).test(x.q));
  check(`${L} : une question répond à un groupe de plusieurs établissements — à chacun sa page, son QR code et son espace`,
    !!multi && /page/i.test(multi.r) && /QR/.test(multi.r) && (langue === 'fr' ? /espace/i : /space/i).test(multi.r), multi ? multi.r : 'absente');
  await p.context().close();
}

await b.close();
await new Promise(r => serveur.close(r));
console.log('\n=== RÉUSSIS (' + ok.length + ') ==='); ok.forEach(t => console.log('  ✔ ' + t));
if (ko.length) { console.log('\n=== ÉCHECS (' + ko.length + ') ==='); ko.forEach(t => console.log('  ✘ ' + t)); }
process.exit(ko.length ? 1 : 0);
