/* LES PAGES GRAND PUBLIC, EN FRANÇAIS (2 janvier 2027) : contenu seul. Le
   gabarit est dans .github/scripts/construire-grand-public.mjs, la règle et
   l'histoire dans memoire/grand-public.md. AUCUN MONTANT NI DURÉE ICI : le
   catalogue les prend sur la page des tarifs, « {disney:berline} » vient de
   config.js, et prix-forfaits.js relit le serveur à l'ouverture. */
export const langue = "fr";

const VERS = [
  ["cdg-disneyland", "CDG → Disneyland Paris"], ["orly-disneyland", "Orly → Disneyland Paris"],
  ["paris-disneyland", "Paris → Disneyland Paris"], ["beauvais-disneyland", "Beauvais → Disneyland Paris"],
  ["gare-du-nord-disneyland", "Gare du Nord → Disneyland Paris"],
];
export const trajets = VERS.map(([c, n]) => [`/transfert-${c}`, n]);

export const mots = {
  saut: "Aller au contenu", accueil: "/", accueilAria: "Elatransfer — accueil", nav: "Navigation principale",
  parRoute: "par la route", trajets: "Trajets", tarifs: "Tarifs", vehicules: "Véhicules", autre: "English", reserver: "Réserver",
  appeler: "Appeler", estimer: "Estimez le prix", notes: "Réservation en ligne et assistance humaine 24&nbsp;h/24 · +33&nbsp;7&nbsp;59&nbsp;31&nbsp;24&nbsp;33",
  faq: "Questions fréquentes",
  berline: "Berline", van: "Van", 
  barre: "Réserver ou nous joindre", 
  liens: "Pages associées", 
  qui: "Elatransfer est une centrale de réservation : nous recevons votre demande, cherchons un chauffeur professionnel indépendant, confirmons la course et la suivons jusqu’à la prise en charge. Le chauffeur conduit sous sa propre carte professionnelle et son assurance.",
  quiTitre: "Qui organise votre trajet", legal: [["cgv", "CGV"], ["privacy", "Confidentialité"], ["mentions", "Mentions légales"]],
  pied: "Elatransfer · Transferts avec chauffeur à Paris et en Île-de-France",
  independant: "Elatransfer est indépendant, sans lien avec Disneyland Paris. Le nom désigne seulement la destination.",
  autres: [["/transfert-cdg-paris", "Transfert CDG Paris"], ["/transfert-orly-paris", "Transfert Orly Paris"], ["/transfert-beauvais-paris", "Transfert Beauvais Paris"], ["/transfert-disneyland-paris", "Disneyland Paris : la page générale"]],
  pages: [["/trajets/", "Tous les trajets"], ["/tarifs-transferts-paris", "Tarifs"], ["/vehicules/", "Véhicules"], ["/guides/arrivee-aeroport-paris/", "Guide : arriver à Paris en avion"], ["/guides/disneyland-enfants-bagages/", "Guide : Disneyland avec enfants et bagages"]],
};

const ATTENTE = ["Combien de temps le chauffeur m’attend-il ?", "60 minutes après l’atterrissage réel si vous avez donné votre numéro de vol, 30 minutes après l’heure convenue dans les autres cas. Cette attente est comprise."];

