/* =====================================================================
   LE TRAFIC — L'ÉCRAN (15 octobre 2026)
   ---------------------------------------------------------------------
   Barbaros : « ouvrir mon admin et comprendre immédiatement combien de
   personnes visitent Elatransfer, d'où elles viennent, quelles pages
   elles consultent, sur quoi elles cliquent, quelles pages génèrent les
   réservations ». Cet écran DIT ce que le serveur a COMPTÉ : il ne reçoit
   que des agrégats (ela_trafic, ela_trafic_direct), jamais une ligne
   brute, jamais un identifiant, jamais une référence.

   CE N'EST PAS LE TABLEAU DES COURSES. Rien n'est lu au chargement de
   l'admin, rien ne sonne, rien n'est gardé sur l'appareil. On lit à
   l'ouverture, puis une SONDE de 10 s relit le direct (visiteurs actifs,
   jour en cours) — seulement cet écran affiché et l'onglet visible ; dès
   qu'on le quitte, elle s'arrête. L'historique (hier, 7 j, 30 j) se relit
   au changement de période et sur « Actualiser ».

   LES MOTS COMPTENT. Un visiteur est une ESTIMATION, comptée une fois PAR
   JOUR (le serveur n'a qu'une empreinte du jour, sans rien sur l'appareil) ;
   une page vue n'est pas une personne ; une visite est une suite de gestes
   sans pause de 30 min. Les trois sont nommés et distingués, et le visiteur
   porte sa note. Un taux se calcule sur les visiteurs. Sans visiteur, aucun
   pourcentage — « 0 / 0 » ne veut rien dire.
   CE N'EST PAS UNE SECONDE MESURE : c'est le journal de celle du
   14 octobre (mesure.js, le moteur), que le registre lit aussi en compteur
   (« Les pages du site », « Liens des partenaires »).

   TOUT TEXTE PASSE PAR textContent. Le nom d'une page vient du serveur,
   celui d'une source d'une liste fermée ; aucun ne devient une balise.

   LA FRAÎCHEUR SE VOIT : « mesuré il y a 8 s ». Passé 30 s sans réponse,
   le direct passe en gris et le dit. Une erreur est ÉCRITE, et les
   derniers chiffres lus restent affichés, marqués comme tels — jamais une
   page vide qui ressemble à « personne ne vient ».

   Chargé par l'admin seulement : la construction le retire des pages
   publiques (construire-espaces-hotel.mjs). Servi « cache d'abord » :
   toute modification monte CACHE dans sw.js.
   ===================================================================== */
