# Images du tchat

Les images JPEG sont redimensionnées sur l'appareil, puis stockées en attente pendant leur contrôle. Les messages, y compris les messages privés, ne les exposent qu'après publication. Les images refusées perdent leur contenu. Les images en attente depuis plus de 14 jours sont supprimées lors d'un nouvel envoi ou de la consultation de la file.

La file de modération se trouve sur `/moderation/images-interface` sur le worker. Elle accepte une clé réservée à cette file, `TCHAT_IMAGES_MODERATION_CLE`, indépendante de `ADMIN_CLE`. Les images incertaines, celles en attente après une erreur et celles signalées y sont présentées. La clé doit être longue et aléatoire, configurée comme secret Cloudflare, et n'est pas conservée par la page.

Le contrôle automatique utilise `OPENAI_API_KEY` (secret) et `TCHAT_IMAGE_VISION_MODEL` (modèle vision compatible avec Responses). Le service tiers reçoit les images, y compris celles des conversations privées. L'absence de configuration, une panne, un refus du modèle ou une réponse mal formée place l'image en attente. L'utilisation du modèle de vision peut avoir un coût ; vérifier les conditions et le budget du compte choisi.

Par défaut, même une image acceptée par le contrôle automatique attend une validation humaine. `TCHAT_IMAGES_AUTO=oui` permet de publier automatiquement les images acceptées, uniquement après avoir évalué les seuils sur des images représentatives : captures de jeu, images légitimes difficiles, contenus sexuels, insultes lisibles ou masquées, langues, texte incliné et petites polices. Une évaluation avec un vrai fournisseur est indispensable ; les modèles et la lecture du texte peuvent se tromper. Les tests locaux utilisent un fournisseur simulé et ne mesurent pas la fiabilité du filtrage.

Pour lancer les tests :

```sh
node worker/test/tchat-image-controle.test.mjs
node worker/test/tchat-image-routes.test.mjs
node worker/test/tchat-image-http.test.mjs
npm run typecheck
```
