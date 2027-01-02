/* =====================================================================
   PRIX-FORFAITS.JS — LE FORFAIT PARIS ↔ AÉROPORT, SUR LES PAGES CDG ET ORLY
   ---------------------------------------------------------------------
   1er novembre 2026, décision de Barbaros (« Oui ») après l'audit produit :
   le visiteur d'une page d'aéroport voit le prix SANS remplir le formulaire.
   Jusque-là ces pages ne portaient « ni prix chiffré : le tarif vit sur le
   serveur, pas dans une page statique ». Ce script tient les deux :

   1. LA PAGE ÉCRIT LE REPLI. Les quatre montants du bloc [data-forfaits]
      sont ceux de config.js (FORFAITS_PUBLICS + ACCUEIL_EUR) : ce que le
      formulaire calcule quand le serveur ne répond pas, et ce que lisent
      Google et un navigateur sans JavaScript. test-prix-pages.mjs refuse
      un montant écrit qui différerait de config.js.
   2. LE SERVEUR REMPLACE. Au chargement, la même vue que le formulaire
      (« grille_publique »), passée à LA MÊME PORTE que le formulaire :
      « grilleValide » de prix.js, appelée avec les gammes et les forfaits
      de config.js — une seule valeur qui cloche et rien n'est pris, jamais
      une grille à moitié lue. Les montants deviennent alors ceux du
      serveur. Le visiteur lit donc ici ce que le formulaire lui calculera :
      test-prix-pages.mjs le vérifie de bout en bout, la page et le
      formulaire nourris par la même grille.

   UNE SEULE PORTE, PAS UNE COPIE (2 novembre 2026). La première version
   recopiait « grilleValide » règle pour règle : deux portes qui se
   ressemblent finissent par diverger le jour où l'une change, et ce qui
   divergerait serait un prix affiché (opposable). La page charge donc
   config.js, itineraire-partage.js et prix.js, comme le moteur, et appelle
   ELA_PRIX.grilleValide. Ce script ne contient aucune règle de prix.

   LE CALCUL est celui de « prixSitePublic » : le forfait, puis l'accueil
   AU DÉPART de l'aéroport seulement (cellule [data-accueil]). Pas
   d'arrondi : un forfait n'en a pas (CGV art. 4).

   On n'écrit que si le texte diffère : réécrire un texte identique est une
   mutation (CLAUDE.md, finition commune). Aucun journal, aucune erreur
   montrée : sans serveur, la page garde ses montants, comme le formulaire.
   ===================================================================== */
(function(){
  /* Un bloc par page (CDG, Orly, Disneyland), une ligne par trajet sur la
     page Gare : chaque [data-forfaits] porte sa propre clé.
     [data-trajet="paris beauvais"] : le prix fixe du trajet s'il y en a un,
     sinon celui de [data-km]. [data-eco="départ arrivée gamme"] : le prix
     Éco, et [data-eco-min] le moins cher de tous (2 janvier 2027).
     HORS FORFAIT (2 janvier 2027), une ligne porte [data-km] : la distance
     mesurée par le calcul du moteur, ou deux (« 42.6 43.6 ») quand elle
     dépend du terminal. Le montant vient du même prixTranches que le
     formulaire, jamais d'une règle recopiée ici. */
  var blocs = document.querySelectorAll("[data-forfaits],[data-km]");
  var ecos = document.querySelectorAll("[data-eco],[data-eco-min]");
  if((!blocs.length && !ecos.length) || !window.fetch || !window.ELA_PRIX || !window.ELA_CONFIG) return;
  var C = window.ELA_CONFIG;

  /* Les mêmes que dans le moteur (index.html) ; test-prix-pages.mjs les
     compare, pour qu'une clé changée là-bas ne laisse pas celle-ci seule. */
  var SUPABASE_URL = "https://yyhzutnuhuytokarynaw.supabase.co";
  var SUPABASE_CLE = "sb_publishable_hNYqURatjlXc8tYC30XKpA_2VG91UAj";

  /* « 80 € », « 82,50 € » : l'ESPACE INSÉCABLE de la page (&nbsp;), écrite
     en clair pour qu'une relecture ne la remplace pas par une espace
     ordinaire — le texte différerait et serait réécrit à chaque fois. */
  var EN = document.documentElement.lang === "en";
  function euros(n){
    var c = Math.round(n * 100);
    /* « €80 » sur les pages anglaises (2 janvier 2027). */
    if(EN) return "€" + (c % 100 ? (c / 100).toFixed(2) : String(c / 100));
    return (c % 100 ? (c / 100).toFixed(2).replace(".", ",") : String(c / 100)) + " €";
  }

  /* « 130 à 140 € » : deux montants seulement quand ils diffèrent. */
  function fourchette(a, b){
    if(a === b) return euros(a);
    return EN ? euros(a) + "–" + euros(b) : euros(a).replace(/\s€$/, "") + " à " + euros(b);
  }

  var ctrl = window.AbortController ? new AbortController() : null;
  var minuterie = setTimeout(function(){ if(ctrl) ctrl.abort(); }, 4000);
  fetch(SUPABASE_URL + "/rest/v1/grille_publique?select=valeur",
        { signal: ctrl ? ctrl.signal : undefined, headers:{ apikey:SUPABASE_CLE } })
    .then(function(r){ clearTimeout(minuterie); return r.ok ? r.json() : null; })
    .then(function(lignes){
      var valeur = Array.isArray(lignes) && lignes[0] ? lignes[0].valeur : null;
      var s = window.ELA_PRIX.grilleValide(valeur, C.GAMMES, C.FORFAITS_PUBLICS);
      if(!s) return;
      for(var b = 0; b < blocs.length; b++){
        var cle = blocs[b].getAttribute("data-forfaits");
        var kms = (blocs[b].getAttribute("data-km") || "").split(" ").map(Number);
        if(cle && !s.forfaits[cle]) continue;
        var tr = (blocs[b].getAttribute("data-trajet") || "").split(" ");
        var fixe = window.ELA_PRIX.trajetDe(s.fixes, tr[0], tr[1]) || {};
        var cases = blocs[b].querySelectorAll("[data-gamme]");
        for(var i = 0; i < cases.length; i++){
          var td = cases[i], g = td.getAttribute("data-gamme");
          var acc = td.hasAttribute("data-accueil") ? s.accueil : 0, texte;
          if(cle){
            if(typeof s.forfaits[cle][g] !== "number") continue;
            texte = euros(s.forfaits[cle][g] + acc);
          }else if(typeof fixe[g] === "number"){
            texte = euros(fixe[g] + acc);
          }else{
            if(!s.grille[g] || !(kms[0] > 0)) continue;
            texte = fourchette(window.ELA_ROUTE.prixTranches(s.grille[g], kms[0]) + acc,
                               window.ELA_ROUTE.prixTranches(s.grille[g], kms[kms.length - 1]) + acc);
          }
          if(td.textContent !== texte) td.textContent = texte;
        }
      }
      for(var e = 0; e < ecos.length; e++){
        var mini = ecos[e].getAttribute("data-eco-min"), q = (ecos[e].getAttribute("data-eco") || "").split(" "), p;
        if(mini) p = Math.min.apply(null, s.eco.map(function(x){ return x[mini] || Infinity; }));
        else p = (window.ELA_PRIX.trajetDe(s.eco, q[0], q[1]) || {})[q[2]];
        var dit = typeof p === "number" && isFinite(p) ? euros(p) : "—";
        if(ecos[e].textContent !== dit) ecos[e].textContent = dit;
      }
    })
    .catch(function(){ clearTimeout(minuterie); });
})();
