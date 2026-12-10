/* =====================================================================
   TEST-NOUVEAU-PAIEMENT.MJS — réservez maintenant, payez à bord (12/2026)
   ---------------------------------------------------------------------
   LA RÈGLE (décembre 2026) : le client envoie une demande sans paiement ni
   acompte ; Elatransfer attribue un chauffeur et confirme ; le client règle
   ce chauffeur À BORD, par carte bancaire ou en espèces. Le départ ne
   dépend d'aucun paiement anticipé. Elle remplace le paiement par lien,
   avant le départ (10/10–décembre 2026).
   Ce qui est verrouillé ici, côté client : pas de bouton à choisir, la
   règle écrite AVANT « Envoyer ma demande », aucune phrase du lien, la
   course part en « bord », le bon et le message le disent, l'anglais suit.
   Côté exploitant : une course à bord se CONFIRME sans lien ni paiement ;
   sa confirmation au client dit « à bord » et ne porte aucun lien ;
   « Payé » est un geste à part — confirmée ne veut pas dire payée. Les
   courses réservées sous la règle du lien GARDENT leur lien, leurs
   contrôles et leur message (historique préservé).
   La nuit : une demande programmée entre 22 h et 7 h (Paris) pour un départ
   avant 8 h porte une phrase sous l'heure, sans être refusée.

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

// ---- La règle, écrite avant « Envoyer ma demande » ----
check('aucun bouton de mode de paiement à choisir',
  (await p.locator('[data-paiement]').count()) === 0);
/* On lit la SOURCE servie : un outil qui lit le code (audit, moteur de
   recherche) ne voit pas la règle CSS qui cache. */
const source = await (await p.request.get(p.url().split('?')[0])).text();
const vieux = ['Aucun paiement en ligne', 'No online payment', 'data-paiement=',
  'Par lien de paiement, avant le départ', 'se met en route dès que le paiement',
  'Vous payez, votre chauffeur se met en route', 'payé à l\'avance par lien']
  .filter(m => source.includes(m));
check('la page servie ne porte plus aucune promesse du paiement par lien', vieux.length === 0, vieux.join(' · '));
check('le bloc de paiement s\'intitule « Paiement »',
  (await p.locator('#blocPaiement .bloc-titre').textContent()).trim() === 'Paiement');
const blocFr = await p.locator('#paiementLien').innerText();
check('le bloc dit « Réservez maintenant, payez à bord »',
  await p.locator('#paiementLien').isVisible() && /payez à bord/i.test(blocFr), blocFr.replace(/\n/g,' | '));
const regles = await p.locator('#paiementLien li').allInnerTexts();
check('les deux règles : confirmée après attribution d\'un chauffeur, réglée au chauffeur par carte ou espèces, sans acompte',
  regles.length === 2 && /confirmée par Elatransfer/.test(regles[0]) && /chauffeur/.test(regles[0])
  && /carte bancaire ou en espèces/.test(regles[1]) && /acompte/.test(regles[1]), regles.join(' | '));
check('le récapitulatif ne parle ni de lien ni de paiement avant le départ',
  !/lien|avant le départ|se met en route/i.test(await p.locator('#ecran-recap').innerText()));
check('aucune heure limite de paiement n\'est annoncée',
  !/\b2 h\b|au plus tard|heure limite/.test(regles.join(' ')), regles.join(' | '));
check('le numéro pour un départ immédiat est dans le bloc, et il se compose',
  (await p.locator('#paiementLien a[href="tel:+33759312433"]').count()) === 1);
const posRegle = await p.evaluate(()=>({
  r: document.getElementById('paiementLien').getBoundingClientRect().top + scrollY,
  b: document.getElementById('btnConfirmer').getBoundingClientRect().top + scrollY }));
check('la règle est au-dessus du bouton d\'envoi', posRegle.r < posRegle.b, JSON.stringify(posRegle));
check('le titre du paiement affirme, il n\'interroge pas',
  !/[?？]\s*$/.test(await p.locator('#blocPaiement .bloc-titre').textContent()));
