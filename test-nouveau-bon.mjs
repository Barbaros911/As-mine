/* =====================================================================
   TEST-NOUVEAU-BON.MJS — le récapitulatif et le bon de réservation
   ---------------------------------------------------------------------
   Trois choses y sont verrouillées, et chacune l'est parce qu'elle
   coûterait cher si elle cassait :

   1. LE CLIENT NE VOIT QU'UN TOTAL À RÉGLER AU CHAUFFEUR. Le site
      intermédiaire n'affiche ni prix HT ni TVA au nom du chauffeur.

   2. RIEN NE PART SANS NOM NI TÉLÉPHONE. Une demande anonyme est une
      course que le chauffeur ne peut pas honorer.

   3. LA FORME DU MESSAGE WHATSAPP. L'espace exploitant relira ces
      messages pour créer la course sans rien retaper, et il ne devinera
      rien aux libellés — un client espagnol écrit « Salida » — il lira la
      PLACE des choses. Six contrôles portent donc sur la structure du
      message, pas sur son texte.

   Les services extérieurs sont injoignables depuis la machine de
   développement : on répond à leur place, et window.open est remplacé
   pour noter l'adresse demandée au lieu de la suivre.

   Lancer :  npx http-server -p 8099 -s .
             node test-nouveau-bon.mjs
   ===================================================================== */
import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'fr-FR' });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
const ok=[],ko=[]; const check=(n,c,d='')=>(c?ok:ko).push(n+(d?' — '+d:''));

await p.route('**://photon.komoot.io/**', r => r.fulfill({contentType:'application/json',body:JSON.stringify({features:[
  {geometry:{coordinates:[2.3376,48.8606]},properties:{name:"Place Vendôme",osm_key:"tourism",osm_value:"attraction",postcode:"75001",city:"Paris",countrycode:"FR"}}
]})}));
await p.route('**://api-adresse.data.gouv.fr/**', r => r.fulfill({contentType:'application/json',body:JSON.stringify({features:[
  {geometry:{coordinates:[2.2467,48.9478]},properties:{label:"Argenteuil, 95100 Argenteuil"}}
]})}));
/* OpenRouteService passe AVANT OSRM depuis qu'une clé est posée dans la
   page. Sans ce refus, la suite dépendrait du fait qu'il soit injoignable
   d'ici — et sur une machine reliée à Internet elle interrogerait le vrai
   service, avec une vraie distance, et les prix vérifiés plus bas ne
   tomberaient plus juste. On le coupe donc explicitement. */
await p.route('**://api.heigit.org/**', r => r.abort());
await p.route('**://data.geopf.fr/**', r => r.abort());
await p.route('**://router.project-osrm.org/**', r => r.fulfill({contentType:'application/json',
  body:JSON.stringify({routes:[{distance:24300,duration:2040}]})}));
// Le serveur est coupé volontairement : c'est le chemin de SECOURS qu'on
// éprouve ici — celui où la demande ne peut parvenir que par WhatsApp.
// Le chemin nominal, où le dépôt réussit, est couvert par
// test-nouveau-serveur.mjs.
await p.route('**supabase.co/**', r => r.abort());
// WhatsApp ne doit pas s'ouvrir pour de vrai : on note l'adresse demandée
// au lieu de la suivre. Écouter l'onglet ne suffit pas — au moment où il
// apparaît, son adresse est encore « about:blank ».
await ctx.addInitScript(() => {
  window.__liens = [];
  window.open = (url) => { window.__liens.push(url); return null; };
});

await p.goto('http://127.0.0.1:8099/index.html',{waitUntil:'domcontentloaded'});
await p.waitForTimeout(400);
await p.type('#depart','vendome',{delay:12}); await p.waitForTimeout(850);
await p.locator('#departList [role=option]').first().click();
await p.type('#arrivee','argenteuil',{delay:12}); await p.waitForTimeout(850);
await p.locator('#arriveeList [role=option]').first().click();
const d = new Date(Date.now()+3*864e5).toISOString().slice(0,10);
await p.fill('#date', d); await p.fill('#heure','10:00');
await p.locator('#btnVoirPrix').click(); await p.waitForTimeout(1100);
await p.locator('.veh-carte').first().click();
await p.locator('#btnContinuer').click(); await p.waitForTimeout(400);

