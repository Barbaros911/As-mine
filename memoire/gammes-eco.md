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
  Paris → CDG (55 €) diffèrent chez eux.
- **CDG ↔ Paris en Berline Éco : 69 €, dans les deux sens**, décision de Barbaros le 2/1/2027 (Odyssée
  est à 60 et 55). Le même jour, il confirme Beauvais–Disneyland à 169 €, péages compris.
- **Van Éco Beauvais–Disneyland : 269 €** au lieu de 200 (« s'il y a des
  incohérences trop importantes, tu peux les corriger »). À 200, il valait
  Beauvais–Paris pour 35 km de plus, et moins de la moitié de notre Van (1,67 €/km,
  quand les autres Vans Éco font 2,33 et plus). Comparés un par un, les autres se
  tiennent ; Paris–Beauvais à 120 € est laissé au même prix du kilomètre que les 169 €.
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
- Une photo à elles, jamais celle de la gamme normale (plus bas).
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

## Les photos des Éco (2 janvier 2027)

« Une Peugeot 508 ; un van, Renault, Ford… dans le même style que les photos
que j'ai. » Deux essais refusés, une 508 de 2013 puis une 508 blanche repeinte
en noir : « c'est pas une vraie voiture, je veux une vraie voiture ». **Ne jamais
repeindre une voiture : en prendre une déjà noire.**

| Fichier | Véhicule | Auteur (CC BY-SA 4.0) | Wikimedia Commons |
|---|---|---|---|
| `photos/vehicule-berline-eco.webp` | Peugeot 508 SW | Alexander Migl | `Peugeot_508_B_SW_IMG_4195.jpg` |
| `photos/vehicule-van-eco.webp` | Ford Tourneo Custom | Damian B Oh | `Ford_Toureno_Custom_I_FL_Agate_Black_(1).jpg` |

Détourées, plaque masquée, ombre posée ; sur le van, les reflets colorés de la
haie et de la voiture voisine rendus gris, et l'exposition baissée. Usage commercial permis si l'auteur est
cité : l'écran des prix et `/vehicules/#credits` le font, **ne pas retirer ce
crédit tant qu'elles servent**. Nos versions restent sous la même licence, pas le
site. Aucune marque n'est nommée au client : elle ne se promet pas.
