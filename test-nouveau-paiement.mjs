/* =====================================================================
   TEST-NOUVEAU-PAIEMENT.MJS — par lien, avant le départ (10/10/2026)
   ---------------------------------------------------------------------
   DEPUIS LE 10 OCTOBRE 2026 LE CLIENT NE CHOISIT PLUS. Barbaros : « le
   client paie avant quoi qu'il arrive ». Il paie le CHAUFFEUR, par le lien
   que celui-ci envoie et qu'Elatransfer transmet avec la confirmation ; le
   chauffeur se met en route une fois le paiement reçu. Une annulation du
   client n'est pas remboursée. Le COMPTOIR d'hôtel paie aussi par lien
   depuis le 11/10/2026, et les boutons carte / espèces ne sont plus du tout
   dans la page depuis le 14/10/2026 (textes-interdits.mjs).
   Ce qui est verrouillé ici, côté client : plus de boutons, les trois
   règles écrites AVANT « Confirmer », la course part sans choix, le bon et
   le message disent « lien », l'anglais suit. Côté exploitant : le lien
   collé part dans « Prévenir le client » avec le montant et l'heure
   un lien non https est refusé, un service inconnu est signalé, « Payé »
   retire la ligne. Depuis le 11/10/2026 : AUCUNE heure limite ni écriteau
   « Paiement attendu » — le chauffeur part une fois le paiement reçu.

   CE QUI SUIT EST L'HISTOIRE DE LA QUESTION D'AVANT (gardée pour le comptoir) :
   ---------------------------------------------------------------------
   POURQUOI CETTE QUESTION EXISTE. Le prix ne change pas d'un mode à
   l'autre : ce n'est pas un choix commercial, c'est une information de
   PRÉPARATION. Un chauffeur qui apprend en montant que le client règle
   par carte, et qui n'a pas son terminal, se retrouve à chercher un
   distributeur avec un client pressé — et il n'y en a pas dans un
   parking d'aéroport à 5 h du matin.

   Ce qui est verrouillé ici :

   — ON DEMANDE, ON N'EXPLIQUE PAS. Le client répond « carte » ou
     « espèces » ; ce que le chauffeur en fait est notre affaire. Une
     question suivie de sa justification donne l'impression qu'on se
     justifie de la poser.
   — RIEN N'EST PRÉSÉLECTIONNÉ. Cocher « Espèces » par défaut donnerait
     une réponse que le client n'a pas donnée, et c'est exactement le cas
     où le chauffeur arrive sans terminal devant quelqu'un qui n'a pas un
     billet sur lui.
   — LE CHOIX EST OBLIGATOIRE. Sans lui, « Confirmer » ne confirme pas et
     la page dit pourquoi.
   — UN SEUL DES DEUX À LA FOIS, et il se voit : « aria-pressed » porte
     l'état, pas seulement la couleur.
   — LE LIBELLÉ SUIT LA LANGUE DU CLIENT À L'ÉCRAN, et reste en FRANÇAIS
     partout où c'est Barbaros ou son chauffeur qui lit — le message
     WhatsApp et le bon de l'exploitant.
   — LA PLACE DE LA LIGNE DANS LE MESSAGE : avant le prix, pour que le
     dernier montant en euros reste celui de la course. C'est ce que
     relira « Coller une demande ».
   — UNE COURSE ENREGISTRÉE AVANT que ce choix existe reste lisible : on
     affiche un tiret, on n'invente pas un mode de règlement.

   Lancer :  npx http-server -p 8099 -s .
             node test-nouveau-paiement.mjs
   ===================================================================== */
import { chromium } from 'playwright';
import { routerAuth, entrer, SESSION, marquerAccesVerifie } from './banc-exploitant.mjs';
const b = await chromium.launch();
const ok=[],ko=[]; const check=(n,c,d='')=>(c?ok:ko).push(n+(d?' — '+d:''));
const errs=[];
const ctx = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'fr-FR'});
const p = await ctx.newPage();
p.on('pageerror',e=>errs.push(e.message));

