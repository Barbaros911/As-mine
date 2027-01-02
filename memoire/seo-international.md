# SEO international — le lot 1 (14 octobre 2026)

> Archive de travail. Ce qui vaut aujourd'hui est dans `CLAUDE.md`, section
> « LA MARQUE ET GOOGLE ». Le diagnostic rendu avant le code est dans
> `SEO-INTERNATIONAL.md`, à la racine.

## La demande

Mission « Prompt 1 » : faire découvrir Elatransfer à des voyageurs étrangers
qui ne connaissent pas la marque (CDG, Orly, Paris, Disneyland, hôtels,
inter-aéroports). Diagnostic d'abord, puis cinq pages au plus, mesurées.

## Ce qui a été mesuré, pas supposé

- **Les pages françaises déclaraient une adresse qui redirige.** Le moteur
  d'hébergement de Cloudflare a été lancé ici (`wrangler dev`, installé dans
  le bac à sable, jamais dans le dépôt) avec le `wrangler.jsonc` du dépôt :
  `/transfert-cdg-paris.html` → **307** → `/transfert-cdg-paris`. Canonique,
  plan du site et liens de l'accueil visaient la redirection. Corrigé :
  adresse servie partout, fichiers inchangés.
- `/en/x` → 307 → `/en/x/` ; `/en/x/` → 200 : les pages anglaises sont des
  dossiers, servis sans redirection.
