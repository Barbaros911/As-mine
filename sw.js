/* =====================================================================
   ELA TRANSFER — SERVICE WORKER
   Objectif : l'application reste consultable hors ligne (ou en réseau
   dégradé, ce qui arrive souvent dans un parking d'aéroport ou un sous-sol),
   sans jamais servir une réservation ou un paiement périmé.

   Règles :
   — Le document HTML est servi « réseau d'abord » : le client voit toujours
     la dernière version publiée, et bascule sur le cache seulement hors ligne.
   — Les ressources statiques (icônes, manifeste, polices, Leaflet) sont
     servies « cache d'abord » : elles ne changent pas d'une visite à l'autre.
   — Les assets visuels critiques de l'application sont servis « réseau d'abord »
     afin qu'une nouvelle façade ou un nouveau design hôtel apparaisse sans
     rester bloqué sur une ancienne feuille de style mise en cache.
   — Les appels d'API (adresses, itinéraire, PayPal, QR) ne sont JAMAIS mis
     en cache : un tarif ou un paiement doit toujours partir en direct.
   ===================================================================== */
const BASE = new URL("./", self.location).pathname;
const NOS_DOSSIERS = ["carte", "exploitant", "ela-admin"];
function siteVoisin(url) {
  if (url.origin !== self.location.origin) return false;
  if (!url.pathname.startsWith(BASE)) return false;
  const reste = url.pathname.slice(BASE.length);
  if (!reste.includes("/")) return false;
  return NOS_DOSSIERS.indexOf(reste.split("/")[0]) === -1;
}

/* v84 : le lien du manifeste ne porte plus d adresse en dur. */
const CACHE = "elatransfer-v270";
const SHELL = ["./", "./index.html", "./application.html",
               "./ela-admin/", "./manifest-exploitant.webmanifest",
               /* Le lecteur des demandes collées : sans lui dans le SHELL,
                  un exploitant hors ligne appuie sur « Coller une demande »
                  et rien ne se passe. Il est partagé avec Admin v2. */
               /* Les deux langues (31/10/2026) : sans lui hors ligne, le moteur
                  refuse de démarrer, exactement comme sans itineraire-partage.js. */
               "./textes.js",
               /* Les réglages du tunnel et la grille de repli (31/10/2026) : même
                  garde que textes.js, le moteur refuse de démarrer sans lui. */
               "./config.js",
               /* La fiche des hôtels partenaires (2/11/2026) : même garde. */
               "./hotels.js",
               "./telephone.js",
               /* Le bon du client, partagé par la réception et l'admin. */
               "./bon-client.js",
               "./intake-demande.js",
               /* L'encodeur QR de l'affiche hôtel, partagé lui aussi : sans
                  lui ici, l'affiche ne se dessine plus hors ligne — et une
                  affiche est justement ce qu'on prépare pour l'imprimer. */
               "./qr-affiche.js",
               /* LA CHAÎNE DU PRIX. Sans elle ici, le script principal
                  lève « itineraire-partage.js n'est pas chargé » dès sa
                  première ligne hors ligne : ce n'est pas le prix qu'on
                  perdrait, c'est la page entière. */
               "./itineraire-partage.js",
               /* Les règles du prix (1/11/2026) : même garde, la page entière
                  refuse de démarrer sans lui. */
               "./prix.js",
               /* Reconnaître et classer les lieux (2/11/2026) : même garde, la
                  page entière refuse de démarrer sans lui. */
               "./lieux.js",
               /* Le juge du voyant des alertes, chargé par l'admin seul. */
               "./admin-sante.js",
               /* La mesure du trafic : le collecteur des pages publiques et
                  l'écran Trafic de l'admin (15/10/2026). */
               "./mesure.js", "./trafic.js", "./trafic.css",
               "./application-facade.css", "./menu-mobile.js", "./menu-mobile.css", "./hotel-engine-polish.css", "./hotel-engine-polish.js",
               "./manifest.webmanifest", "./icon-180.png", "./icon-512.png",
               "./brand-logo.webp", "./brand-logo-negatif.webp", "./brand-logo-white.png"];
/* ═══ LE MOTEUR SUIT LA PAGE (20 décembre 2026) ═══
   La page (HTML) est servie « réseau d'abord » ; ses scripts l'étaient
   « cache d'abord », jusqu'au prochain changement de CACHE. Pendant une mise
   à jour, un téléphone recevait donc la page NEUVE avec les scripts ANCIENS.
   Vu en ligne le 18/12 : la page appelait une clé que l'ancien textes.js
   n'avait pas, et le client lisait « photo_non_contractuelle ». Le même
   écart sur prix.js, config.js ou prix-forfaits.js, c'est une page qui
   calcule avec l'ANCIENNE règle de prix — et le prix annoncé est opposable.
   UNE RÈGLE, PAS UNE LISTE : tout script et toute feuille de style de NOTRE
   site sont servis comme la page — réseau d'abord, cache en repli hors
   ligne (le client sans réseau réserve toujours). Une liste aurait déjà
   oublié prix-forfaits.js, landing.css et la démo ; un fichier ajouté demain
   n'hérite plus du piège. Le coût : une revalidation par fichier
   (Cloudflare les sert en « max-age=0, must-revalidate », un 304 quand rien
   n'a changé). test-public-sw-moteur.mjs le vérifie dans un vrai navigateur,
   et .github/scripts/verifier-cache-sw.mjs suit la même règle. */