/* UNE DEMANDE N'EST PAS UNE RÉSERVATION CONFIRMÉE : la ligne sous le bouton
   le dit avant l'envoi. */
check('sous le bouton : aucun acompte, confirmée après attribution d\'un chauffeur',
  /acompte/.test(await p.locator('[data-t="confirmer_note"]').innerText())
  && /après attribution/.test(await p.locator('[data-t="confirmer_note"]').innerText()));

// ---- La course part sans choix ----
await p.fill('#clientNom','Jean Martin'); await p.fill('#clientTel','06 12 34 56 78');
await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
await p.locator('#btnConfirmer').click(); await p.waitForTimeout(800);
check('la course part sans qu\'on demande un mode de règlement', await p.locator('#ecran-bon').isVisible());
check('le bon dit « À bord — directement au chauffeur »',
  (await p.locator('#bonPaiement').textContent())==='À bord — directement au chauffeur',
  await p.locator('#bonPaiement').textContent());
/* Une demande envoyée n'est jamais présentée comme confirmée : le bon dit
   « Prix annoncé », jamais « Prix ferme » ni « Transfert confirmé ». */
{ const bon = await p.locator('#ecran-bon').innerText();
  check('le bon ne présente pas la demande comme confirmée',
    /Prix annoncé/i.test(bon) && !/Prix ferme|Transfert confirmé/i.test(bon), bon.replace(/\n/g,' | ')); }
const enregistre = await p.evaluate(()=>{ const l = JSON.parse(localStorage.getItem('ela_courses')||'[]'); return l[l.length-1] || {}; });
check('la course enregistrée porte « bord »', enregistre.paiement === 'bord', String(enregistre.paiement));
check('… et rien qui ressemble à un lien ou à un paiement', !enregistre.lienPaiement && !enregistre.paye);

// ---- Le message à Barbaros ----
await p.locator('#btnRenvoyer').click(); await p.waitForTimeout(300);
const msg = decodeURIComponent((await p.evaluate(()=>window.__liens[0])).split('text=')[1]);
const L = msg.split('\n');
check('le message porte la ligne « Paiement : À bord »',
  L.some(x=>x==='Paiement : À bord — directement au chauffeur (carte ou espèces)'), L.join(' | '));
check('elle est posée AVANT le prix, pour ne pas voler le dernier montant',
  L.findIndex(x=>x.startsWith('Paiement :')) < L.findIndex(x=>x.startsWith('Prix :')));
check('le dernier montant en euros reste le prix de la course',
  (msg.match(/(\d[\d\s ]*[.,]\d{2})\s*€/g)||[]).pop().replace(/\s/g,'')==='60,00€');
check('la dernière ligne reste « nom — téléphone »',
  L[L.length-1]==='Jean Martin — 06 12 34 56 78', L[L.length-1]);
/* « Coller une demande » relit ce même message : « à bord » d'abord, même
   si la ligne contient aussi « carte ». Un ancien message garde « lien ». */
const lire = m => p.evaluate(m => window.ELA_INTAKE.lireDemande(m,
  [{cle:"berline",nom:"Berline"},{cle:"van",nom:"Van"}]), m).catch(e => ({ erreur: String(e) }));
const relu = await lire(msg);
check('le lecteur de demandes relit « bord »', relu && relu.paiement === 'bord', JSON.stringify(relu && (relu.erreur || relu.paiement)));
const reluVieux = await lire(msg.replace(/Paiement : .*/, 'Paiement : Lien de paiement, avant le départ'));
check('… et relit encore « lien » dans un ancien message', reluVieux && reluVieux.paiement === 'lien', JSON.stringify(reluVieux && reluVieux.paiement));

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
check('tout le bloc du paiement parle anglais : pay on board, card or cash, no deposit',
  !/[àéèêîôûç]/i.test(blocEn) && /pay on board/i.test(blocEn) && /card or cash/i.test(blocEn)
  && /no deposit/i.test(blocEn) && !/payment link/i.test(blocEn) && /by phone/i.test(blocEn),
  blocEn.replace(/\n/g,' | '));
