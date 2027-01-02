/* =====================================================================
   TEST-NOUVEAU-SERVEUR.MJS — le dépôt de la demande
   ---------------------------------------------------------------------
   C'est le serveur qui fait la différence entre un site vitrine et un
   service : le client appuie sur « Confirmer » et c'est fini pour lui.

   Deux chemins, et le second compte autant que le premier :

   1. LE SERVEUR RÉPOND. La demande est déposée, le client lit qu'elle
      est arrivée, et AUCUN WhatsApp ne s'ouvre tout seul.
   2. LE SERVEUR NE RÉPOND PAS. Le bon s'affiche quand même, on dit sans
      détour que la demande n'est pas passée, et le renvoi par WhatsApp
      devient l'action principale — c'est alors le seul chemin par lequel
      elle peut parvenir à Barbaros. Ne jamais retirer ce repli : un
      « Confirmer » qui ne confirme rien, c'est un client qui attend une
      voiture à 5 h du matin pendant que personne ne sait rien.

   LA FORME DU BON EST VÉRIFIÉE CHAMP PAR CHAMP, parce que c'est elle que
   lit le tableau de bord de l'exploitant : prix.total, course.depart,
   client.nom, la date en AAAA-MM-JJ et l'heure à part. Un bon rangé
   autrement s'y afficherait vide.

   Un contrôle porte sur l'en-tête : la clé publique ne va QUE dans
   « apikey », jamais en « Bearer ». Supabase distribue deux formats de
   clé publique, et le nouveau n'est pas un JWT : présenté en Bearer, il
   est rejeté.

   LE DÉPÔT EST CELUI DE LA PRODUCTION (2 novembre 2026) : un POST sur
   /functions/v1/deposer-course, corps { bon, sessionReception }, et un
   accusé JSON { ok, ref, numero } que la page JUGE — un corps vide n'est
   plus un succès. Le faux serveur répond donc comme la vraie fonction :
   201 et l'accusé, 200 « rejoue » sur un rejeu reconnu, 409 sur une
   référence prise. Avant, la suite simulait la REST historique, morte en
   production depuis que construire.sh routait le dépôt.

   Lancer :  npx http-server -p 8099 -s .
             node test-nouveau-serveur.mjs
   ===================================================================== */
import { chromium } from 'playwright';
import { routerAuth, ouvrir, SESSION, repondreAuth } from './banc-exploitant.mjs';
const b = await chromium.launch();
const ok=[],ko=[]; const check=(n,c,d='')=>(c?ok:ko).push(n+(d?' — '+d:''));
const errs=[];

