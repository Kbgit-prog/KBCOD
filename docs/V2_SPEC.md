# KB COD Manager v2 — spécification issue de la vidéo EasySell (25/11/2026)

Source : enregistrement d'écran fourni par le propriétaire (4 min 17 s, admin EasySell dans Shopify). Objectif : retrouver la même organisation et les mêmes réglages, avec un rendu amélioré et des fonctions en plus. Aucun code ni visuel EasySell n'est copié : seule l'organisation est reproduite.

## 1. Navigation (identique à EasySell)
| EasySell | KB v2 |
|---|---|
| Accueil (guide de démarrage, commandes 7 j, nouveautés, support) | **Accueil** : guide de démarrage (état de l'intégration au thème détecté automatiquement), commandes/CA 7 j, raccourcis |
| Form Builder | **Créateur de formulaire** |
| Offers & Upsells | **Offres & Upsells** |
| Integrations & Messaging | **Intégrations & Messagerie** |
| Analytics | **Statistiques** |
| Settings | **Paramètres** |
| Plan | — (inutile : tout est gratuit) |

Liens ajoutés aussi dans le menu latéral Shopify (App Bridge `ui-nav-menu`) et barre d'enregistrement Shopify (« Modifications non enregistrées — Jeter / Enregistrer »).

## 2. Créateur de formulaire (une seule page, de haut en bas)
1. Bouton **Aperçu** (fenêtre) + bouton **Frais d'expédition** ; en plus : aperçu en direct à droite sur ordinateur, choix du formulaire (principal / par produit).
2. **Type de formulaire** : deux cartes *Pop-up* / *Intégré* avec explication.
3. **Bouton d'achat** (si Pop-up) : texte, sous-titre, nuancier de couleurs, fond, animation, icône, couleur/taille du texte, gras/italique, bordure, épaisseur, arrondi, ombre.
4. **Pays du formulaire** : sélection en pastilles.
5. **Formulaire** : une ligne par élément (poignée, icône, nom, badge « Masqué », chevron, œil). Le chevron déplie les réglages sur place :
   - champs : obligatoire, masquer le libellé, libellé, texte indicatif, message d'erreur, préfixe (non effaçable), afficher l'icône / changer d'icône, avancé, supprimer ;
   - téléphone : validation automatique, mobiles uniquement, seulement les pays du formulaire ;
   - case à cocher : texte, cochée par défaut ;
   - bouton de commande : libellé, sous-titre `{total}`, même style que le bouton d'achat, afficher/masquer.
6. **Ajouter des champs** : menu à deux onglets *Champs Shopify* (code promo, quantité, nom, e-mail, adresse 2, région, code postal, pays, société) et *Champs personnalisés* (Boutons : WhatsApp, lien, paiement Shopify ; Saisies : texte, texte long, choix unique, choix multiples, liste, date, politique de confidentialité ; Contenu : texte/HTML, image ; Conversion : compte à rebours, upsells 1-Tick).
7. **Design** : styles prêts à l'emploi (Coucher de soleil, Océan, Minuit, Pétale, Menthe, Or) filtrables, couleur et taille du texte, gras/italique, fond, bordure, épaisseur, arrondi, ombre, restaurer, sens de lecture, **style des champs**. Tous gratuits.
8. **Préférences** : bouton fixe afficher/masquer, position bas/haut, toujours visible, activer sur ordinateur, désactiver l'autocomplétion, upsell 1-Click en pop-up.
9. **Messages du formulaire** : champ obligatoire, champ invalide, libellé rupture de stock.

Rendu client : libellés à gauche des champs sur ordinateur (au-dessus sur mobile), icône dans une case teintée accolée au champ, erreurs en rouge sous le champ, ligne produit (image, nom souligné, variante, prix), options de livraison (prix ou « Gratuit »), gros bouton avec icône panier, texte et total.

## 3. Offres & Upsells (page d'accueil en liste + pages dédiées avec état vide)
Offres de quantité · **Packs (bundles, nouveau)** · Upsells 1-Tick · Upsells 1-Click · Downsells.

## 4. Intégrations & Messagerie
- **SMS & WhatsApp** : canal SMS/WhatsApp, nom de la boutique dans les messages, 4 messages activables et dépliables (OTP, confirmation, expédition, relance) avec texte + variables + aperçu téléphone + envoi test ; OTP : « vérifier avant de créer la commande », essais max, textes de la fenêtre de vérification avec aperçu. Fournisseur choisi par le marchand (Twilio, WhatsApp Cloud API, passerelle) au lieu du crédit EasySell.
- **Google Sheets** : cartes « Fichier » (nom, onglets, ouvrir, changer) et « Compte Google » (lié, délier) ; **colonnes A, B, C… avec un choix par colonne** ; options : une ligne par commande, nouvelles commandes en haut ; onglet séparé pour les abandons.
- **Autocomplétion d'adresse Google** : facultative, clé API du marchand (coût Google éventuel affiché).

## 5. Statistiques
Période (7/30/90 j), cartes Commandes / CA / panier moyen avec variation, graphiques ; en plus : entonnoir affichages → ouvertures → commandes, sources UTM (gratuit).

## 6. Paramètres (liste)
État : intégration au thème (détectée) + formulaire actif/désactivé. Rubriques : **Visibilité**, **Général** (redirection, frais COD, taxes, options de commande, CSS), **Pixels** (types : Meta Pixel, Meta CAPI, TikTok, Google Ads, GA4, Snapchat, Pinterest, Taboola, Kwai ; événements suivis : achat, ouverture du formulaire, AddToCart, AddPaymentInfo, ViewContent ; tableau des événements ; tout désactiver), **Commandes abandonnées** (délai, lien de récupération qui rouvre le formulaire, remise), **Protection contre la fraude** (N commandes par client sur une période, même navigateur, quantité max, listes en zones de texte : téléphones, e-mails, IP bloquées, IP autorisées, message, codes postaux, OTP, anti-robot), **Livraison**, **Sauvegarde et restauration**.

## 7. Améliorations par rapport à EasySell
Aperçu en direct permanent · plusieurs formulaires par produit · styles et anti-robot gratuits · aide intégrée sur chaque réglage · détection des commandes en double · journal Meta/Sheets avec relance · étapes COD (confirmée, expédiée, livrée) envoyées à Meta · statistiques par source UTM.
