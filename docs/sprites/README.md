# Pack de sprites du musée de Roberto

L’équipe a validé le style de ce pack le 3 décembre 2026 ([H1](../../TASKS.md#h1-concept-et-parcours)). Les emprises des œuvres et les noms des raretés restent provisoires. Tous les sprites sont dessinés en code dans [generer-sprites.js](../../tools/sprites/generer-sprites.js). Après une modification, relancer le script pour régénérer les PNG et les aperçus. Il n’a aucune dépendance.

```powershell
node tools/sprites/generer-sprites.js
```

## Format

- Une case mesure 16 × 16 pixels. Le jeu l’affiche à 32 × 32 pixels, avec `image-rendering: pixelated`.
- La vue est la même pour tout le pack : on voit le dessus des objets et une partie de leur façade. La lumière vient du haut à gauche et les ombres simples tombent en bas à droite.
- La palette commune réunit des tons bois, crème et gris doux, avec des couleurs d’accent pour reconnaître les inventions. Elle est définie en tête du script. Le pack n’utilise ni dégradé ni anticrénelage. Seuls l’ombre portée et le verre utilisent un aplat translucide unique.
- Les sols, murs, portes et cases verrouillées remplissent leur tuile. Les coffres, le socle, les œuvres et les icônes ont un fond transparent.

## Fichiers (`public/sprites/`)

| Fichier | Rôle |
| --- | --- |
| `sol-salle.png` | Parquet crème clair. Ses aboutements décalés permettent de répéter la tuile. |
| `sol-couloir.png` | Dalles de pierre grise. Les joints se raccordent en ligne ou en colonne. |
| `case-verrouillee.png` | Sol sombre hachuré avec un cadenas. |
| `mur.png`, `mur-angle-gauche.png`, `mur-angle-droit.png` | Mur avec chaperon en bois, enduit crème et lambris. |
| `porte-entree.png` | Porte ouverte, plaque dorée et tapis vert. |
| `coffre-{commun,rare,legendaire}-{ferme,ouvert}.png` | Coffres en bois, bleu argenté ou violet et or. Les deux états gardent le même corps, sur les lignes 8 à 13. |
| `socle-vide.png` | Socle bas avec plaque dorée. Chaque œuvre repose sur ce même socle. |
| `icone-piece.png`, `icone-etoile.png` | Icônes de 8 × 8 pixels. |
| `oeuvre-*.png` | Une œuvre par élément marqué #1. |
| `sprites.json` | Correspondance entre l’identifiant, le fichier, la référence de la liste, l’objet dessiné et l’emprise. |

Les noms de raretés `commun`, `rare` et `legendaire` sont provisoires. L’équipe doit encore fixer les raretés dans [H6](../../TASKS.md#h6-mécanique-casino).

## Œuvres

La [liste annotée](../liste-inventions_annote.md) ne précise aucune emprise. Les 39 œuvres ont donc une version provisoire sur une case de 16 × 16 pixels. Le script ne produit pas encore d’œuvre de 2 × 1 cases. Il faudra ajouter un socle de 32 × 16 pixels quand l’équipe aura fixé les emprises.

Dans `sprites.json`, `H` désigne un jalon historique de 2006 à 2026 et `F` un souvenir fictif de 2026 à 2046. Le numéro correspond à la position dans la liste. Chaque entrée décrit aussi l’objet dessiné. Le dessin suit l’élément « À exposer » de la liste ou le résume en une silhouette lisible.

## Aperçus (`docs/sprites/`)

- `apercu-grille-5x5-x4.png` et `apercu-grille-5x5-x2.png` montrent une salle de 5 × 5 cases, sans lissage. On y voit les murs et la porte d’entrée, un couloir qui descend de la porte puis traverse la salle sur trois cases, des cases verrouillées, trois coffres, un socle vide et huit œuvres.
- `planche-sprites-x4.png` réunit tous les sprites. Leur ordre est donné dans `planche-ordre.txt`.
