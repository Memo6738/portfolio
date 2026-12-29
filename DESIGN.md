# Portfolio de Mehmet Can Aslan

## Direction visuelle

Mehmet est formateur IA et technicien informatique freelance en Alsace. Ses visiteurs sont des particuliers, des professionnels, des recruteurs et des enseignants. La première vue donne son nom et ses deux métiers, puis permet de tester sa pédagogie. Le radar relie chaque outil à un exercice concret.

## Réglages

| Réglage | Valeur sur 10 | Intention |
| --- | --- | --- |
| DESIGN_VARIANCE | 6 | Deux compositions distinctes pour le radar et les services, dans la continuité du site |
| VISUAL_DENSITY | 4 | Une formation ou un service détaillé à la fois |
| MOTION_INTENSITY | 6 | La 3D répond au choix du visiteur et se met en pause à sa demande |

## Typographie

Geist pour les titres, le menu et les textes. Geist Mono pour les indications techniques courtes. Unbounded pour le monogramme MCA. Les trois polices sont locales. Le titre principal occupe trois lignes sur grand écran et s’équilibre sur téléphone. Le nom de Mehmet reste lisible au-dessus.

## Couleurs

Les valeurs de référence sont dans `style.css`. Les valeurs OKLCH ci-dessous sont arrondies.

| Usage | Valeur CSS | OKLCH |
| --- | --- | --- |
| Fond | `#06121e` | `oklch(17.8% 0.031 248.9)` |
| Texte principal | `#eef8ff` | `oklch(97.4% 0.014 238)` |
| Texte secondaire | `#b5ccdc` | `oklch(83.3% 0.034 238.2)` |
| Accent principal | `#76f5d6` | `oklch(88.9% 0.122 175.1)` |
| Texte sur fond clair | `#071522` | `oklch(19% 0.033 247.8)` |

Le choix actif commande la teinte du radar ou de la scène de service. Un libellé et un repère graphique confirment la sélection.

## Ombres et mouvement

Le halo reste derrière les objets. Un filet fin sépare les offres. Le radar pivote vers l’outil choisi et présente son emblème au centre. Les changements de texte durent entre 150 et 350 ms. Les transitions 3D entre sections restent en place. Conserver la pause, le son désactivé au départ et la préférence de réduction des animations.

## Composition et composants

- Sur ordinateur, réserver 43 % de la grille de l’accueil à la présentation et 57 % au radar. Le survol ou le focus remplace la présentation par l’atelier. La touche Échap ramène à la présentation.
- Jusqu’à 820 px inclus, garder le nom, les métiers et le radar à une position stable. La fiche de l’outil apparaît en dessous. Mica rejoint la barre du haut pour dégager le texte. Les commandes du son et du terminal passent dans le menu.
- Les services utilisent une liste dépliable et une scène 3D que l’on peut faire tourner ou décomposer. Sur téléphone, les cinq choix avec libellés précèdent le modèle et la description. Le premier choix est la formation.
- « Explorer le labo » ouvre cinq exercices locaux. Les boutons des services et de la galerie ciblent l’exercice associé. La demande reprend le sujet du service ou de l’exercice choisi. Mica conserve son propre contexte.
- Conserver les identifiants des sections, les sept liens vers les formations et les cinq identifiants de services. Les scènes et les liens de Mica s’en servent.

## Voix et limites

Écrire à la première personne, vouvoyer et illustrer chaque offre par un besoin précis. Présenter les simulations comme des exercices. Garder les tarifs sur devis. Éviter les promesses chiffrées, les références client non documentées et les portraits personnels. Préserver la galerie tant que son contenu reste en attente de validation.

## Accessibilité et vérifications

Prévoir des boutons nommés, des repères de focus, un usage tactile et une navigation par les flèches. Garder les actions accessibles indépendamment du survol. Vérifier la lisibilité à partir de 320 px, les deux côtés du seuil de 820 px, la réduction des animations et le passage de Mica ou d’un atelier au contact. Ne transmettre aucun message de test.

## Laboratoire interactif

Un atelier de poterie fictif à Haguenau relie les cinq exercices. La fenêtre accessible depuis `#labo` présente une seule tâche à la fois. Les couleurs signalent l’exercice actif et les coches signalent la progression. Le texte des démonstrations, les décisions et les corrections viennent de `assets/labo-cas.js`.

- Sur ordinateur, les choix et les conseils de Mica sont à gauche. La scène et le résultat se lisent à droite. Jusqu’à 880 px, l’objet précède les commandes et le résultat suit le conseil.
- Les objets changent avec les étapes de l’exercice. La rotation se pilote par glissement et par boutons. Sans WebGL, le symbole de Mica remplace la scène. Les cinq exercices restent accessibles. La vue ne se dessine que lorsque la fenêtre et la scène sont visibles.
- Les réponses sont fictives. Le quiz compte les réussites au premier essai. Mica s’appuie sur les corrections pour orienter le visiteur. La progression reste en mémoire tant que la page reste chargée.
- Contrôler la logique locale avec `node --test tests/labo.mjs`, puis vérifier la reprise depuis Mica, les changements d’onglet et les destinations du formulaire dans un navigateur.