await p.route('**://photon.komoot.io/**', r => r.fulfill({contentType:'application/json',body:JSON.stringify({features:[
  {geometry:{coordinates:[2.3376,48.8606]},properties:{name:"Place Vendôme",osm_key:"tourism",osm_value:"attraction",postcode:"75001",city:"Paris",countrycode:"FR"}}]})}));
await p.route('**://api-adresse.data.gouv.fr/**', r => r.fulfill({contentType:'application/json',body:JSON.stringify({features:[
  {geometry:{coordinates:[2.2467,48.9478]},properties:{label:"Argenteuil, 95100 Argenteuil"}}]})}));
/* OpenRouteService passe AVANT OSRM depuis qu'une clé est posée dans la
   page. Sans ce refus, la suite dépendrait du fait qu'il soit injoignable
   d'ici — et sur une machine reliée à Internet elle interrogerait le vrai
   service, avec une vraie distance, et les prix vérifiés plus bas ne
   tomberaient plus juste. On le coupe donc explicitement. */
await p.route('**://api.openrouteservice.org/**', r => r.abort());
await p.route('**://router.project-osrm.org/**', r => r.fulfill({contentType:'application/json',
  body:JSON.stringify({routes:[{distance:24300,duration:2040}]})}));
await p.route('**supabase.co/**', r => r.fulfill({status:201, body:''}));
await ctx.addInitScript(()=>{
  window.__liens = [];
  window.open = (u)=>{ window.__liens.push(u); return null; };
});

await p.goto('http://127.0.0.1:8099/index.html',{waitUntil:'domcontentloaded'});
await p.waitForTimeout(400);
await p.type('#depart','vendome',{delay:10}); await p.waitForTimeout(850);
await p.locator('#departList [role=option]').first().click();
await p.type('#arrivee','argenteuil',{delay:10}); await p.waitForTimeout(850);
await p.locator('#arriveeList [role=option]').first().click();
const d = new Date(Date.now()+3*864e5).toISOString().slice(0,10);
await p.fill('#date', d); await p.fill('#heure','10:00');
await p.locator('#btnVoirPrix').click(); await p.waitForTimeout(1000);
await p.locator('.veh-carte').first().click();
await p.locator('#btnContinuer').click(); await p.waitForTimeout(300);

// ---- Plus de question : la règle, écrite avant « Confirmer » ----
check('les boutons carte / espèces n\'existent plus dans la page',
  (await p.locator('[data-paiement]').count()) === 0);
/* CACHÉS NE SUFFIT PAS (12/10/2026) : un outil qui lit le code de la page
   — un audit, un moteur de recherche — ne voit pas la règle CSS qui cache,
   et lisait « Carte bancaire / Espèces / Aucun paiement en ligne » comme si
   le site proposait encore de payer à bord. On lit donc la SOURCE servie. */
const source = await (await p.request.get(p.url().split('?')[0])).text();
const vieux = ['Aucun paiement en ligne', 'No online payment', 'data-paiement=', 'Indiquez comment vous réglerez', 'Tell us how you will pay']
  .filter(m => source.includes(m));
check('la page servie ne porte plus aucun texte de l\'ancien règlement à bord', vieux.length === 0, vieux.join(' · '));
/* TROIS PHRASES QUI SE LISAIENT COMME UN PAIEMENT À BORD (12/10/2026) :
   le titre du bloc, la note de la page du QR easyHotel et l'étape 2 du
   comptoir. On lit les fichiers sources, deux langues comprises. */
{ const { readFileSync } = await import('node:fs');
  const lire = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
  const ambigus = [
    ['index.html', /payez directement votre chauffeur|pay your chauffeur directly/i],
    ['sites/easyhotel-client/index.html', /Paiement au chauffeur|Pay the driver/i],
    ['hotel-engine-polish.js', /prix ferme et le règlement|fixed price and payment method/i],
  ].filter(([f, re]) => re.test(lire(f))).map(([f]) => f);
  check('plus aucune phrase qui laisse croire à un paiement à bord', ambigus.length === 0, ambigus.join(' · '));
  check('le bloc de paiement s\'intitule « Paiement »',
    (await p.locator('#blocPaiement .bloc-titre').textContent()).trim() === 'Paiement'); }
