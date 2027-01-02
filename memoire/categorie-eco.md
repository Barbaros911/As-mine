# La catégorie économique — prête, éteinte (2 janvier 2027)

Barbaros : « Étudie puis ajoute prudemment une troisième catégorie économique,
moins chère que les catégories existantes, avec tarif configurable. N'invente
aucun prix, ne publie rien sans validation. »

**Elle n'existe pour personne tant qu'il ne l'a pas réglée** dans Réglages →
Tarifs (« Vendre la Berline Éco sur le site »). Le nom « Berline Éco » est un
nom de travail (`NOM_ECO`, `prix.js`).

## Comment elle se pose

`options.eco` dans la ligne `grille_publique` : `actif`, `places` (1 à 4),
`tranches_centimes`, `au_dela_km_centimes`, `forfaits`. Aucune migration : la
colonne est du JSON et la vue la rend déjà. Décochée, elle n'est pas envoyée
du tout : la vue est lisible par tous, un brouillon le serait aussi.

`ecoValide()` (`prix.js`) la refuse si une case manque, ou si UN prix n'est pas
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

## Ce que Barbaros doit décider avant

Le nom ; les dix nombres ; 3 ou 4 passagers ; les bagages annoncés ; quels
chauffeurs la font, et avec quel véhicule (le VTC a ses propres exigences de
véhicule, à vérifier avant toute promesse) ; une photo.
