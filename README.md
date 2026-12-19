# Mehmet Can Aslan

[Découvrir le portfolio](https://memo6738.github.io/portfolio/) · [Parler à Mica](https://memo6738.github.io/portfolio/?mica=1)

Le radar donne accès à sept formations en IA et en automatisation. Le simulateur permet de suivre le trajet d’une requête sur un réseau. Le CV, le téléphone et le profil LinkedIn se trouvent sur le site.

## Mica

Le guide répond immédiatement à partir des fiches du portfolio. La fonction **Activer l’IA** ajoute des réponses générées dans le navigateur. Les informations sur les tarifs et les disponibilités sont traitées par le guide. Les exemples générés peuvent contenir des erreurs.

- Au premier démarrage de l’IA, le navigateur télécharge [LFM2.5-350M QAD Q4_0](https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF) depuis Hugging Face, soit environ 220 Mo en plus du moteur [wllama](https://github.com/ngxson/wllama). Le fichier est vérifié puis conservé en cache si le navigateur le permet.
- Le micro nécessite une autorisation et charge la reconnaissance vocale en français. Pour lire une réponse inédite, le navigateur charge aussi la voix synthétique. [Crédits des composants vocaux](assets/voix/CREDITS.txt).
- Le modèle traite les questions sur l’appareil du visiteur. La conversation reste en mémoire et l’onglet retient le dernier sujet pour proposer de le reprendre. Le bouton de réinitialisation efface ce contexte.
- Si l’appareil manque de ressources ou si le téléchargement échoue, le guide reste disponible. Les visiteurs peuvent aussi préparer un message à copier dans LinkedIn ou appeler directement.

## Publication

Site statique servi par GitHub Pages à la racine de la branche `gh-pages`, sous le chemin `/portfolio/`. La branche `main` contient les sources du portfolio. La démo indépendante conserve sa propre adresse sur la branche publiée.

Pour tester le site en local, lancer `python -m http.server 8080 --bind 127.0.0.1` dans le dossier du dépôt et ouvrir [l’aperçu local](http://127.0.0.1:8080/). Le micro et le cache nécessitent HTTPS ou une adresse locale.
