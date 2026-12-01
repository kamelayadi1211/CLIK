# Clik — version Cloudflare (gratuite)

Messages, appels audio et appels vidéo. Pas de feed.
Tout tourne sur le plan gratuit de Cloudflare : le site, les comptes, les messages en direct et la sonnerie des appels.

## Ce qu'il te faut
- Un compte Cloudflare (gratuit)
- Node.js 18 ou plus récent installé sur ton ordinateur : https://nodejs.org

## Mettre Clik en ligne (5 étapes)

Ouvre un terminal dans ce dossier, puis :

**1. Installer les outils**
```bash
npm install
```

**2. Te connecter à Cloudflare** (une page s'ouvre dans ton navigateur, clique sur « Allow »)
```bash
npx wrangler login
```

**3. Créer la base de données**
```bash
npx wrangler d1 create clik
```
La commande affiche un `database_id` (une longue suite de lettres et de chiffres).
Ouvre `wrangler.toml` et remplace `COLLE_ICI_L_ID_DE_TA_BASE` par cet identifiant.

**4. Créer les tables**
```bash
npm run db:init
```

**5. Mettre en ligne**
```bash
npm run deploy
```
À la fin, Wrangler affiche ton lien, du genre `https://clik.ton-nom.workers.dev`. C'est en ligne.

Pour mettre à jour plus tard, refais seulement `npm run deploy`.

## Tester sur ton ordinateur avant
```bash
npm run dev
```
Ouvre http://localhost:8787. Pour tester à deux : un navigateur normal + une fenêtre privée, avec deux comptes.

## Appels en 4G (relais TURN)
Les appels passent en direct entre les deux appareils. Sur certains réseaux (souvent la 4G), le direct est bloqué et l'appel échoue. Un serveur TURN sert de relais. Quand tu en as un (Cloudflare Realtime, Metered, Twilio…), ajoute ses identifiants :

```bash
npx wrangler secret put TURN_URL        # ex : turn:ton-serveur:3478,turns:ton-serveur:5349
npx wrangler secret put TURN_USERNAME
npx wrangler secret put TURN_PASSWORD
```
Puis `npm run deploy`.

## Limites du plan gratuit
Environ 100 000 requêtes par jour et 5 Go de données. Largement assez pour commencer.

## Ce qui marche
- Création de compte et connexion (mots de passe protégés)
- Recherche par pseudo
- Messages en temps réel, « écrit… », « Lu », statut en ligne
- Appels audio et vidéo 1 à 1 : sonnerie, répondre / refuser, micro et caméra, durée
- Historique des appels dans la discussion
- Ordinateur et téléphone, clair et sombre

## Fichiers
- `src/worker.js` : comptes, messages, relais des appels
- `migrations/0001_init.sql` : tables de la base
- `public/` : le site (HTML, CSS, JS, logo, icône)
- `wrangler.toml` : réglages Cloudflare
