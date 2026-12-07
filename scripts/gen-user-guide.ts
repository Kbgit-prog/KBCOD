/** Génère docs/GUIDE_UTILISATEUR.md à partir de l'aide intégrée (une seule source de vérité). */
import { writeFileSync } from "node:fs";
import { HELP } from "../src/admin/pages/Help";

const lines = [
  "# Guide utilisateur — KB COD Manager v2",
  "",
  "> Généré depuis la page **Aide** de l'application (`npm run docs:guide`). Même contenu que dans l'admin.",
  "",
  "## Organisation de l'admin",
  "",
  "| Menu | Contenu |",
  "|---|---|",
  "| Accueil | Guide de démarrage (état réel : app embed, Sheets, pixels…), chiffres 7 jours, alertes |",
  "| Créateur de formulaire | Type (pop-up/intégré), bouton d'achat + bouton collant, pays, champs (glisser-déposer, réglages en accordéon), design (styles prêts), préférences, messages, CSS, produits, versions, aperçu en direct |",
  "| Offres & Upsells | Remises de quantité, Packs, Upsells 1-Tick, Upsells 1-Click, Downsells |",
  "| Intégrations | Google Sheets (colonnes A, B, C…), Pixels (Meta CAPI, TikTok, Snapchat, Pinterest, Google, Taboola, Kwai), SMS & WhatsApp (OTP, notifications), autocomplétion d'adresse |",
  "| Commandes | Commandes créées par le formulaire, statuts, réconciliation |",
  "| Statistiques | KPI avec évolution vs période précédente, courbe, entonnoir, meilleurs produits, sources UTM |",
  "| Paramètres | Général (activation, redirection, frais COD, commandes Shopify), Visibilité, Livraison & codes promo, Commandes abandonnées, Protection contre la fraude, Sauvegarde & diagnostic |",
  "| Aide | Ce guide, avec recherche et boutons « ouvrir » |",
  "",
];
for (const g of HELP) {
  lines.push(`## ${g.group}`, "");
  for (const i of g.items) {
    lines.push(`### ${i.q}`, "");
    i.a.forEach((a, n) => lines.push(`${n + 1}. ${a}`));
    lines.push("");
  }
}
writeFileSync(new URL("../docs/GUIDE_UTILISATEUR.md", import.meta.url), lines.join("\n"));
console.log("docs/GUIDE_UTILISATEUR.md écrit");