async function reserver(serveurRepond, sansPush, cachee, doubleClic){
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
  await p.route('**://api.heigit.org/**', r => r.abort());
  await p.route('**://data.geopf.fr/**', r => r.abort());
  await p.route('**://router.project-osrm.org/**', r => r.fulfill({contentType:'application/json',
    body:JSON.stringify({routes:[{distance:24300,duration:2040}]})}));
  const depots = [];
  await p.route('**yyhzutnuhuytokarynaw.supabase.co/**', async route => {
    /* LA TRACE D'UN DÉPÔT RATÉ (1er/11/2026) part à « erreur-client » après
       le verdict : un POST de plus sur le même serveur, qui n'est PAS un
       dépôt. Répondu ici, avant tout, et jamais compté — sinon « depots »
       se décalait et la reprise lisait « 3 dépôts ». */
    if(route.request().url().includes('/functions/v1/erreur-client')){ await route.fulfill({status:204, body:''}); return; }
    /* Depuis que le tarif se lit au chargement (« chargerTarifsServeur »),
       chaque page émet aussi deux GET vers les vues publiques de tarif —
       sans rapport avec un dépôt de course. Ne compter ici que les POST
       SUR DEPOSER-COURSE : c'est le seul sujet de cette suite
       (« en POST sur deposer-course »), et compter tout décalait
       « depots[0] » du dépôt réel vers le premier GET de tarif. */
    if(route.request().method()==='POST' && route.request().url().includes('/functions/v1/deposer-course')){
      depots.push({ url: route.request().url(), methode: route.request().method(),
                    entetes: route.request().headers(),
                    corps: JSON.parse(route.request().postData()||'{}') });
    }
    /* L'ACCUSÉ DE LA VRAIE FONCTION : « ok » vrai, la référence déposée, le
       N° court. C'est lui que la page juge ; un corps vide serait « accusé
       illisible », donc un échec. Le N° rendu est le rang du dépôt accusé :
       il dit lequel la page a pris. */
    const accuse = (statut, extra) => {
      const c = depots[depots.length-1] ? depots[depots.length-1].corps : {};
      return route.fulfill({status:statut||201, contentType:'application/json',
        body: JSON.stringify(Object.assign({ok:true, ref:(c.bon||{}).ref, numero:depots.length}, extra||{}))});
    };
    /* MODE « reprise » : le PREMIER dépôt échoue — c'est ce qui se passe
       quand iOS gèle la page pendant que WhatsApp prend l'écran — et les
       suivants passent. C'est exactement le cas que Barbaros a rencontré. */
    if(serveurRepond === 'reprise'){
      if(depots.length === 1) await route.abort();
      else await accuse();
    }
    /* MODE « course » : le PREMIER dépôt rend 409 — la ligne vient d'être
       écrite par un envoi « keepalive » abandonné à 8 s qui a fini par
       aboutir —, le second passe (le serveur reconnaît la même empreinte).
       MODE « collision » : la référence tirée est déjà prise par UNE AUTRE
       course : 409 tant que la page garde cette référence, 201 dès qu'elle
       en tire une neuve. */
    else if(route.request().method()!=='POST') await route.fulfill({status:201, body:''});
    else if(serveurRepond === 'course'){
      if(depots.length === 1) await route.fulfill({status:409, contentType:'application/json', body:'{"erreur":"référence déjà utilisée"}'});
      else await accuse(200, {rejoue:true});
    }
    else if(serveurRepond === 'collision'){
      const ref = depots[depots.length-1].corps.bon.ref;
      if(ref === depots[0].corps.bon.ref) await route.fulfill({status:409, contentType:'application/json', body:'{"erreur":"référence déjà utilisée"}'});
      else await accuse();
    }
    else if(serveurRepond) await accuse();
    else await route.abort();
  });
  await ctx.addInitScript(()=>{
    /* On note l'ORDRE des évènements : le dépôt doit partir AVANT que
       WhatsApp prenne l'écran — c'est tout le correctif de septembre 2026. */
    window.__ordre=[];
    window.__liens=[]; window.open=(u)=>{window.__liens.push(u);
      window.__ordre.push('whatsapp'); return null;};
    const vraiFetch = window.fetch.bind(window);
    window.fetch = function(u, o){
      if(String(u).indexOf('/functions/v1/deposer-course') > 0) window.__ordre.push('depot');
      return vraiFetch(u, o);
    };
    /* ON COMPTE LES DEMANDES D'AUTORISATION, on ne lit pas l'état final :
       lire « Notification.permission » ne dit rien de qui l'a demandée —
       elle peut valoir « granted » parce que le contexte l'a accordée. Ce
       qu'on veut prouver, c'est qu'AUCUN appel n'est parti tout seul. */
    window.__demandes = 0;
    const vraie = Notification.requestPermission.bind(Notification);
    Notification.requestPermission = function(){ window.__demandes++; return vraie(); };
    /* UN CHROME PILOTÉ RÉPOND « denied » LÀ OÙ UN VRAI NAVIGATEUR RÉPOND
       « default », et ni l'option « permissions » du contexte ni
       « grantPermissions » n'y changent quoi que ce soit — éprouvé.
       Or la page cache le bloc quand l'autorisation est REFUSÉE, et elle a
       raison : un client qui a bloqué le site ne recevra jamais rien, lui
       proposer un bouton serait une promesse en l'air. Sans ce
       rétablissement, la suite n'éprouverait donc que ce cas-là et jamais
       le cas ordinaire. On remet l'état d'un navigateur qui n'a pas encore
       été interrogé — on ne touche pas à la page, on répare le banc. */
    try{ Object.defineProperty(Notification, "permission",
      { get: () => "default", configurable: true }); }catch(e){}
  });
  /* LE CAS DE PRESQUE TOUS LES IPHONE : le site n'est pas installé sur
     l'écran d'accueil, donc Safari ne connaît pas « PushManager ». C'est le
     client qu'on prévient sur WhatsApp — et c'est exactement celui à qui la
     promesse WhatsApp ne s'affichait plus quand le bloc entier dépendait du
     push. On le supprime AVANT le chargement : le remplacer après coup ne
     rejouerait pas le jugement de la page. */
  if(sansPush) await ctx.addInitScript(()=>{ delete window.PushManager; });
  /* ON SIMULE LE PASSAGE EN ARRIÈRE-PLAN. C'est la seule façon d'atteindre
     le défaut : sur le banc, la page reste visible et le dépôt raté serait
     retenté tout de suite. Le vrai client, lui, a WhatsApp devant les yeux
     pendant ce temps-là. */
  if(cachee) await ctx.addInitScript(()=>{
    let masquee = true;
    Object.defineProperty(document, 'hidden',
      { get: () => masquee, configurable: true });
    Object.defineProperty(document, 'visibilityState',
      { get: () => masquee ? 'hidden' : 'visible', configurable: true });
    window.__revenir = function(){
      masquee = false;
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await p.goto('http://127.0.0.1:8099/index.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(400);
  await p.type('#depart','vendome',{delay:10}); await p.waitForTimeout(800);
  await p.locator('#departList [role=option]').first().click();
  await p.type('#arrivee','argenteuil',{delay:10}); await p.waitForTimeout(800);
  await p.locator('#arriveeList [role=option]').first().click();
  const d = new Date(Date.now()+3*864e5).toISOString().slice(0,10);
  await p.fill('#date', d); await p.fill('#heure','10:00');
  await p.locator('#btnVoirPrix').click(); await p.waitForTimeout(1000);
  await p.locator('.veh-carte').first().click();
  await p.locator('#btnContinuer').click(); await p.waitForTimeout(300);
  await p.fill('#clientNom','Jean Martin'); await p.fill('#clientTel','06 12 34 56 78');
  /* Plus de choix carte / espèces côté client (10/10/2026) : il paie par lien. */
  /* « Où recevoir votre confirmation ? » est obligatoire depuis le 4/10/2026 (masquée au comptoir). */
  await p.evaluate(()=>{ if(document.querySelector('#blocContact [aria-pressed="true"]')) return; const b=[...document.querySelectorAll('#blocContact [data-contact]')].find(e=>e.offsetParent); if(b) b.click(); });
  /* « doubleClic » : deux clics coup sur coup, comme un pouce pressé — voir
     le bloc « LE DOUBLE CLIC NE DÉPOSE QU'UNE FOIS » en fin de suite. */
  if(doubleClic) await p.locator('#btnConfirmer').dblclick();
  else await p.locator('#btnConfirmer').click();
  return { p, ctx, depots };
}

// ================= LE SERVEUR RÉPOND =================
let { p, ctx, depots } = await reserver(true);
await p.waitForTimeout(1200);
check('le bon s\'affiche', await p.locator('#ecran-bon').isVisible());
check('une demande a bien été déposée', depots.length===1, String(depots.length));
/* ═══ L'ORDRE EST LE CORRECTIF ═══
   Le dépôt partait APRÈS l'ouverture de WhatsApp, c'est-à-dire au moment
   précis où iOS met la page en arrière-plan pour changer d'application.
   Safari y gèle le JavaScript et coupe les requêtes en cours : le client
   revenait sur un écriteau rouge « votre demande n'a pas pu nous être
   transmise » alors que rien n'était cassé. Signalé par Barbaros, capture
   à l'appui.
   WhatsApp reste ouvert dans le même TICK que le clic — ce qui compte pour
   Safari — mais après le lancement du dépôt. */
const ordre = await p.evaluate(()=>window.__ordre);
/* Depuis le 4 octobre 2026 (option A), plus aucune application ne s'ouvre
   au clic : le dépôt est le seul chemin, WhatsApp reste en repli sur le bon. */
check('le dépôt part, et aucune application ne prend l\'écran au clic',
  ordre.indexOf('depot') >= 0 && ordre.indexOf('whatsapp') < 0,
  ordre.join(' → '));
/* « keepalive » est ce qui fait survivre la requête au gel de la page : le
   navigateur s'engage à la mener à terme même si la page est mise de côté.
   Sans lui, l'ordre ne suffirait pas — la requête partirait puis serait
   abandonnée une milliseconde plus tard. */
check('et il est marqué « keepalive » pour survivre au passage en arrière-plan',
  /keepalive:\s*true/.test(await (await fetch('http://127.0.0.1:8099/index.html')).text()));
const d0 = depots[0];
/* Sans dépôt capturé, rien à lire plus bas : on tombe ici, en toutes lettres,
   plutôt que sur une exception (le cas d'un source revenu à la REST). */
if(!d0){ console.log('=== ÉCHECS (1) ===\n  ✘ aucun dépôt capturé sur /functions/v1/deposer-course : la suite ne peut rien lire'); await b.close(); process.exit(1); }
check('en POST sur deposer-course, jamais sur la table des courses', d0.methode==='POST' && d0.url.includes('/functions/v1/deposer-course'));
/* Le corps est { bon, sessionReception } : la fonction tire la référence et
   le statut du bon ; le code du comptoir est vide pour un client du site. */
check('le corps est { bon, sessionReception }, et sessionReception est vide hors comptoir',
  Object.keys(d0.corps).sort().join(',')==='bon,sessionReception' && d0.corps.sessionReception==='', Object.keys(d0.corps).join(','));
check('l\'accusé est pris : le N° court de la réponse est posé sur la course de l\'appareil',
  await p.evaluate(()=>JSON.parse(localStorage.getItem('ela_courses')||'[]').some(c=>c.numero===1)));
check('la clé publique ne va que dans « apikey », jamais en Bearer',
  !!d0.entetes['apikey'] && !d0.entetes['authorization'],
  Object.keys(d0.entetes).filter(k=>/apikey|authorization/.test(k)).join(','));

// La forme du bon : c'est elle que lit le tableau de bord de l'exploitant.
const bon = d0.corps.bon;
/* ═══ LE LIEU STRUCTURÉ PART AVEC LA COURSE (4 octobre 2026) ═══
   Les coordonnées du CHOIX, pas seulement le texte : c'est ce qui permet au
   serveur de contrôler la vraisemblance du prix, et à Barbaros de savoir
   quel point exact a servi. On lit les VALEURS envoyées, pas la présence
   d'une clé : un objet vide passerait un contrôle de présence. */
const dl = bon.course.departLieu || {}, al = bon.course.arriveeLieu || {};
check('le départ part en lieu structuré : coordonnées du choix, source Photon',
  dl.latitude === 48.8606 && dl.longitude === 2.3376 && dl.provider === 'photon'
  && /Vendôme/.test(dl.adresse) && dl.nom === 'Place Vendôme', JSON.stringify(dl));
check('l\'arrivée aussi, source BAN',
  al.latitude === 48.9478 && al.longitude === 2.2467 && al.provider === 'ban'
  && /Argenteuil/.test(al.adresse), JSON.stringify(al));
check('les anciens champs texte restent (le tableau de bord et WhatsApp les lisent)',
  /Vendôme/.test(bon.course.departPublic) && /Argenteuil/.test(bon.course.arriveePublic));
check('la course dit QUEL calculateur a donné la distance (ici OSRM, ORS étant coupé)',
  bon.course.itineraireSource === 'osrm', String(bon.course.itineraireSource));
check('la course entre en « attente », jamais confirmée d\'office',
  bon.statut==='attente', bon.statut);
check('le bon porte prix.total, que le tableau de bord affiche',
  typeof bon.prix.total === 'number' && Math.abs(bon.prix.total-60)<0.01, String(bon.prix.total));
/* 60 € TTC → HT 54,55 et TVA 5,45, la TVA étant INCLUSE : le total arrondi
   à la dizaine est le prix payé, on en retire la taxe. */
check('la TVA est incluse, pas ajoutée',
  Math.abs(bon.prix.ht-54.55)<0.01 && Math.abs(bon.prix.tva-5.45)<0.01,
  bon.prix.ht+' / '+bon.prix.tva);
check('il porte course.depart et course.arrivee',
  !!bon.course.depart && !!bon.course.arrivee, bon.course.depart);
check('la date est en AAAA-MM-JJ et l\'heure à part — ce que lit l\'exploitant',
  /^\d{4}-\d{2}-\d{2}$/.test(bon.course.date) && bon.course.heure==='10:00',
  bon.course.date+' '+bon.course.heure);
check('il porte client.nom et client.telephone',
  bon.client.nom==='Jean Martin' && bon.client.telephone==='06 12 34 56 78');
check('et la clé technique du véhicule, jamais son nom commercial seul',
  bon.course.vehiculeCle==='berline', bon.course.vehiculeCle);

check('le client lit que sa demande est arrivée',
  (await p.locator('#envoiTexte').textContent()).includes('bien parvenue'),
  await p.locator('#envoiTexte').textContent());
// Le message WhatsApp ne part plus au clic (option A, 4/10/2026) : c'est
// Telegram qui réveille Barbaros. Quand le dépôt réussit, rien ne s'ouvre.
check('aucun message WhatsApp ne s\'ouvre quand le dépôt réussit',
  (await p.evaluate(()=>window.__liens)).length===0,
  String((await p.evaluate(()=>window.__liens)).length));
check('le renvoi reste en retrait',
  (await p.locator('#btnRenvoyer').getAttribute('class'))==='bouton-fantome');
/* ON NE DEMANDE JAMAIS L'AUTORISATION AU CHARGEMENT. Une demande de
   notification qui surgit sans raison se refuse d'un réflexe — et le refus
   est DÉFINITIF : le navigateur ne repose plus jamais la question, même des
   mois plus tard. Elle ne part que sur un geste du client. */
check('aucune autorisation n\'a été demandée d\'elle-même',
  (await p.evaluate(()=>window.__demandes))===0,
  String(await p.evaluate(()=>window.__demandes)));
/* Le bloc n'apparaît QUE si la demande est arrivée sur le serveur : sans
   ligne côté serveur, personne ne pourra jamais envoyer la notification, et
   proposer de s'abonner serait une promesse en l'air. */
check('le bloc « Être prévenu » s\'affiche une fois la demande déposée',
  await p.locator('#blocNotif').isVisible());
/* Demande arrivée : appeler n'apporte rien, le bouton n'apparaît pas. */
check('demande arrivée : pas de bouton « Nous appeler »',
  await p.locator('#btnAppelerBon').isHidden());
/* WHATSAPP EST ANNONCÉ D'ABORD, ET IL EST CERTAIN. La notification demande
   au client d'installer le site sur un iPhone — presque personne ne le
   fait. Sans cette ligne, ce client-là lisait « Être prévenu » et repartait
   sans savoir par quoi. Le NUMÉRO y est, parce que c'est le dernier moment
   où il peut voir qu'il a tapé un chiffre de travers. */
/* Depuis le 5 octobre 2026, la promesse nomme le moyen CHOISI par le client
   (ici « appel ou SMS », le premier proposé pour un numéro français). */
check('la promesse est annoncée par le moyen choisi, avec le numéro du client',
  (await p.locator('#notifWa').textContent()).includes('appel ou SMS')
  && !(await p.locator('#notifWa').textContent()).includes('WhatsApp')
  && (await p.locator('#notifWaNum').textContent()) === '06 12 34 56 78',
  await p.locator('#notifWaNum').textContent());
/* ET ELLE PASSE AVANT LA NOTIFICATION — l'ordre dit ce sur quoi le client
   peut compter. Mesuré, pas relu dans le HTML : un « order » CSS suffirait
   à inverser les deux sans que le code source le montre. */
{
  const wa = await p.locator('#notifWa').boundingBox();
  const bt = await p.locator('#btnNotif').boundingBox();
  check('elle est AU-DESSUS du bouton de notification',
    wa.y + wa.height <= bt.y, Math.round(wa.y) + ' / ' + Math.round(bt.y));
}
await ctx.close();

// ========== UN NAVIGATEUR QUI NE SAIT PAS RECEVOIR DE NOTIFICATION ==========
/* Sur iPhone, tant que le site n'est pas posé sur l'écran d'accueil, il n'y
   a pas de notification possible — et c'est le cas de la quasi-totalité des
   clients. Le bloc portait AVANT la seule notification, et disparaissait
   donc entièrement pour eux : ils lisaient « demande reçue » et n'avaient
   plus aucune idée de la façon dont la réponse leur arriverait. */
({ p, ctx } = await reserver(true, true));
await p.waitForTimeout(1200);
check('sans notification possible, le bloc « Être prévenu » reste affiché',
  await p.locator('#blocNotif').isVisible());
check('et la promesse aussi — c\'est le seul canal de ce client',
  (await p.locator('#notifWa').textContent()).includes('appel ou SMS'));
check('mais le bouton disparaît : il ne pourrait rien faire',
  !(await p.locator('#btnNotif').isVisible()));
/* Et la phrase qui l'annonçait part avec lui. Laissée seule, elle promet
   une notification qu'aucun geste ne permet plus d'obtenir — c'est pire
   qu'un bouton mort, parce que le client cherche où appuyer. */
check('et la phrase qui annonçait la notification part avec lui',
  !(await p.locator('#notifPlus').isVisible()));
await ctx.close();

// ================= LE SERVEUR NE RÉPOND PAS =================
({ p, ctx, depots } = await reserver(false));
await p.waitForTimeout(1500);
check('le bon s\'affiche quand même', await p.locator('#ecran-bon').isVisible());
/* Le message d'échec nomme LES DEUX gestes qui restent (16 octobre 2026,
   Barbaros : « on peut ajouter appeler directement aussi »). On cherche la
   règle — réception incertaine, WhatsApp, téléphone — pas la phrase entière. */
check('on dit que la réception reste à vérifier, avec les deux moyens de contact',
  /non vérifiée/.test(await p.locator('#envoiTexte').textContent())
  && /WhatsApp/.test(await p.locator('#envoiTexte').textContent())
  && /téléphone/i.test(await p.locator('#envoiTexte').textContent()),
  await p.locator('#envoiTexte').textContent());
check('le bouton « Nous appeler » est là, et compose le numéro du site',
  await p.locator('#btnAppelerBon').isVisible()
  && (await p.locator('#btnAppelerBon').getAttribute('href')) === 'tel:+33759312433',
  await p.locator('#btnAppelerBon').getAttribute('href'));
/* Le numéro est ÉCRIT : un ordinateur ne compose rien, il doit se lire. */
check('la petite note se tait : l\'écriteau et les boutons disent déjà quoi faire',
  await p.locator('#noteRenvoi').isHidden());
check('et le numéro est écrit dans le bouton',
  /07 59 31 24 33/.test(await p.locator('#btnAppelerBon').textContent()),
  await p.locator('#btnAppelerBon').textContent());
check('le renvoi WhatsApp devient l\'action principale',
  (await p.locator('#btnRenvoyer').getAttribute('class'))==='bouton',
  await p.locator('#btnRenvoyer').getAttribute('class'));
check('la course reste enregistrée sur l\'appareil',
  (await p.evaluate(()=>JSON.parse(localStorage.getItem('ela_courses')||'[]').length))===1);
/* LA TÊTE DU BON DIT LA MÊME CHOSE QUE L'ÉCRITEAU (15 octobre 2026, audit
   des quatre prompts). Mesuré avant : « Demande reçue — Nous vérifions la
   disponibilité d'un chauffeur » en tête, et « n'a pas pu nous être
   transmise » en rouge dix lignes plus bas. On cherche la RÈGLE — l'état
   ne dit plus « reçue », la phrase dit « réception non vérifiée » — pas le libellé. */
check('la tête du bon ne dit plus « Demande reçue » quand le dépôt a échoué',
  !/re[çc]ue/i.test(await p.locator('#bonEtat').textContent()),
  await p.locator('#bonEtat').textContent());
check('et sa phrase dit que la réception reste à vérifier',
  /ne pouvons pas vérifier.*réception/i.test(await p.locator('#bonNote').textContent()),
  await p.locator('#bonNote').textContent());
/* L'OUVERTURE AUTOMATIQUE DE WHATSAPP A ÉTÉ RETIRÉE LE 4 OCTOBRE 2026 :
   la note sous le bon ne peut plus dire « si WhatsApp ne s'est pas ouvert ».
   Un libellé qui décrit un mécanisme retiré est pire qu'un libellé absent. */
check('la note du renvoi ne parle plus d\'une ouverture de WhatsApp',
  !/ouvert/i.test(await p.locator('#noteRenvoi').textContent()),
  await p.locator('#noteRenvoi').textContent());
/* PAS DE LIGNE SUR LE SERVEUR, PAS DE NOTIFICATION POSSIBLE. La fonction
   qui prévient cherche l'abonnement par la référence de la course : sans
   course déposée, elle ne trouvera jamais rien. Proposer « Soyez prévenu »
   ici serait promettre un message qui ne partira pas — et le client
   fermerait sa page en croyant qu'on le rappellera tout seul. */
check('« Être prévenu » ne s\'affiche PAS quand la demande n\'est pas passée',
  !(await p.locator('#blocNotif').isVisible()));
await p.locator('#btnRenvoyer').click(); await p.waitForTimeout(200);
const msg = decodeURIComponent((await p.evaluate(()=>window.__liens[0])).split('text=')[1]);
check('le message de secours garde sa forme lisible par l\'exploitant',
  msg.split('\n').length===9 && msg.includes('Départ : ')
  && msg.includes('Paiement : '), msg.split('\n').length+' lignes');
await ctx.close();

/* =====================================================================
   ═══ UN ÉCHEC MESURÉ EN ARRIÈRE-PLAN NE VEUT RIEN DIRE ═══
   ---------------------------------------------------------------------
   Septembre 2026, signalé par Barbaros, capture à l'appui : « j'ai fait une
   commande sur le site mais quand j'envoie et que je reviens dessus je vois
   ça » — l'écriteau rouge « votre demande n'a pas pu nous être transmise ».

   Le client appuie sur « Confirmer », WhatsApp prend l'écran, iOS gèle la
   page. Ce qui échoue pendant ces secondes-là n'échoue pas parce que le
   serveur refuse : il échoue parce que le téléphone regarde ailleurs.
   Annoncer une panne à ce moment, c'est **inventer une panne** — et un
   client qui lit que sa demande n'est pas parvenue ne réserve pas ailleurs,
   il ne réserve plus du tout.

   LE TEST ÉPROUVE CE QUE LE CLIENT VOIT, dans l'ordre où il le voit :
   pendant qu'il est sur WhatsApp, rien de rouge ; à son retour, la vérité.
   ===================================================================== */
{
  const r = await reserver('reprise', false, true);
  await r.p.waitForTimeout(1500);
  check('pendant que le client est sur WhatsApp, aucune panne n\'est annoncée',
    !/non vérifiée/.test(await r.p.locator('#envoiTexte').textContent()),
    await r.p.locator('#envoiTexte').textContent());
  check('et le premier dépôt a bien échoué', r.depots.length===1,
    String(r.depots.length));
  /* IL REVIENT SUR LE SITE. C'est le seul instant où la réponse du serveur
     veut dire quelque chose : la page est réveillée, le réseau est à elle. */
  await r.p.evaluate(()=>window.__revenir());
  await r.p.waitForTimeout(1200);
  check('à son retour, la demande est déposée pour de bon',
    r.depots.length===2, r.depots.length+' dépôts');
  check('et le bon dit qu\'elle est arrivée, pas qu\'elle a échoué',
    !/non vérifiée/.test(await r.p.locator('#envoiTexte').textContent()),
    await r.p.locator('#envoiTexte').textContent());
  check('le renvoi WhatsApp redevient une action en retrait',
    (await r.p.locator('#btnRenvoyer').getAttribute('class'))==='bouton-fantome',
    await r.p.locator('#btnRenvoyer').getAttribute('class'));
  /* Et la tête du bon REDEVIENT « Demande reçue » : l'échec du premier
     dépôt ne doit laisser aucune trace une fois la demande arrivée. */
  check('et la tête du bon redit « Demande reçue » une fois la demande arrivée',
    /re[çc]ue/i.test(await r.p.locator('#bonEtat').textContent()),
    await r.p.locator('#bonEtat').textContent());
  check('et « Nous appeler » disparaît : la demande est arrivée',
    await r.p.locator('#btnAppelerBon').isHidden());
  /* UNE SEULE REPRISE. Une boucle transformerait un vrai refus du serveur
     en appels sans fin sur le forfait du client. */
  await r.p.waitForTimeout(1500);
  check('et on ne réessaie pas en boucle', r.depots.length===2,
    r.depots.length+' dépôts');
  await r.ctx.close();
}

/* =====================================================================
   LES DEMANDES ARRIVENT DANS LE TABLEAU DE BORD PENDANT QU'IL REGARDE
   ---------------------------------------------------------------------
   Le dépôt seul ne suffit pas : jusqu'ici la demande n'apparaissait qu'à
   l'OUVERTURE de l'espace ou sur « Actualiser ». Un onglet laissé ouvert
   la nuit — c'est-à-dire la façon dont on travaille — ne montrait plus
   rien.
   SANS SESSION, RIEN N'ARRIVE, et il faut que ça se voie : le serveur
   refuse la lecture aux visiteurs anonymes, et il DOIT la refuser — une
   lecture ouverte exposerait les noms, téléphones et adresses de tous les
   clients. Le premier contrôle porte donc sur l'écriteau qui le dit.
   ===================================================================== */
function courseServeur(ref, nom){
  return { ref, statut:"attente", cree:new Date().toISOString(),
    course:{ depart:"Place Vendôme, 75001 Paris", arrivee:"Argenteuil, 95100 Argenteuil",
             date:"2026-09-20", heure:"10:00", vehicule:"Berline", vehiculeCle:"berline",
             passagers:"2 passagers · 1 bagage", vol:"" },
    client:{ nom, telephone:"06 12 34 56 78" },
    prix:{ total:70, ht:63.64, tva:6.36 } };
}

async function espace(session){
  const c = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'fr-FR'});
  await c.addInitScript((s)=>{
    if(s) localStorage.setItem('ela_nuage_session', JSON.stringify(s));
  }, session);
  const pg = await c.newPage();
  pg.on('pageerror',e=>errs.push(e.message));
  return { c, pg };
}

// ---- Sans session : l'espace ne s'ouvre pas ----
/* Depuis que le source porte la connexion de la production (2 novembre
   2026), un admin « sans session » n'existe plus : rien ne s'ouvre tant que
   le serveur n'a pas dit « oui ». L'écriteau « vous ne recevez pas les
   demandes » vit désormais dans l'espace OUVERT dont la session a expiré :
   voir « jeton mort » plus bas. */
{
  const { c, pg } = await espace(null);
  await pg.route('**yyhzutnuhuytokarynaw.supabase.co/**', r => r.abort());
  await pg.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
  await pg.waitForTimeout(500);
  check('sans session, l\'écran de connexion, et rien du tableau de bord',
    await pg.locator('#ecran-verrou').isVisible() && await pg.locator('#ecran-bord').isHidden()
    && !(await pg.evaluate(()=>document.body.classList.contains('espace'))));
  await c.close();
}

/* ═══════════════════════════════════════════════════════════════════════
   QUATRE PANNES DE CONNEXION, QUATRE PHRASES
   -----------------------------------------------------------------------
   Septembre 2026, Barbaros : « j'arrive pas à me connecter ». L'écran
   affichait « Identifiants refusés » quoi qu'il arrive — mot de passe faux,
   compte non confirmé, connexion par e-mail désactivée, serveur muet.
   **Quatre pannes, quatre gestes, un seul message.** On ne répare pas ce
   qu'on ne sait pas nommer : c'est la leçon de « lister() n'a plus de
   catch », appliquée à l'autre bout.

   LE COMPTE NON CONFIRMÉ EST LE PIÈGE LE PLUS PROBABLE : en créant un
   utilisateur depuis le tableau de bord Supabase, la case « Auto Confirm
   User » n'est pas cochée d'office. Le compte existe, le mot de passe est
   le bon, et la connexion est refusée quand même — on cherche alors une
   heure du côté du mot de passe.
   ═══════════════════════════════════════════════════════════════════════ */
for(const cas of [
  { nom:'compte non confirmé', statut:400,
    corps:{ code:400, error_code:'email_not_confirmed', msg:'Email not confirmed' },
    attendu:'Auto Confirm User' },
  { nom:'mot de passe faux', statut:400,
    corps:{ error:'invalid_grant', error_description:'Invalid login credentials' },
    attendu:'mot de passe refusé' },
  { nom:'connexion e-mail désactivée', statut:422,
    corps:{ code:422, error_code:'email_provider_disabled', msg:'Email logins are disabled' },
    attendu:'Providers' },
  { nom:'serveur muet', statut:0, corps:null, attendu:'pas répondu' }
]){
  /* L'espace s'ouvre sur une session reconnue, puis elle EXPIRE (lecture
     401, renouvellement refusé) : c'est là que Barbaros se reconnecte depuis
     Réglages, et c'est là que les quatre messages se lisent. Le banc répond
     à l'accès ; la connexion par mot de passe et le renouvellement sont à
     cette suite. */
  const { c, pg } = await espace(SESSION);
  await routerAuth(pg, async route => {
    const u = route.request().url();
    if(u.includes('grant_type=password')){
      if(cas.statut === 0) return route.abort();
      return route.fulfill({ status:cas.statut, contentType:'application/json',
                             body: JSON.stringify(cas.corps) });
    }
    if(u.includes('grant_type=refresh_token') || /\/rest\/v1\/courses/.test(u)) return route.fulfill({ status:401, body:'' });
    return route.fulfill({ status:201, body:'' });
  }, { motDePasse:false, renouvellement:false });
  await pg.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
  await ouvrir(pg); await pg.waitForTimeout(900);
  check(cas.nom + ' : la session expirée est effacée, l\'espace reste ouvert',
    !(await pg.evaluate(()=>!!localStorage.getItem('ela_nuage_session')))
    && await pg.evaluate(()=>document.body.classList.contains('espace')));
  await pg.locator('[data-admin-vers="blocNuage"]').click(); await pg.waitForTimeout(300);
  await pg.fill('#nuageEmail','barbaros@elatransfer.com');
  await pg.fill('#nuageMdp','un-mot-de-passe');
  await pg.locator('#btnNuageConnexion').click(); await pg.waitForTimeout(900);
  const dit = await pg.locator('#nuageEtat').textContent();
  check(cas.nom + ' : le message dit quoi faire',
    dit.includes(cas.attendu), dit);
  /* Il conseillait de supprimer et recréer le compte, ce qui retire l'accès
     à l'admin (la ligne « operateurs » part avec le compte). On vérifie le
     geste, pas la phrase : aucun message ne dit de supprimer. */
  check(cas.nom + ' : le message ne conseille jamais de supprimer le compte',
    !/supprimez-le|recréez-le/i.test(dit), dit);
  /* Le bouton revient TOUJOURS : laissé sur « … » et désactivé, il ferait
     croire que la connexion est en cours pour toujours. */
  check(cas.nom + ' : le bouton redevient utilisable',
    !(await pg.locator('#btnNuageConnexion').isDisabled()));
  await c.close();
}

// ---- Avec session : une demande déposée pendant qu'il regarde arrive ----
{
  let liste = [courseServeur('ELA-26-09-0100','Jean Martin')];
  const { c, pg } = await espace({ access_token:'faux-jeton', token_type:'bearer' });
  await pg.route('**yyhzutnuhuytokarynaw.supabase.co/**', async route => {
    const u = route.request().url();
    if(route.request().method()==='GET' && u.includes('select=bon'))
      await route.fulfill({contentType:'application/json',
        body: JSON.stringify(liste.map(x=>({bon:x})))});
    else await route.fulfill({status:201, body:''});
  });
  await routerAuth(pg, null, { renouvellement:false });
  await pg.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
  await ouvrir(pg); await pg.waitForTimeout(900);
  check('avec une session, l\'écriteau « vous ne recevez pas » disparaît',
    await pg.locator('#bordHorsLigne').isHidden());
  check('la course déjà sur le serveur est là',
    (await pg.locator('.demande').count())===1,
    String(await pg.locator('.demande').count()));
  /* LA PREMIÈRE LECTURE NE SONNE PAS : sur un téléphone neuf, tout ce que
     le serveur contient serait « nouveau » et ferait sonner cinquante
     courses vieilles de trois mois. */
  check('mais elle n\'est pas annoncée comme une arrivée : c\'est un rattrapage',
    await pg.locator('#bordArrivee').isHidden());

  // Un client réserve maintenant. Le retour sur l'onglet rattrape tout de suite.
  liste = [courseServeur('ELA-26-09-0101','Sophie Girard'), ...liste];
  await pg.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await pg.waitForTimeout(900);
  check('une demande arrivée pendant qu\'il regarde entre dans la liste',
    (await pg.locator('.demande').count())===2,
    String(await pg.locator('.demande').count()));
  check('et elle est ANNONCÉE — une ligne qui apparaît en silence ne se voit pas',
    await pg.locator('#bordArrivee').isVisible()
    && (await pg.locator('#bordArrivee').textContent()).includes('nouvelle demande'),
    (await pg.locator('#bordArrivee').textContent()).trim());
  check('elle est enregistrée sur l\'appareil, pas seulement affichée',
    (await pg.evaluate(()=>JSON.parse(localStorage.getItem('ela_bookings')||'[]')
      .some(x=>x.ref==='ELA-26-09-0101'))));
  /* L'écriteau EMMÈNE aux demandes en attente : il ne sert à rien s'il faut
     ensuite les chercher. */
  await pg.locator('#bordArrivee').click(); await pg.waitForTimeout(300);
  check('l\'écriteau emmène aux demandes en attente et se retire',
    await pg.locator('#bordArrivee').isHidden()
    && (await pg.locator('.compteur[data-filtre="attente"]').getAttribute('class')).includes('actif'));
  await c.close();
}

/* =====================================================================
   LE JETON EXPIRE AU BOUT D'UNE HEURE — LA PANNE INVISIBLE
   ---------------------------------------------------------------------
   Rien ne renouvelait le jeton d'accès. Passé une heure, le serveur
   répondait 401 à chaque lecture, l'erreur était avalée en silence, et plus
   AUCUNE demande de client n'arrivait dans le tableau de bord — alors que
   la colonne affichait toujours « Serveur connecté », parce que
   « connecte() » ne regarde que la présence d'une chaîne, pas sa validité.
   C'est la pire forme de panne : invisible, durable, et ce qu'on perd ce
   sont des clients.
   LE PREMIER CONTRÔLE EST CELUI QUI COMPTE : le 401 doit déclencher UN
   renouvellement, puis l'appel doit être REJOUÉ — et la course doit
   apparaître. Un test qui vérifierait seulement « le renouvellement est
   appelé » ne dirait rien de ce que Barbaros a sous les yeux.
   ===================================================================== */
{
  const liste = [courseServeur('ELA-26-09-0200','客 Expiré')];
  const vus = [];
  let jetonNeuf = false;
  const { c, pg } = await espace({ access_token:'jeton-perime',
                                   refresh_token:'jeton-de-renouvellement',
                                   token_type:'bearer' });
  await pg.route('**yyhzutnuhuytokarynaw.supabase.co/**', async route => {
    const u = route.request().url();
    const auth = route.request().headers()['authorization'] || '';
    vus.push(u.includes('grant_type=refresh_token') ? 'refresh'
           : (u.includes('select=bon') ? 'lecture:' + auth : 'autre'));
    if(u.includes('grant_type=refresh_token')){
      /* Le renouvellement ne doit PAS porter le jeton périmé : le lui
         envoyer ferait refuser la demande qui doit justement le remplacer. */
      if(auth) { await route.fulfill({status:401, body:''}); return; }
      jetonNeuf = true;
      await route.fulfill({contentType:'application/json',
        body: JSON.stringify({ access_token:'jeton-neuf',
                               refresh_token:'renouvellement-2', token_type:'bearer' })});
      return;
    }
    if(u.includes('select=bon')){
      if(!jetonNeuf || auth !== 'Bearer jeton-neuf'){
        await route.fulfill({status:401, body:''}); return;
      }
      await route.fulfill({contentType:'application/json',
        body: JSON.stringify(liste.map(x=>({bon:x})))});
      return;
    }
    await route.fulfill({status:201, body:''});
  });
  await routerAuth(pg, null, { renouvellement:false });
  await pg.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
  await ouvrir(pg); await pg.waitForTimeout(1200);
  check('un jeton périmé est renouvelé tout seul',
    vus.includes('refresh'), vus.join(' | '));
  check('le renouvellement ne porte PAS le jeton périmé',
    vus.filter(v => v === 'refresh').length === 1, vus.join(' | '));
  check('et l\'appel est REJOUÉ : la course du client finit par arriver',
    (await pg.locator('.demande').count()) === 1,
    String(await pg.locator('.demande').count()));
  check('rien n\'est signalé au passage — le renouvellement est invisible et doit l\'être',
    await pg.locator('#bordHorsLigne').isHidden());
  await c.close();
}

/* UNE LECTURE QUI ÉCHOUE POUR DE BON DOIT SE VOIR. Elle rendait « null »,
   exactement comme « pas connecté » : le tableau de bord ne disait rien, et
   une panne qui ressemble à un état normal ne se répare jamais. */
{
  const { c, pg } = await espace({ access_token:'jeton-mort',
                                   refresh_token:'renouvellement-mort',
                                   token_type:'bearer' });
  await pg.route('**yyhzutnuhuytokarynaw.supabase.co/**', async route => {
    await route.fulfill({status:401, body:''});
  });
  /* Le serveur a reconnu la session à l'ouverture ; ensuite tout rend 401,
     renouvellement compris : la session meurt dans l'espace ouvert. */
  await routerAuth(pg, null, { renouvellement:false });
  await pg.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
  await ouvrir(pg); await pg.waitForTimeout(1500);
  check('un renouvellement refusé efface la session au lieu de garder une pastille verte',
    !(await pg.evaluate(()=>!!localStorage.getItem('ela_nuage_session'))));
  check('et l\'écriteau DIT que la session a expiré',
    await pg.locator('#bordHorsLigne').isVisible()
    && (await pg.locator('#bordHorsLigneTexte').textContent()).includes('expiré'),
    await pg.locator('#bordHorsLigneTexte').textContent());
  check('la pastille de la colonne repasse à « cet appareil seul »',
    (await pg.locator('#adminEtatTexte').textContent()).includes('appareil'),
    await pg.locator('#adminEtatTexte').textContent());
  await c.close();
}

/* =====================================================================
   L'ACCUSÉ DE RÉCEPTION AU CLIENT
   ---------------------------------------------------------------------
   Le client appuie sur « Confirmer » et n'a plus aucune nouvelle. Son bon
   dit « demande reçue », mais il l'a fermé. Un mot qui dit qu'une personne
   a vu sa demande — et que la réservation N'EST PAS ENCORE FERME — évite le
   rappel inquiet, et surtout évite de laisser croire à une voiture réservée
   qu'on n'a pas encore placée.
   ===================================================================== */
{
  const bon = courseServeur('ELA-26-09-0300','Sophie Girard');
  bon.course.date = '2026-09-20'; bon.course.heure = '10:00';
  const { c, pg } = await espace(null);
  await pg.addInitScript((b)=>{
    localStorage.setItem('ela_bookings', JSON.stringify([b]));
    window.__liens = []; window.open = (u)=>{ window.__liens.push(u); return null; };
  }, bon);
  /* On entre par le formulaire ; le serveur n'a rien d'autre à dire. */
  await routerAuth(pg, r => r.request().method() === 'GET'
    ? r.fulfill({contentType:'application/json', body:'[]'}) : r.fulfill({status:201, body:''}));
  await pg.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
  await ouvrir(pg); await pg.waitForTimeout(700);
  await pg.locator('.demande').first().click(); await pg.waitForTimeout(400);
  check('une demande en attente porte « Accuser réception »',
    await pg.locator('#btnAccuserReception').isVisible());
  await pg.locator('#btnAccuserReception').click(); await pg.waitForTimeout(400);
  const lien = (await pg.evaluate(()=>window.__liens))[0] || '';
  const msg = decodeURIComponent((lien.split('text=')[1]) || '');
  check('il part sur le numéro du CLIENT',
    lien.startsWith('https://wa.me/33612345678?text='), lien.split('?')[0]);
  check('il fait quatre lignes, lues sur un écran verrouillé',
    msg.split('\n').length === 4, String(msg.split('\n').length));
  check('il porte la référence et le trajet',
    msg.includes('ELA-26-09-0300') && msg.includes('Place Vendôme'),
    msg.replace(/\n/g,' | '));
  /* LE CONTRÔLE QUI COMPTE : ne jamais laisser croire à une voiture
     réservée. Le prix ET l'heure sont fermes chez Elatransfer ; une
     promesse ici est une promesse opposable. */
  check('il dit que la réservation n\'est ferme qu\'après confirmation',
    /ferme dès notre confirmation/.test(msg), msg.replace(/\n/g,' | '));
  check('et il ne nomme NI chauffeur NI véhicule — on ne les connaît pas encore',
    !/chauffeur\s*:/i.test(msg) && !/Berline|Van/.test(msg), msg.replace(/\n/g,' | '));
  check('la course garde qu\'un accusé est parti',
    await pg.evaluate(()=>JSON.parse(localStorage.getItem('ela_bookings'))[0].accuse !== undefined));
  /* « Ouvert », plus « envoyé » (24/10/2026, Barbaros : un message préparé
     n'est pas un message envoyé) : l'admin ouvre WhatsApp, il ne voit
     jamais si l'on a appuyé sur « envoyer ». */
  check('et le bouton le dit — « ouvert », jamais « envoyé »',
    /ouvert/.test(await pg.locator('#btnAccuserReception').textContent())
    && !/envoyé/.test(await pg.locator('#btnAccuserReception').textContent()),
    await pg.locator('#btnAccuserReception').textContent());

  /* Une fois la course confirmée, c'est « Prévenir le client » qui parle :
     deux messages coup sur coup diraient au client qu'on ne sait pas où on
     en est. */
  await pg.fill('#bbChauffeurNom','Mehmet');
  await pg.fill('#bbChauffeurTel','06 98 76 54 32');
  await pg.locator('#btnConfirmerCourse').click(); await pg.waitForTimeout(400);
  await pg.locator('#btnRetourBord').click(); await pg.waitForTimeout(300);
  await pg.locator('.compteur[data-filtre="confirmee"]').click(); await pg.waitForTimeout(300);
  await pg.locator('.demande').first().click(); await pg.waitForTimeout(400);
  check('sur une course confirmée, l\'accusé s\'efface au profit de « Prévenir le client »',
    await pg.locator('#btnAccuserReception').isHidden()
    && await pg.locator('#btnPrevenirClient').isVisible());

  /* La langue de la course, pas celle de l'exploitant : le client a réservé
     en anglais, il doit être rassuré en anglais. */
  /* ON QUITTE LE BON AVANT DE TOUCHER AU REGISTRE. « Retour » réécrit la
     course depuis l'objet gardé en mémoire — c'est voulu, il enregistre le
     chauffeur saisi — et il écrasait donc la modification faite ici. Piège
     de test, pas de code : l'ordre des deux gestes n'est pas indifférent. */
  await pg.locator('#btnRetourBord').click(); await pg.waitForTimeout(300);
  await pg.evaluate(()=>{
    const l = JSON.parse(localStorage.getItem('ela_bookings'));
    l[0].statut = 'attente'; l[0].langue = 'en';
    localStorage.setItem('ela_bookings', JSON.stringify(l));
    window.__liens = [];
  });
  await pg.locator('.compteur[data-filtre="attente"]').click(); await pg.waitForTimeout(300);
  await pg.locator('.demande').first().click(); await pg.waitForTimeout(300);
  await pg.locator('#btnAccuserReception').click(); await pg.waitForTimeout(400);
  const msgEn = decodeURIComponent(((await pg.evaluate(()=>window.__liens))[0]||'').split('text=')[1]||'');
  check('une course réservée en anglais reçoit un accusé en anglais',
    msgEn.includes('has received your request')
    && /firm as soon as we confirm/.test(msgEn), msgEn.replace(/\n/g,' | '));
  await c.close();
}

/* =====================================================================
   LA NOTIFICATION AU CLIENT — CE QUI SE PASSE DANS LE NAVIGATEUR
   ---------------------------------------------------------------------
   Le chiffrement lui-même est éprouvé ailleurs, par un déchiffreur
   indépendant (« node test-push.mjs »). Ici on vérifie les deux gestes qui
   l'encadrent, et qui sont ceux où l'on se trompe :

   1. ON NE DEMANDE L'AUTORISATION QUE SUR UN GESTE, et seulement si la
      demande est bien arrivée sur le serveur. La demander au chargement,
      c'est un refus réflexe — et un refus est DÉFINITIF, le navigateur ne
      repose plus jamais la question.
   2. LA NOTIFICATION NE PORTE NI LE NOM, NI LE NUMÉRO, NI LES ADRESSES du
      client — exactement comme le lien « ?ok= ». Elle est chiffrée de bout
      en bout, mais la règle ne dépend pas du chiffrement : elle dépend de
      ce qui est nécessaire (RGPD 5.1.c).
   ===================================================================== */
/* LE CONTENU DE LA NOTIFICATION, mesuré sur le vrai appel. On intercepte
   l'appel à la fonction et on lit ce qui part. */
{
  const bon = courseServeur('ELA-26-09-0400','Sophie Girard');
  bon.client.telephone = '06 11 22 33 44';
  bon.course.depart = 'Ibis CDG, Roissy (ch. 214)';
  bon.course.departPublic = 'Ibis CDG, Roissy';
  const envois = [];
  const { c, pg } = await espace({ access_token:'jeton', refresh_token:'r', token_type:'bearer' });
  await pg.addInitScript((b)=>{ localStorage.setItem('ela_bookings', JSON.stringify([b])); }, bon);
  await pg.route('**yyhzutnuhuytokarynaw.supabase.co/**', async route => {
    const u = route.request().url();
    if(u.includes('/functions/v1/prevenir-client')){
      envois.push(JSON.parse(route.request().postData()||'{}'));
      await route.fulfill({contentType:'application/json', body:'{"envoyes":1}'});
      return;
    }
    if(u.includes('select=bon')){
      await route.fulfill({contentType:'application/json', body:'[]'}); return;
    }
    await route.fulfill({status:201, body:''});
  });
  await routerAuth(pg, null, { renouvellement:false });
  await pg.goto('http://127.0.0.1:8099/index.html?exploitant=1',{waitUntil:'domcontentloaded'});
  await ouvrir(pg); await pg.waitForTimeout(700);
  await pg.locator('.demande').first().click(); await pg.waitForTimeout(400);
  await pg.fill('#bbChauffeurNom','Mehmet');
  await pg.fill('#bbChauffeurTel','06 98 76 54 32');
  await pg.locator('#btnConfirmerCourse').click(); await pg.waitForTimeout(700);

  check('confirmer la course envoie la notification, sans qu\'on ait rien à faire',
    envois.length === 1, String(envois.length));
  const n = envois[0] || {};
  const tout = JSON.stringify(n);
  check('elle porte la référence, le chauffeur, le véhicule et l\'heure',
    n.titre.includes('ELA-26-09-0400') && n.corps.includes('Mehmet')
    && n.corps.includes('Berline'), n.titre + ' | ' + n.corps);
  /* LE CONTRÔLE QUI COMPTE. On cherche les VALEURS, pas les libellés :
     chercher le mot « téléphone » passerait au vert avec le numéro écrit
     juste à côté. */
  check('elle ne porte NI le nom NI le numéro du client',
    !tout.includes('Sophie') && !tout.includes('06 11 22 33 44'), tout.slice(0,120));
  check('ni les adresses de la course',
    !tout.includes('Ibis CDG') && !tout.includes('Argenteuil'), tout.slice(0,120));
  /* Le numéro de chambre est le pire des cas : il est sur « depart » mais
     pas sur « departPublic », et une notification qui le porte le diffuse. */
  check('et surtout pas le numéro de chambre',
    !tout.includes('214'), tout.slice(0,120));
  check('le lien est bien celui du bon, celui qui fait passer la course au vert',
    /\?ok=/.test(n.url || ''), n.url);

  /* ELLE NE PEUT PAS FAIRE ÉCHOUER LA CONFIRMATION — même règle que
     l'alerte Telegram. On coupe la fonction et la course doit passer
     confirmée quand même. */
  await pg.locator('#btnRetourBord').click(); await pg.waitForTimeout(300);
  await pg.evaluate(()=>{
    const l = JSON.parse(localStorage.getItem('ela_bookings'));
    l[0].statut = 'attente';
    localStorage.setItem('ela_bookings', JSON.stringify(l));
  });
  await pg.unroute('**yyhzutnuhuytokarynaw.supabase.co/**');
  await pg.route('**yyhzutnuhuytokarynaw.supabase.co/**', r => r.abort());
  await pg.locator('.compteur[data-filtre="attente"]').click(); await pg.waitForTimeout(300);
  await pg.locator('.demande').first().click(); await pg.waitForTimeout(300);
  await pg.locator('#btnConfirmerCourse').click(); await pg.waitForTimeout(700);
  check('fonction injoignable : la course est confirmée QUAND MÊME',
    (await pg.locator('#bbEtat').textContent()) === 'Confirmée',
    await pg.locator('#bbEtat').textContent());
  await c.close();
}

/* ═══ LE DOUBLE CLIC NE DÉPOSE QU'UNE FOIS (audit du 9 octobre 2026) ═══
   Le bouton « Confirmer » n'a aucune garde explicite : ce qui le protège,
   c'est que le gestionnaire change d'écran de façon SYNCHRONE — le bouton a
   disparu sous le doigt avant que le second clic ne soit délivré, et celui-ci
   tombe sur le bon. À l'audit c'était une déduction ; ici on le MESURE : un
   second dépôt porterait une seconde référence tirée au sort, c'est-à-dire
   une réservation en double chez Barbaros. Si un jour l'écran se met à
   changer avec un délai (animation, attente du serveur), ce contrôle tombe
   avant un client. */
{
  const r = await reserver(true, false, false, true);
  await r.p.waitForTimeout(1200);
  check('un double clic sur « Confirmer » ne dépose qu\'une seule demande', r.depots.length===1, r.depots.length+' dépôt(s)');
  const courses = await r.p.evaluate(()=>{ try{ return JSON.parse(localStorage.getItem('ela_courses')||'[]').length; }catch(e){ return -1; } });
  check('et ne garde qu\'une seule course sur l\'appareil', courses===1, courses+' course(s)');
  check('le bon est affiché après le double clic', await r.p.locator('#ecran-bon').isVisible());
  await r.ctx.close();
}
/* ═══ UNE RÉFÉRENCE DÉJÀ PRISE N'EST PAS UNE DEMANDE PERDUE (audit du
   19 octobre 2026) ═══
   La référence est tirée au sort : 28 millions de valeurs par mois. À cent
   demandes par jour, deux tirages identiques dans le mois ne sont plus rares
   (~15 % de risque par mois) — et le serveur rend 409 aussi quand le dépôt
   « keepalive » abandonné à 8 s a fini par écrire la ligne juste avant la
   reprise. Avant : « votre demande n'a pas pu nous être transmise », sans
   alerte, pour une course qui était soit déjà enregistrée, soit refusée pour
   une référence qui n'était pas la sienne. On éprouve les deux causes, et on
   lit ce qui PART au serveur plutôt que l'état interne. */
/* Le mode « course » est une NON-RÉGRESSION : l'ancien code le passait aussi
   (sa reprise réessayait une fois à l'identique). Il garde ce chemin tel
   quel ; ce sont les contrôles « collision » qui tombent sur l'ancien code. */
{
  const r = await reserver('course');
  await r.p.waitForTimeout(4000);
  check('course de course (409 puis « rejoué ») : le même bon est redéposé une fois, à l\'identique',
    r.depots.length===2 && r.depots[0].corps.bon.ref===r.depots[1].corps.bon.ref, r.depots.map(d=>d.corps.bon.ref).join(' / '));
  check('course de course : le bon dit que la demande est arrivée', await r.p.locator('#etatEnvoi.ok').isVisible());
  const refs = await r.p.evaluate(()=>JSON.parse(localStorage.getItem('ela_courses')||'[]').map(c=>c.ref));
  check('course de course : une seule course sur l\'appareil, la même référence', refs.length===1 && refs[0]===r.depots[0].corps.bon.ref, refs.join(','));
  await r.ctx.close();
}
{
  const r = await reserver('collision');
  /* Deux rejeux à 1,5 s d'écart avant le retirage : on laisse le temps. */
  await r.p.waitForTimeout(7000);
  const refs = r.depots.map(d=>d.corps.bon.ref);
  const neuve = refs[3];
  check('collision : TROIS essais à l\'identique (pause entre chacun), puis UNE référence neuve', r.depots.length===4 && refs[0]===refs[1] && refs[1]===refs[2] && neuve!==refs[0], refs.join(' / '));
  check('collision : la référence neuve a la forme d\'une référence du site', /^ELA-\d\d-\d\d-[23456789A-HJKMNP-Z]{5}$/.test(neuve||''), neuve);
  check('collision : le bon redéposé est la MÊME demande (client, trajet, prix)',
    !!r.depots[3] && JSON.stringify({...r.depots[3].corps.bon, ref:null}) === JSON.stringify({...r.depots[0].corps.bon, ref:null}));
  check('collision : le bon dit que la demande est arrivée', await r.p.locator('#etatEnvoi.ok').isVisible());
  const local = await r.p.evaluate(()=>JSON.parse(localStorage.getItem('ela_courses')||'[]').map(c=>c.ref));
  check('collision : l\'appareil garde UNE course, sous la référence neuve', local.length===1 && local[0]===neuve, local.join(','));
  /* Le bon montre le N° court dès que l'accusé le porte : celui du QUATRIÈME
     dépôt, le seul accusé — la référence neuve, et aucune des trois refusées. */
  check('collision : le bon affiche le N° de l\'accusé du dépôt sous la référence neuve', (await r.p.locator('#bonRef').textContent()).trim()==='N° 4', await r.p.locator('#bonRef').textContent());
  /* Le repli WhatsApp parle de la course telle qu'elle est enregistrée. */
  await r.p.locator('#btnRenvoyer').click();
  const lien = await r.p.evaluate(()=>window.__liens[window.__liens.length-1]||'');
  check('collision : le message WhatsApp de secours porte la référence neuve', !!neuve && decodeURIComponent(lien).includes(neuve) && !decodeURIComponent(lien).includes(refs[0]));
  await r.ctx.close();
}
await b.close();

console.log('\n=== RÉUSSIS ('+ok.length+') ==='); ok.forEach(t=>console.log('  ✔ '+t));
if(ko.length){console.log('\n=== ÉCHECS ('+ko.length+') ==='); ko.forEach(t=>console.log('  ✘ '+t));}
if(errs.length){console.log('\n=== ERREURS JS ==='); [...new Set(errs)].forEach(e=>console.log('  ! '+e));}
process.exit(ko.length||errs.length?1:0);
