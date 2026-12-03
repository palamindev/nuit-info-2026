# Consignes pour les agents

## Prendre en charge une étape

1. Lire [le sujet national](docs/Sujet.md) et les [consignes des défis](docs/defis/) concernés. Ouvrir [PLAN.md](PLAN.md) pour repérer la première étape disponible, puis [architecture.md](architecture.md) et [specs.md](specs.md) pour connaître les interfaces et les vérifications attendues.
2. Vérifier les décisions liées à l’étape dans [TASKS.md](TASKS.md). L’équipe décide du nom, du contenu, de la narration, du design et des mécaniques. Une proposition reste en attente jusqu’à un retour humain. Consigner ce retour et l’appliquer, même s’il remplace un choix documenté ou déjà développé. Mettre à jour le plan et les spécifications concernés. Si une demande semble en conflit avec le règlement, présenter le point précis à l’équipe.
3. En attente d’un arbitrage, avancer sur le socle, les tests avec des fixtures ou un autre chantier disponible. Indiquer le choix qui manque et l’étape qu’il bloque. Les fixtures servent à vérifier les interfaces avant intégration des contenus validés.

## Développer et vérifier

- Utiliser Node.js, Express, JavaScript, HTML et CSS. Garder le catalogue et les actions communs aux deux rendus. Vérifier le contrat HTTP si une route, un formulaire, le rendu ou la persistance change.
- Suivre les critères de [specs.md](specs.md). Lancer `npm test` une fois le socle en place. Pour un parcours web, le rejouer dans un navigateur. Pour curl, exécuter la commande officielle à la racine et les commandes touchées. Sur Windows, utiliser `curl.exe`.
- Reporter dans [PLAN.md](PLAN.md) les étapes effectivement terminées. Indiquer la version vérifiée, les résultats et les cas qui restent à essayer. Pour une remise, assembler les pièces et les instructions de reproduction. L’équipe valide le rendu, effectue les dépôts et envoie les courriels.
