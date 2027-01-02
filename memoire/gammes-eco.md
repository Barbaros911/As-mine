# Berline Éco et Van Éco, le préremplissage de tous les départs (2 janvier 2027)

## La demande

Barbaros, après la comparaison avec Odyssée Transfer : « Tu m'ajoutes ces deux
catégories de gamme et tu fais exactement les mêmes prix que chez Odyssée
Transfer. Et les prix actuels de mon site pour les van et berlines classiques ne
doivent pas changer. »

## Ce qui a été fait

- Leurs prix Éco, relevés ce jour-là sur leur page de tarifs, trajet par trajet :
  `TRAJETS_ECO` (`config.js`). Ce sont des prix **par trajet** ; ils n'ont pas de
  grille au kilomètre, nous n'en inventons pas. CDG → Paris (60 €) et
  Paris → CDG (55 €) diffèrent chez eux, donc chez nous.
- **Une Éco n'est proposée que si elle est moins chère** que la même catégorie au
  prix normal. Cas concrets : Van Éco Paris–Orly (80 €, comme notre Van) et
  Paris–Versailles en berline (60 € contre 50 €) ne se montrent pas.
- La clé de la course reste `berline` ou `van` : l'historique, la commission, les
  statistiques et le serveur ne connaissent qu'elles. Le nom (« Berline Éco ») et
  `course.eco` distinguent ; `courseEco()` lit les deux.
- **Quatre passagers en Berline Éco** (Barbaros, 2/1/2027 ; Odyssée en prend trois), sept en Van Éco (la
  nôtre ; la leur est de huit).
- Péages compris, comme chez eux et comme nos forfaits : sur Beauvais, le péage
  est donc pour le chauffeur ou pour la marge. À redire si un chauffeur refuse.
- Pas de photo sur la carte : celle de la gamme montre une voiture plus haut
  placée que « véhicule courant ».
- Écarté : Roissy–Roissy, Roissy–Le Bourget, Disney–Disney (plus chers que notre
  grille), la gamme « Luxe » et « Premium » (pas demandées).
- L'admin les propose dans « Saisir par téléphone » et « Modifier la course », et
  les liste au centre de contrôle. **Ils ne se règlent pas dans Réglages** : un
  changement se demande, et touche `config.js` et les pages (`data-eco`).
- `deposer-course` garde `eco` et juge ces prix contre un plancher bas au lieu de
  la grille. Avant son déploiement, la course arrive quand même, seulement avec
  l'avertissement « prix sous la ligne droite ».
- CGV article 4, FR et EN, sans chiffre, datées du même jour.

## Le préremplissage

« Il faut qu'il le fasse pour tout, pour les gares, pour tout. » `?de=` et
`?vers=` acceptent `paris`, `cdg`, `orly`, `beauvais`, `disneyland` et les neuf
grandes gares ; l'ancienne forme (`aeroport=`, `sens=`) est toujours lue. Une gare
est un lieu unique : elle est choisie. Un aéroport ou Disneyland ouvre sa liste (le
terminal change la distance). « Paris » laisse le champ vide, curseur dedans : ce
n'est pas une adresse de prise en charge.
