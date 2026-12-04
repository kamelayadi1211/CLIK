# CLIK

Un réseau social qui ne fait que trois choses : **messages**, **appels audio** et **appels vidéo**.
Tourne gratuitement sur Cloudflare (Workers + D1 + Durable Objects).

## Fonctions
- Vrai compte (pseudo + mot de passe), sessions par cookie
- Barre du bas : Messages · Découvrir · Reels · Profil (réglages via l’engrenage du profil)
- Profils : photo, bio, compteurs publications / abonnés / abonnements, publications photo
- Suivre / ne plus suivre (« Amis » quand c'est réciproque), bloquer / débloquer
- Stories (24 h) et reels (vidéos courtes, likes)
- Messages : texte, photos, messages vocaux, réactions, suppression pour tous, accusés de lecture, « écrit… »
- Appels audio et vidéo (WebRTC)
- Thème clair / sombre / auto, sons, notifications

## Installer
```bash
npm install
npx wrangler d1 create clik          # puis mets l'id dans wrangler.toml
npx wrangler d1 migrations apply clik --remote
npx wrangler deploy
```
Test local : `npx wrangler d1 migrations apply clik --local && npx wrangler dev`

## Studio (publications et stories)
Choisis une photo (ou « Texte seul »), puis ajoute des calques : texte (6 styles), stickers Y2K et emojis, mèmes, images et GIF, lieu, citations (@), musique (ta propre musique ou un extrait Apple Music), filtres. La photo reste en qualité d'origine : les calques sont rejoués par-dessus pour chaque spectateur.

## Qualité
Réglages → Qualité des envois : **Maximale** (par défaut, rien n'est compressé) ou **Normale**.
Pas de quota par personne. Fichiers envoyés par blocs de 8 Mo (jusqu'à 60 Mo par photo ou son, 400 Mo par vidéo).

## Changer de stockage plus tard (ton PC, R2…)
Les fichiers passent tous par les méthodes `begin / putPart / finish / getRange / deleteMedia` de la classe `Hub` dans `src/worker.js`. Pour les envoyer ailleurs, il suffit de remplacer ces méthodes.

## iPhone
Safari → Partager → « Sur l'écran d'accueil » : l'icône Y2K apparaît comme une application.

## Limites connues
- Les médias sont stockés dans un Durable Object (5 Go au total sur le plan gratuit de Cloudflare).
- Pas de relais TURN : certains appels en 4G peuvent échouer. Ajoute `TURN_URL`, `TURN_USERNAME`, `TURN_PASSWORD` avec `wrangler secret put`.
- Pas encore : changement de mot de passe, suppression de compte, mot de passe oublié.

Aucun secret dans ce dépôt.
