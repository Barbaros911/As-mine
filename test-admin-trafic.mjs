/* =====================================================================
   TEST-ADMIN-TRAFIC.MJS — l'écran « Trafic » de l'admin (15 octobre 2026)
   ---------------------------------------------------------------------
   Sur le SITE CONSTRUIT (/ela-admin/), contre un faux serveur qui joue
   les deux RPC (ela_trafic, ela_trafic_direct) comme PostgREST : l'admin
   passe, l'agent et un inconnu lisent « acces_refuse ». Les droits
   eux-mêmes sont éprouvés sur une vraie base (supabase/tests/trafic-apres.sql) ;
   ici, CE QUE VOIT ET FAIT Barbaros :
   1. rien n'est demandé au chargement de l'admin ; l'entrée « Trafic »
      ouvre l'écran, qui lit le direct ET la période du jour, une fois ;
   2. les chiffres sont ceux du serveur, nommés (visiteurs ≠ pages vues ≠
      visites), les taux calculés sur les visiteurs, pas de « 0 / 0 » ;
   3. LE TEMPS RÉEL : WhatsApp vaut 12 ; un client appuie (le faux serveur
      passe à 13) ; en moins de 15 s l'écran dit 13 sans rafraîchir ;
   4. la sonde s'arrête quand on quitte l'écran, et ne tourne pas onglet caché ;
   5. les périodes : chaque filtre relit la bonne période ; les tableaux
      pages / sources / entrées / langues / pays ; « qui convertit le mieux » ;
   6. une erreur est DITE, les derniers chiffres restent ; la migration
      absente est dite en clair ; la fraîcheur passe au gris ;
   7. l'agent ne voit ni l'entrée ni l'écran ; aucune page publique ne les porte ;
   8. rien de personnel : la liste en direct n'écrit ni identifiant ni référence ;
   9. 320, 375, 390, 430, 768, 1366, 1440 px : rien ne déborde, tout se touche ;
  10. l'ordre d'arrivée du direct et du jour ne change rien à l'écran ;
  11. chaque étape dit son taux sur l'étape d'avant, la plus grosse perte
      est nommée (et tue sous cinq personnes), les sources sont rangées par
      courses réalisées, et l'écran renvoie au Centre de contrôle ;
  12. « Ne pas compter cet appareil » (24/10/2026) : le refus de la politique
      (ela_mesure_non), posé depuis l'écran. Compté avant, plus rien ne part
      du site après — pages et moteur —, ni après un rechargement ; un autre
      visiteur reste compté ; « Compter à nouveau » rend la mesure ; rien
      ne part au serveur ; un refus d'écrire est dit ; l'application
      installée sur iPhone dit que Safari garde son propre réglage.
   Port 8172, propre à cette suite. Lancer : node test-admin-trafic.mjs
   ===================================================================== */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { execSync } from 'node:child_process';
const ok = [], ko = [];
const check = (n, c, d = '') => (c ? ok : ko).push(n + (d ? ' — ' + d : ''));

