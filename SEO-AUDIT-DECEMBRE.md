# Audit SEO et référencement local — 9 décembre 2026

Mission : plus de **demandes qualifiées et de réservations à l'avance** venues
de Google, d'abord en Île-de-France. Ce document est l'état des lieux ; les
corrections sont dans la PR qui l'accompagne. Les audits précédents restent
valables et ne sont pas recopiés : `memoire/seo-indexation.md` (technique,
15/10), `SEO-AUTORITE.md` (liens, concurrence, fiche Google, 14–15/10),
`SEO-INTERNATIONAL.md` (pages `/en/`).

**Conventions de preuve.**
- **[PROD]** observé en production, par le contrôle GitHub « Monitoring
  production » du 8/12/2026 17 h 48 UTC (run 48122621372) : le site en ligne
  sert le commit `fa26bbd`, qui est le `main` actuel.
- **[CODE]** lu dans le dépôt ou mesuré sur le site construit (`construire.sh`).
- **[BRANCHE]** corrigé sur la branche de cette PR, éprouvé en local.
- **[GOOGLE]** confirmé par Google — **rien ne l'est** : aucune session n'a
  accès à Search Console ni à la fiche Google. Partout ci-dessous :
  « indexation non vérifiée ».
- **[R]** vu dans un résultat de moteur de recherche (américain, 9/12/2026),
  page non ouverte. Pas une position google.fr.

