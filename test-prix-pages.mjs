/* =====================================================================
   TEST-PRIX-PAGES — LE FORFAIT AFFICHÉ SUR LES PAGES CDG ET ORLY EST CELUI
   QUE LE FORMULAIRE CALCULE (1er novembre 2026)
   ---------------------------------------------------------------------
   Décision de Barbaros (« Oui », après l'audit produit) : le visiteur des
   pages d'aéroport lit le prix sans remplir le formulaire. Un prix affiché
   engage : ce test refuse toute page qui annoncerait un autre montant que
   celui que le client obtiendra ensuite.

   1. Les montants ÉCRITS dans la page (le repli, ce que lit Google) sont
      ceux de config.js : forfait, plus l'accueil au départ de l'aéroport.
   2. prix-forfaits.js parle au même serveur que le moteur, avec les mêmes
      clés de gammes et de forfaits ; la recette le publie et le nettoie.
   3. Serveur muet : la page garde le repli.
   4. Serveur qui répond une grille VALIDE : la page ET le formulaire,
      nourris par la même réponse, donnent le même montant, au centime.
   5. Grille qui CLOCHE (un forfait manque) : ni la page ni le formulaire
      ne la prennent — la même porte des deux côtés.
   6. Sur téléphone, le prix au départ de l'aéroport est sous le doigt dès
      le premier écran, au-dessus de la barre du bas.

   Éprouvé contre l'ancien code (pages sans bloc) : il tombe dès la partie 1.
   ===================================================================== */
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import fs from 'node:fs';
import vm from 'node:vm';
import { extname, join, normalize } from 'node:path';
import { ecartsRepli } from './.github/scripts/repli-grille.mjs';

const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d ? ' — ' + d : ''));
const errs = [];

// ─── 1. Les montants écrits sont ceux de config.js ─────────────────────
const bac = { window: {} };
vm.runInNewContext(fs.readFileSync('config.js', 'utf8'), bac);
const CONFIG = bac.window.ELA_CONFIG || {};
const GAMMES = (CONFIG.GAMMES || []).map(g => g.cle);
const FORFAITS = CONFIG.FORFAITS_PUBLICS || [];
const ACCUEIL = CONFIG.ACCUEIL_EUR;
check('config.js se lit (gammes, forfaits, accueil)', GAMMES.length > 0 && FORFAITS.length > 0 && typeof ACCUEIL === 'number',
  JSON.stringify({ GAMMES, forfaits: FORFAITS.map(f => f.cle), ACCUEIL }));

const PAGES = [['transfert-cdg-paris.html', 'cdg'], ['transfert-orly-paris.html', 'orly']];
const attendu = (cle, g, accueil) => {
  const f = FORFAITS.find(x => x.cle === cle);
  return f && typeof f.prix[g] === 'number' ? f.prix[g] + (accueil ? ACCUEIL : 0) : NaN;
};
const euros = n => (Math.round(n * 100) % 100 ? n.toFixed(2).replace('.', ',') : String(n)) + ' €';

for (const [page, cle] of PAGES) {
  const html = fs.readFileSync(page, 'utf8');
  const bloc = (html.match(new RegExp(`<div class="forfait" data-forfaits="${cle}">([\\s\\S]*?)</div>`)) || [])[1] || '';
  check(`${page} : un bloc de forfait « ${cle} »`, bloc.length > 0);
  const cases = [...bloc.matchAll(/<td data-gamme="([a-z]+)"( data-accueil)?>([^<]*)<\/td>/g)]
    .map(m => ({ g: m[1], accueil: !!m[2], texte: m[3].replace(/&nbsp;/g, ' ') }));
  for (const g of GAMMES) for (const accueil of [true, false]) {
    const c = cases.filter(x => x.g === g && x.accueil === accueil);
    check(`${page} : ${g} ${accueil ? 'au départ de l’aéroport (accueil compris)' : 'vers l’aéroport'} = config.js`,
      c.length === 1 && c[0].texte === euros(attendu(cle, g, accueil)),
      c.map(x => x.texte).join(' | ') + ' ; attendu ' + euros(attendu(cle, g, accueil)));
  }
  check(`${page} : quatre montants, ni plus ni moins`, cases.length === GAMMES.length * 2, String(cases.length));
  check(`${page} : charge /prix-forfaits.js`, /<script src="\/prix-forfaits\.js" defer><\/script>/.test(html));
  check(`${page} : aucun commentaire HTML (la page n'est pas nettoyée à la construction)`, !/<!--/.test(html));
}

/* LA PAGE DISNEYLAND (9 décembre 2026, audit SEO) : un forfait Paris ↔
   Disneyland, le même dans les deux sens, SANS accueil (ni Paris ni le parc
   ne sont un aéroport). Deux montants, ni plus ni moins, ceux de config.js. */
