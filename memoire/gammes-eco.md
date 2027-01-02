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
- **Ajustés le 2/1/2027, tableau montré puis validé par Barbaros** (« dans
  l'ensemble, le prix me va »), entre Odyssée et Blue Van (berline / van) :
  CDG–Paris 69 / 90 dans les deux sens, Orly–Paris 55 / 80, Beauvais–Paris et
  Beauvais–CDG 139 / 190, Beauvais–Disneyland 169 / 209. Les autres restent ceux
  d'Odyssée. Un Van Éco à 269 € sur Beauvais–Disneyland, calculé au kilomètre,
  avait été refusé : **un prix Éco se juge sur les concurrents, et se montre avant.**
- **Une Éco n'est proposée que si elle est moins chère** que la même catégorie au
  prix normal. Cas concret : Paris–Versailles en berline (60 € contre 50 €) ne se montre pas.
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
  les règle dans **Réglages → Prix** (plus bas).
- `deposer-course` garde `eco` et juge ces prix contre un plancher bas au lieu de
  la grille. Avant son déploiement, la course arrive quand même, seulement avec
  l'avertissement « prix sous la ligne droite ».
- CGV article 4, FR et EN, sans chiffre, datées du même jour.

## Les prix fixes par trajet, et leur réglage dans l'admin (2 janvier 2027)

Barbaros, après le tableau des prix normaux : « D'accord, fais cela et ajoute
dans mon admin le réglage, un réglage assez facile […] il y a trop de choses dans
l'admin », puis « Ne crée pas de doublons dans mon admin ».

- Van Orly–Paris 90 € (au lieu de 80). Berline et Van à prix fixe, péages
  compris, dans les deux sens : Beauvais–Paris et Beauvais–CDG 170 / 230,
  Beauvais–Disneyland 200 / 260 (`TRAJETS_FIXES`). Au kilomètre, Beauvais sortait
  bien plus cher que chez Odyssée et Blue Van.
- **Tout vit dans `grille_publique`, sous `trajets`** (`"cdg-paris":{"berline_eco":6900}`),
  facultatif : sans lui, `config.js`. Un montant faux refuse la grille entière.
  Ordre du prix : forfait Paris, prix fixe du trajet, tranche.
- Écran « Prix » : neuf trajets × quatre catégories, le reste replié ; un seul
  bouton, qui écrit l'ancien prix et le nouveau ; refus d'une Éco plus chère que
  la normale ; **rien ne part si le serveur n'a pas pu être lu** (la fiche part en
  entier : un seul prix changé aurait remis tous les autres à ceux de la page).
- Les pages suivent le serveur (`data-trajet`, `data-eco`, `prix-forfaits.js`) ;
  le texte écrit en dur, celui que Google lit d'abord, reste celui de
  `config.js` : le monitoring signale l'écart (`ecartsRepli`).
- Les prix recopiés au centre de contrôle sont retirés : un bouton y mène.
- Migration `20270102120000_prix_par_trajet.sql`, **après la fusion** : avant elle
  le formulaire garde le van Orly à 80 €. `deposer-course` à redéployer aussi
  (`prixFixeTrajet` : le plancher descend jusqu'au prix réglé).
- `test-admin-prix-trajets.mjs` change des prix au doigt et les relit sur le
  formulaire et les pages.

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