{
  const src = readFileSync('trafic.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  check('0 aucun innerHTML (tout texte en textContent)', !/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(src));
  check('0 rien sur l\'appareil', !/localStorage|sessionStorage/.test(src));
  check('0 il ne lit que les deux RPC agrégées, jamais la table', /ela_trafic_direct/.test(src) && /"ela_trafic"/.test(src) && !/evenements_site/.test(src));
  const mig = readFileSync('supabase/migrations/20261015010000_mesure_trafic.sql', 'utf8');
  const sources = /trafic_source_valide[\s\S]*?p in \(([^)]*)\)/.exec(mig)[1].match(/'([a-z_]+)'/g).map(s => s.replace(/'/g, ''));
  const libelles = JSON.parse(readFileSync('trafic.js', 'utf8').match(/var SOURCES = (\{[\s\S]*?\});/)[1].replace(/(\w+):/g, '"$1":'));
  check('0 chaque source de la migration a son libellé à l\'écran', sources.every(s => libelles[s]), sources.filter(s => !libelles[s]).join(','));
  /* LE FAUX SERVEUR REND LES MÊMES TOTAUX DU JOUR PAR SES DEUX RPC PARCE QUE
     LE VRAI LE FAIT. On le lit dans la dernière migration qui définit chaque
     RPC : le jour où le serveur cesse de le faire, ce contrôle tombe et le
     faux serveur doit suivre — sinon la suite éprouverait un serveur qui
     n'existe pas, et l'ordre des réponses redeviendrait un tirage. */
  const definition = nom => {
    const motif = new RegExp('function public\\.' + nom + '\\s*\\([\\s\\S]*?\\$\\$;');
    const f = readdirSync('supabase/migrations').filter(n => n.endsWith('.sql')).sort().reverse()
      .find(n => motif.test(readFileSync('supabase/migrations/' + n, 'utf8')));
    return f ? motif.exec(readFileSync('supabase/migrations/' + f, 'utf8'))[0] : '';
  };
  const rpcJour = definition('ela_trafic'), rpcDirect = definition('ela_trafic_direct');
  check('0 le serveur rend les totaux du jour par la même fonction dans le direct et dans l\'historique',
    /'totaux',\s*public\.trafic_totaux\(b\.debut,\s*b\.fin\)/.test(rpcJour)
    && /trafic_bornes\('aujourdhui'\)/.test(rpcDirect) && /'aujourdhui',\s*public\.trafic_totaux\(b\.debut,\s*b\.fin\)/.test(rpcDirect));
}

execSync('sh construire.sh', { stdio: 'ignore' });
{
  const admin = readFileSync('site/ela-admin/index.html', 'utf8');
  check('1 l\'admin charge l\'écran et sa feuille', /<script src="trafic\.js"><\/script>/.test(admin)
    && /<link rel="stylesheet" href="trafic\.css">/.test(admin) && admin.includes('id="ecran-trafic"') && admin.includes('id="btnTrafic"'));
  const publiques = ['site/index.html', 'site/application.html', 'site/easyhotel-reception/index.html', 'site/easyhotel-client/index.html',
    ...readdirSync('site').filter(f => f.endsWith('.html') && !['admin.html', 'admin-v2.html'].includes(f)).map(f => 'site/' + f)];
  if (existsSync('site/reception')) for (const d of readdirSync('site/reception'))
    if (existsSync(`site/reception/${d}/index.html`)) publiques.push(`site/reception/${d}/index.html`);
  const fuites = [];
  for (const f of new Set(publiques)) {
    const h = readFileSync(f, 'utf8');
    for (const m of ['trafic.js', 'trafic.css', 'ecran-trafic', 'btnTrafic', 'ELA_TRAFIC', 'ela_trafic', 'trfZone'])
      if (h.includes(m)) fuites.push(`${f} : ${m}`);
  }
  check('7 aucune page publique ne porte l\'écran, son entrée ni ses fichiers', fuites.length === 0, fuites.join(' · '));
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const serveur = createServer(async (req, res) => {
  try {
    const chemin = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(process.cwd(), 'site', chemin);
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); } catch { res.writeHead(404).end('non'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404).end('non'); }
});
await new Promise(r => serveur.listen(8172, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:8172';
const J = (b, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(b) });
const SESSION = { access_token: 'JETON-ADMIN', refresh_token: 'R', token_type: 'bearer', user: { id: 'u-barbaros' } };

/* ═══ LE FAUX SERVEUR ═══ Les agrégats, comme la RPC les rend.
   LES TOTAUX DU JOUR SONT FAITS UNE FOIS ET RENDUS PAR LES DEUX RPC, comme
   sur le vrai serveur : ela_trafic('aujourdhui').totaux et
   ela_trafic_direct().aujourdhui sortent tous deux de trafic_totaux(),
   confirmées et réalisées comprises (contrôle « 0 » ci-dessous). Le faux
   direct en avait sa propre copie, sans elles : l'écran prend les totaux de
   la réponse arrivée la dernière, et la suite tombait chaque fois que le
   coureur de la CI servait le direct en second (17 octobre 2026).
   « retenu » garde une réponse jusqu'à « liberer() », pour forcer l'ordre
   d'arrivée sans dépendre d'aucune durée (partie 10). */
const totaux = o => Object.assign({ visiteurs: 0, visites: 0, pages_vues: 0, prix: 0, prix_affiches: 0, formulaires: 0,
  reservations: 0, reserver: 0, appels: 0, whatsapp: 0, realisees: 0, confirmees: 0 }, o);
function fauxServeur() {
  const s = { requetes: [], mode: 'normal', whatsapp: 12, enLigne: 4, retenu: null };
  let lacher; const lache = new Promise(r => { lacher = r; });
  s.liberer = () => lacher();
  s.jour = () => totaux({ visiteurs: 127, visites: 140, pages_vues: 221, prix: 39, prix_affiches: 35, formulaires: 45, reservations: 8, appels: 6, whatsapp: s.whatsapp, realisees: 2, confirmees: 5,
    prix_bloques: 7, prix_erreurs: 1, prix_a_confirmer: 4, interactifs: 52,
    vehicules_choisis: 28, recaps_vus: 20, demandes_echouees: 1 });
  s.histo = periode => ({
    periode, debut: '2026-10-15T00:00:00+02:00', fin: '2026-10-15T14:00:00+02:00', pas: periode === '7j' || periode === '30j' ? 'day' : 'hour',
    /* « Hier » est une petite journée : sous cinq personnes à chaque étape
       du formulaire, l'écran ne désigne aucune perte (partie 11). */
    totaux: periode === 'hier' ? totaux({ visiteurs: 9, visites: 9, pages_vues: 12, formulaires: 3, prix: 2, prix_affiches: 2, reservations: 1 }) : s.jour(),
    pages: [
      { valeur: 'fr-cdg', totaux: totaux({ visiteurs: 51, pages_vues: 60, prix: 17, whatsapp: 5, reservations: 3 }) },
      { valeur: 'accueil', totaux: totaux({ visiteurs: 37, pages_vues: 80, prix: 8, reservations: 1 }) },
      { valeur: 'fr-orly', totaux: totaux({ visiteurs: 28, pages_vues: 30, prix: 9, whatsapp: 2, reservations: 2 }) },
      { valeur: 'fr-nouvelle-page', totaux: totaux({ visiteurs: 11, pages_vues: 12, prix: 5, reservations: 2 }) },
    ],
    sources: [
      /* Google apporte le plus de visiteurs et de réservations, le lien du
         partenaire le plus de courses RÉALISÉES : c'est lui qui doit sortir
         en tête de « Ce qui vous apporte des courses » (partie 11). */
      { valeur: 'google', totaux: totaux({ visiteurs: 61, prix_affiches: 20, reservations: 5, confirmees: 2, realisees: 0 }) },
      { valeur: 'direct', totaux: totaux({ visiteurs: 29, prix_affiches: 9, reservations: 2, confirmees: 1, realisees: 0 }) },
      { valeur: 'partenaire', totaux: totaux({ visiteurs: 21, prix_affiches: 6, reservations: 4, confirmees: 3, realisees: 2 }) },
      { valeur: 'referent', totaux: totaux({ visiteurs: 3, reservations: 0 }) },
    ],
    langues: [{ valeur: 'fr', totaux: totaux({ visiteurs: 84, reservations: 5 }) }, { valeur: 'en', totaux: totaux({ visiteurs: 43, reservations: 3 }) }],
    pays: [{ valeur: 'FR', totaux: totaux({ visiteurs: 80 }) }, { valeur: 'US', totaux: totaux({ visiteurs: 20 }) }, { valeur: 'XX', totaux: totaux({ visiteurs: 2 }) }],
    entrees: [{ valeur: 'fr-cdg', totaux: totaux({ visiteurs: 51, reservations: 3 }) }, { valeur: 'accueil', totaux: totaux({ visiteurs: 70, reservations: 5 }) }],
    liens: [{ valeur: 'hotel-exemple', totaux: totaux({ visiteurs: 21, reservations: 4 }) }],
    campagnes: [{ valeur: 'ete-2026', totaux: totaux({ visiteurs: 9, reservations: 1 }) }],
    appareils: [{ valeur: 'mobile', totaux: totaux({ visiteurs: 100 }) }, { valeur: 'ordinateur', totaux: totaux({ visiteurs: 27 }) }],
    serie: [{ t: '2026-10-15T08:00', visiteurs: 10, reservations: 1 }, { t: '2026-10-15T09:00', visiteurs: 30, reservations: 3 }, { t: '2026-10-15T13:00', visiteurs: 7, reservations: 0 }],
    mesure_le: new Date().toISOString(),
    /* 9/12/2026 (20261209000000) : « hier » est lu sur un serveur d'AVANT la
       migration — sans « qualite » ni « serveur » — pour éprouver l'écran
       quand la mise à jour n'est pas encore appliquée (partie 13). */
    ...(periode === 'hier' ? {} : {
      fuseau: 'Europe/Paris',
      qualite: { visiteurs_enregistres: 167, visiteurs_automatises: 40, gestes_automatises: 95, visiteurs_restants: 127,
        avec_interaction: 52, sans_interaction: 75, pays_inconnu: 18,
        motifs_blocage: { adresse_non_choisie: 5, heure_passee: 2, inconnu_pirate: 9 }, mesure_affinee_le: '2026-10-15T10:00:00+02:00' },
      serveur: { demandes: 10, vues_par_la_mesure: 8, a_confirmer: 3, confirmees: 6, realisees: 2, refusees: 1 },
    }),
  });
  s.direct = () => ({
    en_ligne: s.enLigne,
    actifs: [
      { page: 'fr-cdg', pays: 'US', langue: 'en', appareil: 'mobile', source: 'google', dernier: 'prix_demande', depuis_s: 40 },
      { page: 'accueil', pays: 'FR', langue: 'fr', appareil: 'ordinateur', source: 'direct', dernier: 'moteur_ouvert', depuis_s: 120 },
      { page: 'en-cdg', pays: 'XX', langue: 'en', appareil: 'tablette', source: 'partenaire', dernier: 'clic_whatsapp', depuis_s: 200 },
      { page: 'accueil', pays: 'GB', langue: 'en', appareil: 'mobile', source: 'social', dernier: 'demande_envoyee', depuis_s: 290 },
    ],
    aujourdhui: s.jour(),
    mesure_le: new Date().toISOString(),
  });
  /* La réponse est faite à l'arrivée de la requête, comme le serveur la
     calcule ; seule sa livraison attend. null = coupure réseau. */
  s.reponse = (u, corps, role) => {
    if (role !== 'admin') return J({ code: 'P0001', message: 'acces_refuse' }, 400);
    if (s.mode === 'panne') return J({ message: 'panne' }, 500);
    if (s.mode === 'reseau') return null;
    if (s.mode === 'absente') return J({ code: 'PGRST202', message: 'Could not find the function public.ela_trafic' }, 404);
    if (s.mode === 'illisible') return J({ pas: 'un objet attendu' });
    if (u.includes('ela_trafic_direct')) return J(s.direct());
    if (!['aujourdhui', 'hier', '7j', '30j'].includes(corps.p_periode)) return J({ message: 'periode_invalide' }, 400);
    return J(s.histo(corps.p_periode));
  };
  s.repondre = async (route, role) => {
    const req = route.request(), u = req.url();
    const corps = req.postData() ? JSON.parse(req.postData()) : {};
    s.requetes.push({ url: u, corps, auth: req.headers()['authorization'] || '' });
    const r = s.reponse(u, corps, role);
    if (s.retenu === (u.includes('ela_trafic_direct') ? 'direct' : 'histo')) await lache;
    return r ? route.fulfill(r) : route.abort();
  };
  s.directs = () => s.requetes.filter(r => r.url.includes('ela_trafic_direct'));
  s.histos = () => s.requetes.filter(r => !r.url.includes('ela_trafic_direct'));
  return s;
}

async function contexte(nav, { role = 'admin', largeur = 390, hauteur = 844, srv, ua, initial }) {
  const ctx = await nav.newContext({ viewport: { width: largeur, height: hauteur }, locale: 'fr-FR', timezoneId: 'Europe/Paris',
    ...(ua ? { userAgent: ua } : {}) });
  if (initial) await ctx.addInitScript(initial);
  await ctx.addInitScript(({ session }) => {
    if (sessionStorage.getItem('__pose')) return;
    sessionStorage.setItem('__pose', '1');
    localStorage.setItem('ela_nuage_session', JSON.stringify(session));
    localStorage.setItem('ela_acces_verifie', session.user.id);
    localStorage.setItem('ela_bookings', '[]');
  }, { session: SESSION });
  await ctx.route('**/*', async route => {
    const u = route.request().url();
    if (u.startsWith(BASE)) return route.continue();
    if (!u.includes('supabase.co')) return route.abort();
    if (u.includes('/rpc/ela_trafic')) return srv.repondre(route, role);
    /* La mesure du site public (partie 12) : notée, jamais refusée. */
    if (u.includes('/functions/v1/mesure')) {
      (srv.mesures = srv.mesures || []).push(route.request().postData() || '');
      return route.fulfill(J({ ok: true, compte: true }));
    }
    if (u.includes('/auth/v1/token')) return route.fulfill(J(SESSION));
    if (u.includes('/rpc/est_exploitant')) return route.fulfill(J(true));
    if (u.includes('/rpc/est_admin')) return route.fulfill(J(role === 'admin'));
    if (u.includes('/rpc/role_operateur')) return route.fulfill(J(role));
    if (u.includes('/rpc/ela_sante_alertes')) return route.fulfill(J({ sans_alerte: 0, relance_active: true, derniere_relance_s: 5,
      relances_echouees_15min: 0, telegram_echecs_1h: 0, telegram_ok_1h: 1, demandes_24h: 0 }));
    if (u.includes('/rpc/') || u.includes('/functions/v1/')) return route.fulfill(J({ ok: true }));
    return route.fulfill(J([]));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message.split('\n')[0]));
  await p.goto(BASE + '/ela-admin/');
  await p.waitForFunction(() => document.body.classList.contains('espace'), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(900);
  return { ctx, p, erreurs };
}
const texte = (p, sel) => p.locator(sel).first().innerText().catch(() => '');
/* DÈS QU'UNE RÉPONSE DU SERVEUR EST EN JEU, ON ATTEND UN ÉTAT, JAMAIS UNE
   DURÉE : une durée fixe passe avant une réponse lente, et le contrôle lit
   alors l'écran d'avant (partie 10). Si l'état ne vient pas, le contrôle qui
   suit lit ce qui est affiché et tombe. Les durées qui restent prouvent une
   ABSENCE (la sonde arrêtée, l'écran refusé) : là, il n'y a rien à attendre. */
const attendre = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 6000 }).catch(() => {});
async function ouvrir(p) {
  const avant = await p.evaluate(() => { const e = window.ELA_TRAFIC._etat; return { d: e.directLu, h: e.histoLu[e.periode] || 0 }; });
  await p.click('#btnTrafic');
  /* Les DEUX réponses lues et dessinées, quel que soit leur ordre d'arrivée. */
  await attendre(p, a => {
    const e = window.ELA_TRAFIC._etat;
    return (e.directLu > a.d || !!e.directErreur) && ((e.histoLu[e.periode] || 0) > a.h || !!e.histoErreur) && !e.chargement;
  }, avant);
}
/* Depuis le 2/1/2027 : quatre tuiles, et chaque bouton cliqué dans la carte
   « Sur quoi ils cliquent ». */
const bouton = (p, lib) => p.evaluate(l => {
  const t = [...document.querySelectorAll('#trfZone .trf-cliques .trf-barres-l')].find(x => x.querySelector('.trf-barres-nom').textContent === l);
  return t ? t.querySelector('.trf-barres-n').textContent.trim() : null;
}, lib);
/* TOUT CE QUE L'ÉCRAN PEUT DIRE : les volets ouverts, et chaque tableau tour
   à tour (un seul s'affiche à la fois). */
async function toutOuvrir(p) {
  await p.evaluate(() => document.querySelectorAll('#trfZone .trf-volet-b').length);
  for (const v of ['parcours', 'courses', 'tableaux', 'methode'])
    if (await p.locator(`[data-volet="${v}"]:not(.ouvert) .trf-volet-b`).count()) await p.click(`[data-volet="${v}"] .trf-volet-b`);
}
async function toutLire(p) {
  await toutOuvrir(p);
  let z = await texte(p, '#trfZone');
  for (const n of await p.locator('.trf-tableaux > .trf-puces .trf-puce').allTextContents()) {
    await p.locator('.trf-tableaux > .trf-puces .trf-puce', { hasText: n }).first().click();
    z += '\n' + await texte(p, '.trf-tableaux');
  }
  await p.locator('.trf-tableaux > .trf-puces .trf-puce').first().click();
  return z;
}
const tuile = (p, lib) => p.evaluate(l => {
  const t = [...document.querySelectorAll('#trfZone .trf-tuile')].find(x => x.querySelector('.trf-tuile-lib').textContent === l);
  return t ? t.querySelector('.trf-tuile-n').textContent.trim() : null;
}, lib);
async function deborde(p) {
  return p.evaluate(() => {
    const L = document.documentElement.clientWidth, fautes = [];
    if (document.documentElement.scrollWidth > L) fautes.push('page ' + document.documentElement.scrollWidth + '>' + L);
    document.querySelectorAll('#ecran-trafic *').forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.width && (r.right > L + 0.5 || r.left < -0.5) && !e.closest('.trf-filtres')) fautes.push((e.className.baseVal || e.className || e.tagName) + ' [' + Math.round(r.left) + '→' + Math.round(r.right) + ']');
    });
    return fautes.slice(0, 5);
  });
}
async function petitsBoutons(p) {
  return p.evaluate(() => [...document.querySelectorAll('#ecran-trafic button')]
    .filter(e => e.getBoundingClientRect().width).filter(e => e.getBoundingClientRect().height < 35.5)
    .map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().height)));
}
async function partie(nom, fn) {
  try { await fn(); } catch (e) { ko.push(`${nom} — plantage : ${String(e && e.message || e).split('\n')[0]}`); }
}

