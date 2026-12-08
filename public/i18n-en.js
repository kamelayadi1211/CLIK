// English layer for Clik. Active only when the language is English: it translates the interface text
// (exact phrases + a few patterns) as it appears on screen. Messages, names and captions are never touched.
(function () {
  let lang = 'fr';
  try { lang = localStorage.getItem('clik-lang') || ((navigator.language || 'fr').slice(0, 2) === 'en' ? 'en' : 'fr'); } catch {}
  if (lang !== 'en') return;

  const D = {
    '8 caractères minimum': '8 characters minimum', 'Afficher le mot de passe': 'Show password', 'Annuler': 'Cancel',
    'Appel en cours': 'Ongoing call', 'Appel vidéo': 'Video call', 'Appel vidéo entrant': 'Incoming video call',
    'Appel audio': 'Audio call', 'Appel audio entrant': 'Incoming audio call', 'Appel…': 'Calling…', 'Appel… (hors ligne)': 'Calling… (offline)',
    'Choisis une discussion pour commencer.': 'Pick a conversation to start.', 'Code reçu par e-mail': 'Code received by email',
    'Connecte-toi pour retrouver tes discussions.': 'Log in to get your conversations back.', 'Content de te revoir': 'Good to see you again',
    'Couper la caméra': 'Turn camera off', 'Couper le micro': 'Mute microphone', 'Débloquer': 'Unblock', 'Découvrir': 'Discover',
    'Enregistrer un message vocal': 'Record a voice message', 'Envoyer': 'Send', 'Envoyer le vocal': 'Send voice message',
    'Envoyer une photo': 'Send a photo', 'Mot de passe': 'Password', 'Mot de passe oublié ?': 'Forgot password?', 'Mot de passe oublié': 'Forgot password',
    'Plus d’options': 'More options', 'Précédent': 'Previous', 'Précédente': 'Previous', 'Suivant': 'Next', 'Suivante': 'Next',
    'Retour à la connexion': 'Back to log in', 'Répondre': 'Reply', 'Répondre à la story': 'Reply to story', 'Répondre…': 'Reply…',
    'Ton nom': 'Your name', 'Tu as bloqué cette personne.': 'You blocked this person.', 'Voir': 'View', 'Voir le profil': 'View profile',
    'Connexion': 'Log in', 'Inscription': 'Sign up', 'Discussions': 'Chats', 'Fermer': 'Close', 'Message': 'Message', 'Messages': 'Messages',
    'Navigation': 'Navigation', 'Nom': 'Name', 'Photo': 'Photo', 'Profil': 'Profile', 'Pseudo': 'Username', 'Publication': 'Post',
    'Raccrocher': 'Hang up', 'Rechercher': 'Search', 'Reels': 'Reels', 'Refuser': 'Decline', 'Retour': 'Back', 'Se connecter': 'Log in', 'Story': 'Story',
    ' dans ton navigateur pour appeler.': ' in your browser to call.', ' et la caméra': ' and the camera', ' · Envoyé': ' · Sent', ' · envoi…': ' · sending…',
    'A aimé': 'Liked', 'A répondu à ta story': 'Replied to your story', 'Abonne-toi pour voir ses publications.': 'Follow to see their posts.',
    'Abonné': 'Following', 'Abonnés': 'Followers', 'Abonnements': 'Following', 'Accepté': 'Accepted', 'Accepter': 'Accept', 'Activité': 'Activity',
    'Agrandir la photo': 'Enlarge photo', 'Ajoute d’abord Clik à l’écran d’accueil': 'First add Clik to your home screen',
    'Ajoute ton e-mail pour ne jamais perdre l’accès.': 'Add your email so you never lose access.',
    'Ajoute une bio pour te présenter.': 'Add a bio to introduce yourself.', 'Ajoute une légende': 'Add a caption', 'Ajoute une légende (facultatif)': 'Add a caption (optional)',
    'Ajouter un commentaire…': 'Add a comment…', 'Ajouter un statut': 'Add a status', 'Ajouter une chanson': 'Add a song', 'Ajouter une story': 'Add a story',
    'Annuler la réponse': 'Cancel reply', 'Aperçu': 'Preview', 'Archive des stories': 'Story archive', 
    'Aucun abonnement pour l’instant.': 'Not following anyone yet.', 'Aucun abonné pour l’instant.': 'No followers yet.',
    'Aucun commentaire. Écris le premier.': 'No comments. Write the first one.', 'Aucun reel pour l’instant. Sois le premier à publier !': 'No reels yet. Be the first to post!',
    'Aucune demande en attente.': 'No pending requests.', 'Aucune discussion avec ce nom.': 'No chat with that name.', 'Aucune discussion pour l’instant.': 'No conversations yet.',
    'Aucune publication.': 'No posts.', 'Aucune story archivée': 'No archived stories', 'Aujourd’hui': 'Today', 'Hier': 'Yesterday',
    'Autorise ce dont Clik a besoin pour que tout marche sans te demander à chaque fois. Tu peux tout changer plus tard.': 'Allow what Clik needs so everything works without asking every time. You can change it all later.',
    'Autorise le micro': 'Allow the microphone', 'Autorise le micro pour envoyer un vocal.': 'Allow the microphone to send a voice message.',
    'Autorisé': 'Allowed', 'Bienvenue sur Clik': 'Welcome to Clik', 'Bloquées': 'Blocked', 'Caméra': 'Camera', 'Ce compte est privé': 'This account is private',
    'Ce navigateur ne gère pas les vocaux.': 'This browser doesn’t support voice messages.', 'Ce navigateur ne permet pas les appels. Ouvre Clik en https.': 'This browser doesn’t allow calls. Open Clik over https.',
    'Ce que Clik peut utiliser': 'What Clik can use', 'Cette discussion': 'This chat',
    'Changer d’e-mail': 'Change email', 'Changer la photo': 'Change photo', 'Changer le mot de passe': 'Change password', 'Changer': 'Change',
    'Chargement…': 'Loading…', 'Chargement': 'Loading', 'Cherche quelqu’un pour voir son profil.': 'Search for someone to see their profile.',
    'Chercher un pseudo ou un nom': 'Search a username or name', 'Chercher une chanson': 'Search a song', 'Chercher une discussion': 'Search chats',
    'Choisir une photo ou une vidéo': 'Choose a photo or video', 'Choisir une vidéo': 'Choose a video', 'Choisis une vidéo.': 'Choose a video.',
    'Choisis qui peut voir tes stories « Amis proches ». Ces personnes ne sont pas prévenues.': 'Choose who can see your “Close friends” stories. They aren’t notified.',
    'Clik · messages, appels audio et vidéo': 'Clik · messages, audio and video calls', 'Code à 6 chiffres': '6-digit code', 'Compte privé': 'Private account',
    'Comptes bloqués': 'Blocked accounts', 'Confirmé': 'Confirmed', 'Connexion impossible. Le réseau bloque peut-être l’appel.': 'Can’t connect. The network may be blocking the call.',
    'Connexion…': 'Connecting…', 'Crée ton compte': 'Create your account', 'Créer mon compte': 'Create my account',
    'Demande envoyée': 'Request sent', 'Demandes d’abonnement': 'Follow requests', 'Discussion détachée': 'Chat unpinned', 'Discussion épinglée': 'Chat pinned',
    'Détacher': 'Unpin', 'Détacher du haut de la liste': 'Unpin from the top', 'Débloqué': 'Unblocked',
    'E-mail confirmé ✓': 'Email confirmed ✓', 'E-mail de récupération': 'Recovery email', 'Adresse e-mail': 'Email address',
    'Elle disparaîtra de ton profil.': 'It will disappear from your profile.', 'Elle disparaîtra pour tout le monde.': 'It will disappear for everyone.', 'Il disparaîtra pour tout le monde.': 'It will disappear for everyone.',
    'Entre le code': 'Enter the code', 'Entre le code reçu par e-mail et choisis un nouveau mot de passe.': 'Enter the code you received by email and choose a new password.',
    'Envoi…': 'Sending…', 'Envoyer le code': 'Send code', 'Erreur réseau.': 'Network error.', 'Fond de la discussion': 'Chat background', 'Français': 'Français',
    'Installe l’app': 'Install the app', 'Installer sur l’iPhone': 'Install on iPhone', 'J’aime': 'Likes', 'J’aime reçus': 'Likes received',
    'Les j’aime, commentaires et nouveaux abonnés apparaîtront ici.': 'Likes, comments and new followers will show up here.',
    'Légende': 'Caption', 'Légende modifiée': 'Caption updated', 'Maximale : aucune perte. Normale : plus léger.': 'Maximum: no loss. Normal: lighter.',
    'Message supprimé': 'Message deleted', 'Messages précédents': 'Earlier messages', 'Messages, appels et activité, même quand Clik est fermé': 'Messages, calls and activity, even when Clik is closed',
    'Micro ou caméra introuvable.': 'Microphone or camera not found.', 'Micro, caméra, notifications': 'Microphone, camera, notifications',
    'Modifier la légende': 'Edit caption', 'Modifier la story': 'Edit story', 'Modifier le profil': 'Edit profile', 'Modifier mon statut': 'Edit my status', 'Modifier': 'Edit',
    'Mot de passe actuel': 'Current password', 'Mot de passe changé. Tes autres appareils sont déconnectés.': 'Password changed. Your other devices are logged out.',
    'Notifications activées': 'Notifications on', 'Notifications refusées dans les réglages du téléphone.': 'Notifications were denied in your phone settings.',
    'Nouveau mot de passe': 'New password', 'Ouvrir la publication': 'Open post', 'Ouvrir la story': 'Open story', 'Pas de réponse.': 'No answer.',
    'Pas encore ajouté, ton compte n’est pas protégé': 'Not added yet, your account isn’t protected', 'Pas encore de publication. Partage ta première photo.': 'No posts yet. Share your first photo.',
    'Personne ne te suit encore.': 'Nobody follows you yet.', 'Personne n’a encore vu cette story.': 'Nobody has seen this story yet.', 'Personne n’est bloqué.': 'Nobody is blocked.',
    'Personne à suggérer pour l’instant. Invite tes amis sur Clik !': 'No suggestions yet. Invite your friends to Clik!', 'Photo illisible. Essaie une image JPEG ou PNG.': 'Can’t read this photo. Try a JPEG or PNG image.',
    'Photos et vidéos': 'Photos and videos', 'Plus tard': 'Later', 'Pour les appels vidéo et les photos dans les stories': 'For video calls and photos in stories',
    'Pour les messages vocaux et les appels': 'For voice messages and calls', 'Pour tes stories réservées': 'For your close-friends stories',
    'Protège ton compte': 'Protect your account', 'Préparation…': 'Preparing…', 'Pseudo ou e-mail': 'Username or email', 'Publication détachée': 'Post unpinned',
    'Publier un reel': 'Post a reel', 'Publié': 'Posted', 'Qualité des envois': 'Upload quality', 'Quelques mots sur toi': 'A few words about you', 'Qui peut la voir': 'Who can see it',
    'Recherche indisponible pour l’instant.': 'Search is unavailable right now.', 'Recherche…': 'Searching…', 'Reel publié': 'Reel posted', 'Refusé': 'Denied',
    'Refusé : à changer dans les réglages du téléphone': 'Denied: change it in your phone settings', 'Retirer la photo': 'Remove photo',
    'Retrouve toutes tes anciennes stories': 'Find all your past stories', 'Rien pour l’instant': 'Nothing yet', 'Rien trouvé.': 'Nothing found.',
    'Rien à autoriser : Clik te laisse choisir tes photos à chaque fois.': 'Nothing to allow: Clik lets you pick your photos each time.', 'Rien à faire': 'Nothing to do',
    'Réagir': 'React', 'Réagir ': 'React ', 'Réglages': 'Settings', 'Répondre à ': 'Reply to ', 'Réponse envoyée': 'Reply sent', 'Réseau indisponible.': 'Network unavailable.', 'Résultats': 'Results',
    'Safari, bouton Partager, puis « Sur l’écran d’accueil ». L’icône Y2K apparaît comme une vraie application.': 'Safari, Share button, then “Add to Home Screen”. The Y2K icon shows up like a real app.',
    'Se déconnecter': 'Log out', 'Seuls tes abonnés acceptés voient tes publications': 'Only approved followers see your posts',
    'Si ce compte a un e-mail confirmé, un code vient d’être envoyé.': 'If this account has a confirmed email, a code has just been sent.',
    'Son des messages': 'Message sounds', 'Statut publié pour 24 h': 'Status posted for 24 h', 'Statut retiré': 'Status removed', 'Story modifiée': 'Story updated',
    'Story publiée pour 24 h': 'Story posted for 24 h', 'Studio indisponible. Vérifie ta connexion.': 'Studio unavailable. Check your connection.', 'Suivre en retour': 'Follow back',
    'Supprimer': 'Delete', 'Supprimer ce reel ?': 'Delete this reel?', 'Supprimer cette publication ?': 'Delete this post?', 'Supprimer cette story ?': 'Delete this story?',
    'Supprimer mon compte': 'Delete my account', 'Supprimer pour toujours': 'Delete forever', 'Supprimer pour tous': 'Delete for everyone', 'Ta story': 'Your story',
    'Te suit': 'Follows you', 'Terminé': 'Done', 'Tes stories restent ici après leurs 24 h, rien n’est perdu.': 'Your stories stay here after 24 h, nothing is lost.', 'Thème': 'Theme',
    'Ton compte est privé': 'Your account is private', 'Ton compte est public': 'Your account is public', 'Ton statut': 'Your status', 'Tous mes abonnés': 'All my followers',
    'Tout sera effacé : messages, photos, stories, reels, abonnés. Impossible de revenir en arrière.': 'Everything will be erased: messages, photos, stories, reels, followers. This can’t be undone.',
    'Trouver quelqu’un': 'Find someone', 'Tu as bloqué cette personne. Elle ne peut plus t’écrire ni t’appeler.': 'You blocked this person. They can no longer message or call you.',
    'Tu as répondu à sa story': 'You replied to their story', 'Un mot ou une chanson, pendant 24 h': 'A word or a song, for 24 h',
    'Un mot, une humeur, une chanson. Il disparaît au bout de 24 h.': 'A word, a mood, a song. It disappears after 24 h.',
    'Vidéo encore trop lourde. Choisis une vidéo plus courte.': 'Video still too heavy. Choose a shorter one.', 'Vidéo illisible dans ce navigateur.': 'Can’t read this video in this browser.',
    'Vidéo indisponible.': 'Video unavailable.', 'Vidéo trop lourde (400 Mo maximum).': 'Video too heavy (400 MB maximum).', 'Vidéo trop lourde. Choisis une vidéo plus courte.': 'Video too heavy. Choose a shorter one.',
    'Vérifier': 'Verify', 'a accepté ta demande': 'accepted your request', 'a aimé ta publication': 'liked your post', 'a aimé ta story': 'liked your story', 'a aimé ton reel': 'liked your reel',
    'a commencé à te suivre': 'started following you', 'a commenté : ': 'commented: ', 'a commenté ta publication : ': 'commented on your post: ', 'a commenté ton reel : ': 'commented on your reel: ',
    'ton_pseudo ou toi@mail.com': 'your_username or you@mail.com', 't’a cité dans une publication': 'mentioned you in a post', 't’a cité dans une story': 'mentioned you in a story',
    't’appelle': 'is calling you', 'veut s’abonner à ton compte': 'wants to follow your account', 'vidéo': 'video', 'À quoi tu penses ?': 'What’s on your mind?', 'Ça prend dix secondes.': 'Takes ten seconds.', 'Ça sonne…': 'Ringing…',
    'Écris ton mot de passe pour confirmer': 'Type your password to confirm', 'Écris ton pseudo ou ton e-mail, on t’envoie un code.': 'Type your username or email, we’ll send you a code.',
    'Épingler en haut de la liste': 'Pin to the top of the list', 'Épingler sur mon profil': 'Pin to my profile', 'Épinglée': 'Pinned', 'Épinglée en haut de ton profil': 'Pinned to the top of your profile',
    'à l’instant': 'just now', '● en ligne': '● online', '❤️ Story aimée': '❤️ Story liked', '🔒 Privé': '🔒 Private',
    'Actions': 'Actions', 'Activer': 'Turn on', 'Ami proche': 'Close friend', 'Amis proches': 'Close friends', 'Auto': 'Auto', 'Autorisations': 'Permissions', 'Autoriser': 'Allow',
    'Bio': 'Bio', 'Bloquer': 'Block', 'Cacher': 'Hide', 'Commentaires': 'Comments', 'Commenter': 'Comment', 'Couleur': 'Color',
    'Enregistrer': 'Save', 'Envoi impossible.': 'Couldn’t send.', 'Indisponible': 'Unavailable', 'Indisponible ici': 'Unavailable here', 'Langue': 'Language', 'Lecture impossible.': 'Can’t play.',
    'Maximale': 'Maximum', 'Message vocal': 'Voice message', 'Microphone': 'Microphone', 'Musique': 'Music', 'Normale': 'Normal', 'Notification': 'Notification', 'Notifications': 'Notifications',
    'Nouveau reel': 'New reel', 'Nouvelle discussion': 'New chat', 'Nouvelle publication': 'New post', 'Photo illisible.': 'Can’t read this photo.',
    'Publications': 'Posts', 'Publier': 'Post', 'Retirer': 'Remove', 'Retour au profil': 'Back to profile', 'Son': 'Sound', 'Statut': 'Status',
    'Suggestions': 'Suggestions', 'Suivre': 'Follow', 'Texte': 'Text', 'Tout autoriser': 'Allow all', 'Vocal trop court.': 'Voice message too short.',
    'Vues': 'Views', 'Écouter': 'Play', 'Mode test, code : ': 'Test mode, code: ',
    'Ajoute ton e-mail pour ne jamais perdre l’accès à ton compte et pouvoir changer ton mot de passe si tu l’oublies. On t’envoie un code pour vérifier que c’est bien toi.': 'Add your email so you never lose access to your account and can reset your password if you forget it. We’ll send you a code to check it’s you.',
    'Cette personne ne pourra plus t’écrire, t’appeler ni voir ton profil. Vous ne serez plus abonnés l’un à l’autre. Tu pourras la débloquer dans les réglages.': 'This person won’t be able to message you, call you or see your profile. You will no longer follow each other. You can unblock them in settings.',
    'Adresse e-mail': 'Email address',
        'ton_pseudo': 'your_username', 'toi@mail.com': 'you@mail.com', 'Mise à jour en cours…': 'Updating…', 'Clik est à jour ✓': 'Clik is up to date ✓',
    // studio
    'Abandonner cette création ?': 'Discard this creation?', 'Ajoute du texte ou un sticker.': 'Add some text or a sticker.',
    'Ajoute une autre photo, un autocollant ou un GIF de ton appareil. Un GIF reste animé.': 'Add another photo, a sticker or a GIF from your device. A GIF stays animated.',
    'Ajouter': 'Add', 'Ajouter ma propre musique (mp3, m4a…)': 'Add my own music (mp3, m4a…)', 'Aucun résultat.': 'No results.',
    'Ce fichier audio n’est pas pris en charge.': 'This audio file isn’t supported.', 'Ce fichier n’est pas une photo ou une vidéo.': 'This file isn’t a photo or a video.',
    'Changer de style': 'Change style', 'Chercher quelqu’un': 'Find someone', 'Chercher une chanson ou un artiste': 'Search a song or artist', 'Choisir une image ou un GIF': 'Choose an image or GIF',
    'Choisis d’abord une photo, une vidéo ou « Texte seul ».': 'First choose a photo, a video or “Text only”.',
    'Choisis un fond, puis ajoute des mots, des stickers, des mèmes, des images, un lieu, des gens et de la musique.': 'Choose a background, then add words, stickers, memes, images, a place, people and music.',
    'Citer quelqu’un': 'Mention someone', 'Crée ta publication': 'Create your post', 'En bas': 'Bottom', 'En haut': 'Top', 'Envoi de la musique…': 'Uploading music…', 'Envoi des images…': 'Uploading images…',
    'Images et GIF': 'Images and GIFs', 'Les chansons de la recherche sont des extraits de 30 secondes fournis par Apple Music.': 'Songs from search are 30-second previews provided by Apple Music.',
    'Légende (facultatif)': 'Caption (optional)', 'Ma musique': 'My music', 'Musique ajoutée': 'Music added', 'Mèmes': 'Memes', 
    'Nom du lieu (ex : Lagos, Victoria Island)': 'Place name (e.g. Lagos, Victoria Island)', 'Personne trouvé.': 'Nobody found.', 'Photo de la galerie': 'Photo from gallery', 'Photo ou vidéo de la galerie': 'Photo or video from gallery',
    'Plus grand': 'Bigger', 'Plus petit': 'Smaller', 'Position indisponible sur cet appareil. Tape le nom du lieu.': 'Location unavailable on this device. Type the place name.',
    'Position refusée. Tape le nom du lieu.': 'Location denied. Type the place name.', 'Pour une publication, choisis une photo. Les vidéos vont dans les stories et les reels.': 'For a post, choose a photo. Videos go in stories and reels.',
    'Prendre une photo': 'Take a photo', 'Préparation de la photo…': 'Preparing photo…', 'Préparation de la vidéo…': 'Preparing video…', 'Publication…': 'Posting…', 'Qualité maximale : rien n’est compressé': 'Maximum quality: nothing is compressed',
    'Qualité normale : envois plus légers': 'Normal quality: lighter uploads', 'Recherche du lieu…': 'Looking up the place…', 'Recherche indisponible pour le moment. Tu peux ajouter ta propre musique.': 'Search is unavailable right now. You can add your own music.',
    'Retirer la musique': 'Remove music', 'Réactions': 'Reactions', 'Seuls tes amis proches verront cette story.': 'Only your close friends will see this story.', 'TEXTE DU MÈME': 'MEME TEXT',
    'Ta story, à ta façon': 'Your story, your way', 'Texte en bas': 'Text at bottom', 'Texte en haut': 'Text at top', 'Texte seul, sur un fond de couleur': 'Text only, on a colored background',
    'Touche un élément pour le déplacer. Pince avec deux doigts pour l’agrandir et le tourner.': 'Tap an item to move it. Pinch with two fingers to resize and rotate it.',
    'Tourner à droite': 'Rotate right', 'Tourner à gauche': 'Rotate left', 'Tous': 'Everyone', 'Tous tes abonnés verront cette story.': 'All your followers will see this story.', 'Utiliser ma position': 'Use my location',
    'Écris ici…': 'Write here…', 'Écris une légende…': 'Write a caption…', 'Cadrage': 'Framing', 'Cadre': 'Frame', 'Contour': 'Outline', 'Bulle': 'Bubble', 'Néon': 'Neon', 'Dupliquer': 'Duplicate', 'Envoi': 'Sending',
    'Filtres': 'Filters', 'Fond': 'Background', 'Lieu': 'Place', 'Lieu introuvable. Tape son nom.': 'Place not found. Type its name.', 'Mettre devant': 'Bring to front', 'Nouvelle story': 'New story',
    'Publication impossible.': 'Couldn’t post.', 'Remplir': 'Fill', 'Citer': 'Mention', 'Images': 'Images', 'Format': 'Format', 'Style': 'Style', 'Stickers': 'Stickers',
    // server messages
    'Ajoute ton nom.': 'Add your name.', 'Ajoute une photo ou choisis un fond.': 'Add a photo or choose a background.', 'Ajoute une photo ou une vidéo.': 'Add a photo or a video.',
    'Ajoute une photo, une vidéo ou choisis un fond.': 'Add a photo, a video or choose a background.', 'Ajoute une photo.': 'Add a photo.', 'Ajoute une vidéo.': 'Add a video.',
    'Attends un peu avant de redemander un code.': 'Wait a bit before asking for another code.', 'Ce compte n’a pas d’e-mail confirmé, impossible de récupérer le mot de passe.': 'This account has no confirmed email, so the password can’t be recovered.',
    'Ce pseudo est déjà pris.': 'This username is already taken.', 'Ce type de fichier n’est pas accepté.': 'This file type isn’t accepted.', 'Cet e-mail est déjà utilisé par un autre compte.': 'This email is already used by another account.',
    'Cette adresse e-mail n’a pas l’air correcte.': 'This email address doesn’t look right.', 'Code incorrect ou expiré.': 'Wrong or expired code.', 'Connecte-toi pour continuer.': 'Log in to continue.', 'Déjà en appel.': 'Already on a call.',
    'Erreur serveur. Réessaie.': 'Server error. Try again.', 'Fichier incomplet. Réessaie.': 'Incomplete file. Try again.', 'Fichier trop gros pour un seul envoi.': 'File too big for a single upload.',
    'Impossible de commenter.': 'Couldn’t comment.', 'Impossible de s’abonner à ce profil.': 'Couldn’t follow this profile.', 'Impossible d’envoyer ce message à cette personne.': 'Couldn’t send this message to this person.',
    'Impossible d’envoyer l’e-mail pour le moment.': 'Couldn’t send the email right now.', 'L’envoi d’e-mails n’est pas encore activé sur Clik.': 'Email sending isn’t enabled on Clik yet.', 'Message non envoyé.': 'Message not sent.',
    'Mot de passe : au moins 8 caractères.': 'Password: at least 8 characters.', 'Mot de passe actuel incorrect.': 'Current password is wrong.', 'Mot de passe incorrect.': 'Wrong password.', 'Non autorisé.': 'Not allowed.',
    'Nouveau mot de passe : au moins 8 caractères.': 'New password: at least 8 characters.', 'Pseudo : 3 à 20 caractères, lettres, chiffres, point ou tiret bas.': 'Username: 3 to 20 characters, letters, digits, dot or underscore.',
    'Pseudo ou mot de passe incorrect.': 'Wrong username or password.', 'Publication trop chargée.': 'Post too heavy.', 'Quelqu’un': 'Someone', 'Story trop chargée.': 'Story too heavy.', 'Trop d’envois. Réessaie dans un moment.': 'Too many uploads. Try again in a moment.',
    'Trop d’essais. Réessaie dans quelques minutes.': 'Too many attempts. Try again in a few minutes.', 'Tu peux épingler 3 discussions au maximum.': 'You can pin 3 chats at most.', 'Tu peux épingler 3 publications au maximum.': 'You can pin 3 posts at most.',
    's’est abonné à toi': 'followed you', 'Écris ton pseudo ou ton e-mail.': 'Type your username or email.', 'une publication': 'a post', 'une story': 'a story',
  };

  const P = [
    [/^il y a (\d+) min$/, '$1 min ago'], [/^il y a (\d+) h$/, '$1 h ago'], [/^il y a (\d+) j$/, '$1 d ago'],
    [/^Appel (audio|vidéo) · (.+)$/, (m, k, d) => (k === 'audio' ? 'Audio' : 'Video') + ' call · ' + d],
    [/^Appel (audio|vidéo) refusé$/, (m, k) => (k === 'audio' ? 'Audio' : 'Video') + ' call declined'],
    [/^Appel (audio|vidéo) annulé$/, (m, k) => (k === 'audio' ? 'Audio' : 'Video') + ' call canceled'],
    [/^Appel (audio|vidéo) manqué$/, (m, k) => 'Missed ' + (k === 'audio' ? 'audio' : 'video') + ' call'],
    [/^Appel (audio|vidéo) sans réponse$/, (m, k) => (k === 'audio' ? 'Audio' : 'Video') + ' call, no answer'],
    [/^Code envoyé à (.+)\. Pense à regarder tes spams\.$/, 'Code sent to $1. Check your spam folder.'],
    [/^(\d+) vues?$/, (m, n) => n + (n === '1' ? ' view' : ' views')],
    [/^(\d+) commentaires?$/, (m, n) => n + (n === '1' ? ' comment' : ' comments')],
    [/^Toi : (.*)$/s, 'You: $1'], [/^Message vocal · (.*)$/, 'Voice message · $1'],
    [/^Répondre à (.+)$/, 'Reply to $1'], [/^Bloquer (.+) \?$/, 'Block $1?'], [/^Débloquer (.+) \?$/, 'Unblock $1?'],
    [/^Vidéo trop longue \((\d+) s maximum\)\.$/, 'Video too long ($1 s maximum).'],
    [/^(💬 )?@(\S+) a commenté (ton reel|ta publication)$/, (m, e, u, w) => (e || '') + '@' + u + ' commented on your ' + (w === 'ton reel' ? 'reel' : 'post')],
    [/^@(\S+) t’a cité dans (une story|une publication)$/, (m, u, w) => '@' + u + ' mentioned you in a ' + (w === 'une story' ? 'story' : 'post')],
    [/^(❤️ )?@(\S+) a aimé (ta story|ta publication|ton reel)$/, (m, e, u, w) => (e || '') + '@' + u + ' liked your ' + ({ 'ta story': 'story', 'ta publication': 'post', 'ton reel': 'reel' })[w]],
    [/^❤️ Tu as aimé le reel de (.+)$/, (m, w) => '❤️ You liked ' + (w === 'toi' ? 'your' : w + '’s') + ' reel'],
    [/^(.+) a aimé ton (.+)$/, '$1 liked your $2'],
    [/^(\d+) story archivée.*$/, '$1 archived'],
    [/^(\d+) abonnés?$/, (m, n) => n + (n === '1' ? ' follower' : ' followers')],
    [/^(\d+) abonnements?$/, '$1 following'], [/^(\d+) publications?$/, (m, n) => n + (n === '1' ? ' post' : ' posts')],
    [/^(\d+) s$/, '$1 s'],
  ];

  function tr(s) {
    const t = s.trim();
    if (!t) return s;
    let r = D[t];
    if (r === undefined) for (const [re, to] of P) if (re.test(t)) { r = t.replace(re, to); break; }
    if (r === undefined) return s;
    return s.replace(t, r);
  }
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  function node(n) {
    if (n.nodeType === 3) {
      const p = n.parentElement;
      if (p && p.closest && p.closest('script,style,textarea')) return;
      const v = tr(n.nodeValue);
      if (v !== n.nodeValue) n.nodeValue = v;
    } else if (n.nodeType === 1) {
      if (n.matches && n.matches('script,style')) return;
      for (const a of ATTRS) if (n.hasAttribute && n.hasAttribute(a)) { const o = n.getAttribute(a), v = tr(o); if (v !== o) n.setAttribute(a, v); }
      for (const c of n.childNodes) node(c);
    }
  }
  function start() {
    document.title = tr(document.title);
    node(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') node(m.target);
        else if (m.type === 'attributes') { const o = m.target.getAttribute(m.attributeName), v = tr(o || ''); if (o && v !== o) m.target.setAttribute(m.attributeName, v); }
        else for (const a of m.addedNodes) node(a);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.CLIK_EN = { tr };
})();