check('récapitulatif atteint', await p.locator('#ecran-recap').isVisible());
check('les CGV et la confidentialité sont visibles avant l\'envoi',
  await p.locator('.acceptation-legale').isVisible()
  && (await p.locator('.acceptation-legale [data-doc]').count()) === 2);
await p.locator('.acceptation-legale [data-doc="cgv"]').click();
check('les CGV s\'ouvrent depuis le récapitulatif',
  await p.locator('#ecran-legal').isVisible());
await p.locator('#btnRetourLegal').click();
check('le retour aux CGV conserve le récapitulatif',
  await p.locator('#ecran-recap').isVisible());
const tot = await p.locator('#recapTotal').textContent();
check('aucun détail HT ou TVA n’est affiché par l’intermédiaire',
  (await p.locator('#recapHT').count())===0 && (await p.locator('#recapTVA').count())===0);
check('le total à régler au chauffeur est celui de l\'écran des prix',
  tot.replace(/\s/g,'')==='60,00€', tot);

// Sans coordonnées, rien ne part.
/* « Où recevoir votre confirmation ? » est obligatoire depuis le 4/10/2026 (masquée au comptoir). */
await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
await p.locator('#btnConfirmer').click(); await p.waitForTimeout(300);
check('pas d\'envoi sans nom ni téléphone', await p.locator('#ecran-recap').isVisible());
check('et on dit pourquoi', await p.locator('#erreurCoordonnees').isVisible());

/* ═══ UN NUMÉRO FAUX EST UNE COURSE PERDUE ═══
   Vu sur une capture de Barbaros : « Nom : Aaa · Téléphone : 000000 », et le
   site avait accepté. Un numéro qu'on ne peut pas composer, c'est une course
   qu'on ne peut ni confirmer, ni prévenir, ni facturer — et on ne s'en
   aperçoit qu'en appelant, souvent la veille au soir.
   ON ÉPROUVE LES DEUX CÔTÉS. Un contrôle qui ne vérifierait que le refus
   laisserait passer un code qui refuse TOUT — et là, c'est chaque client
   qu'on perd, pas seulement les distraits. */
await p.fill('#clientNom','Jean Martin');
/* ═══ L'INDICATIF EST OBLIGATOIRE HORS DE FRANCE ═══
   Septembre 2026, signalé par Barbaros : « malgré que j'ai entré un
   mauvais numéro, j'ai quand même réussi à envoyer ».
   La règle acceptait n'importe quelle suite de 8 à 15 chiffres dès
   qu'elle ne commençait pas par zéro. « 12345678 » passait, et la course
   partait vers un client injoignable — un chauffeur qui ne peut pas
   joindre son client à 5 h du matin, c'est la course perdue ET le client
   sur le trottoir.
   ÉPROUVÉ CONTRE L'ANCIEN CODE : les quatre numéros ajoutés ici y
   passaient tous les quatre. */
for (const faux of ['000000', '061234567', '0812345678',
                    '12345678', '612345678', '1234567890', '+0612345678']) {
  await p.fill('#clientTel', faux);
  /* « Où recevoir votre confirmation ? » est obligatoire depuis le 4/10/2026 (masquée au comptoir). */
  await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
  await p.locator('#btnConfirmer').click(); await p.waitForTimeout(150);
  check('« ' + faux +' » est refusé',
    await p.locator('#ecran-recap').isVisible()
    && await p.locator('#erreurTel').isVisible());
}
/* DEUX MESSAGES DISTINCTS, parce qu'ils appellent deux gestes : un numéro
   ABSENT se remplit, un numéro FAUX se relit. Le même message laisserait le
   client retaper exactement la même chose. */
check('et ce n\'est pas le message « il en manque un »',
  !(await p.locator('#erreurCoordonnees').isVisible()));
/* ON N'IMPOSE PAS L'INDICATIF AUX FRANÇAIS, et cette moitié-là compte
   autant : un client qui tape son propre numéro est le cas le plus
   courant du site, et le lui refuser serait une réservation perdue à
   coup sûr. Sans ces contrôles, un code qui exigerait « + » partout
   passerait au vert. */
