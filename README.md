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

## Limites connues
- Les médias sont stockés dans un Durable Object (1,5 Mo max par photo ou vocal, 10 Mo par vidéo).
- Pas de relais TURN : certains appels en 4G peuvent échouer. Ajoute `TURN_URL`, `TURN_USERNAME`, `TURN_PASSWORD` avec `wrangler secret put`.
- Pas encore : changement de mot de passe, suppression de compte, mot de passe oublié.

Aucun secret dans ce dépôt.