(function(racine){
  "use strict";

  var PAS_SONDE_MS = 10000, FRAIS_MS = 30000;
  var PERIODES = [
    { cle: "direct", libelle: "En direct" },
    { cle: "aujourdhui", libelle: "Aujourd'hui" },
    { cle: "hier", libelle: "Hier" },
    { cle: "7j", libelle: "7 jours" },
    { cle: "30j", libelle: "30 jours" }
  ];
  /* Les pages connues ont un nom lisible ; une page inconnue (une landing
     ajoutée demain) s'affiche par son chemin, elle n'est jamais perdue. */
  var PAGES = {
    "accueil": "Accueil (venue directe)",
    "fr-cdg": "CDG → Paris", "fr-orly": "Orly → Paris", "fr-chauffeur": "Chauffeur privé Paris", "fr-disneyland": "Disneyland (page FR)",
    "en-accueil": "Anglais · Accueil", "en-cdg": "Anglais · CDG → Paris", "en-orly": "Anglais · Orly → Paris",
    "en-disneyland": "Anglais · Disneyland", "en-cdg-orly": "Anglais · CDG ↔ Orly",
    "en-beauvais": "Anglais · Beauvais → Paris", "en-gare": "Anglais · Gares de Paris", "en-chauffeur": "Anglais · Chauffeur privé",
    "fr-vtc": "VTC autour de moi",
    "fr-cdg-disneyland": "CDG → Disneyland", "en-cdg-disneyland": "Anglais · CDG → Disneyland",
    "fr-orly-disneyland": "Orly → Disneyland", "en-orly-disneyland": "Anglais · Orly → Disneyland",
    "fr-paris-disneyland": "Paris → Disneyland", "en-paris-disneyland": "Anglais · Paris → Disneyland",
    "fr-beauvais-disneyland": "Beauvais → Disneyland", "en-beauvais-disneyland": "Anglais · Beauvais → Disneyland",
    "fr-gare-du-nord-disneyland": "Gare du Nord → Disneyland", "en-gare-du-nord-disneyland": "Anglais · Gare du Nord → Disneyland",
    "fr-trajets": "Tous les trajets", "fr-vehicules": "Véhicules", "fr-guide-arrivee": "Guide Arriver en avion",
    "fr-guide-disneyland": "Guide Disneyland en famille", "en-routes": "Anglais · Tous les trajets", "en-vehicles": "Anglais · Véhicules",
    "en-guide-arrival": "Anglais · Guide arrivée en avion", "en-guide-disneyland": "Anglais · Guide Disneyland en famille",
    "fr-tarifs": "Tous les prix", "fr-guide": "Guide des transports", "en-tarifs": "Anglais · Prix", "en-guide": "Anglais · Guide",
    "es-accueil": "Espagnol · Accueil", "es-cdg": "Espagnol · CDG → Paris", "es-orly": "Espagnol · Orly → Paris",
    "es-beauvais": "Espagnol · Beauvais → Paris", "es-disneyland": "Espagnol · Disneyland",
    "pro": "Professionnels"
  };
  [["pt","Portugais"],["de","Allemand"],["it","Italien"],["nl","Néerlandais"],
   ["pl","Polonais"],["ru","Russe"],["tr","Turc"],["zh","Chinois"]].forEach(function(l){
    [["accueil","Accueil"],["cdg","CDG → Paris"],["orly","Orly → Paris"],["disneyland","Disneyland"],["beauvais","Beauvais → Paris"]]
      .forEach(function(p){ PAGES[l[0] + "-" + p[0]] = l[1] + " · " + p[1]; });
  });
  var SOURCES = {
    google: "Google", google_business: "Fiche Google", direct: "Direct",
    partenaire: "Lien d'un partenaire", whatsapp: "WhatsApp", social: "Réseaux sociaux",
    referent: "Autre site", campagne: "Campagne", autre: "Autre moteur"
  };
  var APPAREILS = { mobile: "Téléphone", tablette: "Tablette", ordinateur: "Ordinateur" };
  var EVENEMENTS = {
    page_vue: "page vue", moteur_ouvert: "moteur ouvert", clic_reserver: "« Book »",
    formulaire_commence: "formulaire", prix_demande: "prix demandé", prix_affiche: "prix affiché",
    demande_envoyee: "réservation", clic_appel: "appel", clic_whatsapp: "WhatsApp"
  };
  var noms;
  try{ noms = new Intl.DisplayNames(["fr"], { type: "region" }); }catch(e){ noms = null; }
  function pays(code){
    if(!code || code === "XX") return "Inconnu";
    try{ return (noms && noms.of(code)) || code; }catch(e){ return code; }
  }
  function nomPage(p){ return PAGES[p] || p || "—"; }
  function nomSource(s){ return SOURCES[s] || s || "—"; }

  var etat = {
    zone: null, periode: "aujourdhui",
    direct: null, directLu: 0, directErreur: null,
    histo: {}, histoLu: {}, histoErreur: null, chargement: false,
    minuterie: null,
    /* La vue (2/1/2027) : gardée ici parce que la sonde redessine toutes les
       10 s — un volet ouvert ou un pays touché ne doit pas se refermer. */
    mesure: "visiteurs", axe: "sources", vise: null, axePage: "pages",
    volets: {}, detail: "pages", toutes: false
  };

  /* ═══ OUTILS DE DESSIN ═══ */
  function el(tag, classe, texte){
    var n = document.createElement(tag);
    if(classe) n.className = classe;
    if(texte != null) n.textContent = texte;
    return n;
  }
  function ajout(parent, enfants){
    enfants.forEach(function(c){ if(c) parent.appendChild(c); });
    return parent;
  }
  var NS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs){
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function(k){ n.setAttribute(k, attrs[k]); });
    return n;
  }
  function nombre(n){
    n = Number(n) || 0;
    try{ return n.toLocaleString("fr-FR"); }catch(e){ return String(n); }
  }
  function pct(part, total){
    part = Number(part) || 0; total = Number(total) || 0;
    if(!total) return "—";
    var v = part / total * 100;
    return (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("fr-FR") + " %";
  }
  function depuis(ms){
    var s = Math.max(0, Math.round(ms / 1000));
    if(s < 60) return "il y a " + s + " s";
    var m = Math.round(s / 60);
    return "il y a " + m + " min";
  }

  /* ═══ LE SERVEUR ═══ */
  function nuage(){ return racine.ELA_NUAGE; }
  function appel(rpc, corps){
    var n = nuage();
    if(!n || !n.connecte || !n.connecte()) return Promise.reject(new Error("pas connecté"));
    return n.appel("/rest/v1/rpc/" + rpc, { method: "POST", body: JSON.stringify(corps || {}) });
  }
  function traduire(e){
    var m = String(e && e.message || e);
    if(/pas connecté|session expiree/.test(m)) return "Connectez-vous au serveur pour voir le trafic.";
    if(/acces_refuse|403|401/.test(m)) return "Cet écran est réservé à l'administrateur.";
    if(/404|PGRST202|ela_trafic/.test(m)) return "La mesure n'est pas encore installée sur le serveur (migration à appliquer).";
    if(/Failed to fetch|NetworkError|abort/i.test(m)) return "Pas de réseau : les chiffres affichés sont les derniers lus.";
    return "Le serveur n'a pas répondu (" + m + ").";
  }

  function lireDirect(){
    return appel("ela_trafic_direct").then(function(d){
      if(!d || typeof d !== "object" || typeof d.en_ligne !== "number") throw new Error("réponse illisible");
      etat.direct = d; etat.directLu = Date.now(); etat.directErreur = null;
    }).catch(function(e){ etat.directErreur = traduire(e); }).then(dessiner);
  }
  function lireHisto(periode){
    etat.chargement = true; dessiner();
    return appel("ela_trafic", { p_periode: periode }).then(function(h){
      if(!h || typeof h !== "object" || !h.totaux) throw new Error("réponse illisible");
      etat.histo[periode] = h; etat.histoLu[periode] = Date.now(); etat.histoErreur = null;
    }).catch(function(e){ etat.histoErreur = traduire(e); })
      .then(function(){ etat.chargement = false; dessiner(); });
  }

  /* ═══ LA SONDE : seulement cet écran affiché, l'onglet visible, connecté ═══ */
  function utile(){
    var ecran = document.getElementById("ecran-trafic");
    return !!(ecran && ecran.classList.contains("actif") && !document.hidden
              && document.body.classList.contains("espace") && nuage() && nuage().connecte && nuage().connecte());
  }
  function demarrerSonde(){
    arreterSonde();
    etat.minuterie = setInterval(function(){
      if(!utile()){ arreterSonde(); return; }
      lireDirect();
    }, PAS_SONDE_MS);
  }
  function arreterSonde(){
    if(etat.minuterie){ clearInterval(etat.minuterie); etat.minuterie = null; }
  }
  document.addEventListener("visibilitychange", function(){
    if(!etat.zone) return;
    if(utile()){ lireDirect(); if(etat.periode !== "direct") lireHisto(etat.periode); demarrerSonde(); }
    else arreterSonde();
  });

  /* ═══ LE DESSIN ═══ */
  function dessiner(){
    var zone = etat.zone;
    if(!zone) return;
    while(zone.firstChild) zone.removeChild(zone.firstChild);
    zone.appendChild(enTete());
    zone.appendChild(filtres());
    if(etat.periode === "direct") zone.appendChild(blocDirect());
    else zone.appendChild(blocHisto());
  }

  function enTete(){
    var d = etat.direct, frais = d && (Date.now() - etat.directLu) < FRAIS_MS;
    var tete = el("div", "trf-tete");
    var pastille = el("div", "trf-direct " + (frais ? "trf-direct-ok" : "trf-direct-gris"));
    var point = el("span", "trf-point");
    var n = frais ? d.en_ligne : null;
    var chiffre = el("span", "trf-direct-n", n === null ? "—" : nombre(n));
    var lib = el("span", "trf-direct-lib", n === null ? "en ligne : non mesuré"
      : (n === 1 ? "visiteur en ligne maintenant" : "visiteurs en ligne maintenant"));
    ajout(pastille, [point, chiffre, lib]);
    var sous = el("p", "trf-fraicheur", etat.directErreur ? etat.directErreur
      : d ? "Mesuré " + depuis(Date.now() - etat.directLu) + " · actif = un geste dans les 5 dernières minutes"
      : "Lecture…");
    if(etat.directErreur) sous.className += " trf-erreur";
    var btn = el("button", "bouton-fantome trf-actualiser", "Actualiser");
    btn.type = "button";
    btn.addEventListener("click", function(){ lireDirect(); if(etat.periode !== "direct") lireHisto(etat.periode); });
    return ajout(tete, [pastille, sous, btn]);
  }

  function filtres(){
    var row = el("div", "trf-filtres");
    row.setAttribute("role", "tablist");
    PERIODES.forEach(function(p){
      var b = el("button", "trf-filtre" + (etat.periode === p.cle ? " actif" : ""), p.libelle);
      b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", etat.periode === p.cle ? "true" : "false");
      b.addEventListener("click", function(){
        etat.periode = p.cle;
        if(p.cle === "direct"){ lireDirect(); }
        else if(!etat.histo[p.cle] || Date.now() - etat.histoLu[p.cle] > FRAIS_MS) lireHisto(p.cle);
        else dessiner();
      });
      row.appendChild(b);
    });
    return row;
  }

  /* LES CLICS : « Book », « Estimez le prix », le numéro, WhatsApp. Le serveur
     compte chaque bouton une fois par visite. */
  var CLICS = [["Estimez le prix", "prix"], ["Appeler", "appels"], ["WhatsApp", "whatsapp"], ["Book (pages en anglais)", "reserver"]];
  function clics(t){ return CLICS.reduce(function(s, c){ return s + (Number(t && t[c[1]]) || 0); }, 0); }

  /* Les chiffres-clés : quatre tuiles (2/1/2027 ; les clics se détaillent
     dessous, dans « Sur quoi ils cliquent »). */
  function tuiles(t, titre){
    var bloc = el("section", "trf-bloc");
    if(titre) bloc.appendChild(el("h2", "trf-h2", titre));
    var grille = el("div", "trf-tuiles");
    [
      ["Visiteurs", t.visiteurs, "comptés par jour"],
      ["Pages vues", t.pages_vues, nombre(t.visites) + " visites"],
      ["Clics", clics(t), "prix, appel, WhatsApp"],
      /* DES DEMANDES, PAS DES RÉSERVATIONS (9 décembre 2026) : une demande
         enregistrée sur le serveur attend encore sa confirmation. */
      ["Demandes", t.reservations, pct(t.reservations, t.visiteurs) + " des visiteurs"]
    ].forEach(function(x){
      var tuile = el("div", "trf-tuile");
      ajout(tuile, [el("span", "trf-tuile-lib", x[0]), el("b", "trf-tuile-n", nombre(x[1])), el("span", "trf-tuile-sous", x[2])]);
      grille.appendChild(tuile);
    });
    bloc.appendChild(grille);
    if(Number(t.confirmees) || Number(t.realisees)){
      bloc.appendChild(el("p", "trf-courses", "Dont " + nombre(t.confirmees) + " confirmée(s) et "
        + nombre(t.realisees) + " réalisée(s), d'après l'état des courses."));
    }
    return bloc;
  }

  function blocDirect(){
    var frag = document.createDocumentFragment();
    var d = etat.direct;
    if(!d){
      frag.appendChild(el("p", "trf-vide", etat.directErreur || "Lecture du direct…"));
      return frag;
    }
    frag.appendChild(tuiles(d.aujourdhui || {}, "Aujourd'hui"));
    var bloc = el("section", "trf-bloc");
    bloc.appendChild(el("h2", "trf-h2", "En ce moment"));
    var actifs = Array.isArray(d.actifs) ? d.actifs : [];
    if(!actifs.length) bloc.appendChild(el("p", "trf-vide", "Personne sur le site dans les 5 dernières minutes."));
    else {
      var ul = el("ul", "trf-actifs");
      actifs.forEach(function(a){
        var li = el("li", "trf-actif");
        ajout(li, [
          el("b", "trf-actif-page", nomPage(a.page)),
          el("span", "trf-actif-detail", [pays(a.pays), (a.langue || "").toUpperCase(), APPAREILS[a.appareil] || a.appareil, nomSource(a.source)].join(" · ")),
          el("span", "trf-actif-geste", (EVENEMENTS[a.dernier] || a.dernier) + " · " + depuis((a.depuis_s || 0) * 1000))
        ]);
        ul.appendChild(li);
      });
      bloc.appendChild(ul);
    }
    frag.appendChild(bloc);
    return frag;
  }

  function blocHisto(){
    var frag = document.createDocumentFragment();
    var h = etat.histo[etat.periode];
    if(etat.histoErreur){
      var err = el("p", "trf-erreur-bloc", etat.histoErreur);
      if(h) err.appendChild(el("span", "trf-erreur-aide", " Les chiffres ci-dessous sont ceux de la dernière lecture réussie."));
      frag.appendChild(err);
    }
    if(etat.chargement && !h){ frag.appendChild(el("p", "trf-vide", "Lecture…")); return frag; }
    if(!h){ if(!etat.histoErreur) frag.appendChild(el("p", "trf-vide", "Aucune donnée.")); return frag; }
    var t = h.totaux || {};
    /* AUJOURD'HUI SUIT LA SONDE. Le direct relit les totaux du jour toutes
       les 10 s (même calcul serveur) : s'ils sont plus récents que
       l'historique, ils le remplacent — un appui sur WhatsApp se voit sans
       relire tout le jour ni rafraîchir. */
    var d = etat.direct;
    if(etat.periode === "aujourdhui" && d && d.aujourdhui && typeof d.aujourdhui === "object"
       && etat.directLu > (etat.histoLu.aujourdhui || 0)){
      t = Object.assign({}, t, d.aujourdhui);
    }
    frag.appendChild(tuiles(t, null));
    if((Number(t.visiteurs) || 0) < MIN_VISITEURS || (Number(t.prix_affiches) || 0) < MIN_PRIX){
      frag.appendChild(el("p", "trf-avert", "Petits volumes : une ou deux visites suffisent à changer ces pourcentages."));
    }
    frag.appendChild(choixMesure());
    var vue = el("div", "trf-vue");
    ajout(vue, [origine(h, t), pagesVue(h, t), boutonsCliques(t), serie(h)]);
    frag.appendChild(vue);
    /* LE RESTE EST REPLIÉ : rien n'est perdu, rien n'encombre. */
    frag.appendChild(volet("parcours", "Du visiteur à la réservation", "où l'on perd des clients", function(){
      return [funnel(t), apresPrix(t, h.qualite)]; }));
    frag.appendChild(volet("courses", "Ce qui apporte des courses", "par source, et demandes reçues", function(){
      return [apport(h.sources), serveur(h.serveur, t)]; }));
    frag.appendChild(volet("tableaux", "Tableaux complets", "tous les pays, toutes les pages…", function(){ return [tableaux(h)]; }));
    frag.appendChild(volet("methode", "Comment c'est compté", "période, robots, définitions", function(){
      return [cadre(h), qualite(h.qualite), definitions()]; }));
    return frag;
  }

  /* ═══ LA VUE D'ENSEMBLE (2 janvier 2027) ═══
     Barbaros : « une colonne trop longue, trop d'informations […] un rond
     avec des pourcentages, un vrai truc professionnel ». Une question par
     carte : d'où, quelles pages, quels boutons, quand. Un seul choix — ce
     qu'on compte — vaut pour le rond et pour les pages. */
  var MESURES = [
    ["visiteurs", "Visiteurs", function(t){ return Number(t && t.visiteurs) || 0; }],
    ["clics", "Clics", clics],
    ["demandes", "Demandes", function(t){ return Number(t && t.reservations) || 0; }]
  ];
  function mesure(){ return MESURES.filter(function(m){ return m[0] === etat.mesure; })[0]; }
  function puces(choix, actif, libelle, faire){
    var row = el("div", "trf-puces");
    row.setAttribute("role", "group"); row.setAttribute("aria-label", libelle);
    choix.forEach(function(c){
      var b = el("button", "trf-puce" + (c[0] === actif ? " actif" : ""), c[1]);
      b.type = "button"; b.setAttribute("aria-pressed", c[0] === actif ? "true" : "false");
      b.addEventListener("click", function(){ faire(c[0]); dessiner(); });
      row.appendChild(b);
    });
    return row;
  }
  function choixMesure(){
    var bloc = el("div", "trf-mesure");
    ajout(bloc, [el("span", "trf-mesure-lib", "Je regarde"), puces(MESURES, etat.mesure, "Ce que je regarde", function(v){ etat.mesure = v; etat.vise = null; })]);
    return bloc;
  }
  var AXES = [["sources", "Source", nomSource], ["pays", "Pays", pays],
    ["langues", "Langue", nomLangue], ["appareils", "Appareil", function(v){ return APPAREILS[v] || v; }]];
  var nomsLangues;
  try{ nomsLangues = new Intl.DisplayNames(["fr"], { type: "language" }); }catch(e){ nomsLangues = null; }
  function nomLangue(v){
    try{ var n = nomsLangues && nomsLangues.of(v); return n ? n.charAt(0).toUpperCase() + n.slice(1) : (v || "—").toUpperCase(); }
    catch(e){ return (v || "—").toUpperCase(); }
  }
  /* UNE COULEUR SUIT SON PAYS, JAMAIS SON RANG : changer de période ne
     repeint pas « France ». Cinq couleurs, le reste en gris, « Autres ». */
  var NB_PARTS = 5, attribuees = {};
  function couleurs(axe, cles){
    var deja = attribuees[axe] = attribuees[axe] || {}, prises = {};
    cles.forEach(function(k){ if(deja[k] != null && !prises[deja[k]]) prises[deja[k]] = k; });
    return cles.map(function(k){
      if(deja[k] != null && prises[deja[k]] === k) return deja[k];
      for(var i = 1; i <= NB_PARTS; i++) if(!prises[i]){ prises[i] = k; deja[k] = i; return i; }
      return 0;
    });
  }
  function classer(lignes, lire){
    return (Array.isArray(lignes) ? lignes : []).map(function(l){ return { cle: l.valeur, n: lire(l.totaux) }; })
      .filter(function(x){ return x.n > 0; }).sort(function(a, b){ return b.n - a.n; });
  }
  function origine(h, t){
    var m = mesure(), axe = AXES.filter(function(a){ return a[0] === etat.axe; })[0];
    var bloc = el("section", "trf-bloc trf-carte trf-origine");
    bloc.appendChild(el("h2", "trf-h2", "D'où ils viennent"));
    bloc.appendChild(puces(AXES, etat.axe, "Classer par", function(v){ etat.axe = v; etat.vise = null; }));
    var rangs = classer(h[axe[0]], m[2]), somme = rangs.reduce(function(s, x){ return s + x.n; }, 0);
    /* Le serveur rend 25 lignes au plus : ce qui manque va dans « Autres ».
       Une même personne venue par deux chemins compte dans les deux. */
    var total = Math.max(somme, m[2](t));
    if(!somme){ bloc.appendChild(el("p", "trf-vide", "Rien sur la période.")); return bloc; }
    var tete = rangs.slice(0, NB_PARTS), teintes = couleurs(axe[0], tete.map(function(x){ return x.cle; }));
    var parts = tete.map(function(x, i){ return { cle: String(x.cle), nom: axe[2](x.cle), n: x.n, c: teintes[i] }; });
    var reste = total - tete.reduce(function(s, x){ return s + x.n; }, 0);
    if(reste > 0) parts.push({ cle: "__autres", nom: "Tous les autres", n: reste, c: 0 });
    var vise = parts.filter(function(x){ return x.cle === etat.vise; })[0];
    var corps = el("div", "trf-rond-corps"), cadreRond = el("div", "trf-rond-cadre");
    var R = 42, tour = 2 * Math.PI * R, fait = 0;
    var s = svg("svg", { viewBox: "0 0 120 120", class: "trf-rond", role: "img",
      "aria-label": parts.map(function(x){ return x.nom + " " + pct(x.n, total); }).join(", ") });
    function viser(cle){ etat.vise = etat.vise === cle ? null : cle; dessiner(); }
    parts.forEach(function(x){
      var long = x.n / total * tour, trou = parts.length > 1 ? Math.min(2, long / 3) : 0;
      var arc = svg("circle", { cx: 60, cy: 60, r: R, class: "trf-part trf-c" + x.c + (vise && vise !== x ? " eteint" : ""),
        "stroke-dasharray": (long - trou) + " " + (tour - long + trou), "stroke-dashoffset": -fait, transform: "rotate(-90 60 60)" });
      arc.appendChild(svg("title", {})).textContent = x.nom + " : " + nombre(x.n) + " (" + pct(x.n, total) + ")";
      arc.addEventListener("click", function(){ viser(x.cle); });
      s.appendChild(arc); fait += long;
    });
    var centre = el("div", "trf-rond-centre");
    ajout(centre, [el("b", "trf-rond-n", vise ? pct(vise.n, total) : nombre(total)), el("span", "trf-rond-lib", vise ? vise.nom : m[1].toLowerCase())]);
    ajout(cadreRond, [s, centre]);
    var ul = el("ul", "trf-legende");
    parts.forEach(function(x){
      var li = el("li"), b = el("button", "trf-legende-l" + (vise === x ? " actif" : ""));
      b.type = "button"; b.setAttribute("aria-pressed", vise === x ? "true" : "false");
      ajout(b, [el("span", "trf-legende-p trf-c" + x.c), el("span", "trf-legende-nom", x.nom),
        el("span", "trf-legende-n", nombre(x.n)), el("b", "trf-legende-pct", pct(x.n, total))]);
      b.addEventListener("click", function(){ viser(x.cle); });
      li.appendChild(b); ul.appendChild(li);
    });
    ajout(corps, [cadreRond, ul]); bloc.appendChild(corps);
    if(rangs.length > NB_PARTS) bloc.appendChild(versTableau(axe[0], "Voir la liste complète"));
    return bloc;
  }
  function versTableau(cle, texte){
    var b = el("button", "trf-lien", texte);
    b.type = "button";
    b.addEventListener("click", function(){
      etat.detail = cle; etat.toutes = true; etat.volets.tableaux = true; dessiner();
      var v = etat.zone.querySelector('[data-volet="tableaux"]');
      if(v && v.scrollIntoView) v.scrollIntoView({ block: "start" });
    });
    return b;
  }
  /* Des barres, pas un second rond : une personne voit plusieurs pages, leurs
     parts ne font pas 100 %. */
  function barres(rangs, base){
    var ol = el("ol", "trf-barres"), max = rangs.length ? Math.max.apply(null, rangs.map(function(x){ return x.n; })) : 1;
    rangs.forEach(function(x){
      var li = el("li", "trf-barres-l"), piste = el("div", "trf-barres-piste"), plein = el("div", "trf-barres-plein");
      plein.style.width = (x.n ? Math.max(2, x.n / (max || 1) * 100) : 0) + "%";
      piste.appendChild(plein);
      ajout(li, [el("span", "trf-barres-nom", x.nom), el("span", "trf-barres-n", nombre(x.n)), el("b", "trf-barres-pct", pct(x.n, base)), piste]);
      ol.appendChild(li);
    });
    return ol;
  }
  function pagesVue(h, t){
    var m = mesure(), bloc = el("section", "trf-bloc trf-carte");
    bloc.appendChild(el("h2", "trf-h2", "Quelles pages"));
    bloc.appendChild(puces([["pages", "Pages vues"], ["entrees", "Première page"]], etat.axePage, "Quelles pages", function(v){ etat.axePage = v; }));
    var rangs = classer(h[etat.axePage], m[2]);
    if(!rangs.length){ bloc.appendChild(el("p", "trf-vide", "Rien sur la période.")); return bloc; }
    bloc.appendChild(barres(rangs.slice(0, 5).map(function(x){ return { nom: nomPage(x.cle), n: x.n }; }), m[2](t)));
    bloc.appendChild(el("p", "trf-aide", "En % des " + m[1].toLowerCase() + "."));
    if(rangs.length > 5) bloc.appendChild(versTableau(etat.axePage, "Voir les " + rangs.length + " pages"));
    return bloc;
  }
  function boutonsCliques(t){
    var bloc = el("section", "trf-bloc trf-carte trf-cliques"), total = clics(t);
    bloc.appendChild(el("h2", "trf-h2", "Sur quoi ils cliquent"));
    bloc.appendChild(barres(CLICS.map(function(c){ return { nom: c[0], n: Number(t[c[1]]) || 0 }; })
      .sort(function(a, b){ return b.n - a.n; }), total));
    bloc.appendChild(el("p", "trf-aide", "En % des clics. Un même bouton compte une fois par visite : un appui, pas un appel passé ni un message envoyé."));
    return bloc;
  }
  function volet(cle, titre, aide, contenu){
    var ouvert = !!etat.volets[cle], bloc = el("section", "trf-volet" + (ouvert ? " ouvert" : ""));
    bloc.setAttribute("data-volet", cle);
    var b = el("button", "trf-volet-b");
    b.type = "button"; b.setAttribute("aria-expanded", ouvert ? "true" : "false");
    ajout(b, [el("span", "trf-volet-t", titre), el("span", "trf-volet-a", aide)]);
    b.addEventListener("click", function(){ etat.volets[cle] = !ouvert; dessiner(); });
    bloc.appendChild(b);
    if(ouvert) ajout(bloc, contenu());
    return bloc;
  }
  var NB_LIGNES = 8;
  function tableaux(h){
    var tous = [["pages", "Pages", nomPage], ["entrees", "Pages d'entrée", nomPage], ["sources", "Sources", nomSource],
      ["pays", "Pays", pays], ["langues", "Langues", nomLangue], ["appareils", "Appareils", AXES[3][2]],
      ["liens", "Liens des partenaires", String], ["campagnes", "Campagnes (UTM)", String]]
      .filter(function(x){ return Array.isArray(h[x[0]]) && (h[x[0]].length || x[0] !== "liens" && x[0] !== "campagnes"); });
    var x = tous.filter(function(c){ return c[0] === etat.detail; })[0] || tous[0];
    if(!x) return el("p", "trf-vide", "Rien sur la période.");
    var bloc = el("div", "trf-tableaux");
    bloc.appendChild(puces(tous, x[0], "Quel tableau", function(v){ etat.detail = v; etat.toutes = false; }));
    bloc.appendChild(tableau(x[1], h[x[0]], x[2], x[0] === "pages"));
    return bloc;
  }
  function definitions(){
    return el("p", "trf-note",
      "Visiteur : estimation, comptée une fois par jour (rien n'est gardé sur l'appareil : sur 7 jours, quelqu'un venu "
      + "trois jours compte trois fois ; deux appareils d'une même personne comptent deux fois). Page vue : une page affichée. "
      + "Visite : des gestes sans pause de 30 min ; formulaire, prix et clics se comptent en visites. Demande : une course "
      + "enregistrée sur le serveur, vue par la mesure. Conv. : demandes ÷ visiteurs. Pays : celui de l'HORLOGE de l'appareil, "
      + "pas de son réseau. Aucun nom, téléphone ni adresse n'est mesuré.");
  }

  /* ═══ CE QUE LES CHIFFRES VEULENT DIRE (9 décembre 2026) ═══
     Audit « avant d'acheter du trafic ». Quatre choses manquaient à l'écran :
     la période exacte et son fuseau, un avertissement quand les volumes ne
     permettent aucune conclusion, la date à laquelle la mesure a changé, et
     — plus bas — la qualité du trafic et les demandes que le SERVEUR a
     reçues. Tout est en textContent : rien de la réponse n'est interprété. */
  var MIN_VISITEURS = 100, MIN_PRIX = 20;
  function datePar(iso){
    var d = new Date(iso);
    if(!iso || isNaN(d.getTime())) return "";
    try{
      return d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric",
                                          hour: "2-digit", minute: "2-digit" });
    }catch(e){ return d.toISOString().slice(0, 16).replace("T", " ") + " UTC"; }
  }
  function cadre(h){
    var bloc = el("section", "trf-bloc trf-cadre");
    var de = datePar(h.debut), a = datePar(h.fin);
    if(de && a) bloc.appendChild(el("p", "trf-periode", "Période : du " + de + " au " + a + ", heure de Paris."));
    var q = h.qualite, change = q && q.mesure_affinee_le ? new Date(q.mesure_affinee_le) : null;
    if(change && !isNaN(change.getTime()) && h.debut && new Date(h.debut) < change){
      bloc.appendChild(el("p", "trf-avert", "La mesure a changé le " + datePar(q.mesure_affinee_le) + " : avant, les navigateurs "
        + "pilotés par un programme étaient comptés comme visiteurs, et les blocages, erreurs de calcul et tarifs à confirmer "
        + "n'étaient pas mesurés. Cette période mélange les deux : ne pas la comparer telle quelle à une autre."));
    }
    return bloc;
  }
  /* APRÈS « VOIR MON PRIX » : ce qui arrive à l'appui. Les quatre motifs
     viennent d'une liste fermée (jamais ce qui était écrit dans le champ). */
  var MOTIFS = {
    adresse_non_choisie: "adresse tapée sans être choisie dans la liste",
    adresse_vide: "départ ou arrivée vide",
    meme_adresse: "même adresse aux deux bouts",
    heure_passee: "heure déjà passée"
  };
  function apresPrix(t, q){
    var bloc = el("section", "trf-bloc");
    bloc.appendChild(el("h2", "trf-h2", "Après « Estimez le prix »"));
    if(!q){
      bloc.appendChild(el("p", "trf-vide", "Blocages, erreurs et tarifs à confirmer : mesurés dès l'installation de la mise à jour "
        + "du serveur (migration du 9 décembre 2026)."));
      return bloc;
    }
    var aConfirmer = Number(t.prix_a_confirmer) || 0, affiches = Number(t.prix_affiches) || 0;
    var ul = el("ul", "trf-liste");
    [["Visites qui ont appuyé", t.prix],
     ["Arrêtées par le formulaire", t.prix_bloques],
     ["Calcul en échec", t.prix_erreurs],
     ["Écran des prix ouvert", affiches],
     ["dont avec un montant", Math.max(0, affiches - aConfirmer)],
     ["dont « tarif à confirmer » (adresse non reconnue, étranger, groupe)", aConfirmer]].concat(
      /* LES ÉTAPES APRÈS LE PRIX (20/12/2026, migration 20261220000000) :
         absentes des totaux tant qu'elle n'est pas appliquée — on ne montre
         alors pas de zéro trompeur. */
      ("vehicules_choisis" in t) ? [
        ["Véhicule choisi", t.vehicules_choisis],
        ["Récapitulatif ouvert", t.recaps_vus],
        ["Envoi de la demande en échec", t.demandes_echouees]] : []).forEach(function(x){
      var li = el("li", "trf-ligne");
      ajout(li, [el("span", "trf-ligne-lib", x[0]), el("b", "trf-ligne-n", nombre(x[1]))]);
      ul.appendChild(li);
    });
    bloc.appendChild(ul);
    var m = q.motifs_blocage && typeof q.motifs_blocage === "object" ? q.motifs_blocage : {};
    var cles = Object.keys(m).filter(function(k){ return MOTIFS[k]; }).sort(function(a, b){ return (m[b] || 0) - (m[a] || 0); });
    if(cles.length){
      bloc.appendChild(el("p", "trf-funnel-note", "Motifs des blocages (en appuis) : " + cles.map(function(k){
        return MOTIFS[k] + " " + nombre(m[k]); }).join(" · ") + "."));
    }
    bloc.appendChild(el("p", "trf-funnel-note", "En visites : une visite peut être bloquée puis aller au prix. Un tarif à confirmer "
      + "est un parcours valide (la demande peut partir), pas une erreur."));
    return bloc;
  }
  /* LA QUALITÉ DU TRAFIC : ce qui est identifié, ce qui ne l'est pas. On ne
     dit jamais « vrais clients » : ce qui reste est « non exclu ». */
  function qualite(q){
    var bloc = el("section", "trf-bloc");
    bloc.appendChild(el("h2", "trf-h2", "Qualité du trafic"));
    if(!q){
      bloc.appendChild(el("p", "trf-vide", "Disponible dès l'installation de la mise à jour du serveur (migration du 9 décembre 2026)."));
      return bloc;
    }
    var ul = el("ul", "trf-liste");
    [["Visiteurs enregistrés", q.visiteurs_enregistres, ""],
     ["Automatisés identifiés", q.visiteurs_automatises, "le navigateur se déclare piloté par un programme · écartés de tous les autres chiffres"],
     ["Internes identifiés", null, "non chiffrables : un appareil exclu (« Ne pas compter cet appareil ») n'envoie rien"],
     ["Restants, non exclus", q.visiteurs_restants, "c'est le « Visiteurs » des tuiles"],
     ["dont avec au moins une interaction", q.avec_interaction, "formulaire, prix, clic… — un indice, pas la preuve d'un humain"],
     ["dont page affichée seulement", q.sans_interaction, ""],
     ["Pays inconnu", q.pays_inconnu, "horloge de l'appareil sans pays (souvent réglée sur UTC, fréquent sur un serveur)"]].forEach(function(x){
      var li = el("li", "trf-ligne");
      ajout(li, [el("span", "trf-ligne-lib", x[0]), el("b", "trf-ligne-n", x[1] === null ? "—" : nombre(x[1])),
                 x[2] ? el("span", "trf-ligne-sous", x[2]) : null]);
      ul.appendChild(li);
    });
    bloc.appendChild(ul);
    bloc.appendChild(el("p", "trf-funnel-note", "Ce qui reste n'est pas « des clients » : un robot qui ne se déclare pas y est compté, "
      + "et rien ne permet de le reconnaître sans lire l'appareil de près (ce que le site s'interdit). Un pays ne dit pas "
      + "qu'il s'agit d'un robot : « Singapour » veut dire une horloge réglée sur Singapour. Les robots qui se nomment "
      + "(Googlebot…) ne sont jamais enregistrés."));
    return bloc;
  }
  /* CE QUE LE SERVEUR A VRAIMENT REÇU. La mesure ne voit pas une demande
     dont le geste s'est perdu ; la table des courses, si. */
  function serveur(s, t){
    var bloc = el("section", "trf-bloc");
    bloc.appendChild(el("h2", "trf-h2", "Demandes reçues du site public"));
    if(!s){
      bloc.appendChild(el("p", "trf-vide", "Disponible dès l'installation de la mise à jour du serveur (migration du 9 décembre 2026). "
        + "En attendant, le Registre fait foi."));
      return bloc;
    }
    var ul = el("ul", "trf-liste");
    [["Demandes enregistrées sur le serveur", s.demandes],
     ["vues par la mesure", s.vues_par_la_mesure],
     ["dont tarif à confirmer", s.a_confirmer],
     ["confirmées (ou réalisées)", s.confirmees],
     ["réalisées", s.realisees],
     ["refusées", s.refusees]].forEach(function(x){
      var li = el("li", "trf-ligne");
      ajout(li, [el("span", "trf-ligne-lib", x[0]), el("b", "trf-ligne-n", nombre(x[1]))]);
      ul.appendChild(li);
    });
    bloc.appendChild(ul);
    var perdues = Math.max(0, (Number(s.demandes) || 0) - (Number(s.vues_par_la_mesure) || 0));
    bloc.appendChild(el("p", "trf-funnel-note", (perdues ? nombre(perdues) + " demande(s) sans geste de mesure (bloqueur, refus "
      + "d'être compté, réseau coupé, page ancienne en cache) : elles comptent ici, pas dans les sources. " : "")
      + "Créées pendant la période, depuis le site public seulement : ni hôtels, ni réception, ni saisies au téléphone, "
      + "ni courses d'essai. État des courses aujourd'hui. Le Registre fait foi."));
    return bloc;
  }

  function funnel(t){
    var bloc = el("section", "trf-bloc");
    bloc.appendChild(el("h2", "trf-h2", "Du visiteur à la réservation"));
    /* L'ENTONNOIR OFFICIEL, UN SEUL (18 octobre 2026). Les quatre premières
       étapes sont des gestes du visiteur ; les trois dernières sont des
       FAITS DU SERVEUR : une réservation n'est comptée que si sa course est
       sur le serveur (20261018000000), puis selon l'état de cette course.
       Un geste refusé ou inventé n'atteint jamais « Réservation envoyée ».
       Le chiffre en gras est rapporté aux visiteurs, comme les tuiles ; la
       ligne grise, à l'étape d'avant (pasEtape, 19/10/2026). */
    var etapes = [["Visiteurs", t.visiteurs], ["Formulaire commencé", t.formulaires], ["Prix demandé", t.prix],
      ["Prix affiché", t.prix_affiches], ["Demande enregistrée", t.reservations],
      ["Confirmée", t.confirmees], ["Réalisée", t.realisees]];
    var max = Math.max(1, Number(t.visiteurs) || 0);
    var ul = el("ol", "trf-funnel");
    etapes.forEach(function(e, i){
      var li = el("li", "trf-etape");
      var barre = el("div", "trf-etape-barre");
      var plein = el("div", "trf-etape-plein");
      plein.style.width = Math.max(2, Math.round((Number(e[1]) || 0) / max * 100)) + "%";
      barre.appendChild(plein);
      ajout(li, [
        el("span", "trf-etape-lib", e[0]),
        barre,
        el("b", "trf-etape-n", nombre(e[1]) + (i ? " · " + pct(e[1], t.visiteurs) : "")),
        i ? el("span", "trf-etape-pas", pasEtape(e[1], etapes[i - 1][1])) : null
      ]);
      ul.appendChild(li);
    });
    bloc.appendChild(ul);
    bloc.appendChild(el("p", "trf-perte", plusGrossePerte(etapes)));
    bloc.appendChild(el("p", "trf-funnel-note", "À côté : " + nombre(t.reserver) + " « Book » sur les pages, " + nombre(t.appels) + " clic(s) sur un numéro et " + nombre(t.whatsapp) + " sur WhatsApp. "
      + "Après un prix affiché : " + pct(t.reservations, t.prix_affiches) + " de demandes"
      + (Number(t.prix_affiches) > Number(t.reservations) ? ", " + nombre(t.prix_affiches - t.reservations) + " prix vu(s) sans demande." : ".")
      + " Unités : visiteurs estimés par jour en haut, VISITES ensuite (formulaire, prix), demandes à la fin — un pourcentage les rapproche, il ne les rend pas identiques."
      + " « Confirmée » et « Réalisée » suivent l'état des courses aujourd'hui : une réservation pour un trajet à venir n'est pas encore réalisée."));
    return bloc;
  }
  /* « QUELLE SOURCE M'APPORTE VRAIMENT DES COURSES ? » (19 octobre 2026,
     Barbaros). La réponse en premier, avant les tableaux : les sources
     rangées par courses réalisées, puis confirmées, puis réservations — pas
     par visiteurs. Une source qui n'a rien réservé ne prend pas de ligne :
     elle est dans le tableau « Sources », plus bas.
     LES HÔTELS NE SONT PAS ICI, ET L'ÉCRAN LE DIT. Les pages d'hôtel, le
     comptoir et les saisies au téléphone ne passent pas par cette mesure :
     leurs courses sont comptées par canal au Centre de contrôle. Taire cette
     limite ferait croire que le site public est la seule source. */
  function apport(sources){
    var bloc = el("section", "trf-bloc");
    bloc.appendChild(el("h2", "trf-h2", "Ce qui vous apporte des courses"));
    var lignes = (Array.isArray(sources) ? sources : []).filter(function(l){ return l && l.totaux && Number(l.totaux.reservations) > 0; });
    lignes.sort(function(a, b){
      var ta = a.totaux, tb = b.totaux;
      return (tb.realisees - ta.realisees) || (tb.confirmees - ta.confirmees) || (tb.reservations - ta.reservations) || (tb.visiteurs - ta.visiteurs);
    });
    if(!lignes.length) bloc.appendChild(el("p", "trf-vide", "Aucune demande attribuée à une source sur la période."));
    else {
      var ol = el("ol", "trf-apport");
      lignes.forEach(function(l){
        var t = l.totaux, li = el("li", "trf-apport-l");
        ajout(li, [
          el("b", "trf-apport-nom", nomSource(l.valeur)),
          el("span", "trf-apport-n", nombre(t.realisees) + " réalisée(s) · " + nombre(t.confirmees) + " confirmée(s) · "
            + nombre(t.reservations) + " demande(s)"),
          el("span", "trf-apport-sous", "sur " + nombre(t.visiteurs) + " visiteur(s) · " + pct(t.reservations, t.visiteurs)
            + " de conversion" + (Number(t.prix_affiches) ? " · " + pct(t.reservations, t.prix_affiches) + " des prix vus" : ""))
        ]);
        ol.appendChild(li);
      });
      bloc.appendChild(ol);
    }
    var hors = el("p", "trf-funnel-note", "Les courses des hôtels (QR et comptoir) et celles saisies au téléphone ne passent pas par "
      + "cette mesure : elles sont comptées par canal au Centre de contrôle, « Résultats par canal ».");
    bloc.appendChild(hors);
    var btn = document.getElementById("btnControle");
    if(btn){
      var aller = el("button", "bouton-fantome trf-vers-controle", "Ouvrir le Centre de contrôle");
      aller.type = "button";
      aller.addEventListener("click", function(){ arreterSonde(); btn.click(); });
      bloc.appendChild(aller);
    }
    return bloc;
  }
  /* D'UNE ÉTAPE À L'AUTRE (19 octobre 2026). Le taux sur les visiteurs dit
     combien vont jusque-là ; celui sur l'étape d'avant dit OÙ l'on perd du
     monde — c'est lui qu'on lit pour savoir quoi corriger. Une étape vide
     n'a pas de taux ; un compte supérieur à l'étape d'avant (deux demandes
     dans une même visite) est dit tel quel, sans « de moins ». */
  function pasEtape(n, avant){
    n = Number(n) || 0; avant = Number(avant) || 0;
    if(!avant) return "";
    return pct(n, avant) + " de l'étape d'avant" + (avant > n ? " · " + nombre(avant - n) + " de moins" : "");
  }
  /* OÙ L'ON PERD LE PLUS, en une phrase. On ne juge que le parcours de
     ceux qui ont COMMENCÉ le formulaire : un visiteur venu lire le numéro
     n'abandonne rien. Confirmée et réalisée dépendent d'Elatransfer et du
     calendrier, pas du client : elles n'entrent pas dans ce jugement. Une
     étape qui compte moins de MIN_JUGE ne juge rien : on ne désigne pas une
     perte au hasard de deux visites, et on le dit. */
  var MIN_JUGE = 5;
  function plusGrossePerte(etapes){
    var pire = null, juge = 0;
    for(var i = 2; i <= 4; i++){
      var avant = Number(etapes[i - 1][1]) || 0, n = Number(etapes[i][1]) || 0;
      if(avant < MIN_JUGE) continue;
      juge++;
      if(n > avant) continue;
      var part = (avant - n) / avant;
      if(!pire || part > pire.part) pire = { de: etapes[i - 1][0], a: etapes[i][0], perdus: avant - n, avant: avant, part: part };
    }
    if(!juge) return "Pas encore assez de données pour dire où l'on perd des clients (moins de " + MIN_JUGE
      + " personnes à chaque étape du formulaire).";
    if(!pire || !pire.perdus) return "Aucune perte entre le formulaire et la réservation sur la période.";
    return "Plus grosse perte après le début du formulaire : entre « " + pire.de + " » et « " + pire.a + " » — "
      + nombre(pire.perdus) + " sur " + nombre(pire.avant) + " s'arrêtent (" + pct(pire.perdus, pire.avant) + ").";
  }

  /* La série : des barres fines, une seule mesure (les visiteurs), le
     chiffre écrit sur la plus haute seulement, et le compte des réservations
     EN TEXTE sous l'axe — pas une seconde couleur. Un survol dit la valeur
     (<title>). SVG maison : aucune bibliothèque. */
  function serie(h){
    var bloc = el("section", "trf-bloc trf-carte");
    var points = Array.isArray(h.serie) ? h.serie : [];
    bloc.appendChild(el("h2", "trf-h2", h.pas === "hour" ? "Visiteurs par heure" : "Visiteurs par jour"));
    if(!points.length){ bloc.appendChild(el("p", "trf-vide", "Aucune visite sur la période.")); return bloc; }
    /* On complète les trous : une heure sans visite est une barre à zéro,
       pas une heure qui disparaît. */
    var parT = {}; points.forEach(function(p){ parT[p.t] = p; });
    var debut = new Date(h.debut), fin = new Date(h.fin), liste = [];
    var cur = new Date(debut);
    var heure = h.pas === "hour";
    for(var i = 0; i < (heure ? 24 : 31) && cur < fin; i++){
      var t = cleTemps(cur, heure);
      var p = parT[t] || { t: t, visiteurs: 0, reservations: 0 };
      liste.push({ t: t, v: Number(p.visiteurs) || 0, r: Number(p.reservations) || 0, d: new Date(cur) });
      if(heure) cur.setHours(cur.getHours() + 1); else cur.setDate(cur.getDate() + 1);
    }
    var L = 320, H = 120, marge = 16, bas = 28;
    var max = Math.max(1, Math.max.apply(null, liste.map(function(x){ return x.v; })));
    var s = svg("svg", { viewBox: "0 0 " + L + " " + H, class: "trf-serie", role: "img" });
    s.appendChild(svg("title", {})).textContent = "Visiteurs " + (heure ? "par heure" : "par jour");
    var n = liste.length, pas = (L - 2) / n, larg = Math.max(2, pas - 2);
    var iMax = -1; liste.forEach(function(x, i){ if(x.v === max && iMax === -1) iMax = i; });
    /* LES ÉTIQUETTES DE L'AXE NE SE CHEVAUCHENT PAS : la dernière barre
       (l'heure en cours) garde la sienne, et une étiquette trop proche de la
       précédente cède sa place — « 12 h » et « 13 h » côte à côte se
       lisaient « 12 h13 h » (vu sur la capture à 1366 px). */
    var ECART_AXE = 34, axe = [];
    liste.forEach(function(x, i){
      if(i === 0 || i === n - 1 || (heure ? x.d.getHours() % 6 === 0 : (n <= 7 || x.d.getDate() % 7 === 1))) axe.push(i);
    });
    if(axe.length > 1 && (axe[axe.length - 1] - axe[axe.length - 2]) * pas < ECART_AXE) axe.splice(axe.length - 2, 1);
    var gardes = {}, dernierAxe = -Infinity;
    axe.forEach(function(i){ if(i === n - 1 || (i - dernierAxe) * pas >= ECART_AXE){ gardes[i] = true; dernierAxe = i; } });
    liste.forEach(function(x, i){
      var hb = Math.round((x.v / max) * (H - marge - bas));
      var y = H - bas - hb, xpos = 1 + i * pas;
      var r = svg("rect", { x: xpos, y: y, width: larg, height: Math.max(hb, x.v ? 2 : 1), rx: 2, class: x.v ? "trf-barre" : "trf-barre-vide" });
      var titre = svg("title", {});
      titre.textContent = etiquette(x.d, heure) + " : " + x.v + " visiteur(s)" + (x.r ? ", " + x.r + " réservation(s)" : "");
      r.appendChild(titre);
      s.appendChild(r);
      if(i === iMax && x.v){
        var txt = svg("text", { x: xpos + larg / 2, y: Math.max(10, y - 4), "text-anchor": "middle", class: "trf-serie-val" });
        txt.textContent = String(x.v); s.appendChild(txt);
      }
      if(x.r){
        var tr = svg("text", { x: xpos + larg / 2, y: H - bas + 11, "text-anchor": "middle", class: "trf-serie-res" });
        tr.textContent = String(x.r); s.appendChild(tr);
      }
      if(gardes[i]){
        var ax = svg("text", { x: xpos + larg / 2, y: H - 2, "text-anchor": i === 0 ? "start" : i === n - 1 ? "end" : "middle", class: "trf-serie-axe" });
        ax.textContent = etiquette(x.d, heure, true); s.appendChild(ax);
      }
    });
    bloc.appendChild(s);
    bloc.appendChild(el("p", "trf-serie-legende", "Barres : visiteurs. Sous l'axe : les réservations envoyées, en chiffres."));
    return bloc;
  }
  function cleTemps(d, heure){
    var pad = function(n){ return (n < 10 ? "0" : "") + n; };
    /* La clé du serveur est à l'heure de Paris ; l'admin aussi, c'est le
       téléphone de Barbaros. */
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + (heure ? pad(d.getHours()) : "00") + ":00";
  }
  function etiquette(d, heure, court){
    try{
      if(heure) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: court ? undefined : "2-digit" }).replace(":00", " h").replace(/^(\d{2})$/, "$1 h");
      return d.toLocaleDateString("fr-FR", court ? { day: "numeric", month: "numeric" } : { weekday: "short", day: "numeric", month: "short" });
    }catch(e){ return ""; }
  }

  /* Un tableau « valeur → chiffres », en CARTES sur téléphone, en vraies
     colonnes sur ordinateur (la feuille de style s'en charge). Pour les
     pages, un second tri : « qui convertit le mieux » n'est pas « qui est le
     plus visité ». */
  var triPages = "visiteurs";
  function tableau(titre, lignes, nom, triable){
    var bloc = el("section", "trf-bloc");
    var tete = el("div", "trf-bloc-tete");
    tete.appendChild(el("h2", "trf-h2", titre));
    lignes = Array.isArray(lignes) ? lignes.slice() : [];
    if(triable){
      var sel = el("div", "trf-tri");
      [["visiteurs", "Les plus visitées"], ["conversion", "Qui convertissent le mieux"]].forEach(function(o){
        var b = el("button", "trf-tri-b" + (triPages === o[0] ? " actif" : ""), o[1]);
        b.type = "button";
        b.addEventListener("click", function(){ triPages = o[0]; dessiner(); });
        sel.appendChild(b);
      });
      tete.appendChild(sel);
      if(triPages === "conversion"){
        lignes.sort(function(a, b){
          var ta = a.totaux || {}, tb = b.totaux || {};
          var ca = ta.visiteurs ? (ta.reservations + ta.appels + ta.whatsapp) / ta.visiteurs : 0;
          var cb = tb.visiteurs ? (tb.reservations + tb.appels + tb.whatsapp) / tb.visiteurs : 0;
          return cb - ca || (tb.visiteurs - ta.visiteurs);
        });
      }
    }
    bloc.appendChild(tete);
    if(!lignes.length){ bloc.appendChild(el("p", "trf-vide", "Rien sur la période.")); return bloc; }
    var table = el("table", "trf-table");
    var thead = el("thead"), trh = el("tr");
    /* DU TRAFIC JUSQU'À LA COURSE FAITE (19 octobre 2026). Le serveur rend,
       pour chaque ligne, les prix affichés, les confirmées et les réalisées
       (trafic_agreger) ; l'écran ne les montrait pas. « Quelle source
       m'apporte des courses » se lit maintenant sur chaque tableau : prix vus
       → réservations → confirmées → réalisées, et ce qui part au téléphone
       ou sur WhatsApp à côté. Les pages vues et les prix DEMANDÉS restent
       dans les tuiles et l'entonnoir : le prix VU est l'étape où l'on décide. */
    [({ "Pages": "Page", "Pages d'entrée": "Page", "Sources": "Source", "Langues": "Langue", "Pays": "Pays",
       "Appareils": "Appareil", "Liens des partenaires": "Lien", "Campagnes (UTM)": "Campagne" })[titre] || titre,
     "Visiteurs", "Prix vus", "Demandes", "Confirm.", "Réalisées", "Conv.", "Clics appel", "Clics WA"].forEach(function(c){
      trh.appendChild(el("th", null, c));
    });
    thead.appendChild(trh); table.appendChild(thead);
    var tbody = el("tbody");
    var cachees = etat.toutes ? 0 : Math.max(0, lignes.length - NB_LIGNES);
    (cachees ? lignes.slice(0, NB_LIGNES) : lignes).forEach(function(l){
      var t = l.totaux || {}, tr = el("tr");
      var cellules = [
        [nom(l.valeur), "trf-c-nom", "Page"], [t.visiteurs, "", "Visiteurs"], [t.prix_affiches, "", "Prix vus"],
        [t.reservations, "trf-c-res", "Demandes"], [t.confirmees, "", "Confirm."], [t.realisees, "trf-c-res", "Réalisées"],
        [pct(t.reservations, t.visiteurs), "trf-c-conv", "Conv."], [t.appels, "", "Clics appel"], [t.whatsapp, "", "Clics WA"]
      ];
      cellules.forEach(function(c, i){
        var td = el("td", c[1], i === 0 || i === 6 ? c[0] : nombre(c[0]));
        td.setAttribute("data-col", c[2]);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    bloc.appendChild(table);
    if(cachees){
      var plus = el("button", "trf-lien", "Voir les " + cachees + " autres");
      plus.type = "button";
      plus.addEventListener("click", function(){ etat.toutes = true; dessiner(); });
      bloc.appendChild(plus);
    }
    return bloc;
  }

  /* ═══ OUVRIR / FERMER ═══ */
  function ouvrir(zone){
    if(!zone) return;
    etat.zone = zone;
    dessiner();
    lireDirect();
    if(etat.periode !== "direct") lireHisto(etat.periode);
    demarrerSonde();
  }
  function fermer(){ arreterSonde(); }

  racine.ELA_TRAFIC = { ouvrir: ouvrir, fermer: fermer, PERIODES: PERIODES, SOURCES: SOURCES, PAGES: PAGES,
    PAS_SONDE_MS: PAS_SONDE_MS, _etat: etat };
})(typeof window !== "undefined" ? window : globalThis);
