# Le catalogue, les véhicules et les guides (2 janvier 2027)

Mission de Barbaros, complémentaire du chantier SEO de la même nuit (#492 et
ses deux branches) : « isole uniquement les écarts restants ».

## Ce qui a été jeté, et pourquoi

Vingt pages étaient écrites quand l'autre chantier a poussé les siennes :
cinq trajets vers Disneyland, les tarifs, le guide des transports. Les
siennes portaient des distances MESURÉES ; les miennes non (le calculateur
n'était pas joignable). **Quatorze pages en double ont été supprimées**
plutôt que publiées : deux pages pour la même recherche se concurrencent.

Restent huit pages, deux langues : `/trajets/` et `/en/routes/` (catalogue),
`/vehicules/` et `/en/vehicles/`, deux guides.

## Comment elles sont faites

- `grand-public/fr.mjs`, `en.mjs` : le contenu. `construire-grand-public.mjs` :
  le gabarit, appelé par `construire.sh`.
- **Le catalogue ne contient aucun prix** : il lit la page des tarifs, ligne
  par ligne, et `prix-forfaits.js` relit le serveur. Retirer un trajet de la
  page des tarifs lui retire son prix ici, sans erreur ; un lien mort, lui,
  arrête la construction.
- Les liens depuis les pages de service sont posés à la construction.

## Deux manques de l'autre chantier, comblés ici

- **Une étiquette par page** : ses dix pages de trajet partageaient
  `fr-disneyland` / `en-disneyland`, celles des prix et des guides empruntaient
  `fr-chauffeur` et `en-accueil`. On n'aurait pas su laquelle amène.
- **Le formulaire préparé depuis Paris et la gare du Nord**
  (`CODES_AEROPORT`) : « paris » laisse le départ VIDE, car on ne choisit pas
  une adresse à la place du client ; l'autre bout se prépare.

## Ce qui n'est pas dit, exprès

Aucun nombre de valises par véhicule : personne ne l'a validé. Les pages
disent de déclarer ses bagages. `test-grand-public.mjs` garde le tout.

## Rangé de CLAUDE.md ce jour-là

Toujours vrai, seulement plus court là-bas : une seconde feuille de style sur
le même écran finit par le casser ; les vignettes publiées de `photos/` sont
des copies allégées ; les cartes de services n'ont ni emoji ni pack ; sur
ordinateur, jamais un service qu'il ne fait pas ; la finition n'a pas
d'exception « pour ce bloc-là ».
