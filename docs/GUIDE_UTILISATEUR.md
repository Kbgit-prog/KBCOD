# Guide utilisateur — KB COD Manager v2

> Généré depuis la page **Aide** de l'application (`npm run docs:guide`). Même contenu que dans l'admin.

## Organisation de l'admin

| Menu | Contenu |
|---|---|
| Accueil | Guide de démarrage (état réel : app embed, Sheets, pixels…), chiffres 7 jours, alertes |
| Créateur de formulaire | Type (pop-up/intégré), bouton d'achat + bouton collant, pays, champs (glisser-déposer, réglages en accordéon), design (styles prêts), préférences, messages, CSS, produits, versions, aperçu en direct |
| Offres & Upsells | Remises de quantité, Packs, Upsells 1-Tick, Upsells 1-Click, Downsells |
| Intégrations | Google Sheets (colonnes A, B, C…), Pixels (Meta CAPI, TikTok, Snapchat, Pinterest, Google, Taboola, Kwai), SMS & WhatsApp (OTP, notifications), autocomplétion d'adresse |
| Commandes | Commandes créées par le formulaire, statuts, réconciliation |
| Statistiques | KPI avec évolution vs période précédente, courbe, entonnoir, meilleurs produits, sources UTM |
| Paramètres | Général (activation, redirection, frais COD, commandes Shopify), Visibilité, Livraison & codes promo, Commandes abandonnées, Protection contre la fraude, Sauvegarde & diagnostic |
| Aide | Ce guide, avec recherche et boutons « ouvrir » |

## Démarrage

### Le formulaire n'apparaît pas sur ma page produit

1. Accueil → « Activer KB COD dans votre thème » → l'éditeur de thème s'ouvre sur « Intégrations d'applications ».
2. Activez « KB COD Manager » puis cliquez Enregistrer (en haut à droite de l'éditeur).
3. Vérifiez aussi Paramètres → Général (formulaire activé) et Paramètres → Visibilité (produit concerné).
4. Option : pour placer le formulaire à un endroit précis, ajoutez le bloc « Formulaire COD » dans la section produit du thème.

### Pop-up ou intégré : que choisir ?

1. Pop-up (recommandé) : un gros bouton « Commander » sur la page produit ouvre le formulaire par-dessus la page. Un bouton collant reste visible en bas de l'écran mobile.
2. Intégré : le formulaire est affiché directement dans la page, sous le prix.
3. Créateur de formulaire → « Type de formulaire ».

## Créateur de formulaire

### Ajouter, déplacer, masquer ou modifier un champ

1. Section « Champs du formulaire » : ⋮⋮ = glisser pour déplacer ; 👁 = masquer sans supprimer ; ✎ = ouvrir les réglages (libellé, obligatoire, icône, largeur…) ; 🗑 = supprimer.
2. « Ajouter des champs » : onglet « Champs Shopify » (nom, téléphone, adresse, ville…) ou « Champs personnalisés » (choix, case à cocher, date, bouton WhatsApp, image, compte à rebours…).
3. L'aperçu à droite se met à jour en direct. Cliquez « Enregistrer » : le formulaire est publié immédiatement sur la boutique.

### Afficher un champ seulement dans certains cas (conditionnel)

1. Ouvrez le champ (✎) → « Affichage conditionnel » → choisissez le champ déclencheur, la condition et la valeur.
2. Exemple : un champ Choix unique « Mode de livraison » (Domicile / Point relais) ; le champ « Adresse » n'apparaît que si la valeur est « Domicile ».

### Changer les couleurs, le bouton, l'animation

1. « Design du formulaire » : cliquez un style prêt à l'emploi, puis ajustez (cadre, champs, couleurs d'accent).
2. Bouton de commande : ouvrez « Bouton de commande » dans la liste des champs (couleur, dégradé, animation, icône, coins, ombre).
3. Bouton d'achat (mode pop-up) : section « Bouton d'achat ».

### Un formulaire différent pour certains produits

1. Créateur de formulaire → « ⋯ Gérer » → « Nouveau formulaire ». Personnalisez-le puis, en bas, « Produits de ce formulaire » → choisissez les produits → Enregistrer les produits.
2. Les autres produits gardent le formulaire principal.