await p.fill('#clientNom','John Smith'); await p.fill('#clientTel','+44 7700 900000');
await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
await p.locator('#btnConfirmer').click(); await p.waitForTimeout(800);
check('le bon anglais affiche « On board — directly to the chauffeur »',
  (await p.locator('#bonPaiement').textContent())==='On board — directly to the chauffeur',
  await p.locator('#bonPaiement').textContent());
await p.evaluate(()=>{ window.__liens = []; });
await p.locator('#btnRenvoyer').click(); await p.waitForTimeout(300);
const msgEn = decodeURIComponent((await p.evaluate(()=>window.__liens[0])).split('text=')[1]);
check('mais le message à Barbaros reste en français',
  msgEn.includes('Paiement : À bord — directement au chauffeur (carte ou espèces)'),
  msgEn.split('\n').find(x=>x.startsWith('Paiement')));

// ---- Côté exploitant ----
const jourDans = n => { const x = new Date(Date.now() + n*864e5);
  return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); };
const course = (ref, extra, co) => Object.assign({
  ref, statut:"attente", cree:(() => { const x = new Date(); x.setHours(12, 0, 0, 0); return x.toISOString(); })(),
  course:Object.assign({ depart:"Place Vendôme, 75001 Paris", arrivee:"Argenteuil, 95100 Argenteuil",
           date:"2026-09-20", heure:"10:00", vehicule:"Berline", vehiculeCle:"berline",
           passagers:"2 passagers · 1 bagage", vol:"" }, co || {}),
  client:{ nom:"Jean Martin", telephone:"06 12 34 56 78" },
  prix:{ total:70, ht:63.64, tva:6.36 }
}, extra);
const LIEN = { paiement:"lien", paiementNom:"Lien de paiement, avant le départ" };
const BORD = { paiement:"bord", paiementNom:"À bord — directement au chauffeur (carte ou espèces)" };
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
    course("ELA-26-10-LIEN1",Object.assign({statut:"confirmee"},LIEN,CH),{date:jourDans(1), heure:"15:00"}),
    course("ELA-26-12-BORD1",Object.assign({},BORD),{date:jourDans(2), heure:"09:00"}),
    course("ELA-26-12-TAC01",Object.assign({statut:"confirmee"},BORD,CH),{date:jourDans(3), heure:"10:00", tarifAConfirmer:true})]);
await p2.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
await p2.waitForTimeout(700);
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
const stocke = ref => p2.evaluate(r => JSON.parse(localStorage.getItem('ela_bookings')||'[]').find(x=>x.ref===r) || {}, ref);
check('ancienne course : le bon de l\'exploitant porte son mode de règlement',
  await ouvrirBon("ELA-26-09-0001") && (await p2.locator('#bbPaiement').textContent())==='Carte bancaire',
  await p2.locator('#bbPaiement').textContent());
check('… et ne propose ni lien ni case « Payé »', !(await p2.locator('#blocLienPaiement').isVisible()));
check('une course enregistrée avant le choix reste lisible : un tiret, pas une invention',
  await ouvrirBon("ELA-26-09-0002") && (await p2.locator('#bbPaiement').textContent())==='—',
  await p2.locator('#bbPaiement').textContent());
check('aucun écriteau « Paiement attendu » sur le tableau de bord',
  (await p2.locator('#bordPaiement').count()) === 0
  && !/Paiement attendu/.test(await p2.locator('#ecran-bord').innerText()));

/* LA COURSE À BORD SE CONFIRME SANS LIEN NI PAIEMENT. Le chauffeur et le
   prix restent exigés (refusConfirmation) ; rien d'autre. */