Ce que cette session n'atteint pas : `elatransfer.com` (le proxy refuse,
HTTP 403), Search Console, Google Business Profile, Google Analytics (le site
n'en a pas, voulu), aucun outil de volume de mots-clés.

---

## A. Résumé

1. **La technique est saine [PROD]** : les 10 adresses du plan répondent 200,
   sans redirection, indexables, canonique sur elles-mêmes, titres /
   descriptions / H1 uniques, hreflang réciproques ; les espaces privés
   (admin, réception, démo, page du QR) sont en `noindex` ; une adresse
   inconnue rend une vraie 404. Un juge automatique (`seo-indexation.mjs`) le
   vérifie toutes les 6 h. **Il n'y a pas de blocage involontaire à corriger.**
2. **Ce qu'on ne sait pas** : combien de ces pages Google a réellement
   indexées, et sur quelles requêtes elles apparaissent. Sans Search Console,
   aucun chiffre de clics, d'impressions ni de position n'existe ici.
   `site:` n'est pas une preuve.
3. **Le principal trou de contenu** était Disneyland en français : une page
   anglaise existait, aucune française, alors que le forfait Paris ↔
   Disneyland est publié. **Corrigé [BRANCHE]** : `/transfert-disneyland-paris`.
4. **Une incohérence métier bloque l'éditorial** : les pages CDG, Orly,
   Chauffeur privé et les 5 pages anglaises disent « réglé au chauffeur **par
   lien de paiement, avant le départ** ». C'est la règle des CGV en vigueur ;
   le paiement **à bord, carte ou espèces, sans acompte** est souhaité mais
   **n'est ni décidé dans les CGV, ni codé, ni en branche ou PR**, et le build
   **refuse** aujourd'hui toute mention « paiement à bord »
   (`.github/scripts/textes-interdits.mjs`). C'est un changement de paiement
   et de contrat (P0, Barbaros), pas un réglage SEO : voir § D-1.
5. **L'autorité reste le frein n° 1** : 0 domaine référent identifié en
   octobre, pas de fiche Google vérifiable sans SIRET, homonymes
   (« Taxi ELA », « Elife Transfer »). Le SIRET débloque à la fois la
   conformité (mentions légales) et la fiche Google.

---

## B. Inventaire des URL

Sources : fichiers du dépôt, `site/` construit, `sitemap.xml`, liens
internes du site construit (crawl HTML, sans formulaire ni paramètre),
contrôle de production du 8/12. « Liens entrants » = pages internes
distinctes qui y mènent (site construit, branche). Google : **non vérifié**
pour toutes.

| URL | Type | Langue | HTTP [PROD] | Indexation souhaitée | Indexable [CODE] | Google | Canonique | Plan | Liens entrants | Problème | Action | Prio |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | commerciale (moteur) | fr | 200 | oui | oui | non vérifié | `/` | oui | 17 | 3 `<h1>` (un par écran du moteur, un seul visible) | aucune (sans effet mesuré) | — |
| `/transfert-cdg-paris` | commerciale | fr | 200 | oui | oui | non vérifié | soi | oui | 11 | paiement « par lien » (§ D-1) | lien vers Disneyland ajouté | P1 |
| `/transfert-orly-paris` | commerciale | fr | 200 | oui | oui | non vérifié | soi | oui | 11 | idem | idem | P1 |
| `/transfert-disneyland-paris` | commerciale | fr | **nouvelle** | oui | oui [BRANCHE] | — | soi | oui [BRANCHE] | 10 | n'existait pas | **créée** | P1 |
| `/chauffeur-prive-paris` | commerciale | fr | 200 | oui | oui | non vérifié | soi | oui | 10 | paiement « par lien » | lien vers Disneyland ajouté | P1 |
| `/professionnels/` | commerciale B2B | fr (+ bascule EN) | 200 | oui | oui | non vérifié | soi | oui | 11 | pas d'équivalent `/en/` | à décider (§ H) | P3 |
| `/en/` | variante linguistique | en | 200 | oui | oui | non vérifié | soi | oui | 14 | — | — | — |
| `/en/cdg-airport-transfer-paris/` | variante | en | 200 | oui | oui | non vérifié | soi | oui | 6 | paiement « by payment link » | § D-1 | P1 |
| `/en/orly-airport-transfer-paris/` | variante | en | 200 | oui | oui | non vérifié | soi | oui | 6 | idem | § D-1 | P1 |
| `/en/disneyland-paris-airport-transfer/` | variante | en | 200 | oui | oui | non vérifié | soi | oui | 6 | pas de hreflang (pas d'équivalent FR) | **hreflang fr/en ajouté** | P1 |
| `/en/cdg-orly-transfer/` | commerciale | en | 200 | oui | oui | non vérifié | soi | oui | 5 | pas d'équivalent FR | aucune (demande faible en FR, non mesurée) | P3 |
| `/application.html` | doublon technique | fr | 200 | non (canonique) | canonique → `/` | non vérifié | `/` | non | 0 | — | aucune | — |
| `/*.html` (anciennes formes) | redirection | — | 307 → sans `.html` | non | — | non vérifié | — | non | 0 | redirection temporaire (défaut Cloudflare) | garder (§ D-6) | P3 |
| `/nouveau.html`, `/nouveau` | redirigée | — | 301 → `/` | non | — | non vérifié | — | non | 0 | — | — | — |
| `/?h=…`, `/easyhotel-client/` | partenaire (grille négociée) | fr | 200 | **non** | noindex + robots | non vérifié | — | non | 0 | — | garder hors index (voulu) | — |
| `/?reception=…`, `/reception/<clé>/`, `/easyhotel-reception/` | privée (réception) | fr | 200 | **non** | noindex + robots | non vérifié | — | non | 0 | — | garder ; l'accès est protégé par le code serveur | — |
| `/ela-admin/`, `/admin.html`, `/admin-v2.html`, `/exploitant/`, `/ela-public/` | administration | fr | 200 | **non** | noindex,nofollow | non vérifié | — | non | 0–2 | — | garder ; protégée par connexion | — |
| `/demo/hotel/`, `/demo/hotel/reception/` | démonstration | fr | 200 | **non** | noindex + `Disallow: /demo/` + en-tête | non vérifié | — | non | 1 | — | garder | — |
| `/demos/` | galerie interne | fr | 200 | non | noindex | non vérifié | — | non | 0 | — | garder | — |
| `/?ok=…`, `/?doc=…`, `/?lang=en…` | confirmation / document / moteur en anglais | — | 200 (= `/`) | non | canonique `/` ; `?lang=` bloqué par robots | non vérifié | `/` | non | — | `?ok=` porte un état de course, jamais nom ni numéro du client | garder | — |
| `/404.html`, `/en/404.html`, adresse inconnue | erreur | fr / en | 404 | non | noindex | — | — | non | 0 | — | — | — |

Couverture : 25 fichiers HTML construits, toutes les adresses du plan, tous
les liens internes. **Aucune page privée n'est indexable** (le juge refuse
toute page indexable hors plan, `test-seo-en`).

---

## C. Matrice mots-clés → pages

**Aucune donnée de Search Console, de volume ni de difficulté n'est
disponible ici** : colonnes « donnée indisponible ». La difficulté est
qualitative, tirée des concurrents vus [R] (ici et en octobre).

| Groupe de requêtes | Intention | Zone | Langue | Page cible | Clics / impr. / CTR / pos. | Volume | Difficulté | Intérêt commercial | Action | Prio |
|---|---|---|---|---|---|---|---|---|---|---|
| transfert CDG Paris, Paris CDG, chauffeur Roissy | commerciale | Roissy ↔ Paris | fr | `/transfert-cdg-paris` | indisponible | indisponible | forte (OTA + locaux « VTC ») | très fort (forfait, anticipation) | suivre dans SC ; enrichir FAQ selon requêtes réelles | P1 |
| transfert Orly Paris, Paris Orly | commerciale | Orly ↔ Paris | fr | `/transfert-orly-paris` | indisponible | indisponible | forte | très fort | idem | P1 |
| transfert CDG / Orly Disneyland, navette privée Disneyland | commerciale | Marne-la-Vallée | fr | **`/transfert-disneyland-paris`** (créée) | — | indisponible | moyenne : plateformes (Transfeero, Civitatis, mytransfers) [R] | fort (familles, réservation à l'avance) | créée ; demander l'indexation | P1 |
| Paris Disneyland transfer, CDG to Disneyland | commerciale | Marne-la-Vallée | en | `/en/disneyland-paris-airport-transfer/` | indisponible | indisponible | moyenne à forte (Blacklane, Welcome Pickups, opérateurs locaux) [R] | fort | hreflang FR ajouté | P1 |
| Paris airport transfer, CDG / Orly airport transfer | commerciale | Paris | en | `/en/…` | indisponible | indisponible | très forte (OTA) | fort | longue traîne seulement | P2 |
| chauffeur privé Paris / Île-de-France | commerciale | IDF | fr | `/chauffeur-prive-paris` | indisponible | indisponible | forte | moyen à fort | suivre | P2 |
| transfert aéroport Île-de-France | commerciale | IDF | fr | `/` et `/chauffeur-prive-paris` | indisponible | indisponible | forte | fort | pas de page dédiée tant que SC ne montre pas la requête | P2 |
| chauffeur salon Villepinte / Le Bourget | commerciale B2B | Paris-Nord | fr / en | `/chauffeur-prive-paris` (mention), `/professionnels/` | indisponible | indisponible | moyenne (prestataires d'événementiel, annuaires) [R] | fort, saisonnier (calendrier des salons) | page dédiée **seulement** si SC montre des impressions (§ H, J60) | P2 |
| transfert gare (gare du Nord, gare de Lyon…) | commerciale | Paris | fr / en | `/chauffeur-prive-paris` | indisponible | indisponible | moyenne | moyen | suivre | P3 |
| chauffeur entreprise, transferts agence de voyages | commerciale B2B | IDF | fr | `/professionnels/` | indisponible | indisponible | moyenne | fort (volume récurrent) | suivre ; liens partenaires réels (§ G) | P2 |
| taxi CDG Paris, taxi Disneyland | commerciale | IDF | fr / en | **aucune** | indisponible | indisponible | — | — | **ne pas cibler** : Elatransfer n'est pas un taxi (règle du site : jamais « taxi » ni « VTC ») | — |
| Elatransfer, ELA Transfer | marque | — | fr / en | `/` | indisponible | indisponible | homonymes | fort | « Elatransfer » en un mot partout (déjà la règle) | — |

Séparer marque / hors marque, mobile / ordinateur, organique / Maps, et
comparer 3 mois / 3 mois précédents : **impossible sans l'export Search
Console** (§ G).

---

## D. Problèmes classés

| # | Problème | Preuve | Impact | Effort | Priorité | Responsable |
|---|---|---|---|---|---|---|
| 1 | **Paiement** : 8 pages publiques et les CGV disent « par lien, avant le départ » ; le paiement à bord est souhaité, non décidé, interdit par le build | [CODE] `textes-interdits.mjs` l. 29–32 ; pages CDG/Orly/Chauffeur/`/en/*` | fort (promesse au client, contrat) | moyen (CGV FR/EN, moteur, admin, messages, tests) | **P0 produit, à décider** | Barbaros puis code |
| 2 | Pas de page FR Disneyland | [CODE] | fort | faible | P1 | **fait** [BRANCHE] |
| 3 | `lastmod` du plan faux (plus ancien que la vraie modification) sur 5 pages | [CODE] `git log` | faible | faible | P2 | **fait** [BRANCHE] |
| 4 | Indexation réelle inconnue | pas d'accès SC | fort (on ne pilote rien) | faible | P1 | propriétaire |
| 5 | Pas de fiche Google vérifiable sans SIRET ; lien « Voir nos avis sur Google » ouvre une recherche Maps | `SEO-AUTORITE.md` | fort (Maps, confiance) | — | P1 (bloqué) | propriétaire |
| 6 | Anciennes adresses `.html` en 307 (temporaire) | [PROD] 15/10 | faible | faible | P3 | à revoir seulement si SC les garde |
| 7 | `www.elatransfer.com` ne répond pas (octobre) | `SEO-AUTORITE.md` — non revérifié | moyen (liens tapés avec www) | faible | P2 | propriétaire (DNS Cloudflare) |
| 8 | Accueil : 3 `<h1>` dans le HTML | [CODE] | nul mesuré | — | P3 | rien |
| 9 | Pas de page `/en/` pour les professionnels | [CODE] | faible | moyen | P3 | à décider |
| 10 | Core Web Vitals terrain (CrUX) inconnus | aucune donnée | inconnu | — | P2 | PageSpeed Insights (propriétaire) ; labo d'octobre : accueil 2,6 s LCP simulé, pages SEO 0,5–0,75 s, CLS 0 |

---

## E. Corrections réalisées (branche) et preuves

1. **`/transfert-disneyland-paris`** : page française, même gabarit que CDG ;
   titre, description, H1 propres ; hreflang fr / en / x-default réciproque
   avec la page anglaise ; données structurées `Service` reliées à
   `#organisation` ; forfait Paris ↔ Disneyland lu dans `config.js` puis
   remplacé par le serveur (`prix-forfaits.js`, même porte que le moteur) ;
   depuis CDG / Orly, « prix selon la distance » (aucun montant inventé) ;
   **aucun mode de paiement nommé**, renvoi aux CGV ; mention « sans lien
   avec Disneyland Paris » ; boutons qui pré-remplissent le moteur
   (« CDG » → « Disneyland Paris » mesuré).
2. **Maillage** : liens depuis CDG, Orly, Chauffeur privé et la page anglaise
   (« Français » mène à l'équivalent, plus à l'accueil). Pas de lien au pied
   de l'accueil : un 5ᵉ lien casse la ligne sur ordinateur (contrôle rouge,
   donc retiré).
3. **Mesure** : origine `fr-disneyland` déclarée dans le moteur, l'écran
   Trafic et le choix des liens partenaires. Mesuré : `page_vue`,
   `clic_reserver`, `moteur_ouvert` partent avec `fr-disneyland`.
4. **Plan du site** : nouvelle adresse ; `lastmod` = date de la dernière
   vraie modification (git) pour chaque page.
5. **Contrôles** : la page entre dans `verifier-production.mjs` et dans les
   suites publiques (textes, centrale, horaires, avis, paiement) ;
   `test-prix-pages` prouve ses montants (repli et serveur) et **tombe** sur
   un montant faux (éprouvé) ; une falsification de `test-seo-en` visait « la
   première adresse Disneyland » et vise désormais l'anglaise, comme son nom
   l'indique. `CACHE` de `sw.js` incrémenté.
6. **Résultats** : `test-seo-en` 365 ✔, `test-prix-pages` 54 ✔,
   `test-public-ordinateur` 274 ✔, `test-routage` 698 ✔, `test-doc` 397 ✔,
   textes, centrale, horaires, avis, paiement, mesure, trafic, finition,
   formulaire : tous verts. Aucune erreur JavaScript sur la page (téléphone
   et ordinateur).

---

## F. La PR

Branche `claude/wonderful-brown-8qszxe`, PR vers `main`, « À VALIDER ».
**Ni fusion, ni publication** : seule la réponse écrite de Barbaros
(« Oui, tu peux fusionner la PR #N ») le permet.

---

## G. Ce qui demande Search Console ou la fiche Google (propriétaire)

**Search Console** (propriété sur le compte de Barbaros) — en une fois :
1. Exporter **Performances → Résultats de recherche**, 16 derniers mois,
   onglets Requêtes, Pages, Appareils, Pays (bouton « Exporter » → CSV ou
   Google Sheets). C'est ce qui remplit la matrice § C.
2. Exporter **Indexation → Pages** (indexées / non indexées, avec motifs).
3. Après la fusion : **Sitemaps** → renvoyer `sitemap.xml` (attendu :
   11 adresses) ; **Inspection de l'URL** → « Demander l'indexation » pour
   `/transfert-disneyland-paris` et `/en/disneyland-paris-airport-transfer/`.
   Une demande ne garantit pas l'indexation.
4. Si l'export est impossible : ajouter un accès en lecture à une adresse
   qu'il choisit (Paramètres → Utilisateurs et autorisations).

**Google Business Profile** : pas de création ni de modification dans cette
mission. Le jour du SIRET : catégorie de service avec **zone desservie**
(Paris, aéroports CDG et Orly, Marne-la-Vallée), **adresse masquée** (aucune
adresse privée affichée comme lieu recevant du public), téléphone
+33 7 59 31 24 33, site `https://elatransfer.com/`, horaires d'assistance
7 h–22 h ; lien de réservation vers `/?via=google-fiche` pour mesurer les
demandes venues de la fiche (le code doit être déclaré côté serveur comme
les autres liens partenaires).

**Notoriété** (rien n'a été envoyé) : liens réels seulement — l'hôtel
partenaire existant, s'il accepte un lien depuis son site ; office de
tourisme / Visit Paris Region (fiches prestataires) le jour du SIRET ;
agences et organisateurs de salons avec qui une course a déjà eu lieu. Ni
achat de liens, ni annuaires en masse, ni avis sollicités autrement que
par « Demander un avis » à tous les clients.

---

## H. Plan 30 / 60 / 90 jours

Gains **attendus** (non garantis) ; aucun résultat n'est encore mesuré.

| Quand | Objectif | Page / canal | Travail concret | Qui | Indicateur | Dépend de |
|---|---|---|---|---|---|---|
| J0–7 | Mettre en ligne | site | relire les captures, fusionner la PR si accord | Barbaros | `/transfert-disneyland-paris` 200 au monitoring | accord écrit |
| J0–7 | Savoir ce qui est indexé | Search Console | exports § G-1/2, sitemap, demande d'indexation | Barbaros | 11 pages du plan « indexées » | — |
| J0–30 | Trancher le paiement | CGV, moteur, pages | décision écrite → PR dédiée (CGV FR/EN datées, textes interdits, 8 pages, admin, messages, tests) | Barbaros puis code | plus aucune contradiction page / CGV | décision |
| J30 | Remplir la matrice | toutes | lire les requêtes réelles, marque / hors marque, mobile / ordinateur | code (à partir de l'export) | tableau § C chiffré | export SC |
| J30–60 | Gagner des clics là où Google montre déjà | pages avec impressions et CTR faible | titres / descriptions / FAQ selon les requêtes réelles, sans prix dans le titre (refus du 2/11) | code + contenu | CTR des pages en 1re page | J30 |
| J30–60 | Salons | `/chauffeur-prive-paris` ou nouvelle page | page Villepinte / Le Bourget **seulement** si des impressions existent | code + contenu | impressions « salon » | J30 |
| J30–60 | Fiche Google | Maps | création / vérification, zone desservie, lien `?via=` | Barbaros | fiche vérifiée ; visites `via` au Registre | SIRET |
| J60–90 | Autorité réelle | sites partenaires | 3 à 5 liens de partenaires réels, chacun avec son `?via=` | Barbaros | « Liens → Principaux sites externes » dans SC | partenaires |
| J60–90 | Mesurer les réservations | Admin → Trafic, Registre | demandes et courses **réalisées** par page d'origine | Barbaros | demandes envoyées et réalisées par page SEO | — |
| J90 | Bilan | tout | comparer J0 / J90 : pages indexées, clics hors marque, demandes, réalisées | code + Barbaros | les 5 indicateurs ci-dessous | — |

**Indicateurs suivis** : pages stratégiques indexées (SC) ; impressions et
clics hors marque (SC) ; demandes envoyées par page (Admin → Trafic,
`demande_envoyee`) ; courses **réalisées** attribuées à une page SEO
(Registre, provenance) ; taux demande / visite des pages prioritaires.
Une demande n'est pas une réservation ; un clic n'est pas une course.

## Ce qui existe déjà pour mesurer (rien à ajouter)

`mesure.js` et le moteur comptent, par page d'origine et sans cookie :
`page_vue`, `clic_reserver`, `clic_appel`, `clic_whatsapp`, `moteur_ouvert`,
`formulaire_commence`, `prix_affiche`, `demande_envoyee`. Aucun nom,
téléphone ni adresse ne part. La réservation **confirmée** se lit au
Registre (provenance de la course), pas dans la mesure : c'est la seule
source fiable.

---

## Mise à jour du 9 décembre (soir) — premières mesures Search Console

Captures envoyées par Barbaros, lues ici (**[GOOGLE]**, propriété
elatransfer.com) :

| Mesure | Valeur | Période / date |
|---|---|---|
| Clics (recherche Web) | **39** | 3 derniers mois (11/09 → 08/12) |
| Impressions | **1,06 k** | idem |
| CTR moyen (calculé) | ≈ 3,7 % | idem |
| Pays des clics | France 38, Suisse 1 | idem |
| Pages indexées | **8** | rapport du 30/11/2026 |
| Pages non indexées | **30**, 7 motifs | idem |
| Motifs | bloquée par robots.txt · page avec redirection · autre page avec balise canonique correcte · introuvable (404) · **erreur liée à des redirections** · détectée, non indexée · explorée, non indexée | idem |
| Core Web Vitals | « Aucune donnée » (trafic trop faible pour Google) | — |
| Données structurées | Fils d'Ariane : 4 valides, 0 non valide | — |

**Lecture.** Les 30 « non indexées » ne sont pas toutes un problème : les
motifs robots.txt (`?h=`, `?reception=`, `/demo/`, `?lang=`), redirection
(anciennes adresses `.html`), canonique (`/application.html`, `?ok=`, `?doc=`)
et 404 sont **voulus**. Trois motifs demandent les adresses exactes avant toute
conclusion :
1. **Erreur liée à des redirections** — anormal par nature (boucle, chaîne
   trop longue ou adresse invalide). Cause non prouvée.
2. **Détectée, actuellement non indexée** et 3. **Explorée, actuellement non
   indexée** — à croiser avec les 10 adresses du plan : 8 indexées sur 38
   connues ne dit pas encore lesquelles du plan manquent.

Le trafic reste faible (≈ 0,4 clic par jour) ; les impressions montent fin
novembre. Requêtes, pages et marque / hors marque : à lire dans les onglets
« Requêtes » et « Pages » du rapport Performances.
