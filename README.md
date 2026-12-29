# Mehmet Can Aslan

[Découvrir le portfolio](https://memo6738.github.io/portfolio/) · [Parler à Mica](https://memo6738.github.io/portfolio/?mica=1)

Le radar donne accès à sept formations en IA et en automatisation. Le simulateur permet de suivre le trajet d’une requête sur un réseau. Le CV, le téléphone et le profil LinkedIn se trouvent sur le site.

## Mica

[Essayer la discussion](https://memo6738.github.io/portfolio/?mica=discussion)

Pour essayer les questions de suivi, dites « Je tiens un restaurant et je voudrais plus de clients », puis « Le midi » et « Sur Instagram ». Une fois le brouillon affiché, « Finalement, plutôt le soir » modifie le créneau. Si une question sur les tarifs interrompt la discussion, « Reprendre mon projet » permet de revenir au sujet.

Mica choisit ses questions en fonction des informations déjà données. Le guide peut notamment aider à préciser un projet de site, une formation en équipe, une automatisation ou une publication. Il tient compte des formulations récentes pour limiter les répétitions. La commande « Répète » permet toujours de relire la dernière réponse à l’identique.

Dans le [mode par projet du radar](https://memo6738.github.io/portfolio/#projet), essayez « Je reçois 40 factures PDF par semaine dans Excel et je veux préparer des relances ». Demandez « Pourquoi cette question ? » ou « Un conseil ? ». Une suggestion n’est retenue qu’après confirmation. « On en est où ? » résume les points retenus et « Passer » permet de laisser une question de côté. Vous pouvez aussi corriger le tableur ou ajuster un délai déjà indiqué, par exemple « Deux jours de moins ».

Ces échanges fonctionnent aussi en mode guide, sans modèle génératif. Les précisions restent sur la page. Les questions restent visibles à l’écran.

Exemple de conversation à essayer dans l’ordre

1. « Je dois relancer un client qui ne répond plus à mon devis depuis dix jours. »
2. « Plus court et plus chaleureux. »
3. « En SMS. »

Mica peut également préparer un exemple de publication, comparer deux outils ou aider à préciser un besoin de dépannage. Les brouillons restent à relire. Aucune action commerciale n’est déclenchée par le chat.

Le mode guide combine le classement des questions, des règles de dialogue et des formulations adaptées à la tâche. Il peut se tromper ou mal comprendre une relance. La génération libre dépend de la présence d’un modèle local compatible. L’IA intégrée du navigateur peut reprendre jusqu’à quatre échanges récents sur le même sujet.

Un prénom communiqué dans la discussion, le métier et le brouillon en cours restent en mémoire sur la page. « Nouvelle discussion » efface ce contexte et les messages affichés. Seul l’identifiant du dernier sujet peut être repris dans le même onglet.

[Construire un parcours](https://memo6738.github.io/portfolio/?mica=parcours)

Mica peut décomposer une demande en plusieurs tâches et les relier aux formations du portfolio. Par exemple, essayez « Extraire mes factures dans Excel et automatiser les relances », puis « Sans Excel », « Étape suivante » ou « Mon récapitulatif ». Les suggestions et les consignes sont des exemples à tester avec des données fictives. Mica ne lit aucun document personnel et ne lance aucune automatisation. Le bouton Copier met le texte dans le presse-papiers de votre appareil.

[Essayer les sept mini-ateliers](https://memo6738.github.io/portfolio/?mica=ateliers)

Chaque défi part d’une situation fictive. Choisissez une réponse pour obtenir une explication et un prompt à copier, ou un scénario pour n8n. La progression reste en mémoire sur la page en cours et se remet à zéro avec « Nouvelle discussion ». Mica peut également adapter un exercice au métier et à l’objectif mentionnés dans la conversation.

Mica traite les questions sur l’appareil du visiteur. Il choisit le moteur automatiquement à l’ouverture du chat. Le site ne demande aucune clé d’API et ne lance aucun téléchargement de modèle de langage.

1. **IA du navigateur** utilise l’[API Prompt](https://developer.chrome.com/docs/ai/prompt-api) uniquement si le navigateur indique qu’un modèle est déjà disponible pour le français en entrée et en sortie.
2. **IA locale** relit la copie de LFM2.5-350M conservée par une ancienne version du site si elle existe encore. Le moteur vérifie l’intégrité du fichier avant de l’utiliser avec [wllama](https://github.com/ngxson/wllama). Aucun accès à un serveur de modèles n’est nécessaire.
3. **Guide du portfolio** associe un petit réseau de neurones local de classification aux fiches des services et des formations. Il peut adapter des exercices à un objectif. Il ne dispose pas d’un grand modèle de langage et ses réponses restent plus limitées.

Les informations de contact et les tarifs viennent du guide. Les exemples générés peuvent contenir des erreurs. La discussion reste en mémoire. L’onglet retient le dernier sujet pour proposer de le reprendre, et la réinitialisation efface ce contexte.

Sur téléphone, la voix est facultative. Pour dicter, le navigateur doit confirmer que le français est déjà disponible sur l’appareil et accepter le traitement local obligatoire. Sinon, vous pouvez continuer par écrit ou choisir de charger la dictée locale de 48 Mo.

Le bouton **Voix** du radar et du chat propose trois débits et trois modes de lecture. Le navigateur conserve les préférences pour les deux interfaces. Le champ « Essayez une phrase à vous » permet de tester un prénom ou un horaire. Le site ne conserve pas le texte de cet essai.

En **HD directe**, les boutons **Joie**, **Douceur** et **Curiosité** font écouter de courts exemples sans effacer votre texte. Le ton s’adapte automatiquement pendant la conversation. Des règles locales repèrent les salutations, les encouragements, les précautions, les questions et les précisions. Il peut arriver que le ton choisi ne corresponde pas à la nuance souhaitée.

Les deux modes HD modulent la hauteur, le rythme et le volume sur les voyelles et aux fins de phrase. Le calcul conserve la durée de lecture au débit choisi et recale les lèvres sur le son. Il fonctionne sur l’appareil avec les fichiers vocaux existants. En mode **Appareil**, le résultat dépend des réglages de hauteur et de volume que la voix locale accepte.

Dans les deux modes HD, **Respirations légères** ajoute parfois une brève inspiration de synthèse pendant une pause. Le navigateur vérifie la présence d’un silence et génère le souffle localement, sans accéder au micro. Le bouton **Exemple** permet de comparer la même réponse avec et sans cette option. Le réglage est mémorisé sur cet appareil. Les pauses entre les phrases tiennent compte de la ponctuation et du silence déjà enregistré. Elles peuvent modifier légèrement la durée totale d’une réponse sans retarder le premier mot.

- [**HD directe**](https://memo6738.github.io/portfolio/?mica=voix) est le mode par défaut. Le navigateur lit directement les 258 phrases enregistrées de Mica et assemble des extraits de cette même voix pour les phrases nouvelles. Les salutations sont enregistrées d’un seul tenant pour plus de 200 prénoms. Les variantes sans accents et quelques prénoms composés sont reconnus. Pour les autres phrases, Mica choisit des sons voisins en fonction du volume, du timbre et de la hauteur. Les pauses suivent la ponctuation. La page charge environ 8,6 Mo de sons, de repères et de données de prononciation. Ce sont les mêmes fichiers pour tous. Le prénom n’est jamais utilisé dans une adresse de téléchargement. Une fois la page prête, la lecture fonctionne hors connexion, sans installation. Certains mots ou prénoms peuvent sonner moins naturellement. Le texte complet reste visible. Certaines questions du radar sont raccourcies à l’oral. En cas d’incompatibilité, le bouton **Appareil** permet de choisir une voix locale.
- **Appareil** utilise les voix françaises que le navigateur déclare locales. Le choix automatique privilégie les voix signalées comme enrichies.
- **HD continue** utilise le modèle complet pour une intonation plus fluide sur les phrases inédites. Le bouton « Activer HD continue » charge trois fichiers fixes de 64 Mo au total, à la demande. Les 258 extraits restent disponibles. Pour le reste, le navigateur synthétise la réponse sur place. La préparation peut durer plus longtemps que la lecture. En cas d’échec, la réponse reste à l’écran, sans changement de voix.

Le navigateur peut libérer son espace de stockage. Le bouton « Retirer la voix de cet appareil » permet aussi de supprimer le moteur. Une installation antérieure de 110 Mo reste utilisable telle quelle. Aucune mise à jour de la voix n’est nécessaire dans ce cas.

La commande `node scripts/voix-compacte.mjs` produit le paquet compact à partir des composants d’origine. La suite `node --test tests/*.mjs` vérifie que le modèle reconstitué et le timbre de Mica sont identiques aux originaux.

Le micro nécessite une autorisation. Sur ordinateur, la reconnaissance du français se charge à la demande. Les questions, les réponses et le son de la discussion restent sur l’appareil. Voir les [crédits des composants vocaux](assets/voix/CREDITS.txt).

## Publication

Site statique servi par GitHub Pages à la racine de la branche `gh-pages`, sous le chemin `/portfolio/`. La branche `main` contient les sources du portfolio. La démo indépendante conserve sa propre adresse sur la branche publiée.

Pour tester le site en local, lancer `python -m http.server 8080 --bind 127.0.0.1` dans le dossier du dépôt et ouvrir [l’aperçu local](http://127.0.0.1:8080/). Le micro et le cache nécessitent HTTPS ou une adresse locale.