for (const bon of ['06 12 34 56 78', '01 45 67 89 01', '+44 7700 900123',
                   '+34 612 345 678', '0034 612 345 678']) {
  /* On interroge le MÊME contrôle que « Confirmer » (telephone.js) sans
     appuyer : depuis que le client ne choisit plus son règlement
     (10/10/2026), plus rien ne retenait la course, et le premier bon numéro
     la faisait partir au milieu de la série. */
  check('« ' + bon + ' » passe', await p.evaluate(t => window.ELA_TEL.telValide(t), bon));
}
await p.fill('#clientTel','06 12 34 56 78');
/* Plus de choix carte / espèces côté client (10/10/2026) : il paie par lien,
   la course part sans qu'on lui demande un mode de règlement. */
/* « Où recevoir votre confirmation ? » est obligatoire depuis le 4/10/2026 (masquée au comptoir). */
await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
await p.locator('#btnConfirmer').click(); await p.waitForTimeout(600);

check('le bon s\'affiche', await p.locator('#ecran-bon').isVisible());
const ref = await p.locator('#bonRef').textContent();
// « ELA », jamais « ASM » : ASM venait du nom du dépôt, pas de la marque.
check('la référence porte le préfixe de la marque', /^ELA-\d{2}-\d{2}-[2-9A-HJKMNP-Z]{5}$/.test(ref), ref);
check('plus aucune référence ASM n\'est créée', !ref.startsWith('ASM'), ref);
/* LE BON NE SE DIT JAMAIS CONFIRMÉ TOUT SEUL. Il dit « Demande reçue » —
   ce qui se passe maintenant — jusqu'à ce qu'un chauffeur soit attribué.
   Laisser croire à une place réservée qui n'existe pas, c'est un client qui
   attend une voiture à 5 h du matin. */
/* SERVEUR COUPÉ, LA TÊTE DU BON LE DIT (15 octobre 2026, audit des quatre
   prompts) : « Demande non transmise » — jamais « Demande reçue », jamais
   « confirmé ». Avant, cette suite exigeait « Demande reçue » ici même,
   c'est-à-dire au-dessus de l'écriteau rouge « n'a pas pu nous être
   transmise » : deux phrases contraires sur le même écran. */
check('le bon ne se dit ni « reçu » ni « confirmé » quand la demande n\'est pas passée',
  !/re[çc]ue/i.test(await p.locator('.bon-etat').textContent())
  && !/confirm/i.test(await p.locator('.bon-etat').textContent())
  && !(await p.locator('.bon-etat').getAttribute('class')).includes('confirme'),
  await p.locator('.bon-etat').textContent());
check('et le bloc du chauffeur n\'existe pas encore',
  await p.locator('#bonConfirme').isHidden());
/* NOUVEAU BON (septembre 2026) : le vrai logo, en image, pas un texte
   recomposé en CSS — « le vrai logo, pas une approximation dessinée ». */
check('le bon porte le vrai logo Elatransfer',
  (await p.locator('.bon-logo').getAttribute('alt')) === 'Elatransfer'
  && /brand-logo\.webp$/.test(await p.locator('.bon-logo').getAttribute('src')));
/* Le logo est chargé PARESSEUSEMENT (20/10/2026) : il ne pèse rien sur
   l'accueil, mais il doit bien s'afficher sur le bon une fois montré. */