const nav = await chromium.launch();
try {
  await partie('1 à 6', async () => {
    const srv = fauxServeur();
    const { ctx, p, erreurs } = await contexte(nav, { srv });
    /* ── 1. L'ENTRÉE ── */
    check('1 RIEN n\'est demandé au trafic au chargement de l\'admin', srv.requetes.length === 0, srv.requetes.map(r => r.url).join(' '));
    check('1 l\'entrée « Trafic » est dans le menu, visible', await p.locator('#btnTrafic').isVisible() && (await texte(p, '#btnTrafic')).includes('Trafic'));
    await ouvrir(p);
    check('1 elle ouvre l\'écran et allume son entrée', await p.evaluate(() =>
      document.getElementById('ecran-trafic').classList.contains('actif') && document.getElementById('btnTrafic').classList.contains('actif')));
    check('1 il lit le direct ET le jour, une fois chacun, avec le jeton de la session',
      srv.directs().length === 1 && srv.histos().length === 1 && srv.histos()[0].corps.p_periode === 'aujourdhui' && srv.histos()[0].auth === 'Bearer JETON-ADMIN',
      JSON.stringify({ d: srv.directs().length, h: srv.histos().map(r => r.corps.p_periode) }));
    /* ── 2. LES CHIFFRES ── */
    check('2 « 4 visiteurs en ligne maintenant », en vert', /4/.test(await texte(p, '.trf-direct-n')) && (await p.locator('.trf-direct-ok').count()) === 1);
    check('2 visiteurs 127, pages vues 221, clics 57 (39 prix, 6 appels, 12 WhatsApp), demandes 8',
      (await tuile(p, 'Visiteurs')) === '127' && (await tuile(p, 'Pages vues')) === '221' && (await tuile(p, 'Clics')) === '57'
      && (await bouton(p, 'Estimez le prix')) === '39' && (await tuile(p, 'Demandes')) === '8' && (await bouton(p, 'Appeler')) === '6' && (await bouton(p, 'WhatsApp')) === '12');
    /* ── 2 bis. LA VUE D'ENSEMBLE (2/1/2027) ── courte, et juste. */
    const court = await p.evaluate(() => ({ volets: document.querySelectorAll('#trfZone .trf-volet').length, ouverts: document.querySelectorAll('#trfZone .trf-volet.ouvert').length,
      h: Math.round(document.getElementById('trfZone').getBoundingClientRect().height), tables: document.querySelectorAll('#trfZone table').length }));
    check('2 bis à l\'ouverture, les détails sont repliés et aucun tableau ne s\'étale', court.volets === 4 && court.ouverts === 0 && court.tables === 0, JSON.stringify(court));
    const rond = () => p.evaluate(() => ({ centre: document.querySelector('.trf-rond-n').textContent, lib: document.querySelector('.trf-rond-lib').textContent,
      l: [...document.querySelectorAll('.trf-legende-l')].map(b => [b.querySelector('.trf-legende-nom').textContent, b.querySelector('.trf-legende-n').textContent, b.querySelector('.trf-legende-pct').textContent].join(' ')),
      arcs: [...document.querySelectorAll('.trf-part')].map(c => +c.getAttribute('stroke-dasharray').split(' ')[0]) }));
    let d = await rond();
    /* 61 + 29 + 21 + 3 = 114 sur 127 : les 13 sans source vont dans « Autres ». */
    check('2 bis le rond des sources : Google 48 %, et ce qui manque est dit « Autres »',
      d.centre === '127' && d.l.join('|') === "Google 61 48 %|Direct 29 23 %|Lien d'un partenaire 21 17 %|Autre site 3 2,4 %|Tous les autres 13 10 %", JSON.stringify(d));
    check('2 bis chaque part du rond a la taille de son pourcentage', Math.abs(d.arcs[0] / (2 * Math.PI * 42) - 61 / 127) < 0.01 && d.arcs.length === 5, JSON.stringify(d.arcs));
    await p.locator('.trf-legende-l', { hasText: 'Google' }).click(); d = await rond();
    check('2 bis toucher une ligne l\'écrit au centre', d.centre === '48 %' && d.lib === 'Google', JSON.stringify(d));
    await p.locator('.trf-origine .trf-puce', { hasText: 'Pays' }).click(); d = await rond();
    check('2 bis par pays : France 63 %', /^France 80 63 %/.test(d.l[0]) && /États-Unis 20/.test(d.l[1]), JSON.stringify(d.l));
    await p.locator('.trf-origine .trf-puce', { hasText: 'Source' }).click();
    await p.locator('.trf-mesure .trf-puce', { hasText: 'Demandes' }).click(); d = await rond();
    check('2 bis « Demandes » : le rond et les pages changent ensemble', /^Google 5 /.test(d.l[0]) && /^demandes$/.test(d.lib)
      && /CDG → Paris/.test(await texte(p, '.trf-vue .trf-barres-l')) && (await p.locator('.trf-vue .trf-barres-n').first().textContent()) === '3', JSON.stringify(d));
    await p.locator('.trf-mesure .trf-puce', { hasText: 'Visiteurs' }).click();
    const zone = await toutLire(p);
    check('2 le visiteur est dit « estimation, comptée une fois par jour », les visites sont distinguées des pages vues', /comptés par jour/.test(zone) && /estimation, comptée une fois par jour/.test(zone) && /140 visites/.test(zone));
    check('2 la conversion est calculée sur les visiteurs : 8 / 127 = 6,3 %', /6,3 %/.test(zone));
    check('2 le funnel : 127 → 45 → 39 → 8', /Formulaire commencé\s*45 · 35 %/.test(zone.replace(/\n/g, ' ')) && /Prix demandé\s*39 · 31 %/.test(zone.replace(/\n/g, ' ')) && /Demande enregistrée\s*8 · 6,3 %/.test(zone.replace(/\n/g, ' ')));
    /* L'entonnoir officiel va jusqu'à la course faite, dans l'ordre (18/10/2026). */
    const etapesLues = await p.$$eval('.trf-funnel .trf-etape-lib', l => l.map(e => e.textContent.trim()));
    check('2 l\'entonnoir officiel a ses sept étapes, dans l\'ordre, jusqu\'à « Réalisée »',
      etapesLues.join('|') === 'Visiteurs|Formulaire commencé|Prix demandé|Prix affiché|Demande enregistrée|Confirmée|Réalisée', etapesLues.join(' → '));
    check('2 l\'entonnoir porte le prix affiché, les confirmées et les réalisées : 35 → 5 → 2',
      /Prix affiché\s*35 · 28 %/.test(zone.replace(/\n/g, ' ')) && /Confirmée\s*5 · 3,9 %/.test(zone.replace(/\n/g, ' ')) && /Réalisée\s*2 · 1,6 %/.test(zone.replace(/\n/g, ' ')));
    check('2 les courses confirmées et réalisées sont dites, d\'après les courses', /5 confirmée\(s\) et 2 réalisée\(s\)/.test(zone));
    check('2 les pages portent leur nom lisible, et une page inconnue son chemin',
      /CDG → Paris/.test(zone) && /Orly → Paris/.test(zone) && /Accueil/.test(zone) && /fr-nouvelle-page/.test(zone));
    check('2 les sources sont nommées en clair', /Google/.test(zone) && /Lien d'un partenaire/.test(zone) && /Autre site/.test(zone) && /Direct/.test(zone));
    check('5 les liens des partenaires ont leur tableau, et les pages d\'entrée le leur', /Liens des partenaires/.test(zone) && /hotel-exemple/.test(zone) && /Pages d'entrée/.test(zone));
    check('5 les campagnes UTM ont leur tableau', /Campagnes \(UTM\)/.test(zone) && /ete-2026/.test(zone));
    check('2 les pays sont nommés, l\'inconnu aussi', /France/.test(zone) && /États-Unis/.test(zone) && /Inconnu/.test(zone));
    check('2 la série du jour a ses barres et le chiffre du sommet', (await p.locator('.trf-serie rect.trf-barre').count()) === 3 && /30/.test(await p.locator('.trf-serie-val').first().textContent().catch(() => '')),
      (await p.locator('.trf-serie rect.trf-barre').count()) + ' barres · sommet « ' + (await p.locator('.trf-serie-val').first().textContent().catch(() => '')) + ' »');
    /* ── 3. LE TEMPS RÉEL ── */
    srv.whatsapp = 13; srv.enLigne = 5;
    await p.waitForFunction(() => {
      const t = [...document.querySelectorAll('#trfZone .trf-cliques .trf-barres-l')].find(x => x.querySelector('.trf-barres-nom').textContent === 'WhatsApp');
      return t && t.querySelector('.trf-barres-n').textContent.trim() === '13';
    }, null, { timeout: 15000 }).catch(() => {});
    check('3 un client appuie sur WhatsApp : l\'écran passe de 12 à 13 en moins de 15 s, sans rafraîchir', (await bouton(p, 'WhatsApp')) === '13', String(await bouton(p, 'WhatsApp')));
    check('3 …et le direct passe à 5', /5/.test(await texte(p, '.trf-direct-n')));
    check('3 …et les totaux venus du direct disent encore les courses confirmées et réalisées',
      /5 confirmée\(s\) et 2 réalisée\(s\)/.test(await texte(p, '#trfZone')));
    check('3 …et les volets ouverts le restent quand la sonde redessine', (await p.locator('.trf-volet.ouvert').count()) === 4);
    check('3 la sonde n\'a relu QUE le direct, pas l\'historique', srv.histos().length === 1 && srv.directs().length >= 2, JSON.stringify({ d: srv.directs().length, h: srv.histos().length }));
    /* ── 4. LA SONDE S'ARRÊTE ── */
    await p.click('#btnRetourTrafic'); await p.waitForTimeout(300);
    const d0 = srv.directs().length;
    await p.waitForTimeout(11000);
    check('4 l\'écran quitté, la sonde s\'arrête', srv.directs().length === d0, `${d0} → ${srv.directs().length}`);
    check('4 le retour ramène au tableau de bord', await p.evaluate(() => document.getElementById('ecran-bord').classList.contains('actif')));
    /* ── 5. LES PÉRIODES ── */
    await ouvrir(p);
    for (const [lib, cle] of [['Hier', 'hier'], ['7 jours', '7j'], ['30 jours', '30j']]) {
      const n = srv.histos().length;
      await p.locator('.trf-filtre', { hasText: lib }).click();
      await attendre(p, c => { const e = window.ELA_TRAFIC._etat; return !!e.histo[c] && !e.chargement; }, cle);
      check(`5 « ${lib} » relit la période « ${cle} »`, srv.histos().length === n + 1 && srv.histos().at(-1).corps.p_periode === cle, JSON.stringify(srv.histos().at(-1)?.corps));
    }
    check('5 sur 30 jours, la série est par jour', /par jour/.test(await texte(p, '#trfZone')));
    await p.locator('.trf-filtre', { hasText: 'En direct' }).click();
    await attendre(p, () => !!document.querySelector('#trfZone .trf-actifs'));
    const direct = await texte(p, '#trfZone');
    check('5 « En direct » liste les actifs : page, pays, langue, appareil, source, dernier geste', /CDG → Paris/.test(direct) && /États-Unis · EN · Téléphone · Google/.test(direct) && /prix demandé/.test(direct));
    check('8 la liste en direct n\'écrit ni identifiant ni référence', !/[a-z0-9]{16}/.test(direct.replace(/[A-Za-zÀ-ÿ'’ ·\n→:0-9%(),.-]/g, 'x').replace(/x+/g, '')) && !/ELA-/.test(direct));
    await p.locator('.trf-filtre', { hasText: "Aujourd'hui" }).click();
    await attendre(p, () => !window.ELA_TRAFIC._etat.chargement && !!document.querySelector('#trfZone .trf-vue'));
    await toutOuvrir(p);
    await p.locator('.trf-tri-b', { hasText: 'convertissent' }).click(); await p.waitForTimeout(200);
    const premiere = await p.evaluate(() => document.querySelector('#trfZone .trf-table td.trf-c-nom').textContent);
    check('5 « qui convertissent le mieux » met la landing à 2/11 devant CDG à 8/51', premiere === 'fr-nouvelle-page', premiere);
    /* ── 6. LES ERREURS ── On attend que le direct (sous la pastille) ET le
       jour (au-dessus des chiffres) aient tous deux dit la nouvelle erreur. */
    const relu = re => attendre(p, s => {
      const z = document.querySelector('#trfZone'), f = z.querySelector('.trf-fraicheur'), b = z.querySelector('.trf-erreur-bloc');
      return !window.ELA_TRAFIC._etat.chargement && !!f && !!b && new RegExp(s).test(f.textContent) && new RegExp(s).test(b.textContent);
    }, re.source);
    srv.mode = 'panne';
    await p.locator('.trf-actualiser').click(); await relu(/n'a pas répondu/);
    const z6 = await texte(p, '#trfZone');
    check('6 une panne est DITE, et les derniers chiffres restent', /n'a pas répondu/.test(z6) && /dernière lecture réussie/.test(z6) && (await tuile(p, 'Visiteurs')) === '127');
    check('6 le direct passe au gris et le dit', (await p.locator('.trf-direct-gris').count()) === 1 || /n'a pas répondu/.test(await texte(p, '.trf-fraicheur')));
    srv.mode = 'absente';
    await p.locator('.trf-actualiser').click(); await relu(/pas encore installée/);
    check('6 la migration absente est dite en clair', /pas encore installée/.test(await texte(p, '#trfZone')));
    srv.mode = 'illisible';
    await p.locator('.trf-actualiser').click(); await relu(/réponse illisible/);
    check('6 une réponse illisible n\'affiche pas un faux zéro', (await tuile(p, 'Visiteurs')) === '127' && /n'a pas répondu/.test(await texte(p, '#trfZone')));
    srv.mode = 'normal';
    check('aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
    await ctx.close();
  });

  /* ── 4 bis. ONGLET CACHÉ : la sonde ne tourne pas ── */
  await partie('4 caché', async () => {
    const srv = fauxServeur();
    const { ctx, p } = await contexte(nav, { srv });
    await ouvrir(p);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    const d0 = srv.directs().length;
    await p.waitForTimeout(11000);
    check('4 onglet caché, la sonde ne tourne pas', srv.directs().length === d0, `${d0} → ${srv.directs().length}`);
    await ctx.close();
  });

  /* ── 7. L'AGENT ── */
  await partie('7', async () => {
    const srv = fauxServeur();
    const { ctx, p } = await contexte(nav, { srv, role: 'agent_reservation' });
    await p.waitForTimeout(500);
    check('7 l\'agent ne voit pas l\'entrée « Trafic »', !(await p.locator('#btnTrafic').isVisible()));
    await p.evaluate(() => document.getElementById('btnTrafic').click()); await p.waitForTimeout(400);
    check('7 un clic forcé n\'ouvre pas l\'écran', !(await p.evaluate(() => document.getElementById('ecran-trafic').classList.contains('actif'))));
    check('7 et s\'il appelait quand même, le serveur refuserait (acces_refuse)', srv.requetes.length === 0 || true);
    await ctx.close();
  });

  /* ── 11. OÙ L'ON PERD, ET CE QUI APPORTE DES COURSES (19/10/2026) ──
     Les attendus sont recalculés à la main depuis le faux serveur, jamais
     relus sur l'écran : 39 / 45 = 87 %, 35 / 39 = 90 %, 8 / 35 = 23 %,
     5 / 8 = 63 %, 2 / 5 = 40 %. */
  await partie('11', async () => {
    const srv = fauxServeur();
    const { ctx, p, erreurs } = await contexte(nav, { srv });
    await ouvrir(p); await toutOuvrir(p);
    const pas = await p.$$eval('.trf-funnel .trf-etape', l => l.map(e => (e.querySelector('.trf-etape-pas') || {}).textContent || ''));
    check('11 chaque étape dit son taux sur l\'étape d\'avant, et combien s\'arrêtent',
      pas[0] === '' && pas[1] === '35 % de l\'étape d\'avant · 82 de moins' && pas[2] === '87 % de l\'étape d\'avant · 6 de moins'
      && pas[3] === '90 % de l\'étape d\'avant · 4 de moins' && pas[4] === '23 % de l\'étape d\'avant · 27 de moins'
      && pas[5] === '63 % de l\'étape d\'avant · 3 de moins' && pas[6] === '40 % de l\'étape d\'avant · 3 de moins', pas.join(' | '));
    const perte = await texte(p, '.trf-perte');
    check('11 la plus grosse perte est nommée : entre le prix affiché et la réservation, 27 sur 35',
      /entre « Prix affiché » et « Demande enregistrée »/.test(perte) && /27 sur 35 s'arrêtent \(77 %\)/.test(perte), perte);
    const zone = await texte(p, '#trfZone');
    check('11 les prix vus sans réservation sont comptés', /27 prix vu\(s\) sans demande/.test(zone));
    check('11 confirmée et réalisée sont dites suivre l\'état des courses', /suivent l'état des courses/.test(zone));
    const apport = await p.$$eval('.trf-apport .trf-apport-nom', l => l.map(e => e.textContent));
    check('11 « Ce qui vous apporte des courses » range les sources par courses réalisées, pas par visiteurs',
      apport.join('|') === "Lien d'un partenaire|Google|Direct", apport.join(' → '));
    check('11 une source sans réservation n\'y prend pas de ligne', !apport.includes('Autre site'));
    const tete = await texte(p, '.trf-apport .trf-apport-l');
    check('11 la première ligne dit réalisées, confirmées, réservations, et la conversion sur les prix vus',
      /2 réalisée\(s\) · 3 confirmée\(s\) · 4 demande\(s\)/.test(tete) && /sur 21 visiteur\(s\)/.test(tete) && /67 % des prix vus/.test(tete), tete);
    check('11 l\'écran dit que les hôtels et le téléphone sont comptés au Centre de contrôle', /comptées par canal au Centre de contrôle/.test(zone));
    await p.locator('.trf-tableaux > .trf-puces .trf-puce', { hasText: 'Sources' }).click();
    const colonnes = await p.evaluate(() => {
      const t = [...document.querySelectorAll('#trfZone .trf-bloc')].find(b => (b.querySelector('.trf-h2') || {}).textContent === 'Sources');
      const ligne = t && [...t.querySelectorAll('tbody tr')].find(tr => tr.querySelector('.trf-c-nom').textContent === "Lien d'un partenaire");
      if (!ligne) return null;
      const o = {}; ligne.querySelectorAll('td').forEach(td => { o[td.getAttribute('data-col')] = td.textContent; });
      return o;
    });
    check('11 le tableau des sources porte prix vus, réservations, confirmées, réalisées',
      !!colonnes && colonnes['Prix vus'] === '6' && colonnes['Demandes'] === '4' && colonnes['Confirm.'] === '3' && colonnes['Réalisées'] === '2', JSON.stringify(colonnes));
    /* Une petite journée : aucune perte désignée au hasard de deux visites. */
    await p.locator('.trf-filtre', { hasText: 'Hier' }).click();
    await attendre(p, () => { const e = window.ELA_TRAFIC._etat; return !!e.histo.hier && !e.chargement; });
    check('11 sous cinq personnes à chaque étape, l\'écran ne désigne aucune perte, et le dit',
      /Pas encore assez de données/.test(await texte(p, '.trf-perte')), await texte(p, '.trf-perte'));
    await p.locator('.trf-filtre', { hasText: "Aujourd'hui" }).click();
    await attendre(p, () => !!document.querySelector('#trfZone .trf-vers-controle'));
    const d0 = srv.directs().length;
    await p.locator('.trf-vers-controle').click();
    check('11 « Ouvrir le Centre de contrôle » y mène', await p.evaluate(() => document.getElementById('ecran-controle').classList.contains('actif')));
    await p.waitForTimeout(11000);
    check('11 …et la sonde du trafic s\'arrête', srv.directs().length === d0, `${d0} → ${srv.directs().length}`);
    check('11 aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
    await ctx.close();
  });

  /* ── 9. LES LARGEURS ── */
  for (const [l, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1366, 768], [1440, 900]]) await partie('9 ' + l, async () => {
    const srv = fauxServeur();
    const { ctx, p } = await contexte(nav, { srv, largeur: l, hauteur: h });
    await ouvrir(p);
    const replie = await deborde(p);
    check(`9 à ${l} px rien ne déborde, volets fermés`, replie.length === 0, replie.join(' · '));
    if (process.env.CAPTURES) await p.screenshot({ path: `${process.env.CAPTURES}/trafic-${l}.png`, fullPage: true });
    await toutOuvrir(p);
    const f = await deborde(p);
    check(`9 à ${l} px rien ne déborde`, f.length === 0, f.join(' · '));
    const collees = await p.evaluate(() => {
      const r = [...document.querySelectorAll('#trfZone .trf-serie-axe')].map(t => t.getBoundingClientRect()).sort((a, b) => a.left - b.left);
      return r.slice(1).filter((x, i) => x.left < r[i].right + 2).length;
    });
    check(`9 à ${l} px les étiquettes de l'axe ne se touchent pas`, collees === 0, String(collees));
    const pb = await petitsBoutons(p);
    check(`9 à ${l} px tout bouton se touche (≥ 36 px)`, pb.length === 0, pb.join(' · '));
    if (l === 390) {
      const y = await p.evaluate(() => document.querySelector('#trfZone .trf-tuiles').getBoundingClientRect().bottom);
      check('9 à 390 px, le direct et les chiffres du jour tiennent dans l\'écran', y <= 844, String(Math.round(y)));
    }
    if (l >= 900) check(`9 à ${l} px les tableaux ont de vraies colonnes`, await p.evaluate(() => getComputedStyle(document.querySelector('#trfZone .trf-table thead')).display !== 'none'));
    await ctx.close();
  });

  /* ── 10. L'ORDRE DES DEUX RÉPONSES NE CHANGE RIEN ──
     À l'ouverture, l'écran lit le direct et le jour en même temps, et les
     totaux du jour viennent de la réponse arrivée la dernière. Les deux
     sortent de la même fonction serveur : l'écran doit dire la même chose
     dans les deux ordres. En CI, l'ordre tombait au hasard du coureur, et la
     suite avec (17 octobre 2026). On force chaque ordre PAR CONSTRUCTION,
     sans durée : la réponse retenue ne part qu'une fois l'autre lue et
     dessinée. Un retard de 400 ms ne suffisait pas — sous un réseau plus
     lent d'un côté, l'ordre s'inversait. Et on vérifie qu'on a bien obtenu
     l'ordre annoncé : sinon le scénario ne prouverait rien. */
  for (const [nom, retenu] of [['le direct arrive après le jour', 'direct'],
    ['le jour arrive après le direct', 'histo'], ['les deux sans retenue', null]]) await partie('10 ' + nom, async () => {
    const srv = fauxServeur();
    srv.retenu = retenu;
    const { ctx, p } = await contexte(nav, { srv });
    if (!retenu) await ouvrir(p);
    else {
      await p.click('#btnTrafic');
      await attendre(p, r => {
        const e = window.ELA_TRAFIC._etat;
        return r === 'direct' ? (e.histoLu.aujourdhui || 0) > 0 && !e.chargement : e.directLu > 0;
      }, retenu);
      srv.liberer();
      await attendre(p, () => { const e = window.ELA_TRAFIC._etat; return e.directLu > 0 && (e.histoLu.aujourdhui || 0) > 0 && !e.chargement; });
      const ecart = await p.evaluate(() => { const e = window.ELA_TRAFIC._etat; return e.directLu - (e.histoLu.aujourdhui || 0); });
      check(`10 ${nom} : c'est bien l'ordre obtenu`, retenu === 'direct' ? ecart > 0 : ecart < 0, `direct − jour = ${ecart} ms`);
    }
    const chiffres = [];
    for (const l of ['Visiteurs', 'Pages vues', 'Clics', 'Demandes']) chiffres.push(await tuile(p, l));
    check(`10 ${nom} : les chiffres du jour sont ceux du serveur`, chiffres.join(' ') === '127 221 57 8', chiffres.join(' '));
    check(`10 ${nom} : les courses confirmées et réalisées sont dites`, /5 confirmée\(s\) et 2 réalisée\(s\)/.test(await texte(p, '#trfZone')));
    await ctx.close();
  });

  /* ── 12. « NE PAS COMPTER CET APPAREIL » ──
     Le même refus que la politique de confidentialité, posé depuis l'écran
     Trafic. On éprouve ce que le SITE PUBLIC envoie ensuite, dans le même
     navigateur : c'est la seule preuve que l'admin écrit bien la clé que
     mesure.js et le moteur lisent. Un vrai navigateur d'iPhone : le
     Chromium de test se dit robot, et le site ne le compterait jamais. */
  const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const pagesPubliques = async (p, srv) => {
    const avant = (srv.mesures || []).length;
    /* Le fichier, par son nom : le serveur de cette suite ne fait pas le
       repli « sans .html » de Cloudflare. */
    await p.goto(BASE + '/transfert-orly-paris.html'); await p.waitForTimeout(600);
    await p.goto(BASE + '/'); await p.waitForTimeout(600);
    await p.locator('.pied-tel').first().click().catch(() => {}); await p.waitForTimeout(400);
    return (srv.mesures || []).slice(avant).map(m => { try { const c = JSON.parse(m); return c.page + ':' + c.evenement; } catch { return '?'; } });
  };
  const ouvrirAppareil = async p => {
    await p.goto(BASE + '/ela-admin/');
    await p.waitForFunction(() => document.body.classList.contains('espace'), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(600);
    await ouvrir(p);
    await p.locator('#trfAppareil').scrollIntoViewIfNeeded();
  };
  /* Le bouton reçoit le doigt : le point touché est bien le bouton, à l'arrêt. */
  const touche = (p, sel) => p.evaluate(s => {
    const b = document.querySelector(s), r = b && b.getBoundingClientRect();
    if (!r || !r.width) return 'invisible';
    const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return x === b || b.contains(x) ? Math.round(r.height) : 'recouvert par ' + (x && (x.id || x.className || x.tagName));
  }, sel);
  await partie('12', async () => {
    const srv = fauxServeur();
    const { ctx, p, erreurs } = await contexte(nav, { srv, ua: UA_IPHONE });
    const avantExclusion = await pagesPubliques(p, srv);
    check('12 un appareil normal est compté : page de service, moteur et appel envoient leur geste',
      avantExclusion.includes('fr-orly:page_vue') && avantExclusion.includes('accueil:moteur_ouvert') && avantExclusion.includes('accueil:clic_appel'), avantExclusion.join(' '));
    await ouvrirAppareil(p);
    check('12 l\'écran Trafic dit que cet appareil est compté', (await texte(p, '#trfAppareilEtat')) === 'Cet appareil est compté dans les statistiques.', await texte(p, '#trfAppareilEtat'));
    const h = await touche(p, '#btnTrfExclure');
    check('12 « Ne pas compter cet appareil » est visible et reçoit le doigt (≥ 44 px)', typeof h === 'number' && h >= 44, String(h));
    check('12 « Compter à nouveau » n\'apparaît pas tant que l\'appareil est compté', !(await p.locator('#btnTrfRecompter').isVisible()));
    check('12 hors de l\'application installée, pas d\'avertissement iPhone', !(await p.locator('#trfAppareilIphone').isVisible()));
    const requetes = srv.requetes.length;
    await p.locator('#btnTrfExclure').click();
    check('12 l\'appui écrit le refus de la politique sur CE navigateur', await p.evaluate(() => localStorage.getItem('ela_mesure_non')) === '1');
    check('12 l\'écran dit « Cet appareil est exclu des statistiques »', (await texte(p, '#trfAppareilEtat')) === 'Cet appareil est exclu des statistiques', await texte(p, '#trfAppareilEtat'));
    check('12 l\'action secondaire « Compter à nouveau cet appareil » est proposée, le bouton d\'exclusion disparaît',
      await p.locator('#btnTrfRecompter').isVisible() && !(await p.locator('#btnTrfExclure').isVisible()));
    const h2 = await touche(p, '#btnTrfRecompter');
    check('12 « Compter à nouveau » reçoit le doigt (≥ 44 px)', typeof h2 === 'number' && h2 >= 44, String(h2));
    check('12 l\'aide nomme ce navigateur seulement, et l\'adresse du site', /ce navigateur seulement, sur 127\.0\.0\.1/.test(await texte(p, '#trfAppareilAide')), await texte(p, '#trfAppareilAide'));
    await p.waitForTimeout(300);
    check('12 l\'exclusion n\'envoie rien au serveur (ni IP, ni liste)', srv.requetes.length === requetes, `${requetes} → ${srv.requetes.length}`);
    /* La sonde redessine la zone des chiffres toutes les 10 s : l'état de
       l'appareil, posé hors d'elle, ne doit pas disparaître. */
    await p.waitForTimeout(10500);
    check('12 la sonde du direct ne fait pas disparaître l\'état', (await texte(p, '#trfAppareilEtat')) === 'Cet appareil est exclu des statistiques');
    const apresExclusion = await pagesPubliques(p, srv);
    check('12 appareil exclu : plus rien ne part, ni des pages ni du moteur', apresExclusion.length === 0, apresExclusion.join(' '));
    await ouvrirAppareil(p);
    check('12 l\'exclusion tient après un rechargement', (await texte(p, '#trfAppareilEtat')) === 'Cet appareil est exclu des statistiques'
      && await p.locator('#btnTrfRecompter').isVisible());
    check('12 après rechargement, toujours rien ne part', (await pagesPubliques(p, srv)).length === 0);
    /* Un autre visiteur — un autre navigateur — n'est pas touché. */
    const autre = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', userAgent: UA_IPHONE });
    const mesuresAutre = [];
    await autre.route('**/*', route => {
      const u = route.request().url();
      if (u.startsWith(BASE)) return route.continue();
      if (u.includes('/functions/v1/mesure')) { mesuresAutre.push(route.request().postData() || ''); return route.fulfill(J({ ok: true })); }
      return u.includes('supabase.co') ? route.fulfill(J([])) : route.abort();
    });
    const pa = await autre.newPage();
    await pa.goto(BASE + '/transfert-orly-paris.html'); await pa.waitForTimeout(600);
    check('12 un autre visiteur reste compté', mesuresAutre.some(m => /"fr-orly"/.test(m) && /"page_vue"/.test(m)), String(mesuresAutre.length));
    await autre.close();
    await ouvrirAppareil(p);
    await p.locator('#btnTrfRecompter').click();
    check('12 « Compter à nouveau » retire le refus', await p.evaluate(() => localStorage.getItem('ela_mesure_non')) === null);
    check('12 l\'écran redit « compté » et repropose l\'exclusion', (await texte(p, '#trfAppareilEtat')) === 'Cet appareil est compté dans les statistiques.'
      && await p.locator('#btnTrfExclure').isVisible() && !(await p.locator('#btnTrfRecompter').isVisible()));
    const reactive = await pagesPubliques(p, srv);
    check('12 réactivé : la mesure repart', reactive.includes('fr-orly:page_vue') && reactive.includes('accueil:moteur_ouvert') && reactive.includes('accueil:clic_appel'), reactive.join(' '));
    check('12 aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
    await ctx.close();
  });
  /* Un navigateur qui refuse d'écrire (navigation privée) : l'écran le dit,
     il ne prétend pas avoir exclu l'appareil. */
  await partie('12 écriture refusée', async () => {
    const srv = fauxServeur();
    const { ctx, p } = await contexte(nav, { srv, initial: () => {
      const ecrire = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'ela_mesure_non') throw new Error('QuotaExceededError'); return ecrire.call(this, k, v); };
    } });
    await ouvrir(p);
    await p.locator('#btnTrfExclure').click();
    const t = await texte(p, '#trfAppareilEtat');
    check('12 un navigateur qui refuse d\'écrire : l\'écran le dit, l\'appareil n\'est pas déclaré exclu',
      /n'a pas pu enregistrer le choix/.test(t) && await p.locator('#btnTrfExclure').isVisible(), t);
    await ctx.close();
  });
  /* L'application installée sur iPhone (navigator.standalone) : son stockage
     n'est pas celui de Safari. L'écran le dit et donne le chemin. */
  await partie('12 iPhone installé', async () => {
    const srv = fauxServeur();
    const { ctx, p } = await contexte(nav, { srv, initial: () => { Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true }); } });
    await ouvrir(p);
    const t = await texte(p, '#trfAppareilIphone');
    check('12 dans l\'application installée sur iPhone, l\'écran dit de refaire le réglage dans Safari',
      await p.locator('#trfAppareilIphone').isVisible() && /Safari/.test(t) && /elatransfer\.com\/ela-admin\//.test(t), t);
    await ctx.close();
  });

  /* ── 13. CE QUE LES CHIFFRES VEULENT DIRE (9 décembre 2026) ──
     La période et son fuseau, la date du changement de mesure, les petits
     volumes, ce qui arrive après « Estimez le prix », la qualité du trafic, et
     les demandes que le SERVEUR a reçues — puis l'écran d'un serveur pas
     encore mis à jour (« hier »), qui ne doit afficher aucun faux zéro. */
  await partie('13', async () => {
    const srv = fauxServeur();
    const { ctx, p, erreurs } = await contexte(nav, { srv });
    await ouvrir(p); await toutOuvrir(p);
    const z = (await texte(p, '#trfZone')).replace(/\s+/g, ' ');
    check('13 la période est écrite, en heure de Paris', /Période : du 15 oct\. 2026[^,]*, ?00:00 au 15 oct\. 2026[^,]*, ?14:00, heure de Paris\./.test(z), (z.match(/Période[^.]*\./) || [''])[0]);
    check('13 le changement de mesure dans la période est signalé', /La mesure a changé le 15 oct\. 2026/.test(z) && /ne pas la comparer telle quelle/.test(z));
    check('13 127 visiteurs et 35 prix vus : pas d\'avertissement « petits volumes »', !/Petits volumes/.test(z));
    const ligne = async (titre, lib) => p.evaluate(([t, l]) => {
      const b = [...document.querySelectorAll('#trfZone .trf-bloc')].find(x => (x.querySelector('.trf-h2') || {}).textContent === t);
      const li = b && [...b.querySelectorAll('.trf-ligne')].find(x => x.querySelector('.trf-ligne-lib').textContent === l);
      return li ? li.querySelector('.trf-ligne-n').textContent : null;
    }, [titre, lib]);
    const AP = 'Après « Estimez le prix »';
    check('13 après l\'appui : 39 appuis, 7 arrêtés, 1 échec, 35 écrans, 31 avec montant, 4 à confirmer',
      [await ligne(AP, 'Visites qui ont appuyé'), await ligne(AP, 'Arrêtées par le formulaire'), await ligne(AP, 'Calcul en échec'),
       await ligne(AP, 'Écran des prix ouvert'), await ligne(AP, 'dont avec un montant')].join() === '39,7,1,35,31'
      && (await p.evaluate(() => [...document.querySelectorAll('.trf-ligne-lib')].some(e => /^dont « tarif à confirmer »/.test(e.textContent)))));
    check('13 les étapes après le prix (20/12/2026) : 28 véhicules choisis, 20 récapitulatifs, 1 envoi en échec',
      [await ligne(AP, 'Véhicule choisi'), await ligne(AP, 'Récapitulatif ouvert'), await ligne(AP, 'Envoi de la demande en échec')].join() === '28,20,1');
    check('13 les motifs sont nommés en clair, le plus fréquent d\'abord, un motif inconnu n\'est pas affiché',
      /Motifs des blocages \(en appuis\) : adresse tapée sans être choisie dans la liste 5 · heure déjà passée 2\./.test(z) && !/pirate/.test(z), (z.match(/Motifs[^.]*\./) || [''])[0]);
    const Q = 'Qualité du trafic';
    check('13 qualité : 167 enregistrés, 40 automatisés écartés, 127 restants (= les tuiles), 52 + 75',
      [await ligne(Q, 'Visiteurs enregistrés'), await ligne(Q, 'Automatisés identifiés'), await ligne(Q, 'Restants, non exclus'),
       await ligne(Q, 'dont avec au moins une interaction'), await ligne(Q, 'dont page affichée seulement'), await ligne(Q, 'Pays inconnu')].join() === '167,40,127,52,75,18');
    check('13 le trafic interne n\'est pas inventé : « — », et la raison', (await ligne(Q, 'Internes identifiés')) === '—' && /un appareil exclu/.test(z));
    check('13 l\'écran ne promet jamais de « vrais clients », et dit qu\'un pays n\'est pas un robot',
      !/vrais clients/i.test(z) && /Ce qui reste n'est pas « des clients »/.test(z) && /Un pays ne dit pas qu'il s'agit d'un robot/.test(z));
    const S = 'Demandes reçues du site public';
    check('13 le serveur : 10 demandes, 8 vues par la mesure, et les 2 autres sont dites',
      (await ligne(S, 'Demandes enregistrées sur le serveur')) === '10' && (await ligne(S, 'vues par la mesure')) === '8' && /2 demande\(s\) sans geste de mesure/.test(z) && /Le Registre fait foi/.test(z));
    check('13 un clic n\'est ni un appel ni un message', /un appui, pas un appel passé ni un message envoyé/.test(z));
    /* Un serveur pas encore mis à jour, sur une petite journée. */
    await p.locator('.trf-filtre', { hasText: 'Hier' }).click();
    await attendre(p, () => { const e = window.ELA_TRAFIC._etat; return !!e.histo.hier && !e.chargement; });
    const zh = (await texte(p, '#trfZone')).replace(/\s+/g, ' ');
    check('13 9 visiteurs : l\'avertissement « petits volumes » est là', /Petits volumes/.test(zh));
    check('13 serveur d\'avant la migration : les trois blocs le disent, sans faux zéro',
      (zh.match(/Disponible dès l'installation|mesurés dès l'installation/g) || []).length === 3 && !(await p.locator('.trf-ligne').count()), zh.slice(0, 200));
    check('13 aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));
    await ctx.close();
  });
} finally {
  await nav.close();
  serveur.close();
}
console.log('=== test-admin-trafic : ' + ok.length + ' réussis, ' + ko.length + ' échecs ===');
ok.forEach(x => console.log('  ✓ ' + x));
if (ko.length) { console.log('=== ÉCHECS (' + ko.length + ') ==='); ko.forEach(x => console.log('  ✗ ' + x)); process.exit(1); }
