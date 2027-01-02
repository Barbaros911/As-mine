/* =====================================================================
   MENU-MOBILE.JS — le menu ☰ du téléphone (24 décembre 2026)
   ---------------------------------------------------------------------
   Sur téléphone, le menu du haut disparaît et la barre du bas ne porte que
   la réservation : Professionnels, les pages de transfert et les questions
   n'étaient atteignables qu'en descendant tout en bas. Un ☰ avait été
   retiré en septembre parce qu'il répétait la barre du bas ; celui-ci mène
   à ce qu'elle ne porte pas.
   UN SEUL FICHIER pour l'accueil et les pages de service. Le bouton est posé
   par le script : sans script, aucun bouton mort. Numéro, e-mail et liens
   de réservation sont LUS dans la page, jamais recopiés ici. « dialog »
   garde le clavier dans le menu et le ferme avec Échap.
   ===================================================================== */
(function(){
  "use strict";
  var accueil = document.querySelector(".page > .entete");
  var hote = accueil ? accueil.querySelector(".entete-actions") : document.querySelector(".topbar, .tete");
  if(!hote || typeof HTMLDialogElement === "undefined") return;
  /* Le site public seul : ni l'admin, ni la réception, ni un hôtel, ni la démo. */
  if(accueil && document.documentElement.getAttribute("data-ela-space") !== "public") return;

  var MOTS = {
    fr:{ menu:"Menu", fermer:"Fermer le menu", reserver:"Réserver un trajet", transferts:"Nos transferts",
         pros:"Professionnels", questions:"Questions fréquentes",
         appeler:"Appeler", mail:"E-mail", langue:"Langue", legal:"Informations légales" },
    es:{ menu:"Menú", fermer:"Cerrar el menú", reserver:"Reservar un trayecto", transferts:"Nuestros traslados",
         pros:"Para empresas (inglés)", questions:"Preguntas frecuentes",
         appeler:"Llamar", mail:"Correo", langue:"Idioma", legal:"Información legal" },
    en:{ menu:"Menu", fermer:"Close menu", reserver:"Book a ride", transferts:"Our transfers",
         pros:"For business", questions:"FAQ",
         appeler:"Call", mail:"Email", langue:"Language", legal:"Legal information" }
  };
  /* L'anglais et l'espagnol ne listent que les pages qui existent dans leur langue. */
  var PAGES = {
    fr:[["/transfert-cdg-paris","Roissy-CDG"],["/transfert-orly-paris","Orly"],["/transfert-beauvais-paris","Beauvais"],
        ["/transfert-disneyland-paris","Disneyland"],["/transfert-cdg-orly","CDG ↔ Orly"],
        ["/transfert-gare-paris","Gares"],["/transfert-hotel-paris","Hôtels"],
        ["/transfert-salons-paris","Salons"],["/chauffeur-a-l-heure-paris","À l'heure"],["/transport-groupes-evenements-paris","Groupes"],["/chauffeur-prive-paris","Chauffeur privé"],["/vtc-autour-de-moi","VTC autour de moi"],
        ["/trajets/","Tous les trajets"],["/vehicules/","Véhicules"],["/tarifs-transferts-paris","Tous les prix"],["/guide-aeroport-paris-disneyland","Guide"]],
    es:[["/es/traslado-aeropuerto-cdg-paris/","París-CDG"],["/es/traslado-aeropuerto-orly-paris/","Orly"],
        ["/es/traslado-aeropuerto-beauvais-paris/","Beauvais"],["/es/traslado-disneyland-paris/","Disneyland"]],
    en:[["/en/cdg-airport-transfer-paris/","Paris-CDG"],["/en/orly-airport-transfer-paris/","Orly"],["/en/beauvais-airport-transfer-paris/","Beauvais"],
        ["/en/disneyland-paris-airport-transfer/","Disneyland"],["/en/cdg-orly-transfer/","CDG ↔ Orly"],
        ["/en/paris-train-station-transfer/","Stations"],["/en/paris-private-driver/","Private driver"],
        ["/en/routes/","All routes"],["/en/vehicles/","Vehicles"],["/en/paris-transfer-rates/","All prices"],["/en/paris-airport-guide/","Airport guide"]]
  };
  /* Les pages en huit langues (langues/, 29/12/2026) portent leurs mots et
     leurs liens dans la page ; leur formulaire est en anglais. */
  var ICI = document.getElementById("mm-langue");
  if(ICI){ ICI = JSON.parse(ICI.textContent); MOTS[ICI.code] = ICI.mots; PAGES[ICI.code] = ICI.pages; }
  function lg(){ var l = document.documentElement.lang; return ICI ? ICI.code : l === "en" || l === "es" ? l : "fr"; }
  function trouver(s){ return document.querySelector(s); }
  function el(balise, classe, texte){
    var e = document.createElement(balise);
    if(classe) e.className = classe;
    if(texte) e.textContent = texte;
    return e;
  }

  var bouton = el("button", "mm-bouton");
  bouton.type = "button";
  bouton.setAttribute("aria-haspopup", "dialog");
  bouton.setAttribute("aria-expanded", "false");
  bouton.appendChild(el("span", "mm-traits"));
  /* LA LANGUE RESTE DANS L'EN-TÊTE, À GAUCHE DU ☰ (24/12/2026), jamais dans
     le menu. L'accueil a déjà son FR / EN ; une page de service mène à son
     équivalente dans l'autre langue, sinon à l'accueil de cette langue ;
     Professionnels se traduit sur place, par le bouton qu'elle a déjà. */
  var bascule = document.querySelector(".tete .langue");
  if(!accueil){
    var langues = el("div", "mm-langues");
    langues.setAttribute("role", "group");
    var ecrireLangues = function(){
      langues.textContent = "";
      langues.setAttribute("aria-label", MOTS[lg()].langue);
      /* Une page étrangère : sa langue et EN, deux choix comme ailleurs (à
         320 px, un troisième toucherait le logo) ; le français est dans le pied. */
      (ICI ? [[ICI.code, ICI.nom, ICI.accueil],["en","English","/en/"]] : lg() === "es" ? [["es","Español","/es/"],["en","English","/en/"]] : [["fr","Français","/"],["en","English","/en/"]]).forEach(function(x){
        var ici = x[0] === lg(), e = el(ici ? "span" : "a", "", x[0].toUpperCase());
        if(ici) e.setAttribute("aria-current", "true");
        else {
          var autre = trouver('link[rel="alternate"][hreflang="' + x[0] + '"]');
          e.href = bascule ? location.pathname + "?lang=" + x[0] : autre ? new URL(autre.href).pathname : x[2];
          e.lang = e.hreflang = x[0]; e.setAttribute("aria-label", x[1]);
          if(bascule) e.addEventListener("click", function(v){ v.preventDefault(); bascule.click(); });
        }
        langues.appendChild(e);
      });
    };
    ecrireLangues();
    if(bascule) bascule.addEventListener("click", function(){ ecrireLangues(); nommer(); });
    hote.appendChild(langues);
  }
  hote.appendChild(bouton);

  var menu = el("dialog", "mm");
  document.body.appendChild(menu);

  function lien(classe, texte, href, action){
    var a = el("a", classe, texte);
    a.href = href;
    var ici = location.pathname.replace(/\.html$/, "");
    if(!accueil && ici === href.split("?")[0]) a.setAttribute("aria-current", "page");
    /* Les itinéraires (« CDG → Disneyland ») ne s'ajoutent pas au menu, qui
       s'allongerait de cinq lignes : il montre leur page mère. */
    else if(/^\/transfert-.+-disneyland$|^\/en\/.+-to-disneyland-paris-transfer\/$/.test(ici) && /^(\/transfert-disneyland-paris|\/en\/disneyland-paris-airport-transfer\/)$/.test(href)) a.setAttribute("aria-current", "true");
    a.addEventListener("click", function(e){
      if(action) e.preventDefault();
      menu.close();
      if(action) action();
    });
    return a;
  }
  /* Une entrée de l'accueil passe par le bouton que la page a DÉJÀ : le même
     écran, le même message, une seule règle. */
  function comme(sel){
    var cible = trouver(sel);
    return cible ? function(){ cible.click(); } : null;
  }

  function dessiner(){
    var l = lg(), M = MOTS[l];
    menu.textContent = "";
    menu.setAttribute("aria-label", M.menu);

    var tete = el("div", "mm-tete");
    var logo = el("img");
    logo.src = "/brand-logo-negatif.webp"; logo.alt = "Elatransfer"; logo.width = 82; logo.height = 36;
    var fermer = el("button", "mm-fermer");
    fermer.type = "button";
    fermer.setAttribute("aria-label", M.fermer);
    fermer.addEventListener("click", function(){ menu.close(); });
    tete.appendChild(logo); tete.appendChild(fermer);
    menu.appendChild(tete);

    var corps = el("nav", "mm-corps");
    corps.setAttribute("aria-label", M.menu);

    var cta = trouver(".topbar .nav-cta, .tete .tete-cta");
    corps.appendChild(accueil
      ? lien("mm-reserver", M.reserver, "/", comme('.barre [data-ecran="ecran-accueil"]'))
      : lien("mm-reserver", M.reserver, cta ? cta.getAttribute("href") : "/"));
    if(cta) corps.lastChild.setAttribute("data-mesure", "reserver");
    /* Professionnels : son bouton est la démo, la réservation passe en ligne. */
    var demo = trouver(".tete .tete-demo");
    if(demo) corps.replaceChild(lien("mm-reserver", demo.querySelector(".long").textContent, demo.getAttribute("href"), function(){ demo.click(); }), corps.lastChild);

    corps.appendChild(el("p", "mm-titre", M.transferts));
    var grille = el("div", "mm-pages");
    PAGES[l].forEach(function(p){ grille.appendChild(lien("mm-page", p[1], p[0])); });
    corps.appendChild(grille);

    if(demo) corps.appendChild(lien("mm-lien", M.reserver, l !== "fr" ? "/?lang=en" : "/"));
    if(M.pros) corps.appendChild(lien("mm-lien", M.pros, l !== "fr" ? "/professionnels/?lang=en" : "/professionnels/"));
    corps.appendChild(accueil
      ? lien("mm-lien", M.questions, "#questions", comme('.entete-nav [data-defiler="questions"]'))
      : lien("mm-lien", M.questions, trouver("#t-faq") ? "#t-faq" : trouver("#questions") ? "#questions" : l === "en" ? "/en/#faq" : "/#questions"));

    var contact = el("div", "mm-contact");
    var tel = trouver('a[href^="tel:"]'), mail = trouver('a[href^="mailto:"]'), wa = trouver('.barre a[href*="wa.me"], .moyen[href*="wa.me"]');
    if(tel) contact.appendChild(lien("mm-moyen", M.appeler, tel.getAttribute("href")));
    if(accueil) contact.appendChild(lien("mm-moyen", "WhatsApp", "#", comme(".entete-nav [data-ouvre-wa]")));
    else if(wa){
      contact.appendChild(lien("mm-moyen", "WhatsApp", wa.href));
      contact.lastChild.target = "_blank"; contact.lastChild.rel = "noopener";
    }
    if(mail) contact.appendChild(lien("mm-moyen", M.mail, mail.getAttribute("href")));
    corps.appendChild(contact);

    var bas = el("div", "mm-bas");
    bas.appendChild(accueil
      ? lien("mm-legal", M.legal, "/?doc=mentions", comme('.pied-lien[data-ecran="ecran-contact"]'))
      : lien("mm-legal", M.legal, l !== "fr" ? "/?lang=en&doc=mentions" : "/?doc=mentions"));
    corps.appendChild(bas);
    menu.appendChild(corps);
  }

  function nommer(){ bouton.setAttribute("aria-label", MOTS[lg()].menu); }
  nommer();
  bouton.addEventListener("click", function(){
    nommer(); dessiner();
    menu.showModal();
    bouton.setAttribute("aria-expanded", "true");
    document.documentElement.classList.add("mm-ouvert");
  });
  menu.addEventListener("close", function(){
    bouton.setAttribute("aria-expanded", "false");
    document.documentElement.classList.remove("mm-ouvert");
  });
  /* Le téléphone tourné ou la fenêtre élargie : le menu d'ordinateur est là. */
  window.matchMedia("(min-width:900px)").addEventListener("change", function(e){ if(e.matches && menu.open) menu.close(); });
})();