check('le bloc dit « par lien de paiement, avant le départ »',
  await p.locator('#paiementLien').isVisible()
  && /lien de paiement, avant le départ/i.test(await p.locator('#paiementLien').innerText()));
const regles = await p.locator('#paiementLien li').allInnerTexts();
check('les deux règles sont écrites : lien avec la confirmation, on paie puis le chauffeur part',
  regles.length === 2 && /confirmer/.test(regles[0]) && /lien de paiement/.test(regles[0])
  && /se met en route/.test(regles[1]), regles.join(' | '));
/* NI ANNULATION NI GARANTIE AVANT « CONFIRMER » (11/10/2026, Barbaros) :
   la règle d'annulation part avec le lien de paiement, le remboursement
   d'une course non assurée reste aux seules CGV. */
check('le récapitulatif ne parle pas de remboursement',
  !/rembours/i.test(regles.join(' ')), regles.join(' | '));
/* AUCUN DÉLAI (11/10/2026, Barbaros) : « tu commandes, je confirme avec le
   lien, tu paies, le chauffeur arrive ». Ni heure limite, ni « 2 h ». */
check('aucune heure limite n\'est annoncée au client',
  !/\b2 h\b|22 h|au plus tard|heure limite/.test(regles.join(' ')), regles.join(' | '));
check('le numéro pour un départ immédiat est dans le bloc, et il se compose',
  (await p.locator('#paiementLien a[href="tel:+33759312433"]').count()) === 1);
/* LA RÈGLE EST LUE AVANT LE BOUTON : une règle de non-remboursement lue
   après coup ne protège personne. On compare les positions à l'écran. */
const posRegle = await p.evaluate(()=>({
  r: document.getElementById('paiementLien').getBoundingClientRect().top + scrollY,
  b: document.getElementById('btnConfirmer').getBoundingClientRect().top + scrollY }));
check('la règle est au-dessus de « Confirmer »', posRegle.r < posRegle.b, JSON.stringify(posRegle));
check('le bloc ne parle pas du terminal du chauffeur',
  !(await p.locator('#blocPaiement').innerText()).toLowerCase().includes('terminal'));
check('le titre du paiement affirme, il n\'interroge pas',
  !/[?？]\s*$/.test(await p.locator('#blocPaiement .bloc-titre').textContent()),
  await p.locator('#blocPaiement .bloc-titre').textContent());
/* « Aucun paiement en ligne » était VRAI avec le paiement à bord ; il est
   devenu faux. Il ne doit plus se lire nulle part sur le récapitulatif. */
const foisEnLigne = await p.evaluate(()=>
  (document.getElementById('ecran-recap').innerText.match(/paiement en ligne/gi) || []).length);
check('« aucun paiement en ligne » n\'est plus écrit sur le récapitulatif',
  foisEnLigne === 0, foisEnLigne + ' fois');

// ---- La course part sans choix ----
await p.fill('#clientNom','Jean Martin'); await p.fill('#clientTel','06 12 34 56 78');
await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
await p.locator('#btnConfirmer').click(); await p.waitForTimeout(800);
check('la course part sans qu\'on demande un mode de règlement', await p.locator('#ecran-bon').isVisible());
check('aucun refus « indiquez comment vous réglerez »', (await p.locator('#erreurPaiement').count()) === 0);
check('le bon dit « Par lien, avant le départ »',
  (await p.locator('#bonPaiement').textContent())==='Par lien, avant le départ',
  await p.locator('#bonPaiement').textContent());
const enregistre = await p.evaluate(()=>{ const l = JSON.parse(localStorage.getItem('ela_courses')||'[]'); return l[l.length-1] || {}; });
check('la course enregistrée porte « lien »', enregistre.paiement === 'lien', String(enregistre.paiement));

// ---- Le message à Barbaros ----
await p.locator('#btnRenvoyer').click(); await p.waitForTimeout(300);
const msg = decodeURIComponent((await p.evaluate(()=>window.__liens[0])).split('text=')[1]);
const L = msg.split('\n');
check('le message porte la ligne « Paiement : Lien de paiement »',
  L.some(x=>x==='Paiement : Lien de paiement, avant le départ'), L.join(' | '));
