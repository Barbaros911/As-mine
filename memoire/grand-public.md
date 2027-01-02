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

## Ce qui a été laissé à l'autre chantier

La même nuit, #496 (formulaire prérempli) et #497 (gammes Éco) ont fait ce que
cette branche faisait aussi. **Barbaros a tranché : les prix de la #497**, ceux
d'Odyssée trajet par trajet. La version réglable dans l'admin a été retirée ;
restent d'ici les quatre places de la Berline Éco, les photos, et ces pages.

## Les bagages

Trois en berline, huit en van : les chiffres d'Odyssée, à la demande de
Barbaros, donnés comme un repère. `test-grand-public.mjs` garde le tout.

## Rangé de CLAUDE.md ce jour-là

Toujours vrai, seulement plus court là-bas : une seconde feuille de style sur
le même écran finit par le casser ; les vignettes publiées de `photos/` sont
des copies allégées ; les cartes de services n'ont ni emoji ni pack ; sur
ordinateur, jamais un service qu'il ne fait pas ; la finition n'a pas
d'exception « pour ce bloc-là ».