check('le bon de la course à bord s\'ouvre', await ouvrirBon("ELA-26-12-BORD1"));
check('… le bloc « Paiement du client » dit « à bord », sans champ de lien',
  await p2.locator('#blocLienPaiement').isVisible() && !(await p2.locator('#bbChampLien').isVisible())
  && /À bord, directement au chauffeur/.test(await p2.locator('#bbLimitePaiement').textContent()),
  await p2.locator('#bbLimitePaiement').textContent());
await p2.locator('#btnConfirmerCourse').click(); await p2.waitForTimeout(250);
check('sans chauffeur, « Confirmer » refuse encore', (await stocke("ELA-26-12-BORD1")).statut === 'attente');
await p2.fill('#bbChauffeurNom', 'Mehmet'); await p2.fill('#bbChauffeurTel', '06 11 22 33 44');
await p2.locator('#btnConfirmerCourse').click(); await p2.waitForTimeout(400);
const confirmee = await stocke("ELA-26-12-BORD1");
check('avec un chauffeur et un prix, elle se confirme sans lien ni paiement',
  confirmee.statut === 'confirmee' && !confirmee.lienPaiement, confirmee.statut);
check('… et confirmée ne veut pas dire payée', !confirmee.paye, String(confirmee.paye));
check('… le pense-bête « client pas prévenu » ne parle pas de lien',
  await ouvrirBon("ELA-26-12-BORD1") && !/lien de paiement|ne part pas/i.test(await p2.locator('#bbAPrevenir').textContent()),
  await p2.locator('#bbAPrevenir').textContent());
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(300);
const confBord = decodeURIComponent(((await p2.evaluate(()=>window.__liens[0])) || '').split('text=')[1] || '');
check('« Prévenir le client » dit « à bord » et ne porte aucun lien de paiement',
  /Paiement : à bord, directement au chauffeur, par carte ou en espèces\./.test(confBord)
  && !/Lien de paiement|se met en route|rembours/i.test(confBord), confBord.replace(/\n/g,' | '));
await p2.locator('#bbPaye').check(); await p2.waitForTimeout(250);
check('« Payé » reste un geste à part, enregistré sur la course', !!(await stocke("ELA-26-12-BORD1")).paye);
check('… et le statut ne bouge pas', (await stocke("ELA-26-12-BORD1")).statut === 'confirmee');

/* L'HISTORIQUE : une course réservée sous la règle du lien garde tout. */
check('le bon de la course payable par lien s\'ouvre', await ouvrirBon("ELA-26-10-LIEN1"));
check('le bon montre le champ du lien', await p2.locator('#blocLienPaiement').isVisible()
  && await p2.locator('#bbChampLien').isVisible());
await p2.fill('#bbLienPaiement', 'http://pay.sumup.com/b2c/ABC');
check('un lien non https est signalé', await p2.locator('#bbLienAlerte').isVisible()
  && /https/.test(await p2.locator('#bbLienAlerte').textContent()));
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(250);
check('… et « Prévenir le client » n\'envoie rien', (await p2.evaluate(()=>window.__liens.length))===0);
await p2.fill('#bbLienPaiement', 'https://paie-moi.example/x');
check('un service de paiement inconnu est signalé', await p2.locator('#bbLienAlerte').isVisible()
  && /inconnu/.test(await p2.locator('#bbLienAlerte').textContent()));
await p2.fill('#bbLienPaiement', 'https://pay.sumup.com/b2c/QWERTY');
check('un lien SumUp ne déclenche aucune alerte', !(await p2.locator('#bbLienAlerte').isVisible()));
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(300);
const conf = decodeURIComponent(((await p2.evaluate(()=>window.__liens[0])) || '').split('text=')[1] || '');
check('course « lien » : « Prévenir le client » écrit encore son lien, avec le montant',
  conf.includes('Lien de paiement : https://pay.sumup.com/b2c/QWERTY') && conf.includes('70,00 €'), conf.replace(/\n/g,' | '));
