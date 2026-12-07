import { z } from "zod";

/**
 * Configuration d'un formulaire COD (v2). Partagée par l'admin (constructeur),
 * le serveur (validation) et la vitrine (rendu). Organisation calquée sur les
 * habitudes des marchands (type de formulaire, bouton d'achat, pays, champs,
 * design, préférences, messages).
 */

export const color = z.string().regex(/^#[0-9a-fA-F]{3,8}$|^transparent$/, "Couleur hexadécimale attendue");
const shortText = z.string().max(300);
const longText = z.string().max(5000);
const optionalUrl = z.string().url().max(2000).or(z.literal("")).default("");

export const ICONS = [
  "none",
  "user",
  "phone",
  "pin",
  "city",
  "mail",
  "note",
  "cart",
  "bag",
  "truck",
  "whatsapp",
  "check",
  "arrow",
  "lock",
  "gift",
  "star",
  "tag",
  "calendar",
  "building",
  "hash",
] as const;
export type IconName = (typeof ICONS)[number];

export const ANIMATIONS = ["none", "pulse", "shake", "bounce", "glow", "wobble"] as const;

export const conditionSchema = z.object({
  fieldKey: z.string().min(1).max(64),
  operator: z.enum(["equals", "not_equals", "contains", "filled", "empty"]),
  value: z.string().max(300).default(""),
});

/** Style d'un bouton (bouton d'achat, bouton de commande, boutons personnalisés). */
export const buttonStyleSchema = z.object({
  background: color.default("#ef4444"),
  /** Couleur de fin d'un dégradé (facultatif). */
  gradientTo: color.nullable().default(null),
  textColor: color.default("#ffffff"),
  textSize: z.number().int().min(12).max(28).default(17),
  bold: z.boolean().default(true),
  italic: z.boolean().default(false),
  uppercase: z.boolean().default(false),
  borderColor: color.default("#000000"),
  borderWidth: z.number().int().min(0).max(6).default(0),
  radius: z.number().int().min(0).max(40).default(10),
  shadow: z.number().int().min(0).max(40).default(4),
  animation: z.enum(ANIMATIONS).default("pulse"),
  icon: z.enum(ICONS).default("cart"),
  height: z.number().int().min(36).max(90).default(54),
});
export type ButtonStyle = z.infer<typeof buttonStyleSchema>;

const base = {
  id: z.string().min(1).max(64),
  visible: z.boolean().default(true),
  condition: conditionSchema.nullable().default(null),
};

/** Champs « Shopify » (données de commande) puis champs personnalisés. */
export const INPUT_TYPES = [
  "first_name",
  "last_name",
  "full_name",
  "phone",
  "phone_secondary",
  "email",
  "address",
  "address2",
  "city",
  "province",
  "zip",
  "country",
  "company",
  "note",
  "text",
  "textarea",
  "number",
  "date",
  "select",
  "radio",
  "checkbox",
  "multi_choice",
  "marketing_consent",
  "terms",
] as const;
export type InputType = (typeof INPUT_TYPES)[number];

export const fieldElementSchema = z.object({
  ...base,
  type: z.literal("field"),
  input: z.enum(INPUT_TYPES),
  /** Clé stable utilisée pour Google Sheets, les conditions et les commandes. */
  key: z.string().regex(/^[a-z0-9_]{1,64}$/, "Clé : minuscules, chiffres et _ uniquement"),
  label: shortText.default(""),
  hideLabel: z.boolean().default(false),
  placeholder: shortText.default(""),
  required: z.boolean().default(false),
  errorMessage: shortText.default(""),
  /** Texte fixe placé devant la saisie (ex. « +225 »), non effaçable par le client. */
  prefix: z.string().max(20).default(""),
  defaultValue: shortText.default(""),
  /** Cases à cocher : texte affiché à côté de la case (lien autorisé pour la politique). */
  text: shortText.default(""),
  linkUrl: optionalUrl,
  options: z.array(z.string().max(200)).max(100).default([]),
  minLength: z.number().int().min(0).max(5000).nullable().default(null),
  maxLength: z.number().int().min(1).max(5000).nullable().default(null),
  width: z.enum(["full", "half"]).default("full"),
  icon: z.boolean().default(true),
  iconName: z.enum(ICONS).nullable().default(null),
  /** Téléphone : pays par défaut (sinon celui du formulaire). */
  phoneCountry: z.string().length(2).nullable().default(null),
  phoneAutoValidate: z.boolean().default(true),
  phoneMobileOnly: z.boolean().default(false),
  phoneFormCountriesOnly: z.boolean().default(false),
});

export const headingElementSchema = z.object({
  ...base,
  type: z.literal("heading"),
  text: shortText.default("Commander maintenant"),
  size: z.number().int().min(10).max(48).default(20),
  align: z.enum(["left", "center", "right"]).default("center"),
  color: color.nullable().default(null),
  bold: z.boolean().default(true),
  italic: z.boolean().default(false),
});

export const textElementSchema = z.object({
  ...base,
  type: z.literal("text"),
  text: longText.default(""),
  align: z.enum(["left", "center", "right"]).default("center"),
  size: z.number().int().min(10).max(32).default(14),
  color: color.nullable().default(null),
  background: color.nullable().default(null),
  bold: z.boolean().default(false),
  italic: z.boolean().default(false),
});

export const imageElementSchema = z.object({
  ...base,
  type: z.literal("image"),
  url: optionalUrl,
  alt: shortText.default(""),
  maxWidth: z.number().int().min(20).max(1200).default(600),
});

export const countdownElementSchema = z.object({
  ...base,
  type: z.literal("countdown"),
  text: shortText.default("Offre limitée, se termine dans"),
  minutes: z.number().int().min(1).max(10080).default(15),
  onEnd: z.enum(["restart", "hide"]).default("restart"),
  background: color.nullable().default(null),
  color: color.nullable().default(null),
});

export const cartElementSchema = z.object({
  ...base,
  type: z.literal("cart"),
  showImage: z.boolean().default(true),
  showVariantSelector: z.boolean().default(true),
  showQuantity: z.boolean().default(true),
  showPrice: z.boolean().default(true),
  maxQuantity: z.number().int().min(1).max(999).default(10),
  /** Titre des offres de quantité et des packs affichés dans ce bloc. */
  offersTitle: shortText.default("Choisissez votre offre"),
});

export const upsellElementSchema = z.object({
  ...base,
  type: z.literal("upsells"),
  title: shortText.default(""),
});

export const shippingElementSchema = z.object({
  ...base,
  type: z.literal("shipping"),
  title: shortText.default("Options d'expédition"),
});

export const summaryElementSchema = z.object({
  ...base,
  type: z.literal("summary"),
  subtotalLabel: shortText.default("Sous-total"),
  shippingLabel: shortText.default("Livraison"),
  discountLabel: shortText.default("Réduction"),
  totalLabel: shortText.default("Total"),
  freeLabel: shortText.default("Gratuit"),
});

export const discountElementSchema = z.object({
  ...base,
  type: z.literal("discount_code"),
  label: shortText.default("Code promo"),
  placeholder: shortText.default("Entrez votre code"),
  buttonText: shortText.default("Appliquer"),
});

export const submitElementSchema = z.object({
  ...base,
  type: z.literal("submit"),
  text: shortText.default("COMMANDER MAINTENANT"),
  subtext: shortText.default("{total}"),
  style: buttonStyleSchema.prefault({ uppercase: true, italic: true }),
});

export const whatsappButtonSchema = z.object({
  ...base,
  type: z.literal("whatsapp_button"),
  text: shortText.default("Commander sur WhatsApp"),
  /** Numéro au format international, sans espaces (ex. 2250700000000). */
  phone: z.string().regex(/^\+?\d{6,15}$|^$/).default(""),
  message: shortText.default("Bonjour, je souhaite commander : {product} ({variant}) x{quantity} — {total}"),
  style: buttonStyleSchema.prefault({ background: "#25d366", icon: "whatsapp", animation: "none" }),
});

export const linkButtonSchema = z.object({
  ...base,
  type: z.literal("link_button"),
  text: shortText.default("En savoir plus"),
  url: optionalUrl,
  newTab: z.boolean().default(true),
  style: buttonStyleSchema.prefault({ background: "#111827", icon: "arrow", animation: "none" }),
});

export const checkoutButtonSchema = z.object({
  ...base,
  type: z.literal("checkout_button"),
  text: shortText.default("Payer en ligne"),
  style: buttonStyleSchema.prefault({ background: "#111827", icon: "lock", animation: "none" }),
});

export const dividerElementSchema = z.object({
  ...base,
  type: z.literal("divider"),
  color: color.nullable().default(null),
});

export const spacerElementSchema = z.object({
  ...base,
  type: z.literal("spacer"),
  height: z.number().int().min(0).max(200).default(16),
});

export const elementSchema = z.discriminatedUnion("type", [
  fieldElementSchema,
  headingElementSchema,
  textElementSchema,
  imageElementSchema,
  countdownElementSchema,
  cartElementSchema,
  upsellElementSchema,
  shippingElementSchema,
  summaryElementSchema,
  discountElementSchema,
  submitElementSchema,
  whatsappButtonSchema,
  linkButtonSchema,
  checkoutButtonSchema,
  dividerElementSchema,
  spacerElementSchema,
]);

export type FormElement = z.infer<typeof elementSchema>;
export type FieldElement = z.infer<typeof fieldElementSchema>;
export type ElementType = FormElement["type"];

export const PRESETS = ["custom", "classic", "cod_red", "sunset", "ocean", "midnight", "rose", "forest", "golden"] as const;
export type PresetName = (typeof PRESETS)[number];

export const designSchema = z.object({
  preset: z.enum(PRESETS).default("cod_red"),
  direction: z.enum(["ltr", "rtl"]).default("ltr"),
  /** Libellés à gauche des champs (ordinateur) ou au-dessus. Sur mobile, toujours au-dessus. */
  labelPosition: z.enum(["left", "top"]).default("left"),
  fontFamily: z.string().max(120).default("inherit"),
  textColor: color.default("#000000"),
  textSize: z.number().int().min(10).max(24).default(16),
  bold: z.boolean().default(false),
  italic: z.boolean().default(false),
  background: color.default("#ffffff"),
  borderColor: color.default("#000000"),
  borderWidth: z.number().int().min(0).max(10).default(0),
  radius: z.number().int().min(0).max(40).default(10),
  shadow: z.number().int().min(0).max(40).default(14),
  padding: z.number().int().min(0).max(60).default(16),
  spacing: z.number().int().min(0).max(40).default(12),
  maxWidth: z.number().int().min(280).max(1200).default(560),
  accentColor: color.default("#ef4444"),
  errorColor: color.default("#dc2626"),
  overlayColor: color.default("#00000099"),
  field: z
    .object({
      labelColor: color.default("#000000"),
      labelBold: z.boolean().default(true),
      background: color.default("#ffffff"),
      textColor: color.default("#111827"),
      borderColor: color.default("#d1d5db"),
      borderWidth: z.number().int().min(0).max(6).default(1),
      radius: z.number().int().min(0).max(30).default(8),
      height: z.number().int().min(32).max(72).default(44),
      iconBackground: color.default("#f3f4f6"),
      iconColor: color.default("#111827"),
      focusColor: color.default("#ef4444"),
    })
    .prefault({}),
});
export type FormDesign = z.infer<typeof designSchema>;

export const messagesSchema = z.object({
  required: shortText.default("Ce champ est obligatoire."),
  invalid: shortText.default("Ce champ est invalide."),
  invalidPhone: shortText.default("Numéro de téléphone invalide."),
  invalidEmail: shortText.default("Adresse e-mail invalide."),
  soldOut: shortText.default("Rupture de stock"),
  submitting: shortText.default("Envoi en cours…"),
  submitError: shortText.default("Une erreur est survenue. Veuillez réessayer."),
  blocked: shortText.default("Nous ne pouvons pas accepter cette commande. Contactez-nous."),
  limitReached: shortText.default("Désolé, vous n'êtes pas autorisé à passer plus de commandes, veuillez réessayer plus tard."),
  successTitle: shortText.default("Merci pour votre commande !"),
  successText: longText.default("Votre commande {order_name} a bien été enregistrée. Nous vous appellerons pour la confirmer."),
  discountInvalid: shortText.default("Code promo invalide"),
  discountApplied: shortText.default("Code promo appliqué"),
});
export type FormMessages = z.infer<typeof messagesSchema>;

export const settingsSchema = z.object({
  mode: z.enum(["embedded", "popup"]).default("popup"),
  /** Bouton qui ouvre le formulaire (mode Pop-up). */
  buyButton: z
    .object({
      text: shortText.default("Commander maintenant - Paiement à la livraison"),
      subtitle: shortText.default(""),
      style: buttonStyleSchema.prefault({}),
    })
    .prefault({}),
  stickyButton: z
    .object({
      enabled: z.boolean().default(true),
      position: z.enum(["bottom", "top"]).default("bottom"),
      /** Toujours visible (sinon seulement quand le bouton d'achat n'est plus à l'écran). */
      alwaysVisible: z.boolean().default(false),
      desktop: z.boolean().default(false),
      text: shortText.default(""),
    })
    .prefault({}),
  countries: z.array(z.string().length(2)).max(250).default(["CI"]),
  defaultCountry: z.string().length(2).default("CI"),
  outOfStock: z.enum(["disable", "hide", "allow"]).default("disable"),
  disableAutocomplete: z.boolean().default(false),
  /** Affiche l'upsell 1-Click dans une fenêtre après la commande. */
  postPurchasePopup: z.boolean().default(true),
  downsellOnClose: z.boolean().default(true),
  hideAddToCart: z.boolean().default(false),
  hideBuyNow: z.boolean().default(true),
  /** Sélecteur CSS de boutons du thème (PageFly, GemPages…) qui ouvrent le formulaire. */
  triggerSelector: z.string().max(300).default(""),
});
export type FormSettings = z.infer<typeof settingsSchema>;

export const customCssSchema = z.object({
  enabled: z.boolean().default(false),
  css: z.string().max(50_000).default(""),
});

export const formConfigSchema = z.object({
  schemaVersion: z.literal(2).default(2),
  settings: settingsSchema.prefault({}),
  design: designSchema.prefault({}),
  messages: messagesSchema.prefault({}),
  customCss: customCssSchema.prefault({}),
  elements: z.array(elementSchema).max(80),
});
export type FormConfig = z.infer<typeof formConfigSchema>;

/** Vérifie les invariants qui ne s'expriment pas en Zod simple. */
export function checkFormInvariants(config: FormConfig): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const keys = new Set<string>();
  for (const el of config.elements) {
    if (ids.has(el.id)) errors.push(`Identifiant d'élément dupliqué : ${el.id}`);
    ids.add(el.id);
    if (el.type === "field") {
      if (keys.has(el.key)) errors.push(`Clé de champ dupliquée : ${el.key}`);
      keys.add(el.key);
      if (["select", "radio", "multi_choice"].includes(el.input) && el.options.length === 0) {
        errors.push(`Le champ « ${el.label || el.key} » doit avoir au moins une option`);
      }
    }
  }
  if (!config.elements.some((e) => e.type === "field" && e.input === "phone")) errors.push("Le formulaire doit contenir un champ Téléphone");
  if (!config.elements.some((e) => e.type === "submit")) errors.push("Le formulaire doit contenir un bouton de commande");
  for (const el of config.elements) {
    if (el.condition && !keys.has(el.condition.fieldKey)) {
      errors.push(`Condition de « ${el.id} » : champ inconnu ${el.condition.fieldKey}`);
    }
  }
  return errors;
}

/** Accepte aussi les configurations v1 (les nouveaux réglages prennent leurs valeurs par défaut). */
export function parseFormConfig(input: unknown):
  | { ok: true; config: FormConfig }
  | { ok: false; errors: string[] } {
  const raw = input && typeof input === "object" ? { ...(input as Record<string, unknown>), schemaVersion: 2 } : input;
  const r = formConfigSchema.safeParse(raw);
  if (!r.success) {
    return { ok: false, errors: r.error.issues.map((i) => `${i.path.join(".")} : ${i.message}`) };
  }
  const inv = checkFormInvariants(r.data);
  if (inv.length) return { ok: false, errors: inv };
  return { ok: true, config: r.data };
}