export const pages = [
/* ───────────── LE CATALOGUE ───────────── */
{ genre: "hub", id: "fr-trajets", chemin: "/trajets/", autre: "/en/routes/", photo: "hero-accueil",
  titre: "Tous nos trajets : aéroports, gares, Disneyland | Elatransfer",
  desc: "Aéroports de Paris, gares, Disneyland, salons, hôtels : trouvez votre trajet, voyez son prix et réservez votre chauffeur sans rien payer d’avance.",
  nom: "Tous les trajets", surtitre: "Paris et Île-de-France", h1: "Où allez-vous ?",
  lead: "Choisissez votre trajet. Chaque page donne le prix, ce qui est compris et le point de rendez-vous. Le vôtre n’y est pas ? Le formulaire calcule toutes les adresses de France.",
  resa: "", wa: "Bonjour Elatransfer, je cherche un transfert à Paris ou en Île-de-France.",
  groupes: [
    { h: "Vers Disneyland Paris", intro: "Cinq départs, cinq pages. Depuis Paris et ses gares, le prix est un forfait.", liens: [
      ["/transfert-paris-disneyland", "Paris → Disneyland", "Le même forfait dans les vingt arrondissements"],
      ["/transfert-gare-du-nord-disneyland", "Gare du Nord → Disneyland", "Pour les Eurostar de Londres et de Bruxelles"],
      ["/transfert-cdg-disneyland", "CDG → Disneyland", "Sans passer par Paris"],
      ["/transfert-orly-disneyland", "Orly → Disneyland", "Orly 1, 2, 3 et 4"],
      ["/transfert-beauvais-disneyland", "Beauvais → Disneyland", "Le plus long des cinq"]] },
    { h: "Aéroports ↔ Paris", intro: "Roissy et Orly ont un forfait Paris. Beauvais se calcule à la distance.", liens: [
      ["/transfert-cdg-paris", "CDG ↔ Paris", "Tous les terminaux de Roissy"],
      ["/transfert-orly-paris", "Orly ↔ Paris", "Orly 1 à 4"],
      ["/transfert-beauvais-paris", "Beauvais ↔ Paris", "L’aéroport de l’Oise"],
      ["/transfert-cdg-orly", "CDG ↔ Orly", "Pour une correspondance"]] },
    { h: "Dans Paris et autour", intro: "Une gare, un hôtel, un salon, ou une voiture pour quelques heures.", liens: [
      ["/transfert-gare-paris", "Gares de Paris", "Accueil à l’arrivée du train"],
      ["/transfert-hotel-paris", "Départ de votre hôtel", "Vers un aéroport ou une adresse"],
      ["/transfert-salons-paris", "Salons et expositions", "Villepinte, Porte de Versailles, Le Bourget"],
      ["/chauffeur-a-l-heure-paris", "Chauffeur à l’heure", "Il reste avec vous"],
      ["/transport-groupes-evenements-paris", "Groupes", "Plus de 7 personnes"]] }],
  faqs: [
    ["Mon trajet n’est pas dans la liste, puis-je réserver ?", "Oui. Entrez votre départ et votre arrivée dans le formulaire : le prix s’affiche partout en France. Pour une adresse à l’étranger ou un groupe de plus de 7, le tarif vous est confirmé ensuite."],
    ["Quelle différence entre un forfait et un prix à la distance ?", "Un forfait est un prix fixé d’avance entre Paris et Orly, Roissy-CDG ou Disneyland. Ailleurs, le prix dépend des kilomètres. Dans les deux cas, vous le lisez avant d’envoyer."]],
  communes: [2] },

/* ───────────── LES VÉHICULES ───────────── */
{ genre: "vehicules", id: "fr-vehicules", chemin: "/vehicules/", autre: "/en/vehicles/", photo: "",
  titre: "Berline ou van : quel véhicule choisir ? | Elatransfer",
  desc: "Berline jusqu’à 4 passagers, van jusqu’à 7 : lequel prendre selon votre groupe, vos valises et vos enfants, et ce que la réservation garantit vraiment.",
  nom: "Véhicules", surtitre: "Nos véhicules", h1: "Berline ou van : lequel vous faut-il ?",
  lead: "Comptez les personnes, puis les valises. Le véhicule est pour vous seuls : personne d’autre ne monte en route.",
  resa: "", wa: "Bonjour Elatransfer, j’hésite entre une berline et un van pour mon trajet.",
  fiches: { berline: ["Berline", "Pour une personne seule, un couple ou une petite famille.", "/photos/vehicule-berline.webp", "Voiture berline sombre, photo d’illustration", 3],
    van: ["Van", "Pour une famille, un groupe, ou quand les valises sont nombreuses.", "/photos/vehicule-van.webp", "Van sombre, photo d’illustration", 8],
    berline_eco: ["Berline Éco", "Un véhicule courant, moins cher, sur les trajets où l’éco est proposé.", "/photos/vehicule-berline-eco.webp", "Break sombre, photo d’illustration", 3],
    van_eco: ["Van Éco", "Un van courant, moins cher, sur les trajets où l’éco est proposé.", "/photos/vehicule-van-eco.webp", "Van sombre, photo d’illustration", 8],
    credits: `Photos éco, détourées : <a href="https://commons.wikimedia.org/wiki/File:Peugeot_508_B_SW_IMG_4195.jpg" rel="noopener">berline, Alexander Migl</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>) · <a href="https://commons.wikimedia.org/wiki/File:Ford_Toureno_Custom_I_FL_Agate_Black_(1).jpg" rel="noopener">van, Damian B Oh</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>)`,
    jusqua: "Jusqu’à {n} passagers · {b} bagages", note: "Photos non contractuelles : ni la marque ni le modèle ne sont garantis.", des: "À partir de" },
  blocs: [
    { h: "Trois questions pour choisir", intro: "", cartes: [
      ["Combien êtes-vous ?", "Jusqu’à 4, la berline convient. De 5 à 7, il faut le van. Un bébé compte comme un passager."],
      ["Combien de valises ?", "Comptez 3 bagages dans une berline, 8 dans un van. Quatre adultes avec quatre grandes valises : prenez le van."],
      ["Quelque chose d’encombrant ?", "Poussette double, fauteuil roulant pliant, skis, instrument : écrivez-le dans le champ « Note » du formulaire. Nous vérifions avec le chauffeur avant de confirmer."]] },
    { h: "Ce que vous réservez exactement", intro: "Une capacité et un niveau de service, pas un modèle.", cartes: [
      ["Garanti", "Le nombre de places de la catégorie choisie, au prix annoncé."],
      ["Possible", "Selon le chauffeur disponible, un véhicule de catégorie supérieure, sans supplément."],
      ["Pas garanti", "La marque, le modèle, la couleur."]] },
    { h: "Sièges enfant", intro: "Siège bébé ou rehausseur gratuit, sur demande : donnez l’âge des enfants par WhatsApp ou par téléphone dès la réservation, pour que nous cherchions un chauffeur équipé.", cartes: [] },
  ],
  faqs: [
    ["Combien de valises entrent dans une berline ?", "Comptez 3 bagages dans une berline et 8 dans un van. C’est un repère : tout dépend de la taille des valises. Déclarez vos bagages, de 0 à 9 dans le formulaire ; en cas de doute, prenez le van ou demandez-nous."],
    ["Nous sommes huit, que faire ?", "Envoyez votre demande avec le nombre réel de passagers. Nous organisons plusieurs véhicules et vous confirmons le tarif avant tout engagement."],
    ["Peut-on voyager à côté d’inconnus ?", "Non. Ce n’est pas une navette : le véhicule est réservé à votre groupe."]],
  communes: [5] },

/* ───────────── GUIDE : ARRIVER EN AVION ───────────── */
{ genre: "guide", id: "fr-guide-arrivee", chemin: "/guides/arrivee-aeroport-paris/", autre: "/en/guides/paris-airport-arrival/", photo: "hero-cdg",
  titre: "Arriver à Paris en avion : de la porte à la voiture | Elatransfer",
  desc: "Passeport, bagages, point de rendez-vous, faux chauffeurs : les étapes entre l’atterrissage et votre voiture à CDG, Orly ou Beauvais, dans l’ordre.",
  nom: "Guide : arriver à Paris en avion", surtitre: "Guide pratique", h1: "Arriver à Paris en avion : ce qui se passe avant la voiture",
  lead: "Entre l’atterrissage et la route, il y a trois files d’attente et un rendez-vous. Voici comment les passer sans stress, que vous réserviez chez nous ou non.",
  resa: "", wa: "Bonjour Elatransfer, j’arrive bientôt à Paris en avion et j’ai une question.",
  blocs: [
    { h: "Avant de partir", intro: "Dix minutes la veille évitent l’essentiel des problèmes.", cartes: [
      ["Notez le bon aéroport", "CDG est au nord-est, Orly au sud, et Beauvais est à part, dans l’Oise. « Paris » sur un billet peut désigner les trois."],
      ["Notez le terminal", "Il est sur votre billet et change parfois. Vérifiez-le le jour du départ."],
      ["Préparez votre téléphone", "Forfait qui marche en France, ou Wi-Fi de l’aéroport. C’est ce qui vous permet de joindre votre chauffeur."]] },
    { h: "À l’atterrissage", intro: "", etapes: [
      ["Rallumez votre téléphone", "Les messages de votre chauffeur ou de votre service de réservation arrivent à ce moment-là."],
      ["Passez le contrôle des passeports", "Il concerne les vols venant de l’extérieur de l’espace Schengen. L’attente varie beaucoup selon l’heure."],
      ["Récupérez vos bagages", "Le numéro du tapis est affiché par vol. Un bagage manque ? Déclarez-le avant de sortir de la zone, et prévenez votre chauffeur."],
      ["Sortez par les arrivées", "Votre chauffeur attend juste après, avec une pancarte. Ne descendez pas au parking de vous-mêmes."]] },
    { h: "Reconnaître votre vrai chauffeur", intro: "Dans les halls, des inconnus proposent parfois une voiture. Trois vérifications suffisent.", cartes: [
      ["Il connaît votre nom", "Il l’a sur sa pancarte. C’est à lui de le dire, pas à vous de le donner."],
      ["Il correspond à la confirmation", "Prénom, téléphone, véhicule : comparez avant de monter."],
      ["Le prix est déjà connu", "Une voiture réservée a un prix annoncé d’avance. Quelqu’un qui le fixe dans le hall n’est pas votre chauffeur."]] },
    { h: "Combien de marge prévoir au retour", intro: "Partez de l’heure limite d’enregistrement de votre compagnie, pas de l’heure du vol. Retirez la durée du trajet affichée par le formulaire, puis une marge pour la circulation. En semaine, le matin et en fin d’après-midi, cette marge doit être large.", cartes: [] },
  ],
  faqs: [
    ["Mon avion est dérouté vers un autre aéroport, que faire ?", "Appelez ou écrivez tout de suite à votre service de réservation. Chez Elatransfer, nous cherchons alors un nouvel horaire, selon la disponibilité du chauffeur."],
    ATTENTE],
  communes: [1, 4], liens: ["/transfert-cdg-paris", "/transfert-orly-paris", "/transfert-beauvais-paris"] },

/* ───────────── GUIDE : DISNEYLAND EN FAMILLE ───────────── */
{ genre: "guide", id: "fr-guide-disneyland", chemin: "/guides/disneyland-enfants-bagages/", autre: "/en/guides/disneyland-with-children/", photo: "hero-disney",
  titre: "Aller à Disneyland avec enfants et bagages : le guide | Elatransfer",
  desc: "RER, TGV, voiture : comment choisir pour aller à Disneyland Paris avec des enfants, une poussette et des valises, selon votre point d’arrivée et votre hôtel.",
  nom: "Guide : Disneyland avec enfants et bagages", surtitre: "Guide famille", h1: "Disneyland avec des enfants et des valises : bien choisir son trajet",
  lead: "Il n’y a pas un bon moyen d’y aller, il y en a un pour chaque arrivée. Voici comment décider, y compris quand la réponse n’est pas un chauffeur.",
  resa: "aeroport=paris&sens=depart&vers=disneyland", wa: "Bonjour Elatransfer, je prépare un séjour à Disneyland Paris avec des enfants.",
  blocs: [
    { h: "Partez de l’endroit où vous arrivez", intro: "C’est lui qui décide, plus que le budget.", cartes: [
      ["Vous dormez à Paris, sans valises", "Le RER A va jusqu’à Marne-la-Vallée–Chessy, à l’entrée des parcs. Simple et économique pour la journée."],
      ["Vous atterrissez à CDG", "Un TGV direct existe depuis le terminal 2. S’il ne tombe pas à la bonne heure, la voiture évite un détour par Paris."],
      ["Vous atterrissez à Orly", "Il faut changer dans Paris. Avec une poussette et deux valises, la voiture prend l’avantage."],
      ["Vous atterrissez à Beauvais", "Il n’y a pas de liaison simple. Comptez le coût complet avant d’acheter ce vol."],
      ["Vous arrivez gare du Nord", "Comptez un changement en RER, ou une voiture au forfait Paris."]] },
    { h: "Où vous déposer", intro: "« Disneyland » ne suffit pas : donnez le nom de l’hôtel.", cartes: [
      ["Un hôtel Disney", "Ils sont autour des parcs, sauf le Davy Crockett Ranch, à l’écart dans la forêt : son prix peut sortir du forfait."],
      ["Un autre hôtel ou un appartement", "Val d’Europe, Serris, Magny-le-Hongre, Bussy… : saisissez l’adresse exacte, c’est elle qui fait le prix."],
      ["Directement au parc", "Possible, mais pensez aux valises : voyez d’abord avec votre hôtel s’il les garde avant l’heure de la chambre."]] },
    { h: "Voyager avec de jeunes enfants", intro: "", cartes: [
      ["Le siège", "Chez nous, siège bébé et rehausseur sont gratuits sur demande. Donnez l’âge des enfants dès la réservation."],
      ["La poussette", "Comptez-la comme un bagage, et précisez si elle est double."],
      ["La place", "Un bébé occupe une place. Deux adultes et trois enfants font cinq passagers : il faut un van."],
      ["L’heure", "Après un long vol, visez l’hôtel, pas le parc."]] },
    { h: "Le départ, le dernier jour", intro: "Réservez-le en même temps que l’aller. Fixez l’heure à partir de celle de votre vol ou de votre train, et choisissez l’entrée de l’hôtel comme point de rendez-vous : c’est plus simple que le parking des parcs.", cartes: [] },
  ],
  faqs: [
    ["Combien coûte un transfert depuis Paris ?", "{disney:berline} en berline, {disney:van} en van, pour tout le véhicule et péages compris, depuis les vingt arrondissements."],
    ["Peut-on réserver à plusieurs familles ?", "Oui. Au-delà de 7 personnes, envoyez le nombre total : nous organisons plusieurs véhicules et vous confirmons le tarif."]],
  communes: [2, 5], liens: ["/transfert-cdg-disneyland", "/transfert-orly-disneyland", "/transfert-paris-disneyland", "/transfert-beauvais-disneyland", "/transfert-gare-du-nord-disneyland"] },
];