const PAGE_DISNEY = 'transfert-disneyland-paris.html';
{
  const html = fs.readFileSync(PAGE_DISNEY, 'utf8');
  const bloc = (html.match(/<div class="forfait" data-forfaits="disney">([\s\S]*?)<\/div>/) || [])[1] || '';
  const cases = [...bloc.matchAll(/<td data-gamme="([a-z]+)"( data-accueil)?>([^<]*)<\/td>/g)]
    .map(m => ({ g: m[1], accueil: !!m[2], texte: m[3].replace(/&nbsp;/g, ' ') }));
  check(`${PAGE_DISNEY} : un bloc de forfait « disney »`, bloc.length > 0);
  for (const g of GAMMES) {
    const c = cases.filter(x => x.g === g);
    check(`${PAGE_DISNEY} : ${g} Paris ↔ Disneyland = config.js, sans accueil`,
      c.length === 1 && !c[0].accueil && c[0].texte === euros(attendu('disney', g, false)), JSON.stringify(c));
  }
  check(`${PAGE_DISNEY} : un montant par gamme, ni plus ni moins`, cases.length === GAMMES.length, String(cases.length));
  check(`${PAGE_DISNEY} : aucun commentaire HTML (la page n'est pas nettoyée à la construction)`, !/<!--/.test(html));
  const ordre = ['/config.js', '/itineraire-partage.js', '/prix.js', '/prix-forfaits.js']
    .map(s => html.indexOf(`<script src="${s}" defer></script>`));
  check(`${PAGE_DISNEY} : charge config.js, itineraire-partage.js et prix.js (defer) avant prix-forfaits.js`,
    ordre.every(i => i > 0) && ordre.every((v, i) => i === 0 || v > ordre[i - 1]), ordre.join(','));
}

/* LA PAGE GARE (24 décembre 2026) : trois forfaits au départ d'une gare de
   Paris, une clé par ligne, accueil compris. */
for (const [page, cles] of [['transfert-gare-paris.html', FORFAITS.map(f => f.cle)], ['transfert-salons-paris.html', ['cdg', 'orly']]]) {
  const html = fs.readFileSync(page, 'utf8');
  const lignes = [...html.matchAll(/<tr data-forfaits="([a-z]+)">([\s\S]*?)<\/tr>/g)];
  check(`${page} : une ligne par forfait public`, lignes.length === cles.length && cles.every(c => lignes.some(l => l[1] === c)), lignes.map(l => l[1]).join(','));
  for (const [, cle, l] of lignes) for (const g of GAMMES) {
    const t = ((l.match(new RegExp(`data-gamme="${g}" data-accueil>([^<]*)<`)) || [])[1] || '').replace(/&nbsp;/g, '\u00a0');
    check(`${page} : ${cle} ${g} = config.js, accueil compris`, t.replace(/\s/g, ' ') === euros(attendu(cle, g, true)).replace(/\s/g, ' '), t);
  }
  check(`${page} : aucun commentaire HTML`, !/<!--/.test(html));
}

/* LA PAGE HÔTEL (24 décembre 2026) : les trois forfaits au départ d'un hôtel
   de Paris, donc SANS accueil (un hôtel n'est ni un aéroport ni une gare). */
{
  const page = 'transfert-hotel-paris.html', html = fs.readFileSync(page, 'utf8');
  const lignes = [...html.matchAll(/<tr data-forfaits="([a-z]+)">([\s\S]*?)<\/tr>/g)];
  check(`${page} : une ligne par forfait public`, lignes.length === FORFAITS.length && FORFAITS.every(f => lignes.some(l => l[1] === f.cle)));
  for (const [, cle, l] of lignes) for (const g of GAMMES) {
    const t = ((l.match(new RegExp(`data-gamme="${g}">([^<]*)<`)) || [])[1] || '').replace(/&nbsp;/g, ' ');
    check(`${page} : ${cle} ${g} = config.js, sans accueil`, t === euros(attendu(cle, g, false)).replace(/\s/g, ' '), t);
  }
  check(`${page} : aucun commentaire HTML`, !/<!--/.test(html));
  check(`${page} : aucun hôtel nommé, aucun partenaire annoncé`, !/easyhotel|partenaire/i.test(html));
}

/* LES PAGES ANGLAISES (2 janvier 2027) : le même forfait que leur page
   française, écrit « €80 », relu au serveur par le même script. */
const PAGES_EN = [['cdg-airport-transfer-paris', ['cdg', 'cdg']], ['orly-airport-transfer-paris', ['orly', 'orly']],
  ['disneyland-paris-airport-transfer', ['disney']], ['paris-train-station-transfer', FORFAITS.map(f => f.cle).sort()]];
