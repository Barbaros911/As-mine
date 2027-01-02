/* =====================================================================
   CONFIG.JS — LES RÉGLAGES DU TUNNEL ET LA GRILLE DE REPLI, EN DONNÉES
   ---------------------------------------------------------------------
   Deuxième extraction du plan d'architecture (31 octobre 2026), après
   textes.js : ces constantes vivaient éparpillées dans le moteur
   d'index.html. Elles sont ici telles quelles, dans l'ordre où le moteur
   les déclarait ; le moteur les lit (« var GAMMES = window.ELA_CONFIG.GAMMES »)
   au même endroit qu'avant, et refuse de démarrer sans ce fichier.
   CE QUI EST ICI N'EST QUE LE REPLI DU PRIX : le serveur est la vérité
   (« chargerTarifsServeur » remplace la grille, les forfaits et l'accueil
   au chargement ; Barbaros les règle dans Réglages → Tarifs). test-doc.mjs
   compare ces valeurs aux tableaux de CLAUDE.md, verifier-tarif-hotel.mjs
   à la source tarifaire du serveur, test-grille-publique.mjs les fait
   calculer par le site.
   CE QUI N'EST PAS ICI, ET POURQUOI : la fiche des hôtels (HOTELS) vit
   dans hotels.js (2/11/2026) ; les clés du serveur (SUPABASE_URL,
   SUPABASE_CLE, CLE_VAPID) restent dans le moteur, parce que la démo des
   professionnels les réécrit par chaîne de caractères. Elles sortiront
   dans leur propre PR, avec ce script.
   CE FICHIER NE CONTIENT QUE DES DONNÉES : ni fonction, ni DOM, ni réseau,
   ni stockage (test-config.mjs). Chargé après textes.js et avant le
   moteur ; gardé par le service worker (SHELL de sw.js) ; les pages
   dérivées (admin, réception, démo) le trouvent par leur <base href="/">.
   ===================================================================== */
