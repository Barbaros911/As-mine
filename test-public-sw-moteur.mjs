/* =====================================================================
   TEST-PUBLIC-SW-MOTEUR — pendant une mise à jour, la page et ses scripts
   sont de la MÊME version (20 décembre 2026)
   ---------------------------------------------------------------------
   Le 18/12, après une mise en ligne, un client a lu « photo_non_contrac-
   tuelle » sous les véhicules : la page (servie « réseau d'abord ») était
   neuve, textes.js (servi « cache d'abord » par sw.js) était l'ancien. Le
   même écart sur prix.js ou config.js ferait calculer la page avec
   l'ANCIENNE règle de prix.
   On le rejoue dans un vrai navigateur, service worker actif :
     1. le site est servi en version A, le service worker s'installe ;
     2. le serveur passe en version B SANS toucher à sw.js — exactement ce
        que voit un téléphone pendant une mise à jour ;
     3. au rechargement, CHAQUE script et feuille de style doit être B ;
     4. hors ligne, la page s'ouvre encore, avec ses scripts (le client
        dans un parking d'aéroport réserve toujours).
   Éprouvé contre le défaut : avec l'ancien sw.js (liste « réseau
   d'abord » limitée à la façade), l'étape 3 tombe sur textes.js, prix.js,
   config.js… restés en A.
   Le service worker ne s'enregistre qu'en https dans la page : la suite
   l'enregistre elle-même sur 127.0.0.1, que le navigateur accepte.
   ===================================================================== */
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

execSync('sh construire.sh', { stdio: 'ignore' });

const TYPES = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon',
  '.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain','.xml':'application/xml'};
let VERSION = 'A';
const servis = [];
const serveur = createServer(async (req, res) => {
  try {
    const chemin = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    let f = join(process.cwd(), 'site', chemin);
    if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
    let corps = await readFile(f);
    const ext = extname(f);
    /* La version du jour est écrite DANS chaque script et feuille de style :
       la page dit ensuite laquelle elle a reçue. sw.js, lui, ne change
       jamais — c'est tout l'objet du test. */
    if (ext === '.js' && !f.endsWith('/sw.js')) {
      const nom = chemin.replace(/^\//, '');
      corps = Buffer.concat([corps, Buffer.from('\n;(window.__versions=window.__versions||{})[' + JSON.stringify(nom) + ']=' + JSON.stringify(VERSION) + ';\n')]);
      servis.push(nom);
    }
    if (ext === '.css') corps = Buffer.concat([corps, Buffer.from('\n:root{--version-test:"' + VERSION + '";}\n')]);
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(corps);
  } catch { res.writeHead(404, {'Content-Type':'text/html'}).end('<title>introuvable</title>'); }
});
await new Promise(r => serveur.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + serveur.address().port;

const ok = [], ko = []; const check = (n, c, d = '') => (c ? ok : ko).push(n + (d ? ' — ' + d : ''));
const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', timezoneId: 'Europe/Paris', serviceWorkers: 'allow' });
/* Rien ne sort du poste : seule notre origine répond. */
await ctx.route('**/*', r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
const p = await ctx.newPage();
const erreurs = []; p.on('pageerror', e => erreurs.push(e.message.split('\n')[0]));

const lire = () => p.evaluate(() => ({
  scripts: window.__versions || {},
  css: getComputedStyle(document.documentElement).getPropertyValue('--version-test').trim().replace(/"/g, ''),
  controle: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
  formulaire: !!document.getElementById('btnVoirPrix')
}));

try {
  // ── 1. Version A, le service worker s'installe et prend la page ──
  await p.goto(BASE + '/');
  await p.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
  await p.reload(); await p.waitForTimeout(800);
  let v = await lire();
  check('1 le service worker contrôle la page', v.controle);
  const charges = Object.keys(v.scripts);
  check('1 la page charge ses scripts (au moins prix.js, config.js, textes.js)',
    ['prix.js', 'config.js', 'textes.js'].every(n => charges.includes(n)), charges.join(', '));
  check('1 tout est en version A', charges.every(n => v.scripts[n] === 'A') && v.css === 'A', JSON.stringify(v.scripts) + ' css=' + v.css);
  // Un second chargement en A remplit le cache par le service worker lui-même.
  await p.reload(); await p.waitForTimeout(600);

  // ── 2. Mise à jour : le serveur passe en B, sw.js ne bouge pas ──
  VERSION = 'B';
  await p.reload(); await p.waitForTimeout(800);
  v = await lire();
  const restesA = Object.keys(v.scripts).filter(n => v.scripts[n] !== 'B');
  check('2 après la mise à jour, AUCUN script n\'est resté à l\'ancienne version', restesA.length === 0,
    'encore en A : ' + restesA.join(', '));
  check('2 les feuilles de style suivent aussi', v.css === 'B', 'css=' + v.css);
  check('2 le service worker contrôle toujours la page', v.controle);

  // ── 3. Hors ligne : la page s'ouvre, ses scripts viennent du cache ──
  await ctx.setOffline(true);
  await p.reload().catch(() => {}); await p.waitForTimeout(800);
  v = await lire().catch(() => ({ scripts: {}, formulaire: false }));
  check('3 hors ligne, le formulaire s\'affiche encore', v.formulaire);
  check('3 hors ligne, les scripts du prix sont là (depuis le cache)',
    ['prix.js', 'config.js', 'textes.js'].every(n => v.scripts[n] === 'B'), JSON.stringify(v.scripts));
  await ctx.setOffline(false);
} catch (e) {
  check('le parcours s\'est arrêté', false, String(e.message).split('\n')[0]);
}
check('aucune erreur de page', erreurs.length === 0, erreurs.join(' | '));

await nav.close(); serveur.close();
console.log('\n=== RÉUSSIS (' + ok.length + ') ===\n' + ok.map(x => '  ✔ ' + x).join('\n'));
if (ko.length) { console.log('\n=== ÉCHECS (' + ko.length + ') ===\n' + ko.map(x => '  ✘ ' + x).join('\n')); process.exit(1); }
console.log('\n=== ' + ok.length + ' réussis, 0 échecs ===');