- `/n-importe-quoi/` → 200 (l'accueil) : `not_found_handling:
  single-page-application`. Soft 404 connu, laissé tel quel ce jour-là.
  **Corrigé le 18/10/2026** (voir `memoire/hebergement.md`) : vraie 404.
- Le contrôle de production (`verifier-production.mjs`) a tourné, vert, contre
  le site construit servi par `wrangler dev`.

## Les choix, et ce qui a été écarté

- **`/en/` en sous-dossier**, pages statiques écrites en anglais dans le HTML.
  Écartés : sous-domaine, `?lang=` comme URL de langue, copie du moteur sous
  `/en/` (1 Mo par page, chemins relatifs, second moteur).
- **Le moteur reste unique** : trois paramètres d'entrée, liste fermée,
  effacés après lecture — `lang`, `vers`, `src`.
- **`vers=` ne choisit rien** : il écrit le texte de l'autre bout, et la liste
  s'ouvre après le choix du terminal (`suitePrefill`, `prise.rouvrir()` dans
  un `setTimeout` : le clic qui choisit le terminal referme les listes par
  l'écouteur du document, une réouverture immédiate serait annulée).
- **Les cinq pages** : `/en/` (accueil anglais), CDG, Orly, Disneyland (CDG et
  Orly), CDG ↔ Orly. Écartés du lot 1 : « CDG → hôtels de Paris »
  (cannibalise CDG → Paris), « Just landed » (promesse d'immédiateté que le
  parcours confirmation → paiement → départ ne tient pas toujours, surtout la
  nuit), Beauvais (phase 2).
- **Pas de photo** : aucune image propre de CDG, Orly ou Disneyland dans le
  dépôt, et pas de château Disney. Codes IATA et pictogrammes ; le titre est
  le plus grand élément (LCP texte).
- **Les blocs communs sont identiques exprès** (inclus, étapes, « Good to
  know », questions) : ce sont des faits contractuels. Les réponses sont
  celles de l'accueil anglais, mot pour mot ; `test-nouveau-bascule` compare
  désormais dans la langue de la page.
- **WhatsApp prérempli, un message par page.** Barbaros avait refusé (sept.
  2026) un message unique envoyé par tout le monde ; ici le message dit le
  trajet de la page, c'est-à-dire ce que le client veut. À lui confirmer.
- **Le pied de l'accueil garde sa ligne** sur ordinateur
  (`test-public-ordinateur`) : une rangée de cinq liens anglais la cassait. Un
  seul lien « English » vers `/en/`, qui relie les autres. La règle « chaque
  page du plan est liée depuis l'accueil » est devenue « depuis l'accueil, ou
  depuis `/en/` pour les pages anglaises ».

## La mesure

- **La page d'origine part avec la demande** (`provenance`) : registre,
  bon, alerte Telegram (« Vient de : Site anglais · CDG ↔ Orly »). Rien n'est
  écrit sur l'appareil (variable de page, pas `sessionStorage`) : une affiche
  d'hôtel garde la priorité.
- **L'entonnoir** : `rpc/ela_mesurer`, compteur par (jour, page, geste), sans
  IP ni identifiant ; 60 pages par jour au plus ; lecture admin seule
  (`ela_mesures_acquisition`), affichée dans le registre (« Pages du site —
  30 derniers jours »). Les robots ne sont pas comptés (agent utilisateur).
- **Piège rencontré** : les constantes de `lirePrefillAeroport` posées à côté
  de la fonction valaient `undefined` dans la page non construite, qui
  l'appelle plus haut dans le fichier. L'erreur arrêtait le reste du script :
  six suites sont tombées. Elles vivent maintenant dans la fonction.
- **Épreuves** : `test-seo-en` (312 contrôles) tombe sur six défauts
  réintroduits un à un (recette sans `cp -r en`, moteur sans `lang`, origine
  perdue, suite `vers=` retirée, canonique française en `.html`, robots
  comptés). `supabase/tests/mesure*.sql` tombe sur six migrations faussées.

## Ce qui reste à faire, et qui ne se code pas

1. Barbaros relit les captures et valide (textes anglais, WhatsApp prérempli,
   lien « English » dans le pied, politique de confidentialité).
2. Fusion, puis **appliquer les migrations** `20261014000000_mesure_acquisition.sql`
   et `20261014010000_prix_pages.sql` (prix des pages : `memoire/tarif-admin.md`).
3. Search Console : soumettre le plan du site, demander l'indexation de `/en/`.
4. Le monitoring (6 h) vérifie les dix nouvelles portes ; ChatGPT contrôle le
   site en ligne.

## Le moteur en anglais nomme les aéroports en anglais (16/10/2026)

Audit des quatre prompts, A-03 et A-04. `libelleTerminal()` (index.html) écrit
« Terminal 2E — Paris-Charles de Gaulle Airport » pour un client anglophone ;
le nom du terminal ne change pas, c'est lui seul que lit `terminalDuLibelle`
(« Single terminal » reconnu en plus de « Terminal unique »). `amenerListe()`
fait glisser la page à l'arrivée depuis une page d'aéroport pour que la liste
des terminaux tienne au-dessus de la barre du bas, sans monter le haut du
formulaire hors de l'écran. Pièges : un élément `position:fixed` n'a pas
d'`offsetParent` ; `scroll-behavior:smooth` interrompt un `scrollBy` lancé
pendant l'ouverture de la liste. `test-parcours-en` verrouille les deux.

## 29 décembre 2026 — trois pages anglaises de plus

Audit SEO demandé par Barbaros. Trois pages françaises n'avaient aucun
équivalent anglais, et « /en/ » n'en parlait qu'en une phrase :
- `/en/beauvais-airport-transfer-paris/` (`en-beauvais`) ↔ `/transfert-beauvais-paris` ;
- `/en/paris-train-station-transfer/` (`en-gare`) ↔ `/transfert-gare-paris` ;
- `/en/paris-private-driver/` (`en-chauffeur`) ↔ `/chauffeur-prive-paris`,
  avec le chauffeur à l'heure (3 heures minimum, sur devis).

Même modèle que CDG et Orly, blocs communs mot pour mot, aucun prix chiffré
(décision du 2 novembre). Pas de page anglaise « hôtel » : même intention que
CDG et Orly. La page Disneyland anglaise dit aussi « depuis Paris ». Les onze
pages françaises déclarent leur fil d'Ariane (`BreadcrumbList`), comme les
anglaises. Professionnels a ses balises de partage.

Mesuré avant (Lighthouse mobile, site construit servi en local) : accueil 98,
pages 99, SEO 100 : rien à gagner côté vitesse. Le frein est l'autorité
(`SEO-AUTORITE.md`) et l'absence de données Search Console.

**Le robots.txt en ligne n'est pas celui du dépôt** (lu en production le
29/12) : Cloudflare ajoute en tête son bloc « Managed content », qui refuse
GPTBot, ClaudeBot, Google-Extended, CCBot… Googlebot et Bingbot ne sont pas
visés, et nos règles restent dessous. C'est un réglage du tableau de bord
Cloudflare, invisible dans le dépôt : à Barbaros de le garder ou non. Les 18
pages du plan, elles, étaient identiques au site construit, octet pour octet.

## Huit autres langues (29 décembre 2026)

Barbaros : « en portugais, en espagnol, en allemand, en russe, en chinois, en
polonais, en néerlandais, en turc […] plusieurs pages […] comme un expert ».
L'italien a été ajouté parce que la demande y est forte (à retirer s'il le
demande : une ligne dans LANGUES).

- **40 pages** : accueil, CDG, Orly, Disneyland, Beauvais × huit langues. Ce
  sont les cinq trajets recherchés dans presque toutes les langues (relevé des
  suggestions Google du 29/12, sans volume). Pas plus : une page sans rien de
  neuf à dire est ce que Google appelle un abus de contenu en masse, et c'est
  tout le site qui en souffre.
- **Un fichier de textes par langue** (`langues/<code>.mjs`), un gabarit
  (`.github/scripts/construire-langues.mjs`), pages fabriquées dans `site/`.
  Le plan du site et les hreflang des pages françaises et anglaises sont
  complétés au même moment, après l'admin, les hôtels et la démo.
- **Le formulaire et les CGV restent en français et en anglais** : chaque page
  le dit, et dit que la langue du chauffeur n'est pas
  garantie. WhatsApp part en anglais, la langue dans laquelle on répond.
- **Le chinois est en caractères traditionnels** : la demande sur Google vient
  de Taïwan et de Hong Kong, Google étant fermé en Chine continentale.
- **Russe et chinois** : police de l'appareil, Figtree n'a pas ces lettres.
- **Textes écrits sans relecture par un natif** : à faire relire dès que
  possible. Aucun prix n'y figure, exprès.
- **Le vieux compteur** (`ela_mesurer`) s'arrête à 60 pages différentes par
  jour ; avec 45 de plus, il pourrait l'atteindre. L'écran Trafic, lui, n'a
  pas cette limite.
- **L'espagnol vient de la PR #490**, fusionnée le 2/01/2027, avant celle-ci :
  ses cinq pages écrites à la main (`es/`) sont gardées, parce que l'équipe
  répond en espagnol. La version fabriquée ici a été retirée ; le gabarit
  complète seulement leurs hreflang (`EQUIVALENTS`).
- **Le siège enfant est gratuit et se demande par WhatsApp ou téléphone** :
  une première version disait « dans la demande », où aucune case n'existe.

## 2 janvier 2027 — les pages anglaises affichent le prix

Barbaros demande « les vrais tarifs du moteur » sur les pages de trajet, en
français et en anglais : cela remplace « aucun prix chiffré » (2 novembre) pour
CDG, Orly, Disneyland, gares et Beauvais. Les pages disaient « you see your
price before you book » sans le montrer. Aucun prix dans les titres, ni dans
les données structurées (refusé le 2/11, inchangé).

- Au forfait : `data-forfaits`, comme en français. **Hors forfait :
  `data-km`**, la distance mesurée avec le calcul du moteur (deux bornes quand
  elle dépend du terminal) ; `prix-forfaits.js` appelle le même `prixTranches`.
  Beauvais → Châtelet : 81,4 km, 79 min mesurées.
- La page Disneyland française disait encore l'accueil en gare « s'ajoute au
  forfait », quinze jours après son passage à 0 € : un contrôle le refuse.
- Titres français : « VTC aéroport Orly… » ; le mot « aéroport » manquait,
  quand presque toutes les suggestions de Google le portent.
- Les durées écrites sont les mesures plus 5 à 10 min, comme le formulaire.

**À savoir : l'adresse d'openrouteservice du moteur ne répond plus** (410,
« not available anymore » depuis le 24/11/2026, remplacée par
`api.heigit.org/openrouteservice`). Le moteur se rabat sur OSRM : le prix sort,
mais les péages ne sont plus détectés. Moteur non touché : accord demandé.