check('elle est posée AVANT le prix, pour ne pas voler le dernier montant',
  L.findIndex(x=>x.startsWith('Paiement :')) < L.findIndex(x=>x.startsWith('Prix :')));
check('le dernier montant en euros reste le prix de la course',
  (msg.match(/(\d[\d\s ]*[.,]\d{2})\s*€/g)||[]).pop().replace(/\s/g,'')==='60,00€');
check('la dernière ligne reste « nom — téléphone »',
  L[L.length-1]==='Jean Martin — 06 12 34 56 78', L[L.length-1]);
/* « Coller une demande » relit ce même message : il doit y retrouver « lien ». */
const relu = await p.evaluate(m => window.ELA_INTAKE.lireDemande(m,
  [{cle:"berline",nom:"Berline"},{cle:"van",nom:"Van"}]), msg).catch(e => ({ erreur: String(e) }));
check('le lecteur de demandes relit « lien »', relu && relu.paiement === 'lien', JSON.stringify(relu && (relu.erreur || relu.paiement)));

// ---- En anglais : le client lit sa langue, Barbaros lit le français ----
await p.evaluate(()=>localStorage.removeItem('ela_courses'));
await p.goto('http://127.0.0.1:8099/index.html',{waitUntil:'domcontentloaded'});
await p.waitForTimeout(400);
await p.locator('.langues button[data-langue="en"]').click(); await p.waitForTimeout(200);
await p.type('#depart','vendome',{delay:10}); await p.waitForTimeout(850);
await p.locator('#departList [role=option]').first().click();
await p.type('#arrivee','argenteuil',{delay:10}); await p.waitForTimeout(850);
await p.locator('#arriveeList [role=option]').first().click();
await p.fill('#date', d); await p.fill('#heure','10:00');
await p.locator('#btnVoirPrix').click(); await p.waitForTimeout(1000);
await p.locator('.veh-carte').first().click();
await p.locator('#btnContinuer').click(); await p.waitForTimeout(300);
const blocEn = await p.locator('#blocPaiement').innerText();
check('tout le bloc du paiement parle anglais',
  !/[àéèêîôûç]/i.test(blocEn) && /payment link/i.test(blocEn) && !/refund/i.test(blocEn)
  && /sets off/i.test(blocEn) && /by phone/i.test(blocEn),
  blocEn.replace(/\n/g,' | '));
await p.fill('#clientNom','John Smith'); await p.fill('#clientTel','+44 7700 900000');
await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
await p.locator('#btnConfirmer').click(); await p.waitForTimeout(800);
check('le bon anglais affiche « By link, before departure »',
  (await p.locator('#bonPaiement').textContent())==='By link, before departure',
  await p.locator('#bonPaiement').textContent());
await p.evaluate(()=>{ window.__liens = []; });
await p.locator('#btnRenvoyer').click(); await p.waitForTimeout(300);
const msgEn = decodeURIComponent((await p.evaluate(()=>window.__liens[0])).split('text=')[1]);
check('mais le message à Barbaros reste en français',
  msgEn.includes('Paiement : Lien de paiement, avant le départ'),
  msgEn.split('\n').find(x=>x.startsWith('Paiement')));

// ---- Côté exploitant ----
/* Les dates se composent dans le fuseau du navigateur, comme la page. */
const jourDans = n => { const x = new Date(Date.now() + n*864e5);
  return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); };