### Revenir à une ancienne version

1. Créateur → « Historique des versions » → Charger → Restaurer. Chaque enregistrement crée une version (50 conservées).

## Offres & upsells

### Remises de quantité (Achetez 2, économisez 10 %)

1. Offres & Upsells → Remises de quantité → Créer. Définissez les paliers (quantité, remise, badge, livraison offerte) et les produits concernés.
2. Les paliers s'affichent dans le bloc « Contenu du panier / Offres » du formulaire.

### Packs (plusieurs produits ensemble)

1. Offres & Upsells → Packs → Créer → « Ajouter des produits » → remise → produits déclencheurs. Le pack apparaît comme une option dans le panier du formulaire.

### Upsell 1-Tick, 1-Click et Downsell : la différence

1. 1-Tick : une case à cocher DANS le formulaire (« Ajoutez ce produit »).
2. 1-Click : proposé APRÈS la commande ; si le client accepte, le produit est ajouté à la même commande (pas de 2e commande).
3. Downsell : quand le client ferme la pop-up sans commander, une remise lui est proposée.
4. 1-Click et Downsell s'activent aussi dans Créateur → Préférences.

## Intégrations

### Recevoir les commandes dans Google Sheets

1. Intégrations → Google Sheets → Connecter Google → collez le lien de votre fichier (ou « Créer un fichier ») → choisissez l'onglet.
2. Colonnes A, B, C… : choisissez le contenu de chaque colonne (laisser « Vide » pour vos propres notes) → Enregistrer.
3. Si Google ne répond pas, KB COD réessaie automatiquement ; « Relancer les échecs » force un nouvel essai. Une commande n'est jamais écrite deux fois.

### Configurer le pixel Meta (Facebook) et l'API Conversions

1. Intégrations → Pixels → Ajouter un pixel → Meta → collez l'ID du pixel.
2. Gestionnaire d'événements Meta → votre pixel → Paramètres → « Générer un jeton d'accès » → collez-le dans « Jeton d'accès Conversions API ».
3. Test : copiez le code de l'onglet « Tester les événements » dans « Code d'événement test », passez une commande test, vérifiez, puis videz le code.
4. Navigateur et serveur envoient le même identifiant d'événement : Meta les déduplique (pas de double comptage).

### SMS / WhatsApp et code de vérification (OTP)

1. Intégrations → SMS & WhatsApp : choisissez un fournisseur (payant chez le fournisseur), enregistrez les clés, envoyez un test.
2. Paramètres → Protection contre la fraude → « Vérification par code » : pour chaque commande ou seulement quand une limite l'exige.

## Paramètres

### Bloquer les fausses commandes et les commandes répétées

1. Paramètres → Protection contre la fraude → « Limiter les commandes » : ex. 2 commandes max. par téléphone sur 72 h → Refuser.
2. « Bloquer des clients » : un numéro, e-mail ou IP par ligne.
3. Les commandes refusées apparaissent dans Commandes (filtre Bloquées) et dans l'historique.

### Relancer les formulaires abandonnés

1. Paramètres → Commandes abandonnées : délai, remise de relance, lien de récupération.
2. Dans la liste, « Lien / WhatsApp » copie un lien qui rouvre le formulaire déjà rempli et ouvre WhatsApp vers le client.
3. Relance automatique : Intégrations → SMS & WhatsApp → « Relance de formulaire abandonné » avec {recovery_link}.

### Frais de livraison, codes promo, frais COD

1. Paramètres → Livraison & codes promo (tarifs par pays, gratuité dès un montant, codes).
2. Paramètres → Général → « Frais de paiement à la livraison ».

### Où sont mes commandes ?

1. Toutes les commandes sont créées dans Shopify (Commandes), avec l'étiquette COD et le paiement « en attente ». Elles ne sont jamais marquées payées par KB COD.
2. Quand vous confirmez une commande par téléphone, ajoutez l'étiquette « confirmed » : KB COD envoie l'événement « confirmée » aux pixels.