const eurosEn = n => '€' + (Math.round(n * 100) % 100 ? n.toFixed(2) : String(n));
for (const [dossier, cles] of PAGES_EN) {
  const page = `en/${dossier}/index.html`, html = fs.readFileSync(page, 'utf8');
  const lignes = [...html.matchAll(/<tr data-forfaits="([a-z]+)">([\s\S]*?)<\/tr>/g)];
  check(`${page} : une ligne par trajet au forfait`, JSON.stringify(lignes.map(l => l[1]).sort()) === JSON.stringify([...cles].sort()), lignes.map(l => l[1]).join(','));
  for (const [, cle, l] of lignes) for (const g of GAMMES) {
    const m = l.match(new RegExp(`data-gamme="${g}"( data-accueil)?>([^<]*)<`)) || [];
    check(`${page} : ${cle} ${g} = config.js`, m[2] === eurosEn(attendu(cle, g, !!m[1])), m[2]);
  }
  check(`${page} : charge prix-forfaits.js après prix.js`, html.indexOf('"/prix-forfaits.js"') > html.indexOf('"/prix.js"') && html.indexOf('"/prix.js"') > html.indexOf('"/config.js"'));
}
/* LES TRAJETS HORS FORFAIT (2 janvier 2027) : la ligne porte la distance
   mesurée ([data-km], une ou deux bornes) et le montant écrit est celui que
   le formulaire calcule pour elle — le VRAI prixTranches, sur config.js. */
const bacR = { window: bac.window }; bacR.self = bac.window; bacR.globalThis = bac.window;
vm.runInNewContext(fs.readFileSync('itineraire-partage.js', 'utf8'), bacR);
const prixTranches = (bac.window.ELA_ROUTE || {}).prixTranches;
const PAGES_KM = [], LIGNES_KM = h => [...h.matchAll(/<tr data-km="([\d. ]+)"(?: data-trajet="(\w+ \w+)")?>([\s\S]*?)<\/tr>/g)];
/* Le prix fixe d'un trajet (Beauvais, 2 janvier 2027) l'emporte sur la distance. */
const fixeDe = (tr, g) => { const [a, b] = (tr || "").split(" "), x = CONFIG.TRAJETS_FIXES.find(t => (t.de === a && t.vers === b) || (t.deuxSens && t.de === b && t.vers === a)); return x && x[g]; };
for (const page of [...fs.readdirSync('.').filter(f => f.endsWith('.html')), ...fs.readdirSync('en').filter(d => !/\./.test(d)).map(d => `en/${d}/index.html`)]) {
  const html = fs.readFileSync(page, 'utf8'), en = page.startsWith('en/');
  const lignes = LIGNES_KM(html); if (!lignes.length) continue;
  PAGES_KM.push(page);
  for (const [, kms, trajet, l] of lignes) for (const g of GAMMES) {
    const m = l.match(new RegExp(`data-gamme="${g}"( data-accueil)?>([^<]*)<`)) || [];
    const [a, b2] = [kms.split(' ')[0], kms.split(' ').pop()].map(k => (fixeDe(trajet, g) ?? prixTranches(CONFIG.GRILLE_PUBLIQUE[g], Number(k))) + (m[1] ? ACCUEIL : 0));
    const voulu = a === b2 ? (en ? eurosEn(a) : euros(a)) : en ? eurosEn(a) + '–' + eurosEn(b2) : a + ' à ' + euros(b2);
    check(`${page} : ${kms} km, ${g} = le calcul du formulaire`, (m[2] || '').replace(/&nbsp;/g, ' ').replace(/\s/g, ' ') === voulu.replace(/\s/g, ' '), `${m[2]} ; attendu ${voulu}`);
  }
  check(`${page} : charge prix-forfaits.js après prix.js`, html.indexOf('"/prix-forfaits.js"') > html.indexOf('"/prix.js"') && html.indexOf('"/prix.js"') > html.indexOf('"/itineraire-partage.js"'));
}
check('des pages portent un prix à la distance', PAGES_KM.length >= 8, PAGES_KM.join(', '));
/* LES PAGES D'ITINÉRAIRES DISNEYLAND (2 janvier 2027) : Paris et gare du Nord
   sont au forfait, les aéroports à la distance. Chaque page mène au moteur par
   des liens que lirePrefillAeroport sait lire, et chaque page française a son
   équivalente anglaise qui pointe vers elle. */