check('… et pas la ligne « à bord »', !/Paiement : à bord/.test(conf));

check('le lien est enregistré sur la course', (await stocke("ELA-26-10-LIEN1")).lienPaiement === 'https://pay.sumup.com/b2c/QWERTY');
await p2.locator('#bbPaye').check(); await p2.waitForTimeout(250);
check('« Payé » s\'enregistre sur la course', !!(await stocke("ELA-26-10-LIEN1")).paye);
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(300);
const conf2 = decodeURIComponent(((await p2.evaluate(()=>window.__liens[0])) || '').split('text=')[1] || '');
check('une course payée ne réclame plus de paiement', conf2 && !/Lien de paiement/.test(conf2), conf2.replace(/\n/g,' | '));

/* L'EXCEPTION DU LIEN (10 décembre 2026, Barbaros) : un lien d'avance ne
   s'offre QUE sur une demande « Tarif à confirmer », au cas par cas. Collé,
   il part dans le message, avec l'annulation gratuite (CGV art. 7) — jamais
   la phrase de non-remboursement de la période du lien obligatoire. */
check('« Tarif à confirmer » : le bon propose le champ du lien', await ouvrirBon("ELA-26-12-TAC01")
  && await p2.locator('#bbChampLien').isVisible());
await p2.fill('#bbLienPaiement', 'https://pay.sumup.com/b2c/TAC01');
await p2.evaluate(()=>{ window.__liens = []; });
await p2.locator('#btnPrevenirClient').click(); await p2.waitForTimeout(300);
const confTac = decodeURIComponent(((await p2.evaluate(()=>window.__liens[0])) || '').split('text=')[1] || '');
check('… collé, le lien part dans le message, avec la règle des 48 h',
  confTac.includes('Lien de paiement : https://pay.sumup.com/b2c/TAC01') && /Annulation jusqu'à 48 h avant la prise en charge : le paiement vous est remboursé/.test(confTac)
  && !/n'est pas remboursé|Paiement : à bord/.test(confTac), confTac.replace(/\n/g,' | '));
check('une course à bord ordinaire ne propose toujours aucun lien', await ouvrirBon("ELA-26-12-BORD1")
  && !(await p2.locator('#bbChampLien').isVisible()));
check('aucun débordement horizontal dans l\'admin',
  (await p2.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth))===0);

check('aucun débordement horizontal',
  (await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth))===0);

