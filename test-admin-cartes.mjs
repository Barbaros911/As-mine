/* =====================================================================
   TEST-ADMIN-CARTES.MJS — les réservations du tableau de bord (2/1/2027)
   ---------------------------------------------------------------------
   Sur le site CONSTRUIT. Ce que Barbaros a demandé : tout lire au premier
   regard, ouvrir et fermer les réservations, le nom et le numéro du
   chauffeur sur la carte, et les écrire directement dessus.
   1. la première ouverte, les autres réduites ; la flèche et « Tout
      ouvrir / Tout fermer » ; le choix se retient ;
   2. le chauffeur s'écrit sur la carte, sans ouvrir la fiche : espaces,
      carnet, relecture du serveur pendant la frappe, annulation ;
   3. mêmes règles que la fiche : « à prévenir » rallumé, seuil de dette ;
   4. 320, 390 et 1280 px : rien ne déborde, tout reçoit le doigt.
   CAPTURES=dossier écrit les captures. Lancer : node test-admin-cartes.mjs
   ===================================================================== */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { execSync } from 'node:child_process';
const ok = [], ko = [];
const check = (n, c, d = '') => (c ? ok : ko).push(n + (c || !d ? '' : ' — ' + d));
execSync('sh construire.sh', { stdio: 'ignore' });
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const serveur = createServer(async (q, r) => {
  try {
    let f = join(process.cwd(), 'site', normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, ''));
    if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
    r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(await readFile(f));
  } catch { r.writeHead(404).end('non'); }
});
await new Promise(r => serveur.listen(8138, '127.0.0.1', r));
const J = b => ({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
const jour = n => { const d = new Date(Date.now() + n * 864e5), z = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
const course = (ref, statut, n, plus = {}) => ({ ref, statut, cree: new Date(Date.now() - 36e5).toISOString(), paiement: 'bord',
  course: { depart: 'Terminal 2E — Aéroport Roissy-Charles de Gaulle', arrivee: '10 Rue de Rivoli, 75004 Paris', date: jour(n), heure: '14:00',
    vehicule: 'Berline', vehiculeCle: 'berline', passagers: '2 passagers · 2 bagages' },
  client: { nom: 'Client ' + ref.slice(-2), telephone: '06 12 34 56 78' }, prix: { total: 80 }, ...plus });
const COURSES = [
  course('ELA-27-01-CONF1', 'confirmee', 1, { chauffeur: { nom: 'Paul Essai', telephone: '06 11 22 33 44' } }),
  course('ELA-27-01-CONF2', 'confirmee', 2), course('ELA-27-01-CONF3', 'confirmee', 3),
  course('ELA-27-01-ATT01', 'attente', 1), course('ELA-27-01-ATT02', 'attente', 2)];
const CARNET = [{ id: 'c1', nom: 'Jean Carnet', telephone: '06 55 44 33 22' }];
const nav = await chromium.launch();
async function admin(largeur) {
  const ctx = await nav.newContext({ viewport: { width: largeur, height: 844 }, deviceScaleFactor: 2, locale: 'fr-FR', timezoneId: 'Europe/Paris', hasTouch: largeur < 900 });
  await ctx.addInitScript(({ c, l }) => {
    if (sessionStorage.getItem('__pose')) return; sessionStorage.setItem('__pose', '1');
    localStorage.setItem('ela_nuage_session', JSON.stringify({ access_token: 'J', refresh_token: 'R', user: { id: 'u' } }));
    localStorage.setItem('ela_acces_verifie', 'u');
    localStorage.setItem('ela_bookings', JSON.stringify(c)); localStorage.setItem('ela_chauffeurs', JSON.stringify(l));
  }, { c: COURSES, l: CARNET });
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://127.0.0.1:8138')) return r.continue();
    if (!u.includes('supabase.co')) return r.abort();
    if (/est_exploitant|est_admin/.test(u)) return r.fulfill(J(true));
    if (u.includes('role_operateur')) return r.fulfill(J('admin'));
    return r.fulfill(J([]));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const erreurs = []; p.on('pageerror', e => erreurs.push(e.message));
  await p.goto('http://127.0.0.1:8138/ela-admin/');
  await p.waitForFunction(() => document.body.classList.contains('espace') && document.querySelector('#listeBord .demande'), null, { timeout: 15000 });
  await p.waitForTimeout(400);
  return { ctx, p, erreurs };
}
const C = (p, r) => p.locator(`#listeBord .demande[data-ref="ELA-27-01-${r}"]`);
const pliees = p => p.$$eval('#listeBord .demande', l => l.map(e => e.classList.contains('pliee')).join());
const lue = (p, r) => p.evaluate(x => JSON.parse(localStorage.getItem('ela_bookings')).find(c => c.ref === 'ELA-27-01-' + x), r);
const surBord = p => p.evaluate(() => document.getElementById('ecran-bord').classList.contains('actif'));
const photo = async (p, n) => process.env.CAPTURES && p.screenshot({ path: `${process.env.CAPTURES}/cartes-${n}.png`, fullPage: true });
try {
  for (const L of [320, 390, 1280]) {
    const { ctx, p, erreurs } = await admin(L);
    await p.click('.compteur[data-filtre="confirmee"]');
    /* ── 1. OUVRIR, FERMER ── */
    check(`${L} la première ouverte, les autres réduites`, await pliees(p) === 'false,true,true', await pliees(p));
    check(`${L} réduite : heure, nom, numéro et prix restent lisibles, l'adresse se range`, await C(p, 'CONF3').locator('.d-tel').isVisible()
      && await C(p, 'CONF3').locator('.d-prix').isVisible() && !(await C(p, 'CONF3').locator('.d-trajet').isVisible()));
    check(`${L} réduite, « Sans chauffeur » se voit toujours`, await C(p, 'CONF2').locator('.d-ch-manque').isVisible());
    await C(p, 'CONF2').locator('.d-plier').click();
    check(`${L} la flèche ouvre la carte, sans ouvrir la fiche`, await C(p, 'CONF2').locator('.d-trajet').isVisible() && await surBord(p));
    await p.click('#btnToutPlier'); check(`${L} « Tout ouvrir »`, await pliees(p) === 'false,false,false', await pliees(p));
    await p.click('#btnToutPlier'); check(`${L} « Tout fermer »`, await pliees(p) === 'true,true,true', await pliees(p));
    await p.reload(); await p.waitForSelector('#listeBord .demande'); await p.waitForTimeout(400);
    check(`${L} le choix se retient`, await pliees(p) === 'true,true', await pliees(p));
    /* ── 2. ÉCRIRE LE CHAUFFEUR ── */
    await p.click('.compteur[data-filtre="confirmee"]');
    await C(p, 'CONF1').locator('.d-plier').click();
    const t1 = await C(p, 'CONF1').locator('.d-chauf').innerText();
    check(`${L} la carte dit le chauffeur et son numéro`, /Paul Essai/.test(t1) && /6 11 22 33 44/.test(t1), t1);
    await C(p, 'CONF2').locator('.d-chauf-b').click();
    check(`${L} un appui ouvre les deux champs sur la carte`, await C(p, 'CONF2').locator('.d-edit input').count() === 2 && await surBord(p));
    await p.keyboard.type('Ali Ben Test');
    await C(p, 'CONF2').locator('.d-edit input').nth(1).pressSequentially('06 77 88 99 00');
    await p.evaluate(() => window.dispatchEvent(new Event('resize'))); // redessine, comme la relecture du serveur
    check(`${L} la relecture n'efface pas la frappe`, await C(p, 'CONF2').locator('.d-edit input').nth(1).inputValue() === '06 77 88 99 00'
      && await C(p, 'CONF2').locator('.d-edit input').first().inputValue() === 'Ali Ben Test');
    await photo(p, 'ecrire-' + L);
    const fautes = await p.evaluate(() => {
      const l = document.documentElement.clientWidth, f = [];
      if (document.documentElement.scrollWidth > l) f.push('page ' + document.documentElement.scrollWidth);
      document.querySelectorAll('#listeBord .demande button, #listeBord .demande input, #btnToutPlier').forEach(e => {
        let r = e.getBoundingClientRect(); if (!r.width) return;
        e.scrollIntoView({ block: 'center', behavior: 'instant' }); r = e.getBoundingClientRect();
        const q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (q !== e && !e.contains(q)) f.push((e.className || e.id || e.type) + ' recouvert');
        if (r.height < 37.5 || r.left < 0 || r.right > l + .5) f.push((e.className || e.type) + ' ' + Math.round(r.height));
      });
      return f;
    });
    check(`${L} rien ne déborde, tout reçoit le doigt`, !fautes.length, fautes.join(' · '));
    await C(p, 'CONF2').locator('.d-edit-b button', { hasText: 'Enregistrer' }).click();
    let c = await lue(p, 'CONF2');
    check(`${L} le chauffeur est enregistré, la course reste confirmée, le client est à prévenir`, c.chauffeur.nom === 'Ali Ben Test' && c.chauffeur.telephone === '06 77 88 99 00'
      && c.statut === 'confirmee' && !!c.aPrevenir, JSON.stringify([c.chauffeur, c.statut, c.aPrevenir]));
    check(`${L} la carte l'affiche, sans ouvrir la fiche`, /Ali Ben Test/.test(await C(p, 'CONF2').innerText()) && await surBord(p));
    await C(p, 'CONF3').locator('.d-chauf-b').click();
    await p.keyboard.type('jean carnet');
    check(`${L} un nom du carnet apporte son numéro`, await C(p, 'CONF3').locator('.d-edit input').nth(1).inputValue() === '06 55 44 33 22');
    await C(p, 'CONF3').locator('.d-edit-b button', { hasText: 'Annuler' }).click();
    c = await lue(p, 'CONF3'); check(`${L} « Annuler » n'écrit rien`, !(c.chauffeur && c.chauffeur.nom) && !(await p.locator('.d-edit').count()));
    await p.click('.compteur[data-filtre="attente"]');
    await C(p, 'ATT01').locator('.d-plier').click();
    await C(p, 'ATT01').locator('.d-ajouter-ch').click(); await p.keyboard.type('Ali Ben Test'); await p.keyboard.press('Enter');
    c = await lue(p, 'ATT01');
    check(`${L} en attente : noté, sans confirmer ni rien promettre au client`, c.chauffeur.nom === 'Ali Ben Test' && c.statut === 'attente' && !c.aPrevenir, JSON.stringify(c.chauffeur));
    /* ── 3. LE SEUIL DE DETTE REFUSE ICI AUSSI ── une vieille course faite par
       Paul Essai, 20 € de commission dus, seuil à 10 €. */
    await p.evaluate(x => { const l = JSON.parse(localStorage.getItem('ela_bookings')); l.push(x); localStorage.setItem('ela_bookings', JSON.stringify(l)); localStorage.setItem('ela_seuil_dette', '10'); },
      course('ELA-26-11-FAITE', 'realisee', -50, { chauffeur: { nom: 'Paul Essai', telephone: '06 11 22 33 44' }, commission: { mode: 'eur', valeur: 20 } }));
    await p.click('.compteur[data-filtre="confirmee"]');
    await C(p, 'CONF3').locator('.d-chauf-b').click(); await p.keyboard.type('Paul Essai');
    await C(p, 'CONF3').locator('.d-edit-b button', { hasText: 'Enregistrer' }).click();
    c = await lue(p, 'CONF3');
    check(`${L} au-delà du seuil de dette : refusé, et la raison est écrite`, !(c.chauffeur && c.chauffeur.nom) && /au-delà de votre seuil/.test(await p.locator('.d-edit .rouge').last().innerText().catch(() => '')), JSON.stringify(c.chauffeur));
    await p.click('.compteur[data-filtre="attente"]');
    check(`${L} changer de liste ferme le champ`, !(await p.locator('.d-edit').count()));
    await C(p, 'ATT01').click({ position: { x: 60, y: 60 } });
    check(`${L} un appui sur la carte ouvre la fiche`, await p.evaluate(() => document.getElementById('ecran-bord-bon').classList.contains('actif')));
    check(`${L} aucune erreur JavaScript`, !erreurs.length, erreurs.join(' | '));
    await ctx.close();
  }
} catch (e) { ko.push('plantage : ' + String(e.message || e).split('\n').slice(0, 3).join(' ')); }
await nav.close(); serveur.close();
console.log(`=== test-admin-cartes : ${ok.length} réussis, ${ko.length} échecs ===`);
ko.forEach(x => console.log('  ✘ ' + x));
process.exit(ko.length ? 1 : 0);
