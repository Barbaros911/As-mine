# La catégorie économique — prête, éteinte (2 janvier 2027)

Barbaros : « Étudie puis ajoute prudemment une troisième catégorie économique,
moins chère que les catégories existantes, avec tarif configurable. N'invente
aucun prix, ne publie rien sans validation. »

**Elle n'existe pour personne tant qu'il ne l'a pas réglée** dans Réglages →
Tarifs (« Vendre la Berline Éco sur le site »). Noms et plafonds : `ECOS`,
`prix.js`.

## Comment elle se pose

`options.eco` dans la ligne `grille_publique` : `actif`, `places` (1 à 4),
`tranches_centimes`, `au_dela_km_centimes`, `forfaits`. Aucune migration : la
colonne est du JSON et la vue la rend déjà. Décochée, elle n'est pas envoyée
du tout : la vue est lisible par tous, un brouillon le serait aussi.

**Une distance ou un forfait peut rester vide (`null`) : l'éco n'y est pas proposée.** Jamais
la dernière.

`ecoValide()` (`prix.js`) la refuse si une autre case manque, ou si UN prix n'est pas
sous celui de la berline. Un défaut ici n'emporte jamais la grille : les deux
autres catégories gardent leurs prix.

## Ce que l'étude a trouvé, et ce qui a changé

| Maillon | Constat | Fait |
|---|---|---|
| Formulaire, prix | deux gammes dans `GAMMES`, aussi lues par les hôtels | `gammesVendues()`, `GAMMES` inchangé |
| Hôtels, réception, flyers | prix = accord à part ; la base n'accepte que berline/van | jamais d'éco, des deux côtés |
| `deposer-course` | refusait toute clé inconnue | acceptée si le serveur la vend, places tenues, plancher propre |
| « Modifier la course » | tout ce qui n'était pas « van » redevenait berline | gardée en éco, même plus vendue |
| Demande collée | « berline » gagnait sur « Berline Éco » | reconnue d'abord |
| Répartition des courses | n'aurait pas compté l'éco | comptée à part |
| Bon, `?ok=`, `etat-course`, alertes, réception, registre, factures | affichent le libellé de la course | rien à changer |
| Commission | par chauffeur et par canal, pas par véhicule | rien à changer |
| Admin v2 | plus publié | pas touché |

`test-categorie-eco.mjs` : avec des prix d'essai.

## Ordre de mise en service

1. Fusion, puis déploiement de `deposer-course` (`fonctions.yml`). **Avant ce
   déploiement, une demande éco serait refusée par le serveur.**
2. Les CGV : « toucher au prix, c'est toucher aux CGV ». Elles parlent de
   catégorie, pas de liste ; relire l'article avant d'activer. La question
   fréquente n° 5 (« Une berline de 4 places, ou un van ») est à compléter.
3. Remplir les prix, cocher, enregistrer, réserver une course d'essai.

## Les prix voulus par Barbaros (2 janvier 2027)

« Tu fais les mêmes prix » qu'Odyssey Transfer pour l'éco, Beauvais compris ;
4 places, 3 bagages. Leur page des tarifs, lue ce jour : Orly 50, CDG → Paris
60 (55 au retour), Disneyland 75, CDG–Disneyland 69, Orly–Disneyland 79,
Beauvais 120, Beauvais–Disneyland 169, Paris–Paris 40.

| Case de l'admin | À écrire | Ce que ça donne |
|---|---|---|
| Passagers, au plus | 4 | |
| Jusqu'à 12 / 22 / 27 km | **vide** | leur éco y est au prix de notre berline, ou plus chère |
| Jusqu'à 32 km | 65 | Noisy-le-Grand – CDG : 65 chez eux |
| Jusqu'à 42 km | 69 | CDG – Disneyland : 69 chez eux |
| Au-delà, par km | 1,40 | Beauvais 120, Beauvais–Disneyland 170, Orly–Disneyland 80 |
| Paris ↔ Orly / CDG / Disneyland | 50 / 60 / 75 | les leurs |

**Jamais écrits dans le code ni sur le serveur par nous** : il les pose. 
**Van Éco** (« tu fais pareil », ils ont Éco et Premium) : `options.van_eco`,
sous notre van, qui garde son prix et son nom. 7 places, 8 bagages.

| Case de l'admin | À écrire | Ce que ça donne |
|---|---|---|
| Passagers, au plus | 7 | |
| Jusqu'à 12 / 22 km | **vide** | |
| Jusqu'à 27 / 32 / 42 km | 85 / 90 / 95 | Versailles 85, Cergy 90, CDG – Disneyland 95 chez eux |
| Au-delà, par km | 2,65 | Beauvais 200 ; Beauvais–Disneyland 290 (200 chez eux) |
| Paris ↔ Orly | **vide** | 80 chez eux, notre van y est déjà à 80 |
| Paris ↔ CDG / Disneyland | 90 / 110 | les leurs |

Reste à décider : quels chauffeurs la font, et avec quel véhicule (le VTC a
ses propres exigences, à vérifier avant toute promesse).

## Les photos (2 janvier 2027)

« Une Toyota Corolla Break, ou bien Peugeot 508 ; et un van, Renault, Ford…
dans le même style que les photos que j'ai. » Une première 508 break de 2013 a
été refusée (« j'ai pas aimé cette photo-là ») : c'est la 508 de 2019 qui reste.

| Fichier | Véhicule | Auteur, licence | Source |
|---|---|---|---|
| `photos/vehicule-berline-eco.webp` | Peugeot 508 (2019) | Vauxford, CC BY-SA 4.0 | Wikimedia Commons, « 2019 Peugeot 508 GT-Line BlueHDi 1.5 (130 PS) Front.jpg » |
| `photos/vehicule-van-eco.webp` | Renault Trafic (2013) | M 93, CC BY 2.0 | flickr.com/photos/55391407@N03/9653172037 |

Usage commercial permis, auteur et modification à citer : l'écran des prix et
`/vehicules/#credits` le font. **Ne pas retirer ce crédit tant qu'elles servent.**
CC BY-SA : notre version de la 508 reste sous la même licence, le site non.

Détourées, passées en noir, plaque masquée, 508 retournée pour regarder du même
côté que les autres. Aucune marque n'est nommée au client : elle ne se promet pas.