## Radar guidé par projet

- Conserver les sept outils à leurs positions habituelles. En mode « Par projet », Mica occupe le centre du radar. La sélection d’un exemple ou la saisie d’une tâche révèle un parcours d’une à sept étapes. La couleur, le nom et le numéro identifient chaque étape.
- Le visiteur choisit une étape sur la trajectoire ou dans la liste. Une station hors du parcours ouvre sa fiche habituelle. Échap revient au choix du projet, puis à l’accueil. Le lien `#projet` ouvre directement le guide.
- Les suggestions sont locales. Le radar, la conversation et la fiche s’appuient sur les mêmes exercices. La phrase saisie ne va ni dans l’URL, ni dans le PDF, ni dans un service distant. Les demandes de prestation mènent aux services ou au contact.
- Le modèle 3D de Mica est chargé à la demande. En l’absence de WebGL, le portrait et les logos utilisent des tracés SVG. Les exercices restent utilisables au clavier et avec les animations interrompues.
- Lancer `node --test tests/guide.mjs tests/labo.mjs` après toute modification des parcours, des libellés ou des liens de la fiche.

## Entretien vocal sur le radar

- En mode « Par projet », « Parler à Mica » lance une conversation. Les saisies ordinaires et les quatre exemples conservent leur accès direct à une fiche. « Affiner avec Mica » reprend la proposition.
- Le navigateur vérifie la disponibilité de la dictée française embarquée. À défaut, le visiteur peut charger Vosk (environ 48 Mo) ou continuer par écrit. Aucune reconnaissance vocale distante. Le micro est mis en pause pendant la lecture et libéré à la fin, à l’arrêt, hors de la zone de dialogue ou quand le visiteur ouvre le panneau de Mica.
- Les transcriptions provisoires actualisent le tracé. Seules les réponses validées font avancer les questions. Le texte en cours et les retours en arrière restent en mémoire le temps du dialogue. Seuls les choix pédagogiques sont transmis à la fiche et au panneau de Mica.
- Les questions de `assets/entretien.js` ont leur voix et leurs repères de synchronisation dans `assets/voix/projet/`. Les extraits ont été générés localement avec la voix de Mica de `assets/mica-synth.js`. Le visiteur reçoit les courtes répliques utiles à son parcours. Les questions composées en direct utilisent la voix française locale de l’appareil quand elle est disponible.
- Tester avec `node --test tests/entretien.mjs tests/guide.mjs tests/labo.mjs`, puis contrôler les autorisations, l’arrêt, la reprise automatique, le parcours et sa fiche.

## Projets en plusieurs étapes

- Un projet peut être décrit en 1 200 caractères, à la voix ou au clavier. Mica s’appuie sur les réponses confirmées. Les formulations intermédiaires mettent uniquement le tracé à jour. Le bouton « Revenir » restaure les choix précédents.
- Pour chaque précision utile, `assets/mica-question.js` vérifie la disponibilité d’un modèle français déjà prêt dans le navigateur ou d’une copie locale déjà installée. Les questions proposées doivent être en français, reliées à ce que le visiteur a dit et différentes des précédentes. Le guide continue sans modèle en cas d’absence, de réponse inutilisable ou d’attente excessive.
- `assets/projet-libre.js` repère les tâches, les exclusions, la fréquence, le volume, la validation et les exceptions. Il compose aussi les questions locales. Les réponses affichées restent facultatives. Le visiteur peut préciser son projet librement et ouvrir le parcours dès qu’une première proposition existe.
- Le passage de la conversation au radar reste en mémoire dans la page. Les variantes des exercices et la fiche utilisent des catégories connues et des quantités bornées, sans reprise de la transcription. La fiche consacre une page à chaque groupe de trois étapes.
- Tester avec `node --test tests/*.mjs`. Contrôler aussi le passage de Mica au radar, les corrections, les voix disponibles, le retour arrière, le téléchargement et la pagination du PDF.

## Dernière mise à jour

23 décembre 2026 — Refonte de l’accueil et des cinq services. Contrôle dans Chrome sur ordinateur et en simulation mobile, avec vérification des liens du radar, des ateliers, de Mica et des interactions de la galerie.

27 décembre 2026 — Ajout du laboratoire et des accompagnements de Mica. Vérification du clavier, du mode sans WebGL et des cinq parcours avec Chrome en simulation mobile et sur ordinateur.

29 décembre 2026 — Ajout du radar guidé, de la fiche PDF locale et de la reprise du parcours avec Mica. Vérification dans Chrome sur ordinateur et en simulation mobile.

29 décembre 2026 — Entretien vocal sur le radar. Contrôle de la dictée Vosk sur trois extraits synthétiques en français, des échanges simulés dans Chrome, des commandes d’arrêt et de la saisie de secours.

29 décembre 2026 — Questions ouvertes, conservation des précisions au fil du dialogue et parcours jusqu’à sept outils. Essais de la connexion générative avec une interface simulée. La dictée et la voix françaises ont été testées séparément dans Chrome.