(function(racine){
  "use strict";
  var AEROPORTS = {
    cdg: { nom:"Aéroport Roissy-Charles de Gaulle", nomEn:"Paris-Charles de Gaulle Airport",
      mots:["cdg","roissy","charles","gaulle"],
      terminaux:{ "Terminal 1":[49.0067,2.5479], "Terminal 2A":[49.0053,2.5695],
        "Terminal 2B":[49.0037,2.5695], "Terminal 2C":[49.0025,2.5715],
        "Terminal 2D":[49.0013,2.5715], "Terminal 2E":[48.9998,2.5740],
        "Terminal 2F":[48.9985,2.5740], "Terminal 2G":[48.9970,2.5760],
        "Terminal 3":[49.0102,2.5450] } },
    orly: { nom:"Aéroport de Paris-Orly", nomEn:"Paris-Orly Airport", mots:["orly"],
      terminaux:{ "Orly 1":[48.7233,2.3794], "Orly 2":[48.7228,2.3805],
        "Orly 3":[48.7218,2.3815], "Orly 4":[48.7289,2.3592] } },
    beauvais: { nom:"Aéroport de Beauvais-Tillé", nomEn:"Paris-Beauvais Airport", mots:["beauvais","tille"],
      terminaux:{ "Terminal unique":[49.4544,2.1128] } }
  };
  var TERMINAL_EN = { "Terminal unique":"Single terminal" };
  var RAYON_AEROPORT_KM = 2;
  var PRECISION_GEO_M = 100;
  var GAMMES = [
    { cle:"berline", nom:"Berline", parKm:2.90, mini:35, places:4 },
    { cle:"van",     nom:"Van",     parKm:4.70, mini:50, places:7 }
  ];
  var GRILLE_PUBLIQUE = {
    berline: { tranches:[{km:12,prix:35},{km:22,prix:50},{km:27,prix:60},{km:32,prix:70},{km:42,prix:90}], auDela:2.50 },
    van:     { tranches:[{km:12,prix:50},{km:22,prix:80},{km:27,prix:95},{km:32,prix:110},{km:42,prix:130}], auDela:3.80 }
  };
  /* LE REPLI SUIT LE SERVEUR (15 décembre 2026). Le serveur portait
     Orly 70 € et CDG 80 € en berline (Réglages → Tarifs) quand ce fichier
     et les pages disaient encore 55 € et 70 € : la page CDG annonçait 80 €,
     le formulaire calculait 90 €. Le monitoring compare désormais les deux
     (verifier-production.mjs, repli-grille.mjs). */
  var FORFAITS_PUBLICS = [
    { cle:"orly",   nom:"Orly",             aeroport:"orly", prix:{ berline:70, van:90 } },
    { cle:"cdg",    nom:"Roissy-CDG",       aeroport:"cdg",  prix:{ berline:80, van:110 } },
    { cle:"disney", nom:"Disneyland Paris", lat:48.8722, lon:2.7758, rayonKm:3,
      prix:{ berline:90, van:130 } }
  ];
  /* ═══ BERLINE ÉCO ET VAN ÉCO (2 janvier 2027) ═══
     Deux catégories de plus, demandées par Barbaros : « tu fais exactement
     les mêmes prix que chez Odyssée Transfer », relevés ce jour-là sur leur
     page de tarifs. Les prix de « Berline » et « Van » ne bougent pas.
     CE SONT DES PRIX PAR TRAJET, rien d'autre : il n'existe pas de grille
     Éco au kilomètre, donc un trajet absent d'ici n'a pas d'Éco. Et une Éco
     qui ne serait pas MOINS chère que la catégorie normale n'est pas
     proposée (« prixEco », prix.js). Péages compris : le prix est fixe.
     LA CLÉ RESTE « berline » OU « van » (l'historique, la commission et les
     chiffres en dépendent) ; c'est « eco » et le nom qui distinguent.
     « vers » est un sens ; « deuxSens » vaut pour les deux. */
  var GAMMES_ECO = [
    { cle:"berline", eco:true, nom:"Berline Éco", places:4 },
    { cle:"van",     eco:true, nom:"Van Éco",     places:7 }
  ];
  /* « paris » est la commune ; un aéroport se reconnaît à ses terminaux,
     Disneyland à un point, une ville à son nom ET à son département. */
  var LIEUX_ECO = {
    paris:{ paris:true }, cdg:{ aeroport:"cdg" }, orly:{ aeroport:"orly" }, beauvais:{ aeroport:"beauvais" },
    disney:{ lat:48.8722, lon:2.7758, rayonKm:3 },
    versailles:{ ville:"versailles", dep:"78" }, cergy:{ ville:"cergy", dep:"95" }, clamart:{ ville:"clamart", dep:"92" },
    courbevoie:{ ville:"courbevoie", dep:"92" }, asnieres:{ ville:"asnieres-sur-seine", dep:"92" },
    puteaux:{ ville:"puteaux", dep:"92" }, montrouge:{ ville:"montrouge", dep:"92" },
    neuillymarne:{ ville:"neuilly-sur-marne", dep:"93" }, saintdenis:{ ville:"saint-denis", dep:"93" },
    noisy:{ ville:"noisy-le-grand", dep:"93" }, villeparisis:{ ville:"villeparisis", dep:"77" }, plailly:{ ville:"plailly", dep:"60" }
  };
  var TRAJETS_ECO = [
    { de:"paris", vers:"paris", berline:40, van:55 },
    { de:"paris", vers:"orly", deuxSens:true, berline:55, van:80 },
    { de:"cdg", vers:"paris", deuxSens:true, berline:69, van:90 },
    { de:"paris", vers:"disney", deuxSens:true, berline:75, van:110 },
    { de:"paris", vers:"beauvais", deuxSens:true, berline:139, van:190 },
    { de:"cdg", vers:"orly", deuxSens:true, berline:75, van:110 },
    { de:"cdg", vers:"disney", deuxSens:true, berline:69, van:95 },
    { de:"orly", vers:"disney", deuxSens:true, berline:79, van:119 },
    { de:"cdg", vers:"beauvais", deuxSens:true, berline:139, van:190 },
    { de:"beauvais", vers:"disney", deuxSens:true, berline:169, van:209 },
    { de:"orly", vers:"beauvais", deuxSens:true, berline:179 },
    { de:"paris", vers:"versailles", deuxSens:true, berline:60, van:85 },
    { de:"paris", vers:"cergy", deuxSens:true, berline:70, van:90 },
    { de:"paris", vers:"plailly", deuxSens:true, berline:75, van:110 },
    { de:"cdg", vers:"cergy", berline:80, van:120 },
    { de:"cergy", vers:"cdg", berline:80 },
    { de:"cdg", vers:"plailly", deuxSens:true, berline:55, van:70 },
    { de:"saintdenis", vers:"cdg", berline:50 },
    { de:"noisy", vers:"cdg", berline:65 },
    { de:"orly", vers:"clamart", berline:50, van:65 },
    { de:"orly", vers:"montrouge", deuxSens:true, berline:50 },
    { de:"orly", vers:"puteaux", berline:60 },
    { de:"orly", vers:"courbevoie", deuxSens:true, berline:60, van:80 },
    { de:"orly", vers:"asnieres", deuxSens:true, berline:60, van:85 },
    { de:"orly", vers:"neuillymarne", deuxSens:true, berline:60, van:80 },
    { de:"orly", vers:"villeparisis", deuxSens:true, berline:85, van:135 }
  ];
  /* ═══ BERLINE ET VAN À PRIX FIXE HORS PARIS (2 janvier 2027) ═══
     Au kilomètre, Beauvais sortait bien plus cher que chez Odyssée et Blue
     Van. Mêmes règles que les Éco : un prix par trajet, péages compris.
     Comme tout ce fichier, c'est le REPLI : Réglages → Prix les change
     (« trajets » de grille_publique), et peut donner un prix fixe à tout
     trajet de TRAJETS_ECO. Une gamme absente suit la distance. */
  var TRAJETS_FIXES = [
    { de:"paris", vers:"beauvais", deuxSens:true, berline:170, van:230 },
    { de:"cdg", vers:"beauvais", deuxSens:true, berline:170, van:230 },
    { de:"beauvais", vers:"disney", deuxSens:true, berline:200, van:260 }
  ];
  /* L'ACCUEIL EST COMPRIS, SANS SUPPLÉMENT (16 décembre 2026, Barbaros :
     « supprime les 10 € de la pancarte, c'est inclus dans le prix »),
     aéroports et grandes gares, berline et van. La pancarte reste. */
  var ACCUEIL_EUR = 0;
  var LE_BOURGET = { lat:48.9694, lon:2.4414 };
  var RAYON_AEROPORT_ACCUEIL_KM = 3, RAYON_GARE_KM = 0.4;
  var GRANDES_GARES = [
    { nom:"Paris Gare du Nord",             lat:48.880185, lon:2.355151 },
    { nom:"Paris Gare de l'Est",            lat:48.876742, lon:2.358424 },
    { nom:"Paris Gare de Lyon",             lat:48.844888, lon:2.373520 },
    { nom:"Paris Austerlitz",               lat:48.842285, lon:2.364891 },
    { nom:"Paris Montparnasse",             lat:48.841172, lon:2.320514 },
    { nom:"Paris Saint-Lazare",             lat:48.876242, lon:2.325331 },
    { nom:"Paris Bercy",                    lat:48.839170, lon:2.382780 },
    { nom:"Marne-la-Vallée–Chessy",         lat:48.869856, lon:2.782720 },
    { nom:"Massy TGV",                      lat:48.725758, lon:2.261254 }
  ];
  var OPTION_PANCARTE_EUR = 10;
  var MARGE_DUREE_MIN = 5, MARGE_DUREE_MAX = 10;
  var PAS_MINUTES = 5;
  var JOURS_ALERTE = 30;
  racine.ELA_CONFIG = {
    AEROPORTS: AEROPORTS,
    TERMINAL_EN: TERMINAL_EN,
    RAYON_AEROPORT_KM: RAYON_AEROPORT_KM,
    PRECISION_GEO_M: PRECISION_GEO_M,
    GAMMES: GAMMES,
    GRILLE_PUBLIQUE: GRILLE_PUBLIQUE,
    FORFAITS_PUBLICS: FORFAITS_PUBLICS,
    GAMMES_ECO: GAMMES_ECO,
    LIEUX_ECO: LIEUX_ECO,
    TRAJETS_ECO: TRAJETS_ECO,
    TRAJETS_FIXES: TRAJETS_FIXES,
    ACCUEIL_EUR: ACCUEIL_EUR,
    LE_BOURGET: LE_BOURGET,
    RAYON_AEROPORT_ACCUEIL_KM: RAYON_AEROPORT_ACCUEIL_KM,
    RAYON_GARE_KM: RAYON_GARE_KM,
    GRANDES_GARES: GRANDES_GARES,
    OPTION_PANCARTE_EUR: OPTION_PANCARTE_EUR,
    MARGE_DUREE_MIN: MARGE_DUREE_MIN,
    MARGE_DUREE_MAX: MARGE_DUREE_MAX,
    PAS_MINUTES: PAS_MINUTES,
    JOURS_ALERTE: JOURS_ALERTE
  };
})(typeof window !== "undefined" ? window : globalThis);
