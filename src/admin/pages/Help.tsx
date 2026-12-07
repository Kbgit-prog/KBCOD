import { useState } from "react";
import { Accordion, Section } from "../components/kit";
import type { PageProps } from "../lib/types";

/** Guide d'utilisation intégré : une entrée par fonction, avec où cliquer. */
export const HELP: { group: string; items: { q: string; a: string[]; go?: [string, string] }[] }[] = [
  {
    group: "Démarrage",
    items: [
      {
        q: "Le formulaire n'apparaît pas sur ma page produit",
        a: [
          "Accueil → « Activer KB COD dans votre thème » → l'éditeur de thème s'ouvre sur « Intégrations d'applications ».",
          "Activez « KB COD Manager » puis cliquez Enregistrer (en haut à droite de l'éditeur).",
          "Vérifiez aussi Paramètres → Général (formulaire activé) et Paramètres → Visibilité (produit concerné).",
          "Option : pour placer le formulaire à un endroit précis, ajoutez le bloc « Formulaire COD » dans la section produit du thème.",
        ],
        go: ["dashboard", "Ouvrir l'accueil"],
      },
      {
        q: "Pop-up ou intégré : que choisir ?",
        a: [
          "Pop-up (recommandé) : un gros bouton « Commander » sur la page produit ouvre le formulaire par-dessus la page. Un bouton collant reste visible en bas de l'écran mobile.",
          "Intégré : le formulaire est affiché directement dans la page, sous le prix.",
          "Créateur de formulaire → « Type de formulaire ».",
        ],
        go: ["forms", "Ouvrir le créateur"],
      },
    ],
  },
  {
    group: "Créateur de formulaire",
    items: [
      {
        q: "Ajouter, déplacer, masquer ou modifier un champ",
        a: [
          "Section « Champs du formulaire » : ⋮⋮ = glisser pour déplacer ; 👁 = masquer sans supprimer ; ✎ = ouvrir les réglages (libellé, obligatoire, icône, largeur…) ; 🗑 = supprimer.",
          "« Ajouter des champs » : onglet « Champs Shopify » (nom, téléphone, adresse, ville…) ou « Champs personnalisés » (choix, case à cocher, date, bouton WhatsApp, image, compte à rebours…).",
          "L'aperçu à droite se met à jour en direct. Cliquez « Enregistrer » : le formulaire est publié immédiatement sur la boutique.",
        ],
        go: ["forms", "Ouvrir le créateur"],
      },
      {
        q: "Afficher un champ seulement dans certains cas (conditionnel)",
        a: [
          "Ouvrez le champ (✎) → « Affichage conditionnel » → choisissez le champ déclencheur, la condition et la valeur.",
          "Exemple : un champ Choix unique « Mode de livraison » (Domicile / Point relais) ; le champ « Adresse » n'apparaît que si la valeur est « Domicile ».",
        ],
      },
      {
        q: "Changer les couleurs, le bouton, l'animation",
        a: [
          "« Design du formulaire » : cliquez un style prêt à l'emploi, puis ajustez (cadre, champs, couleurs d'accent).",
          "Bouton de commande : ouvrez « Bouton de commande » dans la liste des champs (couleur, dégradé, animation, icône, coins, ombre).",
          "Bouton d'achat (mode pop-up) : section « Bouton d'achat ».",
        ],
      },
      {
        q: "Un formulaire différent pour certains produits",
        a: [
          "Créateur de formulaire → « ⋯ Gérer » → « Nouveau formulaire ». Personnalisez-le puis, en bas, « Produits de ce formulaire » → choisissez les produits → Enregistrer les produits.",
          "Les autres produits gardent le formulaire principal.",
        ],
      },
      {
        q: "Revenir à une ancienne version",
        a: ["Créateur → « Historique des versions » → Charger → Restaurer. Chaque enregistrement crée une version (50 conservées)."],
      },
    ],
  },
  {
    group: "Offres & upsells",
    items: [
      {
        q: "Remises de quantité (Achetez 2, économisez 10 %)",
        a: [
          "Offres & Upsells → Remises de quantité → Créer. Définissez les paliers (quantité, remise, badge, livraison offerte) et les produits concernés.",
          "Les paliers s'affichent dans le bloc « Contenu du panier / Offres » du formulaire.",
        ],
        go: ["offers", "Ouvrir les offres"],
      },
      {
        q: "Packs (plusieurs produits ensemble)",
        a: ["Offres & Upsells → Packs → Créer → « Ajouter des produits » → remise → produits déclencheurs. Le pack apparaît comme une option dans le panier du formulaire."],
      },
      {
        q: "Upsell 1-Tick, 1-Click et Downsell : la différence",
        a: [
          "1-Tick : une case à cocher DANS le formulaire (« Ajoutez ce produit »).",
          "1-Click : proposé APRÈS la commande ; si le client accepte, le produit est ajouté à la même commande (pas de 2e commande).",
          "Downsell : quand le client ferme la pop-up sans commander, une remise lui est proposée.",
          "1-Click et Downsell s'activent aussi dans Créateur → Préférences.",
        ],
      },
    ],
  },
  {
    group: "Intégrations",
    items: [
      {
        q: "Recevoir les commandes dans Google Sheets",
        a: [
          "Intégrations → Google Sheets → Connecter Google → collez le lien de votre fichier (ou « Créer un fichier ») → choisissez l'onglet.",
          "Colonnes A, B, C… : choisissez le contenu de chaque colonne (laisser « Vide » pour vos propres notes) → Enregistrer.",
          "Si Google ne répond pas, KB COD réessaie automatiquement ; « Relancer les échecs » force un nouvel essai. Une commande n'est jamais écrite deux fois.",
        ],
        go: ["integrations:sheets", "Ouvrir Google Sheets"],
      },
      {
        q: "Configurer le pixel Meta (Facebook) et l'API Conversions",
        a: [
          "Intégrations → Pixels → Ajouter un pixel → Meta → collez l'ID du pixel.",
          "Gestionnaire d'événements Meta → votre pixel → Paramètres → « Générer un jeton d'accès » → collez-le dans « Jeton d'accès Conversions API ».",
          "Test : copiez le code de l'onglet « Tester les événements » dans « Code d'événement test », passez une commande test, vérifiez, puis videz le code.",
          "Navigateur et serveur envoient le même identifiant d'événement : Meta les déduplique (pas de double comptage).",
        ],
        go: ["integrations:pixels", "Ouvrir les pixels"],
      },
      {
        q: "SMS / WhatsApp et code de vérification (OTP)",
        a: [
          "Intégrations → SMS & WhatsApp : choisissez un fournisseur (payant chez le fournisseur), enregistrez les clés, envoyez un test.",
          "Paramètres → Protection contre la fraude → « Vérification par code » : pour chaque commande ou seulement quand une limite l'exige.",
        ],
        go: ["integrations:messaging", "Ouvrir SMS & WhatsApp"],
      },
    ],
  },
  {
    group: "Paramètres",
    items: [
      {
        q: "Bloquer les fausses commandes et les commandes répétées",
        a: [
          "Paramètres → Protection contre la fraude → « Limiter les commandes » : ex. 2 commandes max. par téléphone sur 72 h → Refuser.",
          "« Bloquer des clients » : un numéro, e-mail ou IP par ligne.",
          "Les commandes refusées apparaissent dans Commandes (filtre Bloquées) et dans l'historique.",
        ],
        go: ["settings:fraud", "Ouvrir la protection"],
      },
      {
        q: "Relancer les formulaires abandonnés",
        a: [
          "Paramètres → Commandes abandonnées : délai, remise de relance, lien de récupération.",
          "Dans la liste, « Lien / WhatsApp » copie un lien qui rouvre le formulaire déjà rempli et ouvre WhatsApp vers le client.",
          "Relance automatique : Intégrations → SMS & WhatsApp → « Relance de formulaire abandonné » avec {recovery_link}.",
        ],
        go: ["settings:abandoned", "Ouvrir les abandons"],
      },
      {
        q: "Frais de livraison, codes promo, frais COD",
        a: ["Paramètres → Livraison & codes promo (tarifs par pays, gratuité dès un montant, codes).", "Paramètres → Général → « Frais de paiement à la livraison »."],
        go: ["settings:shipping", "Ouvrir la livraison"],
      },
      {
        q: "Où sont mes commandes ?",
        a: [
          "Toutes les commandes sont créées dans Shopify (Commandes), avec l'étiquette COD et le paiement « en attente ». Elles ne sont jamais marquées payées par KB COD.",
          "Quand vous confirmez une commande par téléphone, ajoutez l'étiquette « confirmed » : KB COD envoie l'événement « confirmée » aux pixels.",
        ],
        go: ["orders", "Voir les commandes"],
      },
    ],
  },
];

export function HelpPage({ go }: PageProps) {
  const [q, setQ] = useState("");
  const match = (t: string) => t.toLowerCase().includes(q.toLowerCase());
  return (
    <>
      <div className="topbar">
        <h1>Aide</h1>
      </div>
      <div className="search" style={{ marginBottom: 14 }}>
        <span>🔍</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher (ex. pixel, Sheets, fraude, pop-up…)" />
      </div>
      {HELP.map((g) => {
        const items = g.items.filter((i) => !q || match(i.q) || i.a.some(match));
        return items.length ? (
          <Section key={g.group} title={g.group}>
            {items.map((i) => (
              <Accordion key={i.q} title={i.q} defaultOpen={Boolean(q)}>
                <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                  {i.a.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
                {i.go && (
                  <div>
                    <button className="btn sm primary" onClick={() => go(i.go![0])}>
                      {i.go[1]} →
                    </button>
                  </div>
                )}
              </Accordion>
            ))}
          </Section>
        ) : null;
      })}
    </>
  );
}