const dansH = h => { const x = new Date(Date.now() + h*3600e3);
  return { date: x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'),
           heure: String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0') }; };
const course = (ref, extra, co) => Object.assign({
  ref, statut:"attente", cree:(() => { const x = new Date(); x.setHours(12, 0, 0, 0); return x.toISOString(); })(),
  course:Object.assign({ depart:"Place Vendôme, 75001 Paris", arrivee:"Argenteuil, 95100 Argenteuil",
           date:"2026-09-20", heure:"10:00", vehicule:"Berline", vehiculeCle:"berline",
           passagers:"2 passagers · 1 bagage", vol:"" }, co || {}),
  client:{ nom:"Jean Martin", telephone:"06 12 34 56 78" },
  prix:{ total:70, ht:63.64, tva:6.36 }
}, extra);
const LIEN = { paiement:"lien", paiementNom:"Lien de paiement, avant le départ" };
const CH = { chauffeur:{ nom:"Mehmet", telephone:"06 11 22 33 44" } };
const ctx2 = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'fr-FR'});
const p2 = await ctx2.newPage();
p2.on('pageerror',e=>errs.push(e.message));
await p2.route('**supabase.co/**', r => r.abort());
await routerAuth(p2);
await ctx2.addInitScript(marquerAccesVerifie, SESSION);
await ctx2.addInitScript(()=>{ window.__liens = []; window.open = (u)=>{ window.__liens.push(u); return null; }; });
await ctx2.addInitScript((liste)=>{
  if(!sessionStorage.getItem('__pose')){
    localStorage.setItem('ela_bookings', JSON.stringify(liste));
    sessionStorage.setItem('__pose','1');
  }
}, [course("ELA-26-09-0001",{paiement:"carte", paiementNom:"Carte bancaire"}),
    course("ELA-26-09-0002",{}),
    course("ELA-26-10-LIEN1",Object.assign({statut:"confirmee"},LIEN,CH),{date:jourDans(1), heure:"15:00"})]);
await p2.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
await p2.waitForTimeout(700);
/* Le bon se rouvre par la recherche du tableau de bord : c'est le geste réel. */
async function ouvrirBon(ref){
  if(await p2.locator('#ecran-bord-bon').isVisible()){ await p2.locator('#btnRetourBord').click(); await p2.waitForTimeout(250); }
  await p2.evaluate(r => { const c = document.querySelector('[data-ref="'+r+'"]'); if(c) c.click(); }, ref);
  await p2.waitForTimeout(250);
  if(!(await p2.locator('#ecran-bord-bon').isVisible())){
    for(const f of ['attente','confirmee','realisee']){
      await p2.locator('.compteur[data-filtre="'+f+'"]').click(); await p2.waitForTimeout(150);
      const n = await p2.locator('.demande, .course-bord').filter({ hasText: ref.slice(-5) }).count();
      if(n){ await p2.locator('.demande, .course-bord').filter({ hasText: ref.slice(-5) }).first().click(); break; }
    }
    await p2.waitForTimeout(250);
  }
  return (await p2.locator('#bbRef').textContent()) === ref;
}
check('ancienne course : le bon de l\'exploitant porte son mode de règlement',
  await ouvrirBon("ELA-26-09-0001") && (await p2.locator('#bbPaiement').textContent())==='Carte bancaire',
  await p2.locator('#bbPaiement').textContent());
check('… et ne propose pas de lien (réglée à bord)', !(await p2.locator('#blocLienPaiement').isVisible()));
check('une course enregistrée avant le choix reste lisible : un tiret, pas une invention',
  await ouvrirBon("ELA-26-09-0002") && (await p2.locator('#bbPaiement').textContent())==='—',
  await p2.locator('#bbPaiement').textContent());

/* PAS D'ÉCRITEAU « PAIEMENT ATTENDU » (11/10/2026, Barbaros : « chaque client
   qui réserve paie »). Il ne doit plus exister. */
check('aucun écriteau « Paiement attendu » sur le tableau de bord',
  (await p2.locator('#bordPaiement').count()) === 0
  && !/Paiement attendu/.test(await p2.locator('#ecran-bord').innerText()));
check('le bon de la course payable par lien s\'ouvre', await ouvrirBon("ELA-26-10-LIEN1"));
check('le bon montre le bloc « Paiement du client »', await p2.locator('#blocLienPaiement').isVisible());

// Un lien non https est refusé, et rien ne part.
await p2.fill('#bbLienPaiement', 'http://pay.sumup.com/b2c/ABC');
check('un lien non https est signalé', await p2.locator('#bbLienAlerte').isVisible()
  && /https/.test(await p2.locator('#bbLienAlerte').textContent()));
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(250);
check('… et « Prévenir le client » n\'envoie rien', (await p2.evaluate(()=>window.__liens.length))===0);
// Un service inconnu est signalé, sans bloquer.
await p2.fill('#bbLienPaiement', 'https://paie-moi.example/x');
check('un service de paiement inconnu est signalé', await p2.locator('#bbLienAlerte').isVisible()
  && /inconnu/.test(await p2.locator('#bbLienAlerte').textContent()));
