# GreenSkill
## Description

Le but de ce défi est de produire un ou plusieurs skills d'IA permettant, lors du développement d'un logiciel ou sa maintenance, de détecter et corriger des structures de code qui provoquent de la surconsommation de ressources (mémoire, cycles CPU, entrées/sorties, etc.). Par exemple, le skill permettra de détecter des boucles de concaténation de chaînes au lieu d'un StringBuilder en C#, ou bien des appels en boucle à un service web, etc. Le skill visé doit permettre de détecter et corriger les structures du code développé dans le cadre de la réponse au sujet national.

## Elements attendus

Le livrable est un skill d'IA. Le skill est à prendre au sens de l'IA Claude ; il s'agit d'un ensemble de compétences qu'on décrit à l'IA et qui les stocke sous forme de fichiers, de façon à les réappliquer à chaque fois qu'elle a besoin. Dans notre cas, il s'agira d'une compétence apprise à l'IA sur l'optimisation de l'impact écologique du code, et que Claude activera à chaque fois qu'on lui dit "réduis la consommation de [telle portion de code]" ou qu'on appelle explicitement le skill avec une commande de type "/greenskill-analyser".

## Mode de restitution

La restitution devra montrer comment le skill d'IA a permis de détecter des problèmes de performance de code dans un ou plusieurs projets open source, avec une évaluation du coût en token vs le gain obtenu sur la consommation du code.