const ITINERAIRES = fs.readdirSync('.').filter(f => /^transfert-.+-disneyland\.html$/.test(f));
check('cinq pages d\'itinéraires Disneyland', ITINERAIRES.length === 5, ITINERAIRES.join(', '));
for (const page of ITINERAIRES) {
  const html = fs.readFileSync(page, 'utf8'), depart = page.slice(10, -16);
  const cheminEn = (html.match(/hreflang="en" href="https:\/\/elatransfer\.com\/(en\/[^"]+)"/) || [])[1] + 'index.html';
  const en = fs.existsSync(cheminEn) ? fs.readFileSync(cheminEn, 'utf8') : '';
  check(`${page} : sa page anglaise existe et la désigne`, en.includes(`hreflang="fr" href="https://elatransfer.com/${page.slice(0, -5)}"`), cheminEn);
  check(`${page} : aucun commentaire HTML`, !/<!--/.test(html));
  const forfait = ['paris', 'gare-du-nord'].includes(depart);
  for (const [nom, h, f] of [[page, html, euros], [cheminEn, en, eurosEn]]) {
    const lignes = [...h.matchAll(/<tr data-(forfaits="disney"|km="[\d. ]+" data-trajet="[\w ]+")>([\s\S]*?)<\/tr>/g)];
    check(`${nom} : deux sens, ${forfait ? 'au forfait' : 'à la distance'}`, lignes.length === 2 && lignes.every(l => l[1].startsWith('forfaits') === forfait));
    if (forfait) for (const [, , l] of lignes) for (const g of GAMMES) {
      const m = l.match(new RegExp(`data-gamme="${g}"( data-accueil)?>([^<]*)<`)) || [];
      check(`${nom} : ${g} = forfait de config.js`, (m[2] || '').replace(/&nbsp;/g, ' ').replace(/\s/g, ' ') === f(attendu('disney', g, !!m[1])).replace(/\s/g, ' '), m[2]);
    }
    const reserver = [...h.matchAll(/href="([^"]+)" data-mesure="reserver"/g)].map(m => new URLSearchParams(m[1].replace(/&amp;/g, '&').slice(2)));
    check(`${nom} : chaque bouton pré-remplit ce trajet`, reserver.length >= 2 && reserver.every(q =>
      forfait ? [q.get('de'), q.get('vers')].sort().join() === [depart, 'disneyland'].sort().join() : q.get('aeroport') === depart && q.get('vers') === 'disneyland' && ['depart', 'arrivee'].includes(q.get('sens'))), reserver.map(String).join(' | '));
  }
}
/* LE CATALOGUE DES PRIX ET LE GUIDE (2 janvier 2027) : chaque montant au
   forfait est celui de config.js, et les tranches sont toutes là. */
for (const page of ['tarifs-transferts-paris.html', 'en/paris-transfer-rates/index.html', 'guide-aeroport-paris-disneyland.html', 'en/paris-airport-guide/index.html']) {
  const html = fs.readFileSync(page, 'utf8'), f = page.startsWith('en/') ? eurosEn : euros;
  const lignes = [...html.matchAll(/<tr data-forfaits="([a-z]+)">([\s\S]*?)<\/tr>/g)];
  check(`${page} : les trois forfaits publics y sont`, FORFAITS.every(x => lignes.some(l => l[1] === x.cle)), lignes.map(l => l[1]).join(','));
  for (const [, cle, l] of lignes) for (const g of GAMMES) {
    const m = l.match(new RegExp(`data-gamme="${g}"( data-accueil)?>([^<]*)<`)) || [];
    check(`${page} : ${cle} ${g} = config.js`, (m[2] || '').replace(/&nbsp;/g, ' ').replace(/\s/g, ' ') === f(attendu(cle, g, !!m[1])).replace(/\s/g, ' '), m[2]);
  }
  if (/tarifs|rates/.test(page)) check(`${page} : toutes les tranches de la grille`,
    CONFIG.GRILLE_PUBLIQUE[GAMMES[0]].tranches.every(t => html.includes(`<tr data-km="${t.km}">`)));
}
/* LES PRIX ÉCO ÉCRITS DANS LES PAGES (2 janvier 2027) : chacun est marqué
   « data-eco="départ arrivée gamme" » et vaut celui de config.js. Un prix
   Éco sans sa marque serait un chiffre que personne ne relit. */
{
  const eco = (a, b, g) => { const x = CONFIG.TRAJETS_ECO.find(t => (t.de === a && t.vers === b) || (t.deuxSens && t.de === b && t.vers === a)); return x && x[g]; };
  let vus = 0;
  for (const page of [...fs.readdirSync('.').filter(f => f.endsWith('.html')), ...fs.readdirSync('en').map(d => `en/${d}/index.html`).filter(f => fs.existsSync(f))]) {
    const html = fs.readFileSync(page, 'utf8'), f = page.startsWith('en/') ? eurosEn : euros;
    const marques = [...html.matchAll(/data-eco="(\w+) (\w+) (berline|van)">([^<]*)</g)]; vus += marques.length;
    const faux = marques.filter(([, a, b, g, lu]) => lu.replace(/&nbsp;/g, ' ').replace(/\s/g, ' ') !== f(eco(a, b, g)).replace(/\s/g, ' '));
    if (marques.length) check(`${page} : chaque prix Éco est celui de config.js`, !faux.length, faux.map(x => x[0]).join(' '));
  }
  check('les pages annoncent bien des prix Éco', vus >= 50, String(vus));
}
/* L'ACCUEIL À 0 € N'EST JAMAIS UN SUPPLÉMENT (2 janvier 2027) : la page
   Disneyland disait encore « s'ajoute au forfait » après le 16 décembre,
   quand la page Gare et le formulaire le comptaient compris. */
