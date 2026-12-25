# Sécurité de Clik

Ce que le code fait déjà :
- Mots de passe : PBKDF2-SHA256 (100 000 tours) + sel, jamais stockés en clair, jamais renvoyés.
- Sessions : cookie `HttpOnly` + `Secure` + `SameSite=Lax`; en base on ne garde que l'empreinte SHA-256 du jeton (préfixe `h1:`).
- Connexion : blocage après 10 échecs par pseudo ou 30 par réseau (15 min), partagé en base; même durée de calcul si le pseudo n'existe pas; mots de passe trop faibles refusés.
- Requêtes venant d'un autre site (POST/WebSocket) refusées si l'en-tête `Origin` n'est pas Clik.
- En-têtes : HSTS, CSP stricte (`script-src 'self'`, aucun script en ligne), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP.
- Base D1 : accessible uniquement par le Worker (aucun port ouvert, aucune URL publique); toutes les requêtes SQL sont paramétrées.
- Médias : identifiants de 32 caractères aléatoires, servis en `nosniff` + `sandbox`.
- Aucun secret dans le dépôt (SMTP et clés : secrets Cloudflare uniquement).

À faire côté propriétaire : double authentification (2FA) sur Cloudflare et GitHub, mot de passe unique et long, ne jamais partager le mot de passe d'application Gmail.
Signaler une faille : écrire à l'équipe via l'app (Paramètres → Aide).