await p.waitForFunction(() => { const i = document.querySelector('.bon-logo'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 5000 }).catch(() => {});
check('le logo du bon est chargé paresseusement, et s\'affiche bien sur le bon',
  (await p.locator('.bon-logo').getAttribute('loading')) === 'lazy'
  && await p.evaluate(() => { const i = document.querySelector('.bon-logo'); return i.complete && i.naturalWidth > 0; }));
check('et se nomme pour ce qu\'il est',
  (await p.locator('.bon-sous').textContent()).toLowerCase().includes('bon de réservation'));
/* La phrase dit ce qui se passe MAINTENANT — on cherche un chauffeur —
   plutôt que de renvoyer le client vers WhatsApp : il vient d'y envoyer sa
   demande, le lui répéter n'apprend rien. */
/* Et sa phrase dit la vérité du moment : la réception ne peut pas être vérifiée. Le
   chemin nominal (« nous vérifions la disponibilité d'un chauffeur ») est
   éprouvé par test-nouveau-serveur.mjs, dépôt réussi. */
check('le bon dit que la réception reste à vérifier, pas qu\'on cherche un chauffeur',
  /ne pouvons pas vérifier.*réception/i.test(await p.locator('.bon-note').textContent())
  && !(await p.locator('.bon-note').textContent()).includes('disponibilité'),
  await p.locator('.bon-note').textContent());

// Le message WhatsApp doit rester lisible par « Coller une demande ».
// Le dépôt a échoué : le renvoi devient le seul chemin, et il passe en or.
check('le renvoi devient l\'action principale quand le serveur ne répond pas',
  (await p.locator('#btnRenvoyer').getAttribute('class'))==='bouton',
  await p.locator('#btnRenvoyer').getAttribute('class'));
await p.locator('#btnRenvoyer').click();
await p.waitForTimeout(200);
const liens = await p.evaluate(()=>window.__liens);
check('WhatsApp s\'ouvre sur ce geste', liens.length>0, liens.length+'');
const msg = decodeURIComponent((liens[0]||'').split('text=')[1]||'');
const lignes = msg.split('\n');
// Neuf lignes : passagers, gamme, mode de règlement et prix sur leurs
// propres lignes. C'est Barbaros qui les lit, à 3 h du matin.
check('neuf lignes, pas une de plus', lignes.length===9, lignes.length+'');
check('la référence y est', lignes[0].includes(ref), lignes[0]);
check('les deux premières lignes « … : … » sont les adresses',
  lignes[1].startsWith('Départ : ') && lignes[2].startsWith('Arrivée : '));
check('la date est au format que relit l\'espace exploitant',
  /\d{2}\/\d{2}\/\d{4}\s+\d{1,2}:\d{2}/.test(lignes[3]), lignes[3]);
check('le dernier montant en euros est le prix',
  (msg.match(/(\d[\d\s ]*[.,]\d{2})\s*€/g)||[]).pop().replace(/\s/g,'')==='60,00€');
check('la dernière ligne est « nom — téléphone », sans deux-points',
  lignes[8].includes(' — ') && !lignes[8].includes(' : '), lignes[8]);
check('aucune donnée du client avant la dernière ligne',
  !lignes.slice(0,8).join(' ').includes('Jean Martin'));

// Un seul bouton doré à la fois, et seulement quand il sert : ici le dépôt
// a échoué, donc le renvoi est bien l'unique action en or. Quand le dépôt
// réussit, il repasse en retrait — c'est test-nouveau-serveur.mjs qui le
// vérifie.
check('un seul bouton doré, et c\'est le renvoi',
  (await p.locator('#ecran-bon .bouton').count())===1,
  String(await p.locator('#ecran-bon .bouton').count()));
/* ═══ PLUS RIEN NE FLOTTE PAR-DESSUS LES BOUTONS ═══
   La bulle WhatsApp fixe a été retirée quand l'onglet WhatsApp est arrivé
   dans la barre du bas : les deux étaient le même bouton, et c'est la
   bulle qui recouvrait ce qui passait dessous. Le contrôle ne vise donc
   plus la bulle mais LA RÈGLE — aucun élément fixe ne doit se poser sur un
   bouton du bon, « Renvoyer ma demande » étant le filet du client.
   Il vaut pour tout élément flottant qu'on ajouterait demain. */
const gene = await p.evaluate(()=>{
  const flottants = [...document.querySelectorAll('body *')].filter(el=>{
    const st = getComputedStyle(el);
    return st.position === 'fixed' && st.visibility !== 'hidden'
        && st.display !== 'none' && !el.closest('.barre');
  });
  return [...document.querySelectorAll('#ecran-bon .bouton, #ecran-bon .bouton-fantome')]
    .some(el=>{
      const r = el.getBoundingClientRect();
      return flottants.some(f=>{
        const w = f.getBoundingClientRect();
        if(!w.width || !w.height) return false;
        return r.bottom>w.top && r.top<w.bottom && r.right>w.left && r.left<w.right;
      });
    });
});
check('aucun élément flottant ne recouvre un bouton du bon', !gene);
check('aucun débordement horizontal',
  (await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth))===0);
await p.locator('#btnRetourVehicules').count();
await ctx.close(); await b.close();
console.log('\n=== RÉUSSIS ('+ok.length+') ==='); ok.forEach(t=>console.log('  ✔ '+t));
if(ko.length){console.log('\n=== ÉCHECS ('+ko.length+') ==='); ko.forEach(t=>console.log('  ✘ '+t));}
if(errs.length){console.log('\n=== ERREURS JS ==='); [...new Set(errs)].forEach(e=>console.log('  ! '+e));}
process.exit(ko.length||errs.length?1:0);