function reseauDabord(u){
  return u.origin === self.location.origin && /\.(js|css)$/.test(u.pathname);
}
const NO_CACHE_HOSTS = [
  "api-adresse.data.gouv.fr","photon.komoot.io","router.project-osrm.org",
  "api.mapbox.com","api.heigit.org","data.geopf.fr","api.qrserver.com",
  "www.paypal.com","www.paypalobjects.com"
];
/* ═══ LE SERVEUR DE DONNÉES NE SE MET JAMAIS EN CACHE ═══
   Barbaros : « je supprime une course, je rafraîchis, elle revient ».
   La cause n'était ni le bouton ni la règle du serveur — les deux étaient
   justes, mesurés. C'était ICI.
   « lister() » appelle TOUJOURS la même adresse
   (/rest/v1/courses?select=bon&order=cree_le.desc&limit=1000). Elle
   tombait dans la branche « cache d'abord » du bas : la première réponse
   était gardée, et toutes les lectures suivantes resservaient CETTE
   liste-là. La course effacée y figurait encore, et « fusionner » la
   recopiait sur l'appareil au tour suivant.
   ET C'EST PIRE QUE LA SUPPRESSION : une liste figée, ce sont les
   NOUVELLES DEMANDES DES CLIENTS qui n'arrivent plus dans le tableau de
   bord, sans un message, jusqu'au prochain changement de version. La
   panne invisible qui dure et qui coûte des clients — la même famille
   que le jeton d'une heure qui coupait les lectures en silence.
   On écarte donc TOUT le domaine, pas seulement ce projet : une adresse
   de serveur est une configuration, elle changera un jour. */
function serveurDeDonnees(u){
  return u.hostname === "supabase.co" || u.hostname.endsWith(".supabase.co");
}
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("push", (event) => {
  let d = {}; try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }
  event.waitUntil(self.registration.showNotification(d.titre || "Elatransfer", {
    body:d.corps || "",icon:"./icon-180.png",badge:"./icon-180.png",tag:d.ref || "elatransfer",renotify:true,
    /* 30/09/2026 : une demande reste AFFICHÉE tant qu'on ne l'a pas touchée,
       et elle vibre fort — un bandeau qui disparaît seul en cinq secondes
       se rate à 5 h du matin. */
    requireInteraction:true,vibrate:[400,150,400,150,400],silent:false,data:{url:d.url || "./"}
  }).then(() => {
    /* Le NOMBRE de demandes en attente, compté par le serveur : c'est ce qui
       tient la pastille à jour quand l'admin est fermé (30/09/2026). Sans
       nombre (notification d'un client), un simple point. */
    try {
      if (!self.navigator || !self.navigator.setAppBadge) return;
      const n = Number(d.attente);
      return n > 0 ? self.navigator.setAppBadge(n) : self.navigator.setAppBadge();
    } catch (e) {}
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  /* Une notification n'emmène QUE sur le site (audit du 28/09/2026) : un lien
     étranger glissé dans une notification, c'est de l'hameçonnage signé Elatransfer. */
  let cible="./";
  try{
    const u=new URL((event.notification.data && event.notification.data.url) || "./", self.location.href);
    if(u.origin===self.location.origin || u.origin==="https://elatransfer.com" || u.origin==="https://www.elatransfer.com") cible=u.href;
  }catch(e){ cible="./"; }
  event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then((ouvertes)=>{
    for(const f of ouvertes){if("focus" in f){try{if("navigate" in f)f.navigate(cible);}catch(e){} return f.focus();}}
    return self.clients.openWindow(cible);
  }));
});
self.addEventListener("fetch", (event) => {
  const req=event.request;if(req.method!=="GET")return;
  let url;try{url=new URL(req.url);}catch(e){return;}
  if(url.protocol!=="http:"&&url.protocol!=="https:")return;
  if(NO_CACHE_HOSTS.includes(url.hostname)||serveurDeDonnees(url)||siteVoisin(url))return;
  function estLApplication(u){const reste=u.pathname.slice(BASE.length);return reste===""||reste==="index.html"||reste==="application.html";}
  /* UNE PAGE N'EST GARDÉE QUE SI ELLE A ÉTÉ SERVIE (18 octobre 2026). Le site
     rend désormais une vraie 404 à toute adresse inconnue : sans « res.ok »,
     une 404 ou une 500 passagère sur /ela-admin/ aurait REMPLACÉ dans le
     cache la bonne copie de l'admin, celle qui sert hors ligne. */
  if(req.mode==="navigate"||(req.headers.get("accept")||"").includes("text/html")){
    event.respondWith(fetch(req).then((res)=>{if(res&&res.ok){const copy=res.clone();caches.open(CACHE).then((c)=>c.put(req,copy)).catch(()=>{});}return res;})
      .catch(()=>caches.match(req).then((r)=>{if(r)return r;if(estLApplication(url))return caches.match("./index.html").then((f)=>f||Response.error());return Response.error();})));
    return;
  }
  if(reseauDabord(url)){
    event.respondWith(fetch(req).then((res)=>{if(res&&res.status===200&&res.type!=="opaque"){const copy=res.clone();caches.open(CACHE).then((c)=>c.put(req,copy)).catch(()=>{});}return res;})
      .catch(()=>caches.match(req).then((r)=>r||Response.error())));
    return;
  }
  event.respondWith(caches.match(req).then((hit)=>{if(hit)return hit;return fetch(req).then((res)=>{if(res&&res.status===200&&res.type!=="opaque"){const copy=res.clone();caches.open(CACHE).then((c)=>c.put(req,copy)).catch(()=>{});}return res;});}));
});
