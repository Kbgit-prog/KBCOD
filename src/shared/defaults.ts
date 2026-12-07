import type { ElementType, FieldElement, FormConfig, FormElement, IconName, InputType } from "./form-schema";
import { elementSchema, formConfigSchema } from "./form-schema";
import { applyPreset } from "./presets";

let counter = 0;
export function newId(prefix = "el"): string {
  counter = (counter + 1) % 1_000_000;
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rnd}${counter}`;
}

export const INPUT_LABELS: Record<InputType, string> = {
  first_name: "Prénom",
  last_name: "Nom",
  full_name: "Nom complet",
  phone: "Téléphone",
  phone_secondary: "Téléphone 2",
  email: "E-mail",
  address: "Adresse",
  address2: "Adresse 2",
  city: "Ville",
  province: "Région / État",
  zip: "Code postal",
  country: "Pays",
  company: "Société",
  note: "Note",
  text: "Texte",
  textarea: "Texte long",
  number: "Nombre",
  date: "Date",
  select: "Liste déroulante",
  radio: "Choix unique",
  checkbox: "Case à cocher",
  multi_choice: "Choix multiples",
  marketing_consent: "Accepte le marketing",
  terms: "Politique de confidentialité",
};

export const ELEMENT_LABELS: Record<ElementType, string> = {
  field: "Champ",
  heading: "Titre",
  text: "Texte / HTML",
  image: "Image",
  countdown: "Compte à rebours d'urgence",
  cart: "Contenu du panier / Offres / Packs",
  upsells: "Upsells 1-Tick",
  shipping: "Options d'expédition",
  summary: "Résumé de commande",
  discount_code: "Code promo",
  submit: "Bouton de commande",
  whatsapp_button: "Bouton WhatsApp",
  link_button: "Bouton lien",
  checkout_button: "Bouton paiement Shopify",
  divider: "Séparateur",
  spacer: "Espace",
};

export const DEFAULT_ICON: Partial<Record<InputType, IconName>> = {
  first_name: "user",
  last_name: "user",
  full_name: "user",
  phone: "phone",
  phone_secondary: "phone",
  email: "mail",
  address: "pin",
  address2: "pin",
  city: "city",
  province: "pin",
  zip: "hash",
  country: "pin",
  company: "building",
  note: "note",
  text: "note",
  textarea: "note",
  number: "hash",
  date: "calendar",
};

/** Bibliothèque du menu « Ajouter des champs » (organisation identique à celle connue des marchands). */
export type LibraryItem = { label: string; icon: IconName; add: { type: "field"; input: InputType } | { type: Exclude<ElementType, "field"> } };
export const SHOPIFY_FIELDS: LibraryItem[] = [
  { label: "Code promo", icon: "tag", add: { type: "discount_code" } },
  { label: "Prénom", icon: "user", add: { type: "field", input: "first_name" } },
  { label: "Nom", icon: "user", add: { type: "field", input: "last_name" } },
  { label: "Nom complet", icon: "user", add: { type: "field", input: "full_name" } },
  { label: "Téléphone", icon: "phone", add: { type: "field", input: "phone" } },
  { label: "Téléphone 2", icon: "phone", add: { type: "field", input: "phone_secondary" } },
  { label: "E-mail", icon: "mail", add: { type: "field", input: "email" } },
  { label: "Adresse", icon: "pin", add: { type: "field", input: "address" } },
  { label: "Adresse 2", icon: "pin", add: { type: "field", input: "address2" } },
  { label: "Ville", icon: "city", add: { type: "field", input: "city" } },
  { label: "Région / État", icon: "pin", add: { type: "field", input: "province" } },
  { label: "Code postal", icon: "hash", add: { type: "field", input: "zip" } },
  { label: "Pays", icon: "pin", add: { type: "field", input: "country" } },
  { label: "Société", icon: "building", add: { type: "field", input: "company" } },
  { label: "Note", icon: "note", add: { type: "field", input: "note" } },
  { label: "Accepte le marketing", icon: "check", add: { type: "field", input: "marketing_consent" } },
  { label: "Contenu du panier / Offres", icon: "cart", add: { type: "cart" } },
  { label: "Options d'expédition", icon: "truck", add: { type: "shipping" } },
  { label: "Résumé de commande", icon: "note", add: { type: "summary" } },
];
export const CUSTOM_FIELDS: { group: string; items: LibraryItem[] }[] = [
  {
    group: "Boutons",
    items: [
      { label: "Bouton paiement Shopify", icon: "lock", add: { type: "checkout_button" } },
      { label: "Bouton WhatsApp", icon: "whatsapp", add: { type: "whatsapp_button" } },
      { label: "Bouton lien", icon: "arrow", add: { type: "link_button" } },
    ],
  },
  {
    group: "Saisies",
    items: [
      { label: "Texte", icon: "note", add: { type: "field", input: "text" } },
      { label: "Texte long", icon: "note", add: { type: "field", input: "textarea" } },
      { label: "Nombre", icon: "hash", add: { type: "field", input: "number" } },
      { label: "Choix unique", icon: "check", add: { type: "field", input: "radio" } },
      { label: "Choix multiples", icon: "check", add: { type: "field", input: "multi_choice" } },
      { label: "Liste déroulante", icon: "check", add: { type: "field", input: "select" } },
      { label: "Case à cocher", icon: "check", add: { type: "field", input: "checkbox" } },
      { label: "Date", icon: "calendar", add: { type: "field", input: "date" } },
      { label: "Politique de confidentialité", icon: "lock", add: { type: "field", input: "terms" } },
    ],
  },
  {
    group: "Contenu",
    items: [
      { label: "Titre", icon: "star", add: { type: "heading" } },
      { label: "Texte / HTML", icon: "note", add: { type: "text" } },
      { label: "Image", icon: "star", add: { type: "image" } },
      { label: "Séparateur", icon: "note", add: { type: "divider" } },
      { label: "Espace", icon: "note", add: { type: "spacer" } },
    ],
  },
  {
    group: "Conversion",
    items: [
      { label: "Compte à rebours d'urgence", icon: "calendar", add: { type: "countdown" } },
      { label: "Upsells 1-Tick", icon: "gift", add: { type: "upsells" } },
    ],
  },
];

const AUTO_KEY: Partial<Record<InputType, string>> = {
  first_name: "first_name",
  last_name: "last_name",
  full_name: "full_name",
  phone: "phone",
  phone_secondary: "phone_secondary",
  email: "email",
  address: "address",
  address2: "address2",
  city: "city",
  province: "province",
  zip: "zip",
  country: "country",
  company: "company",
  note: "note",
  marketing_consent: "marketing_consent",
  terms: "terms",
};

const PLACEHOLDERS: Partial<Record<InputType, string>> = {
  first_name: "Ex : Emmanuel",
  last_name: "Ex : Kouassi",
  full_name: "Ex : Emmanuel Kouassi",
  phone: "Numéro joignable !",
  phone_secondary: "Autre numéro (facultatif)",
  email: "exemple@mail.com",
  address: "Ex : Yopougon, rue…",
  city: "Ex : Abidjan",
  note: "Précisions pour la livraison",
};

export function createField(input: InputType, existingKeys: Set<string> = new Set()): FieldElement {
  let key = AUTO_KEY[input] ?? `custom_${input}`;
  if (existingKeys.has(key)) {
    let i = 2;
    while (existingKeys.has(`${key}_${i}`)) i++;
    key = `${key}_${i}`;
  }
  const label = INPUT_LABELS[input];
  const required = ["phone", "full_name", "first_name", "address", "terms"].includes(input);
  const options = ["select", "radio", "multi_choice"].includes(input) ? ["Option 1", "Option 2"] : [];
  const parsed = elementSchema.parse({
    id: newId("f"),
    type: "field",
    input,
    key,
    label,
    placeholder: PLACEHOLDERS[input] ?? "",
    required,
    options,
    text: input === "terms" ? "J'accepte la politique de confidentialité" : input === "marketing_consent" ? "Recevoir nos offres par SMS / WhatsApp" : input === "checkbox" ? "Texte de la case" : "",
  });
  return parsed as FieldElement;
}

export function createElement(type: ElementType, existingKeys?: Set<string>): FormElement {
  if (type === "field") return createField("text", existingKeys);
  return elementSchema.parse({ id: newId(type.slice(0, 3)), type });
}

/** Formulaire par défaut : structure éprouvée pour le COD en Afrique de l'Ouest. */
export function defaultFormConfig(): FormConfig {
  const keys = new Set<string>();
  const f = (i: InputType, patch: Partial<FieldElement> = {}) => {
    const el = { ...createField(i, keys), ...patch };
    keys.add(el.key);
    return el;
  };
  const el = (type: Exclude<ElementType, "field">, patch: Record<string, unknown> = {}) => elementSchema.parse({ id: newId(type.slice(0, 3)), type, ...patch });
  const config = formConfigSchema.parse({
    elements: [
      el("countdown", { visible: false }),
      el("text", { text: "Veuillez remplir le formulaire pour commander", color: "#ff0000", bold: true, size: 15 }),
      el("cart"),
      el("summary", { visible: false }),
      f("full_name", { label: "Nom", errorMessage: "Veuillez entrer un vrai nom" }),
      f("phone", { label: "Téléphone", errorMessage: "Veuillez remplir" }),
      f("address", { label: "Lieu de livraison", errorMessage: "Veuillez saisir une adresse de livraison valide" }),
      f("city", { visible: false }),
      f("marketing_consent", { visible: false }),
      el("shipping"),
      f("note", { label: "Compagnie d'expédition", placeholder: "Ex : UTB, SBTA, TSR…", visible: true }),
      el("upsells"),
      el("submit"),
      el("text", { text: "Svp soyez sûr d'être prêt et disposé à recevoir votre commande.", size: 13, visible: false }),
    ],
  });
  return applyPreset(config, "cod_red");
}
