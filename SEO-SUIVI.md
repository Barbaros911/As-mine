# Suivi SEO hebdomadaire — point de départ du 2 janvier 2027

But : des réservations à l'avance, pas des impressions. Compter dix minutes,
une fois par semaine, le même jour. Complète `SEO-AUTORITE.md` (liens) et
`SEO-INTERNATIONAL.md` (pages anglaises).

## Le point de départ

| Mesure | Valeur | Source |
|---|---|---|
| Clics Google, 3 mois | 39 | Search Console, captures du 9/12/2026 |
| Impressions, 3 mois | environ 1 060 | idem |
| Taux de clic | environ 3,7 % | calcul : 39 / 1 060 |
| Clics hors de France | 1 sur 39 | idem |
| Pages indexées / non indexées | 8 / 30 | idem |
| Adresses du plan du site, en ligne | 21 testées, 21 en 200, indexables, canoniques justes | lecture directe, 2/01/2027 |
| Espaces privés indexables | 0 | idem |
| Demandes et réservations par page | **inconnu d'ici** | admin → Trafic et Registre |
| Positions par requête | **inconnues d'ici** | Search Console → Performances |

## Chaque semaine, dans cet ordre

1. **Search Console → Performances**, 28 derniers jours : clics, impressions,
   position moyenne. Onglet Requêtes, puis Pages → « Exporter ».
2. **Search Console → Pages** : nombre de pages indexées, et la raison des
   autres. Une page de trajet « Détectée, non indexée » depuis un mois : lui
   donner des liens, pas une deuxième page.
3. **Admin → Trafic**, 7 jours : visites, clics « Réserver », prix affichés,
   demandes envoyées.
4. **Admin → Registre** : réservations réalisées et leur provenance.
5. Remplir une ligne. Une semaine seule ne dit rien : comparer quatre par quatre.

| Semaine du | Clics | Impressions | Position | Pages indexées | Prix affichés | Demandes | Confirmées | À noter |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Ce que les chiffres font décider

| On voit | On fait |
|---|---|
| Impressions sans clics, position 1 à 10 | revoir titre et description de la page |
| Position 11 à 30 | liens internes et un lien de partenaire vers CETTE page |
| Clics sans prix affiché | le formulaire freine : regarder le pré-remplissage |
| Prix affichés sans demande | le prix ou la confiance freine, pas le référencement |
| Aucune impression après 8 semaines | fusionner la page dans sa page mère |

## Hôtels et agences : quel lien donner

Le lien se crée dans l'admin (Registre → « Liens des partenaires ») : il porte
`?via=<code>` et dit combien de demandes il amène. Jamais de commission en
échange d'un lien suivi (`SEO-AUTORITE.md` §6).

| Partenaire | Page à lier |
|---|---|
| Hôtel de la zone CDG | `/en/cdg-airport-transfer-paris/` et `/transfert-cdg-paris` |
| Hôtel de Val d'Europe | `/en/disneyland-paris-airport-transfer/` et `/transfert-disneyland-paris` |
| Hôtel proche de la gare du Nord | `/en/gare-du-nord-to-disneyland-paris-transfer/` |
| Hôtel dans Paris, page « Accès » | `/en/paris-airport-guide/` (utile même sans réserver) |
| Agence, organisateur de séjours | `/en/paris-transfer-rates/` et `/professionnels/` |

Message à adapter, **rien n'a été envoyé** :

> Bonjour, nous organisons des transferts avec chauffeur entre les aéroports,
> Paris et Disneyland. Nous avons écrit un guide gratuit qui compare train,
> navette et chauffeur, avec les prix 2027. Il peut servir à vos clients sur
> votre page « Accès » ou dans votre e-mail avant l'arrivée : [lien]. Le
> chauffeur se réserve avec un prix annoncé à l'avance, et se paie à bord.

> Hello, we organise chauffeur transfers between the airports, Paris and
> Disneyland. We have written a free guide comparing train, shuttle and
> chauffeur, with 2027 prices. It may help your guests on your “Getting here”
> page or in your pre-arrival e-mail: [link]. The chauffeur is booked with the
> price shown in advance, and paid on board.

## À relire quand ça change

- **Prix des transports publics du guide** : chaque 1er janvier, et à
  l'ouverture de CDG Express. Sources citées en bas de la page. Ceux du
  2/01/2027 viennent de résultats de recherche concordants, pages officielles
  non ouvertes (réseau).
- **Nos prix** : rien à faire, les pages relisent la grille du serveur ;
  `test-prix-pages.mjs` refuse un repli qui s'écarte de `config.js`.
- **Les distances** (`data-km`) : à remesurer si le moteur change de service
  d'itinéraire.