if (ACCUEIL === 0) for (const page of fs.readdirSync('.').filter(f => /^(transfert|chauffeur|transport)-.*\.html$/.test(f)))
  check(`${page} : l'accueil n'est pas annoncé en supplément`, !/accueil[^.<]*s[’']ajoute/i.test(fs.readFileSync(page, 'utf8')));

/* LES PAGES SUR DEVIS (24 décembre 2026) n'écrivent aucun montant : le prix
   se communique (CGV art. 1), un chiffre ici serait inventé. */
for (const page of ['chauffeur-a-l-heure-paris.html', 'transport-groupes-evenements-paris.html'])
  check(`${page} : aucun montant écrit`, !/\d(?:&nbsp;|\s)*(?:€|euros?\b)/i.test(fs.readFileSync(page, 'utf8')));

// ─── 1 bis. Le monitoring compare le repli à la grille du serveur ──────
/* 15 décembre 2026 : le serveur portait CDG 80 € et Orly 70 € en berline,
   le repli (et donc les pages) 70 € et 55 €. La page CDG annonçait 80 €, le
   formulaire 90 €, et rien ne le voyait. « ecartsRepli » (repli-grille.mjs)
   est le juge du monitoring : la grille du serveur bâtie ici à la main
   depuis config.js doit donner zéro écart, et chaque valeur changée côté
   serveur doit être nommée — le forfait, la gamme et les deux montants. */
{
  const c = x => Math.round(x * 100);
  const g0 = Object.keys(CONFIG.GRILLE_PUBLIQUE || {})[0];
  const serveurDe = () => {
    const v = { tranches_km: CONFIG.GRILLE_PUBLIQUE[g0].tranches.map(t => t.km), forfaits: {}, accueil_centimes: c(ACCUEIL) };
    for (const g of GAMMES) v[g] = { tranches_centimes: CONFIG.GRILLE_PUBLIQUE[g].tranches.map(t => c(t.prix)), au_dela_km_centimes: c(CONFIG.GRILLE_PUBLIQUE[g].auDela) };
    for (const f of FORFAITS) { v.forfaits[f.cle] = {}; for (const g of GAMMES) v.forfaits[f.cle][g] = c(f.prix[g]); }
    return v;
  };
  check('repli = serveur : aucun écart', ecartsRepli(CONFIG, serveurDe()).length === 0, ecartsRepli(CONFIG, serveurDe()).join(' | '));
  const cdg = FORFAITS.find(f => f.cle === 'cdg');
  const v1 = serveurDe(); v1.forfaits.cdg.berline += 1000;
  const e1 = ecartsRepli(CONFIG, v1);
  check('forfait CDG berline changé sur le serveur : un écart, nommé, avec les deux montants',
    e1.length === 1 && e1[0].includes(cdg.nom) && e1[0].includes('berline')
      && e1[0].includes(String(cdg.prix.berline + 10)) && e1[0].includes(String(cdg.prix.berline)), e1.join(' | '));
  const v2 = serveurDe(); v2.accueil_centimes += 500; v2.van.tranches_centimes[0] += 100; delete v2.forfaits.orly;
  const e2 = ecartsRepli(CONFIG, v2);
  check('accueil, tranche et forfait absent : chacun nommé', e2.length === 2 + GAMMES.length
    && e2.some(x => x.startsWith('accueil')) && e2.some(x => x.startsWith('van, jusqu')) && e2.filter(x => x.includes('Orly')).length === GAMMES.length, e2.join(' | '));
  const v3 = serveurDe(); v3.trajets = { 'paris-beauvais': { berline: 17500, van: 23000, berline_eco: 13900, van_eco: 19000 } };
  const e3 = ecartsRepli(CONFIG, v3);
  check('un prix fixe changé dans l\'admin est nommé, et lui seul', e3.length === 1 && /paris-beauvais, berline/.test(e3[0]), e3.join(' | '));
  check('grille du serveur illisible : un écart, jamais un accord', ecartsRepli(CONFIG, null).length === 1);
  const verif = fs.readFileSync('.github/scripts/verifier-production.mjs', 'utf8');
  check('verifier-production.mjs appelle ecartsRepli sur le config.js SERVI et la grille du serveur',
    /ecartsRepli\(bac\.window\.ELA_CONFIG/.test(verif) && /fetch\(BASE \+ "config\.js/.test(verif) && /grille_publique\?select=valeur/.test(verif));
}

// ─── 2. Le script parle au même serveur, avec les mêmes clés ───────────
let script = ''; try { script = fs.readFileSync('prix-forfaits.js', 'utf8'); } catch {}
check('prix-forfaits.js existe', script.length > 0);
const moteur = fs.readFileSync('index.html', 'utf8');
const valeur = (src, nom) => (src.match(new RegExp(`var ${nom} = "([^"]+)"`)) || [])[1];
check('prix-forfaits.js : même adresse du serveur que le moteur', !!valeur(script, 'SUPABASE_URL') && valeur(script, 'SUPABASE_URL') === valeur(moteur, 'SUPABASE_URL'));
check('prix-forfaits.js : même clé publique que le moteur', !!valeur(script, 'SUPABASE_CLE') && valeur(script, 'SUPABASE_CLE') === valeur(moteur, 'SUPABASE_CLE'));
/* UNE SEULE PORTE DU PRIX (2 novembre 2026) : le script appelle grilleValide de
   prix.js avec les gammes et les forfaits de config.js ; il n'en recopie
   aucune règle. Les pages chargent les trois modules avant lui, dans l'ordre
   du moteur, tous en « defer » (l'ordre est alors garanti). */
const corpsScript = script.replace(/\/\*[\s\S]*?\*\//g, '');
check('prix-forfaits.js appelle ELA_PRIX.grilleValide avec GAMMES et FORFAITS_PUBLICS de config.js',
  /window\.ELA_PRIX\.grilleValide\(\s*valeur,\s*C\.GAMMES,\s*C\.FORFAITS_PUBLICS\s*\)/.test(corpsScript) && /C = window\.ELA_CONFIG/.test(corpsScript));
check('prix-forfaits.js ne recopie aucune règle de prix (ni grilleValide, ni centimes, ni tranches)',
  !/function\s+(grilleValide|centimes)\b|tranches_km|tranches_centimes|au_dela_km_centimes|accueil_centimes/.test(corpsScript));
for (const [page] of PAGES) {
  const html = fs.readFileSync(page, 'utf8');
  const ordre = ['/config.js', '/itineraire-partage.js', '/prix.js', '/prix-forfaits.js']
    .map(s => html.indexOf(`<script src="${s}" defer></script>`));
  check(`${page} : charge config.js, itineraire-partage.js et prix.js (defer) avant prix-forfaits.js`,
    ordre.every(i => i > 0) && ordre.every((v, i) => i === 0 || v > ordre[i - 1]), ordre.join(','));
}
check('prix-forfaits.js lit la vue du moteur (grille_publique)', /\/rest\/v1\/grille_publique\?select=valeur/.test(script) && /\/rest\/v1\/grille_publique\?select=valeur/.test(moteur));
const recette = fs.readFileSync('construire.sh', 'utf8').split('\n').filter(l => !/^\s*#/.test(l)).join('\n');
check('construire.sh copie prix-forfaits.js', /^cp [^\n]*\bprix-forfaits\.js\b[^\n]* site\/?$/m.test(recette));
check('construire.sh le passe au nettoyage des commentaires', /masquer-commentaires\.mjs[\s\S]*?site\/prix-forfaits\.js/.test(recette));

// ─── 3 à 6. Sur le site construit ──────────────────────────────────────
execSync('sh construire.sh', { stdio: 'ignore' });
check('le site construit publie prix-forfaits.js, sans commentaire', fs.existsSync('site/prix-forfaits.js') && !/\/\*/.test(fs.readFileSync('site/prix-forfaits.js', 'utf8')));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const serveur = createServer(async (req, res) => {
  try {
    const chemin = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(process.cwd(), 'site', chemin);
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); }
    catch { try { await stat(f + '.html'); f += '.html'; } catch { res.writeHead(404).end('non'); return; } }
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404).end('non'); }
});
await new Promise(r => serveur.listen(0, '127.0.0.1', r));
const SITE = 'http://127.0.0.1:' + serveur.address().port + '/';

// Une grille du serveur, au format de « grille_publique », différente du repli
// partout où la page affiche quelque chose : un montant resté au repli se voit.
const GRILLE = {
  tranches_km: [12, 22, 27, 32, 42],
  berline: { tranches_centimes: [3500, 5000, 6000, 7000, 9000], au_dela_km_centimes: 250 },
  van: { tranches_centimes: [5000, 8000, 9500, 11000, 13000], au_dela_km_centimes: 380 },
  forfaits: { orly: { berline: 6000, van: 8500 }, cdg: { berline: 7500, van: 11500 }, disney: { berline: 9500, van: 13500 } },
  accueil_centimes: 1200,
};
const CASSEE = JSON.parse(JSON.stringify(GRILLE)); delete CASSEE.forfaits.disney;
const SERVEUR = { cdg: { berline: [87, 75], van: [127, 115] }, orly: { berline: [72, 60], van: [97, 85] } };

const J = (o, s = 200) => ({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
const BAN = { features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [2.3522, 48.8566] },
  properties: { label: '10 Rue de Rivoli 75004 Paris', name: '10 Rue de Rivoli', housenumber: '10', street: 'Rue de Rivoli', postcode: '75004',
    city: 'Paris', citycode: '75104', context: '75, Paris, Île-de-France', type: 'housenumber', score: 0.95 } }] };

const b = await chromium.launch();
async function ouvrir(chemin, grille, { w = 390, h = 844 } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', serviceWorkers: 'block' });
  await ctx.route('**/*', r => {
    const u = r.request().url(); const hote = new URL(u).hostname;
    if (hote === '127.0.0.1') return r.continue();
    if (u.includes('/rest/v1/grille_publique')) return grille === 'muet' ? r.abort() : r.fulfill(J([{ valeur: grille }]));
    if (hote.includes('supabase.co')) return r.fulfill(J([]));
    if (hote.includes('api-adresse')) return r.fulfill(J(/rivoli/i.test(u) ? BAN : { features: [] }));
    if (hote.includes('photon')) return r.fulfill(J({ features: [] }));
    if (hote.includes('heigit')) return r.fulfill(J({}, 500));
    if (hote.includes('osrm')) return r.fulfill(J({ code: 'Ok', routes: [{ distance: 31500, duration: 2700, geometry: { type: 'LineString', coordinates: [[2.55, 49.0], [2.35, 48.86]] } }] }));
    return r.abort();
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(chemin + ' : ' + String(e).slice(0, 160)));
  await p.goto(SITE + chemin, { waitUntil: 'load' });
  await p.waitForTimeout(900);
  return p;
}
const lire = p => p.evaluate(() => [...document.querySelectorAll('.forfait td[data-gamme]')]
  .map(td => ({ g: td.getAttribute('data-gamme'), accueil: td.hasAttribute('data-accueil'), texte: td.textContent })));
const montant = (cases, g, accueil) => (cases.find(c => c.g === g && c.accueil === accueil) || {}).texte;

// Le formulaire, nourri par la même réponse : CDG → Paris, et Paris → Orly.
async function prixFormulaire(grille, sens) {
  const p = await ouvrir('', grille);
  if (sens === 'cdg-paris') {
    await p.click('#depart'); await p.fill('#depart', 'CDG'); await p.waitForTimeout(500);
    await p.locator('#departList [role=option]', { hasText: '2E' }).first().click({ timeout: 4000 });
    await p.click('#arrivee'); await p.fill('#arrivee', '10 rue de Rivoli'); await p.waitForTimeout(900);
    await p.locator('#arriveeList [role=option]').first().click({ timeout: 4000 });
  } else {
    await p.click('#depart'); await p.fill('#depart', '10 rue de Rivoli'); await p.waitForTimeout(900);
    await p.locator('#departList [role=option]').first().click({ timeout: 4000 });
    await p.click('#arrivee'); await p.fill('#arrivee', 'Orly'); await p.waitForTimeout(500);
    await p.locator('#arriveeList [role=option]', { hasText: 'Orly 4' }).first().click({ timeout: 4000 });
  }
  await p.fill('#date', new Date(Date.now() + 2 * 864e5).toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).slice(0, 10));
  await p.fill('#heure', '10:00');
  await p.click('#btnVoirPrix'); await p.waitForTimeout(1800);
  // Le montant se lit dans SON élément (.veh-prix) : le texte de la carte porte
  // aussi l'heure d'arrivée, qu'une lecture du texte entier collait au prix.
  const cartes = await p.evaluate(() => [...document.querySelectorAll('#listeVehicules .veh-carte')]
    .map(e => ({ cle: e.getAttribute('data-cle'), prix: (e.querySelector('.veh-prix') || {}).textContent || '' })));
  await p.context().close();
  const de = cle => { const c = cartes.find(x => x.cle === cle); return c ? Number(c.prix.replace(/[^\d,]/g, '').replace(',', '.')) : NaN; };
  return { berline: de('berline'), van: de('van'), cartes };
}

// 3. Serveur muet : le repli.
for (const [page, cle] of PAGES) {
  const p = await ouvrir(page, 'muet');
  const cases = await lire(p);
  check(`${page}, serveur muet : la page garde le repli de config.js`,
    GAMMES.every(g => [true, false].every(a => montant(cases, g, a) === euros(attendu(cle, g, a)))), JSON.stringify(cases.map(c => c.texte)));
  await p.context().close();
}

// 4. Grille valide : la page prend le serveur, et le formulaire dit pareil.
for (const [page, cle] of PAGES) {
  const p = await ouvrir(page, GRILLE);
  const cases = await lire(p);
  check(`${page}, serveur qui répond : les montants du serveur (forfait + accueil au départ)`,
    GAMMES.every(g => montant(cases, g, true) === euros(SERVEUR[cle][g][0]) && montant(cases, g, false) === euros(SERVEUR[cle][g][1])),
    JSON.stringify(cases.map(c => c.texte)));
  await p.context().close();
}
const f1 = await prixFormulaire(GRILLE, 'cdg-paris');
check('même grille : le formulaire CDG → Paris donne le montant de la page (berline, van)',
  f1.berline === SERVEUR.cdg.berline[0] && f1.van === SERVEUR.cdg.van[0], JSON.stringify(f1.cartes));
const f2 = await prixFormulaire(GRILLE, 'paris-orly');
check('même grille : le formulaire Paris → Orly donne le montant de la page (berline, van)',
  f2.berline === SERVEUR.orly.berline[1] && f2.van === SERVEUR.orly.van[1], JSON.stringify(f2.cartes));

// 4 ter. Les lignes à la distance : le serveur remplace, le muet laisse.
for (const page of PAGES_KM) for (const grille of ['muet', GRILLE]) {
  const p = await ouvrir(page.replace('index.html', ''), grille);
  const lus = await p.evaluate(() => [...document.querySelectorAll('[data-km] [data-gamme]')].map(td => ({
    g: td.dataset.gamme, acc: td.hasAttribute('data-accueil'), tr: td.closest('[data-km]').dataset.trajet, km: td.closest('[data-km]').dataset.km.split(' ').map(Number), t: td.textContent.replace(/\s/g, ' ') })));
  const nombres = t => (t.match(/\d+/g) || []).map(Number);
  check(`${page}, ${grille === 'muet' ? 'serveur muet : le repli' : 'serveur qui répond : sa grille et son accueil'}`, lus.length > 0 && lus.every(x => {
    const gr = grille === 'muet' ? CONFIG.GRILLE_PUBLIQUE[x.g] : { tranches: GRILLE.tranches_km.map((km, i) => ({ km, prix: GRILLE[x.g].tranches_centimes[i] / 100 })), auDela: GRILLE[x.g].au_dela_km_centimes / 100 };
    const v = [...new Set([x.km[0], x.km[x.km.length - 1]].map(k => (fixeDe(x.tr, x.g) ?? prixTranches(gr, k)) + (x.acc ? (grille === 'muet' ? ACCUEIL : GRILLE.accueil_centimes / 100) : 0)))];
    return JSON.stringify(nombres(x.t)) === JSON.stringify(v);
  }), lus.map(x => x.t).join(' | '));
  await p.context().close();
}

// 4 bis. La page Disneyland : repli sans serveur, montants du serveur sinon.
{
  let p = await ouvrir(PAGE_DISNEY, 'muet');
  let cases = await lire(p);
  check(`${PAGE_DISNEY}, serveur muet : la page garde le repli de config.js`,
    GAMMES.every(g => montant(cases, g, false) === euros(attendu('disney', g, false))), JSON.stringify(cases.map(c => c.texte)));
  await p.context().close();
  p = await ouvrir(PAGE_DISNEY, GRILLE);
  cases = await lire(p);
  check(`${PAGE_DISNEY}, serveur qui répond : les montants du serveur, sans accueil`,
    GAMMES.every(g => montant(cases, g, false) === euros(GRILLE.forfaits.disney[g] / 100)), JSON.stringify(cases.map(c => c.texte)));
  await p.context().close();
  for (const w of [320, 390]) {
    p = await ouvrir(PAGE_DISNEY, 'muet', { w, h: 844 });
    const d = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`${PAGE_DISNEY} à ${w} px : rien ne déborde`, d <= 0, String(d));
    await p.context().close();
  }
}

// 4 ter. Une page anglaise : repli, puis serveur, au format anglais.
{
  const lireEn = p => p.evaluate(() => [...document.querySelectorAll('.tarifs td[data-gamme]')].map(td => td.textContent));
  const page = 'en/cdg-airport-transfer-paris/';
  let p = await ouvrir(page, 'muet');
  check(`${page}, serveur muet : le repli`, JSON.stringify(await lireEn(p)) === JSON.stringify([true, false].flatMap(a => GAMMES.map(g => eurosEn(attendu('cdg', g, a))))));
  await p.context().close();
  p = await ouvrir(page, GRILLE);
  const lu = await lireEn(p);
  check(`${page}, serveur qui répond : ses montants`, JSON.stringify(lu) === JSON.stringify([0, 1].flatMap(i => GAMMES.map(g => '€' + SERVEUR.cdg[g][i]))), lu.join(' | '));
  await p.context().close();
}

// 5. Grille qui cloche : refusée des deux côtés.
{
  const p = await ouvrir('transfert-cdg-paris.html', CASSEE);
  const cases = await lire(p);
  check('grille sans forfait Disneyland : la page la refuse et garde le repli',
    GAMMES.every(g => [true, false].every(a => montant(cases, g, a) === euros(attendu('cdg', g, a)))), JSON.stringify(cases.map(c => c.texte)));
  await p.context().close();
  const f3 = await prixFormulaire(CASSEE, 'cdg-paris');
  check('la même grille : le formulaire la refuse aussi (même montant que la page)',
    f3.berline === attendu('cdg', 'berline', true) && f3.van === attendu('cdg', 'van', true), JSON.stringify(f3.cartes));
}

// 6. Sur téléphone, le prix au départ de l'aéroport se voit au premier écran.
for (const [page] of PAGES) for (const w of [320, 390]) {
  const p = await ouvrir(page, 'muet', { w, h: 844 });
  const m = await p.evaluate(() => {
    const td = document.querySelector('.forfait td[data-accueil]');
    if (!td) return { vu: false, bas: null, debord: document.documentElement.scrollWidth - innerWidth };
    const r = td.getBoundingClientRect();
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { vu: !!el && (el === td || td.contains(el)), bas: Math.round(r.bottom), debord: document.documentElement.scrollWidth - innerWidth };
  });
  check(`${page} à ${w}×844 : le prix au départ de l'aéroport est sous le doigt dès le premier écran`, m.vu && m.bas <= 844, JSON.stringify(m));
  check(`${page} à ${w} px : rien ne déborde`, m.debord <= 0, String(m.debord));
  await p.context().close();
}

await b.close();
await new Promise(r => serveur.close(r));
console.log('\n=== RÉUSSIS (' + ok.length + ') ==='); ok.forEach(t => console.log('  ✔ ' + t));
if (ko.length) { console.log('\n=== ÉCHECS (' + ko.length + ') ==='); ko.forEach(t => console.log('  ✘ ' + t)); }
if (errs.length) { console.log('\n=== ERREURS JS ==='); [...new Set(errs)].forEach(e => console.log('  ! ' + e)); }
process.exit(ko.length || errs.length ? 1 : 0);