// Le bon lien part, avec le montant.
await p2.fill('#bbLienPaiement', 'https://pay.sumup.com/b2c/QWERTY');
check('un lien SumUp ne déclenche aucune alerte', !(await p2.locator('#bbLienAlerte').isVisible()));
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(300);
const envoi = await p2.evaluate(()=>window.__liens[0] || '');
const conf = decodeURIComponent(envoi.split('text=')[1] || '');
check('« Prévenir le client » écrit le lien de paiement', conf.includes('Lien de paiement : https://pay.sumup.com/b2c/QWERTY'), conf.replace(/\n/g,' | '));
check('… avec le montant, et sans heure limite',
  conf.includes('Paiement à votre chauffeur : 70,00 €. Votre chauffeur se met en route dès réception.')
  && !/avant \d\d:\d\d|annulée/.test(conf), conf.split('\n').find(x=>x.startsWith('Paiement')));
check('… et dit que l\'argent va au chauffeur, pas à Elatransfer', /Paiement à votre chauffeur/.test(conf));
check('… et dit la règle d\'annulation au moment où le client paie, sans annoncer de garantie',
  /annulation de votre part, le paiement n'est pas remboursé/.test(conf) && !/totalité/.test(conf), conf.replace(/\n/g,' | '));
const lienGarde = await p2.evaluate(()=>{ const c = JSON.parse(localStorage.getItem('ela_bookings')||'[]').find(x=>x.ref==='ELA-26-10-LIEN1'); return c && c.lienPaiement; });
check('le lien est enregistré sur la course', lienGarde === 'https://pay.sumup.com/b2c/QWERTY', String(lienGarde));
// « Payé » : la course ne réclame plus rien.
await p2.locator('#bbPaye').check(); await p2.waitForTimeout(250);
const paye = await p2.evaluate(()=>{ const c = JSON.parse(localStorage.getItem('ela_bookings')||'[]').find(x=>x.ref==='ELA-26-10-LIEN1'); return c && c.paye; });
check('« Payé » s\'enregistre sur la course', !!paye, String(paye));
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(300);
const conf2 = decodeURIComponent(((await p2.evaluate(()=>window.__liens[0])) || '').split('text=')[1] || '');
check('une course payée ne réclame plus de paiement', conf2 && !/Lien de paiement/.test(conf2), conf2.replace(/\n/g,' | '));
check('aucun débordement horizontal dans l\'admin',
  (await p2.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth))===0);

check('aucun débordement horizontal',
  (await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth))===0);

await ctx2.close(); await ctx.close(); await b.close();

/* « PUIS-JE ANNULER ? » A ANNONCÉ L'ANCIEN BARÈME (gratuit à plus de 24 h,
   30 %, 50 %) un jour entier après le passage au lien, sur l'accueil et les
   trois pages de service. Puis la question a été RETIRÉE (11/10/2026,
   Barbaros : « ça sert à rien ») : l'annulation n'est dite qu'aux CGV
   (art. 7) et dans le message qui porte le lien. Elle ne revient pas. */
{
  const { readFileSync } = await import('node:fs');
  for (const f of ['index.html','chauffeur-prive-paris.html','transfert-cdg-paris.html','transfert-orly-paris.html','transfert-disneyland-paris.html']) {
    const s = readFileSync(new URL('./' + f, import.meta.url), 'utf8');
    check(`${f} : la question « Puis-je annuler ? » n'est plus affichée`,
      !/Puis-je annuler|Can I cancel/.test(s) && !/faq3/.test(s));
  }
}
console.log('\n=== RÉUSSIS ('+ok.length+') ==='); ok.forEach(t=>console.log('  ✔ '+t));
if(ko.length){console.log('\n=== ÉCHECS ('+ko.length+') ==='); ko.forEach(t=>console.log('  ✘ '+t));}
if(errs.length){console.log('\n=== ERREURS JS ==='); [...new Set(errs)].forEach(e=>console.log('  ! '+e));}
process.exit(ko.length||errs.length?1:0);