/* ---- LA NUIT : UNE PHRASE SOUS L'HEURE, JAMAIS UN REFUS ----
   L'horloge est figée à Paris. À 23 h 30, un départ le lendemain à 5 h 30
   ne sera lu qu'à 7 h : la phrase s'affiche, le bouton reste actif. À
   10 h le lendemain, rien. À 15 h, rien non plus, même pour 5 h 30. */
{
  const ctx3 = await b.newContext({viewport:{width:390,height:844},locale:'fr-FR',timezoneId:'Europe/Paris'});
  const p3 = await ctx3.newPage();
  p3.on('pageerror',e=>errs.push(e.message));
  await p3.route('**supabase.co/**', r => r.fulfill({status:201, body:''}));
  const essai = async (maintenant, date, heure) => {
    await p3.clock.setFixedTime(new Date(maintenant));
    await p3.goto('http://127.0.0.1:8099/index.html',{waitUntil:'domcontentloaded'});
    await p3.waitForTimeout(300);
    await p3.fill('#date', date); await p3.fill('#heure', heure);
    await p3.locator('#heure').dispatchEvent('change'); await p3.waitForTimeout(100);
    return { visible: await p3.locator('#noteAssistance').isVisible(),
             texte: (await p3.locator('#noteAssistance').textContent()) || '',
             refus: await p3.locator('#heurePassee').isVisible() };
  };
  const a = await essai('2026-12-09T23:30:00+01:00', '2026-12-10', '05:30');
  check('la nuit, un départ avant 8 h porte la phrase « lue à partir de 7 h »',
    a.visible && /à partir de 7/.test(a.texte) && /réservez la veille avant 22/.test(a.texte), a.texte);
  check('… sans être refusé', !a.refus);
  const b2 = await essai('2026-12-09T23:30:00+01:00', '2026-12-10', '10:00');
  check('la nuit, un départ à 10 h le lendemain n\'a pas la phrase', !b2.visible);
  const c3 = await essai('2026-12-10T03:00:00+01:00', '2026-12-10', '07:45');
  check('à 3 h, un départ à 7 h 45 le même matin porte la phrase', c3.visible);
  const d4 = await essai('2026-12-09T15:00:00+01:00', '2026-12-10', '05:30');
  check('pendant l\'assistance, pas de phrase (la veille avant 22 h suffit)', !d4.visible);
  /* AU PREMIER ÉCRAN, la phrase n'est pas sous l'heure : elle poussait
     « Voir mon prix » sous la barre du bas d'un 360 × 740. Elle attend que
     le client touche à l'heure, et elle est toujours redite au-dessus de
     « Envoyer ma demande », là où il s'engage. */
  await p3.setViewportSize({width:360,height:740});
  await p3.clock.setFixedTime(new Date('2026-12-09T04:30:00+01:00'));
  await p3.goto('http://127.0.0.1:8099/index.html',{waitUntil:'domcontentloaded'});
  await p3.waitForTimeout(400);
  const premier = await p3.evaluate(()=>{
    const n = document.getElementById('noteAssistance'), e = document.getElementById('noteAssistanceEnvoi');
    return { sousHeure: !n.hidden, envoi: !!e && !e.hidden, texte: e ? e.textContent : '' };
  });
  check('à 4 h 30, au premier écran, la phrase n\'est pas sous l\'heure', !premier.sousHeure);
  check('… mais elle est prête au-dessus de « Envoyer ma demande »',
    premier.envoi && /à partir de 7/.test(premier.texte), premier.texte);
  /* La place de « Voir mon prix » au-dessus de la barre se mesure sur le
     site CONSTRUIT (la façade change la mise en page) : test-public-avis-google.mjs
     le fait à 360 × 740, à l'heure réelle — c'est lui qui a vu le défaut. */
  await ctx3.close();
}

await ctx2.close(); await ctx.close(); await b.close();

/* « PUIS-JE ANNULER ? » A ANNONCÉ L'ANCIEN BARÈME (gratuit à plus de 24 h,
   30 %, 50 %) un jour entier après le passage au lien, sur l'accueil et les
   trois pages de service. Puis la question a été RETIRÉE (11/10/2026,
   Barbaros : « ça sert à rien ») : l'annulation n'est dite qu'aux CGV
   (art. 7) et dans le message qui porte le lien. Elle ne revient pas. */
{
  const { readFileSync } = await import('node:fs');
  for (const f of ['index.html','chauffeur-prive-paris.html','transfert-cdg-paris.html','transfert-orly-paris.html']) {
    const s = readFileSync(new URL('./' + f, import.meta.url), 'utf8');
    check(`${f} : la question « Puis-je annuler ? » n'est plus affichée`,
      !/Puis-je annuler|Can I cancel/.test(s) && !/faq3/.test(s));
  }
}
console.log('\n=== RÉUSSIS ('+ok.length+') ==='); ok.forEach(t=>console.log('  ✔ '+t));
if(ko.length){console.log('\n=== ÉCHECS ('+ko.length+') ==='); ko.forEach(t=>console.log('  ✘ '+t));}
if(errs.length){console.log('\n=== ERREURS JS ==='); [...new Set(errs)].forEach(e=>console.log('  ! '+e));}
process.exit(ko.length||errs.length?1:0);
