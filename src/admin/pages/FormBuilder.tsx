import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useMemo, useRef, useState } from "react";
import { CUSTOM_FIELDS, DEFAULT_ICON, ELEMENT_LABELS, INPUT_LABELS, SHOPIFY_FIELDS, createElement, createField, defaultFormConfig, newId, type LibraryItem } from "../../shared/defaults";
import { formConfigSchema, parseFormConfig, type ElementType, type FieldElement, type FormConfig, type FormDesign, type FormElement, type IconName } from "../../shared/form-schema";
import { PRESET_GROUPS, PRESET_LIST, applyPreset } from "../../shared/presets";
import type { PublicOffer, ShippingRate } from "../../shared/offers-schema";
import { validateCustomCss } from "../../shared/css-validate";
import { KbForm, type ProductData } from "../../storefront/renderer";
import { Accordion, ButtonStyleEditor, COUNTRIES, Check, Choice, ColorBox, CountryPicker, Field, Icon, IconPicker, Section, Segmented, Slider, Stepper, Switch } from "../components/kit";
import { Badge, date, useAction, useLoad } from "../components/ui";
import { api, pickProducts } from "../lib/api";
import type { PageProps } from "../lib/types";

export interface FormRecord {
  id: string;
  name: string;
  is_default: boolean;
  active: boolean;
  config: FormConfig;
  version: number;
  products: { product_id: string; product_title: string | null }[];
}

const SAMPLE: ProductData = {
  id: "0",
  title: "Produit exemple",
  image: null,
  selectedVariantId: "1",
  variants: [
    { id: "1", title: "Noir", price: 1500000, compareAtPrice: 2000000, available: true, image: null },
    { id: "2", title: "Blanc", price: 1500000, compareAtPrice: null, available: true, image: null },
  ],
};

const ELEMENT_ICON: Record<Exclude<ElementType, "field">, IconName> = {
  heading: "star",
  text: "note",
  image: "star",
  countdown: "calendar",
  cart: "cart",
  upsells: "gift",
  shipping: "truck",
  summary: "bag",
  discount_code: "tag",
  submit: "check",
  whatsapp_button: "whatsapp",
  link_button: "arrow",
  checkout_button: "lock",
  divider: "none",
  spacer: "none",
};

function rowLabel(el: FormElement): string {
  if (el.type === "field") return `${el.label || INPUT_LABELS[el.input]}${el.required ? " *" : ""}`;
  if (el.type === "heading" || el.type === "text") return `${ELEMENT_LABELS[el.type]} : ${el.text.replace(/<[^>]+>/g, "").slice(0, 40)}`;
  if (el.type === "submit" || el.type === "whatsapp_button" || el.type === "link_button" || el.type === "checkout_button") return `${ELEMENT_LABELS[el.type]} : ${el.text}`;
  return ELEMENT_LABELS[el.type];
}
function rowIcon(el: FormElement): IconName {
  if (el.type === "field") return el.iconName ?? DEFAULT_ICON[el.input] ?? "note";
  return ELEMENT_ICON[el.type];
}

/* ---------- Aperçu en direct ---------- */

type PreviewState = "form" | "button" | "errors";
function Preview({ config, formId, offers, shippingRates, moneyFormat, currency, device, state }: {
  config: FormConfig;
  formId: string;
  offers: PublicOffer[];
  shippingRates: ShippingRate[];
  moneyFormat: string;
  currency: string;
  device: "mobile" | "desktop";
  state: PreviewState;
}) {
  const host = useRef<HTMLDivElement>(null);
  const form = useRef<KbForm | null>(null);
  const parsed = useMemo(() => formConfigSchema.safeParse(config), [config]);
  useEffect(() => {
    if (!host.current || !parsed.success) return;
    const opts = {
      config: parsed.data,
      formId,
      product: SAMPLE,
      offers: offers.map((o) => ({ ...o, config: { ...(o.config as object), productIds: [], triggerProductIds: [] } })) as unknown as PublicOffer[],
      shippingRates,
      hasDiscountCodes: true,
      moneyFormat,
      currency,
      mode: "preview" as const,
      previewOpen: parsed.data.settings.mode === "popup" && state !== "button",
      previewErrors: state === "errors",
    };
    if (!form.current) form.current = new KbForm(host.current, opts);
    else form.current.update(opts);
  }, [parsed, offers, shippingRates, state, formId, moneyFormat, currency]);
  useEffect(() => () => form.current?.destroy(), []);
  return (
    <div className={`preview ${device}`}>
      {!parsed.success && <div className="banner err">Configuration invalide : {parsed.error.issues[0]?.message}</div>}
      <div ref={host} />
    </div>
  );
}

/* ---------- Ligne de champ (glisser-déposer + réglages en accordéon) ---------- */

function FieldRow({ el, open, onOpen, onChange, onDuplicate, onRemove, fields }: {
  el: FormElement;
  open: boolean;
  onOpen: () => void;
  onChange: (e: FormElement) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  fields: FieldElement[];
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: el.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined, position: "relative" }} className={`frow${el.visible ? "" : " off"}`}>
      <div className="frow-head">
        <span className="grip" {...attributes} {...listeners} title="Glisser pour déplacer" aria-label="Déplacer">
          ⋮⋮
        </span>
        <Icon name={rowIcon(el)} />
        <span className="name" onClick={onOpen} title="Modifier">
          {rowLabel(el)}
          {el.condition && <span className="muted small"> · conditionnel</span>}
        </span>
        <button className="icon-btn" title={el.visible ? "Masquer" : "Afficher"} onClick={() => onChange({ ...el, visible: !el.visible })}>
          {el.visible ? "👁" : "◌"}
        </button>
        <button className="icon-btn" title="Dupliquer" onClick={onDuplicate}>
          ⧉
        </button>
        <button className="icon-btn" title="Supprimer" onClick={onRemove}>
          🗑
        </button>
        <button className="icon-btn" title="Réglages" onClick={onOpen}>
          {open ? "▴" : "✎"}
        </button>
      </div>
      {open && (
        <div className="frow-body">
          <ElementBody el={el} onChange={onChange} fields={fields} />
        </div>
      )}
    </div>
  );
}

function ConditionEditor({ el, fields, onChange }: { el: FormElement; fields: FieldElement[]; onChange: (e: FormElement) => void }) {
  const others = fields.filter((f) => f.id !== el.id);
  const c = el.condition;
  return (
    <Accordion title="Affichage conditionnel" subtitle={c ? "Actif" : "Toujours affiché"}>
      <p className="help">Exemple : afficher « Adresse » seulement si le client choisit « Livraison à domicile » dans un champ Choix unique.</p>
      <Switch label="Afficher seulement si une condition est remplie" checked={Boolean(c)} onChange={(v) => onChange({ ...el, condition: v ? { fieldKey: others[0]?.key ?? "", operator: "equals", value: "" } : null })} />
      {c && (
        <div className="grid3">
          <Choice label="Champ" value={c.fieldKey} onChange={(v) => onChange({ ...el, condition: { ...c, fieldKey: v } })} options={others.map((f) => ({ value: f.key, label: f.label || f.key }))} />
          <Choice
            label="Condition"
            value={c.operator}
            onChange={(v) => onChange({ ...el, condition: { ...c, operator: v } })}
            options={[
              { value: "equals", label: "est égal à" },
              { value: "not_equals", label: "est différent de" },
              { value: "contains", label: "contient" },
              { value: "filled", label: "est rempli / coché" },
              { value: "empty", label: "est vide / non coché" },
            ]}
          />
          {!["filled", "empty"].includes(c.operator) && <Field label="Valeur" value={c.value} onChange={(v) => onChange({ ...el, condition: { ...c, value: v } })} />}
        </div>
      )}
    </Accordion>
  );
}

const ALIGN = [
  { value: "left" as const, label: "Gauche" },
  { value: "center" as const, label: "Centre" },
  { value: "right" as const, label: "Droite" },
];

function TextStyle({ el, set }: { el: { bold: boolean; italic: boolean; align: "left" | "center" | "right"; size: number; color: string | null }; set: (p: Record<string, unknown>) => void }) {
  return (
    <>
      <div className="row">
        <Segmented value={el.align} options={ALIGN} onChange={(v) => set({ align: v })} />
        <div className="seg">
          <button type="button" className={el.bold ? "on" : ""} onClick={() => set({ bold: !el.bold })}>
            <b>B</b>
          </button>
          <button type="button" className={el.italic ? "on" : ""} onClick={() => set({ italic: !el.italic })}>
            <i>I</i>
          </button>
        </div>
      </div>
      <div className="grid2">
        <Stepper label="Taille du texte" value={el.size} min={10} max={48} onChange={(v) => set({ size: v })} />
        <ColorBox label="Couleur du texte" value={el.color} onChange={(v) => set({ color: v })} nullable />
      </div>
    </>
  );
}

function ElementBody({ el, onChange, fields }: { el: FormElement; onChange: (e: FormElement) => void; fields: FieldElement[] }) {
  const set = (p: Record<string, unknown>) => onChange({ ...el, ...p } as FormElement);
  const cond = <ConditionEditor el={el} fields={fields} onChange={onChange} />;
  switch (el.type) {
    case "field": {
      const hasOptions = ["select", "radio", "multi_choice"].includes(el.input);
      const isCheck = ["checkbox", "marketing_consent", "terms"].includes(el.input);
      const isPhone = el.input === "phone" || el.input === "phone_secondary";
      const isText = !hasOptions && !isCheck && el.input !== "date" && el.input !== "country";
      return (
        <>
          <Field label="Libellé" value={el.label} max={300} onChange={(v) => set({ label: v })} />
          <Check label="Masquer le libellé" checked={el.hideLabel} onChange={(v) => set({ hideLabel: v })} />
          {!isCheck && <Field label="Texte d'exemple (placeholder)" value={el.placeholder} onChange={(v) => set({ placeholder: v })} />}
          {isCheck && <Field label="Texte à côté de la case" value={el.text} onChange={(v) => set({ text: v })} hint="Laissez vide pour utiliser le libellé." />}
          {el.input === "terms" && <Field label="Lien de la politique" value={el.linkUrl} onChange={(v) => set({ linkUrl: v })} placeholder="https://…" />}
          <div className="row">
            <Check label="Obligatoire" checked={el.required} onChange={(v) => set({ required: v })} />
            {!isCheck && (
              <Segmented
                value={el.width}
                options={[
                  { value: "full", label: "Pleine largeur" },
                  { value: "half", label: "Demi-largeur" },
                ]}
                onChange={(v) => set({ width: v })}
              />
            )}
          </div>
          {el.required && <Field label="Message si vide (facultatif)" value={el.errorMessage} onChange={(v) => set({ errorMessage: v })} placeholder="Message par défaut de l'onglet Messages" />}
          {!isCheck && (
            <div className="row">
              <Switch label="Afficher l'icône" checked={el.icon} onChange={(v) => set({ icon: v })} />
              {el.icon && <IconPicker value={el.iconName ?? DEFAULT_ICON[el.input] ?? "note"} onChange={(v) => set({ iconName: v })} />}
            </div>
          )}
          {hasOptions && (
            <Field
              label="Options (une par ligne)"
              multiline
              value={el.options.join("\n")}
              onChange={(v) => set({ options: v.split("\n").map((s) => s.trimStart()).slice(0, 100) })}
              hint="Ces valeurs apparaissent dans la commande et dans Google Sheets."
            />
          )}
          {isPhone && (
            <Accordion title="Validation du téléphone" subtitle="Format, pays, mobile uniquement">
              <Field label="Préfixe fixe (ex. +225)" value={el.prefix} onChange={(v) => set({ prefix: v })} hint="Affiché devant la saisie, le client ne peut pas l'effacer." />
              <Choice label="Pays du numéro" value={el.phoneCountry ?? ""} onChange={(v) => set({ phoneCountry: v || null })} options={[{ value: "", label: "Pays par défaut du formulaire" }, ...COUNTRIES.map(([c, n]) => ({ value: c, label: `${n} (${c})` }))]} />
              <Check label="Valider automatiquement le format du numéro" checked={el.phoneAutoValidate} onChange={(v) => set({ phoneAutoValidate: v })} hint="Refuse les numéros impossibles (trop courts, mauvais indicatif)." />
              <Check label="Accepter uniquement les numéros mobiles" checked={el.phoneMobileOnly} onChange={(v) => set({ phoneMobileOnly: v })} />
              <Check label="Accepter uniquement les pays du formulaire" checked={el.phoneFormCountriesOnly} onChange={(v) => set({ phoneFormCountriesOnly: v })} />
            </Accordion>
          )}
          {isText && el.input !== "number" && (
            <div className="grid2">
              <Stepper label="Longueur min." value={el.minLength ?? 0} min={0} max={5000} unit="car." onChange={(v) => set({ minLength: v || null })} />
              <Stepper label="Longueur max." value={el.maxLength ?? 0} min={0} max={5000} unit="car." onChange={(v) => set({ maxLength: v || null })} />
            </div>
          )}
          <Accordion title="Avancé" subtitle="Valeur par défaut, clé technique">
            <Field label="Valeur par défaut" value={el.defaultValue} onChange={(v) => set({ defaultValue: v })} />
            <Field label="Clé technique" value={el.key} onChange={(v) => set({ key: v.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 64) })} hint="Sert aux colonnes Google Sheets et aux conditions. Évitez de la changer après la mise en ligne." />
          </Accordion>
          {cond}
        </>
      );
    }
    case "heading":
      return (
        <>
          <Field label="Texte" value={el.text} max={300} onChange={(v) => set({ text: v })} />
          <TextStyle el={el} set={set} />
          {cond}
        </>
      );
    case "text":
      return (
        <>
          <Field label="Texte (HTML simple autorisé : <b>, <i>, <a>, <br>)" multiline value={el.text} onChange={(v) => set({ text: v })} />
          <TextStyle el={el} set={set} />
          <ColorBox label="Fond" value={el.background} onChange={(v) => set({ background: v })} nullable />
          {cond}
        </>
      );
    case "image":
      return (
        <>
          <Field label="URL de l'image" value={el.url} onChange={(v) => set({ url: v })} placeholder="https://cdn.shopify.com/…" hint="Astuce : Contenu > Fichiers dans Shopify, puis copier le lien." />
          <Field label="Texte alternatif" value={el.alt} onChange={(v) => set({ alt: v })} />
          <Slider label="Largeur max." value={el.maxWidth} min={20} max={1200} unit="px" onChange={(v) => set({ maxWidth: v })} />
          {cond}
        </>
      );
    case "countdown":
      return (
        <>
          <Field label="Texte" value={el.text} onChange={(v) => set({ text: v })} />
          <div className="grid2">
            <Stepper label="Durée" value={el.minutes} min={1} max={10080} unit="min" onChange={(v) => set({ minutes: v })} />
            <Choice
              label="À la fin"
              value={el.onEnd}
              onChange={(v) => set({ onEnd: v })}
              options={[
                { value: "restart", label: "Recommencer" },
                { value: "hide", label: "Masquer" },
              ]}
            />
            <ColorBox label="Fond" value={el.background} onChange={(v) => set({ background: v })} nullable />
            <ColorBox label="Texte" value={el.color} onChange={(v) => set({ color: v })} nullable />
          </div>
          <p className="help">Le compte à rebours repart pour chaque visiteur (honnête : aucune fausse date).</p>
          {cond}
        </>
      );
    case "cart":
      return (
        <>
          <p className="help">Affiche le produit, la variante, la quantité, puis les offres de quantité et les packs créés dans « Offres & Upsells ».</p>
          <Check label="Afficher l'image" checked={el.showImage} onChange={(v) => set({ showImage: v })} />
          <Check label="Afficher le choix de variante" checked={el.showVariantSelector} onChange={(v) => set({ showVariantSelector: v })} />
          <Check label="Afficher le sélecteur de quantité" checked={el.showQuantity} onChange={(v) => set({ showQuantity: v })} />
          <Check label="Afficher le prix" checked={el.showPrice} onChange={(v) => set({ showPrice: v })} />
          <div className="grid2">
            <Stepper label="Quantité max." value={el.maxQuantity} min={1} max={999} unit="" onChange={(v) => set({ maxQuantity: v })} />
            <Field label="Titre des offres" value={el.offersTitle} onChange={(v) => set({ offersTitle: v })} />
          </div>
          {cond}
        </>
      );
    case "upsells":
      return (
        <>
          <Field label="Titre (facultatif)" value={el.title} onChange={(v) => set({ title: v })} />
          <p className="help">Les produits proposés se gèrent dans « Offres & Upsells » → Upsells 1-Tick.</p>
          {cond}
        </>
      );
    case "shipping":
      return (
        <>
          <Field label="Titre" value={el.title} onChange={(v) => set({ title: v })} />
          <p className="help">Les tarifs se règlent dans Paramètres → Livraison & codes promo. Masqué si aucun tarif.</p>
          {cond}
        </>
      );
    case "summary":
      return (
        <>
          <div className="grid2">
            <Field label="Sous-total" value={el.subtotalLabel} onChange={(v) => set({ subtotalLabel: v })} />
            <Field label="Livraison" value={el.shippingLabel} onChange={(v) => set({ shippingLabel: v })} />
            <Field label="Réduction" value={el.discountLabel} onChange={(v) => set({ discountLabel: v })} />
            <Field label="Total" value={el.totalLabel} onChange={(v) => set({ totalLabel: v })} />
            <Field label="Livraison gratuite" value={el.freeLabel} onChange={(v) => set({ freeLabel: v })} />
          </div>
          {cond}
        </>
      );
    case "discount_code":
      return (
        <>
          <div className="grid2">
            <Field label="Libellé" value={el.label} onChange={(v) => set({ label: v })} />
            <Field label="Texte d'exemple" value={el.placeholder} onChange={(v) => set({ placeholder: v })} />
            <Field label="Bouton" value={el.buttonText} onChange={(v) => set({ buttonText: v })} />
          </div>
          <p className="help">Les codes se créent dans Paramètres → Livraison & codes promo.</p>
          {cond}
        </>
      );
    case "submit":
      return (
        <>
          <Field label="Texte du bouton" value={el.text} max={300} onChange={(v) => set({ text: v })} />
          <Field label="Sous-titre" value={el.subtext} onChange={(v) => set({ subtext: v })} hint="{total} affiche le total à payer à la livraison." />
          <ButtonStyleEditor style={el.style} onChange={(s) => set({ style: s })} />
        </>
      );
    case "whatsapp_button":
      return (
        <>
          <Field label="Texte du bouton" value={el.text} onChange={(v) => set({ text: v })} />
          <Field label="Numéro WhatsApp (international)" value={el.phone} onChange={(v) => set({ phone: v.replace(/[^\d+]/g, "") })} placeholder="2250700000000" />
          <Field label="Message prérempli" multiline value={el.message} onChange={(v) => set({ message: v })} hint="Variables : {product} {variant} {quantity} {total}" />
          <ButtonStyleEditor style={el.style} onChange={(s) => set({ style: s })} />
          {cond}
        </>
      );
    case "link_button":
      return (
        <>
          <Field label="Texte du bouton" value={el.text} onChange={(v) => set({ text: v })} />
          <Field label="Lien" value={el.url} onChange={(v) => set({ url: v })} placeholder="https://…" />
          <Check label="Ouvrir dans un nouvel onglet" checked={el.newTab} onChange={(v) => set({ newTab: v })} />
          <ButtonStyleEditor style={el.style} onChange={(s) => set({ style: s })} />
          {cond}
        </>
      );
    case "checkout_button":
      return (
        <>
          <Field label="Texte du bouton" value={el.text} onChange={(v) => set({ text: v })} />
          <p className="help">Envoie le client vers le paiement Shopify classique (carte, Mobile Money…) avec la variante et la quantité choisies.</p>
          <ButtonStyleEditor style={el.style} onChange={(s) => set({ style: s })} />
          {cond}
        </>
      );
    case "divider":
      return (
        <>
          <ColorBox label="Couleur" value={el.color} onChange={(v) => set({ color: v })} nullable />
          {cond}
        </>
      );
    case "spacer":
      return <Slider label="Hauteur" value={el.height} min={0} max={200} unit="px" onChange={(v) => set({ height: v })} />;
  }
}

/* ---------- Menu « Ajouter des champs » ---------- */

function AddMenu({ onAdd, onClose }: { onAdd: (item: LibraryItem) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"shopify" | "custom">("shopify");
  const [q, setQ] = useState("");
  const match = (i: LibraryItem) => i.label.toLowerCase().includes(q.toLowerCase());
  return (
    <div className="add-menu">
      <div className="row between" style={{ padding: "8px 8px 0" }}>
        <div className="search" style={{ flex: 1 }}>
          <span>🔍</span>
          <input autoFocus value={q} placeholder="Rechercher un champ" onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>
      <Segmented
        value={tab}
        options={[
          { value: "shopify", label: "Champs Shopify" },
          { value: "custom", label: "Champs personnalisés" },
        ]}
        onChange={setTab}
      />
      <div className="add-list">
        {tab === "shopify"
          ? SHOPIFY_FIELDS.filter(match).map((i) => (
              <button key={i.label} onClick={() => onAdd(i)}>
                <Icon name={i.icon} /> {i.label}
              </button>
            ))
          : CUSTOM_FIELDS.map((g) => {
              const items = g.items.filter(match);
              return items.length ? (
                <div key={g.group}>
                  <h4>{g.group}</h4>
                  {items.map((i) => (
                    <button key={i.label} onClick={() => onAdd(i)}>
                      <Icon name={i.icon} /> {i.label}
                    </button>
                  ))}
                </div>
              ) : null;
            })}
      </div>
    </div>
  );
}

/* ---------- Design ---------- */

function DesignEditor({ config, onChange }: { config: FormConfig; onChange: (c: FormConfig) => void }) {
  const [group, setGroup] = useState<(typeof PRESET_GROUPS)[number]["id"]>("all");
  const d = config.design;
  const set = (p: Partial<FormDesign>) => onChange({ ...config, design: { ...d, ...p, preset: "custom" } });
  const setF = (p: Partial<FormDesign["field"]>) => set({ field: { ...d.field, ...p } });
  return (
    <div className="stack">
      <div className="chips-filter">
        {PRESET_GROUPS.map((g) => (
          <button key={g.id} className={group === g.id ? "on" : ""} onClick={() => setGroup(g.id)}>
            {g.label}
          </button>
        ))}
      </div>
      <div className="presets">
        {PRESET_LIST.filter((p) => group === "all" || p.group === group).map((p) => {
          const bg = p.design.background ?? "#fff";
          const btn = p.button.gradientTo ? `linear-gradient(90deg, ${p.button.background}, ${p.button.gradientTo})` : (p.button.background ?? "#111");
          return (
            <button key={p.name} className={`preset${d.preset === p.name ? " on" : ""}`} onClick={() => onChange(applyPreset(config, p.name))}>
              <span className="thumb" style={{ background: bg, borderColor: p.design.borderColor ?? "#e5e7eb" }}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="line" style={{ border: `1px solid ${p.design.field?.borderColor ?? "#ddd"}` }}>
                    <span className="dot" style={{ background: p.design.field?.iconBackground ?? "#eee" }} />
                  </span>
                ))}
                <span className="btnbar" style={{ background: btn }} />
              </span>
              {p.label}
            </button>
          );
        })}
      </div>
      <p className="help">Choisir un style remplace les couleurs du formulaire et des boutons. Vous pouvez ensuite tout ajuster ci-dessous.</p>
      <Accordion title="Texte et disposition" subtitle="Police, taille, libellés, sens de lecture">
        <div className="grid2">
          <ColorBox label="Couleur du texte" value={d.textColor} onChange={(v) => set({ textColor: v ?? "#000000" })} />
          <Stepper label="Taille du texte" value={d.textSize} min={10} max={24} onChange={(v) => set({ textSize: v })} />
          <Choice
            label="Police"
            value={d.fontFamily}
            onChange={(v) => set({ fontFamily: v })}
            options={[
              { value: "inherit", label: "Celle du thème" },
              { value: "system-ui, sans-serif", label: "Système" },
              { value: "Arial, sans-serif", label: "Arial" },
              { value: "Georgia, serif", label: "Georgia" },
              { value: "'Trebuchet MS', sans-serif", label: "Trebuchet" },
              { value: "Verdana, sans-serif", label: "Verdana" },
            ]}
          />
          <Choice
            label="Position des libellés (ordinateur)"
            value={d.labelPosition}
            onChange={(v) => set({ labelPosition: v })}
            options={[
              { value: "left", label: "À gauche des champs" },
              { value: "top", label: "Au-dessus des champs" },
            ]}
          />
        </div>
        <div className="row">
          <div className="seg">
            <button type="button" className={d.bold ? "on" : ""} onClick={() => set({ bold: !d.bold })}>
              <b>B</b>
            </button>
            <button type="button" className={d.italic ? "on" : ""} onClick={() => set({ italic: !d.italic })}>
              <i>I</i>
            </button>
          </div>
          <Segmented
            value={d.direction}
            options={[
              { value: "ltr", label: "Gauche → droite" },
              { value: "rtl", label: "Droite → gauche (arabe)" },
            ]}
            onChange={(v) => set({ direction: v })}
          />
        </div>
      </Accordion>
      <Accordion title="Cadre du formulaire" subtitle="Fond, bordure, coins, ombre, largeur">
        <div className="grid2">
          <ColorBox label="Fond" value={d.background} onChange={(v) => set({ background: v ?? "#ffffff" })} />
          <ColorBox label="Bordure" value={d.borderColor} onChange={(v) => set({ borderColor: v ?? "#000000" })} />
          <Slider label="Épaisseur de bordure" value={d.borderWidth} min={0} max={10} unit="px" onChange={(v) => set({ borderWidth: v })} />
          <Slider label="Coins arrondis" value={d.radius} min={0} max={40} unit="px" onChange={(v) => set({ radius: v })} />
          <Slider label="Ombre" value={d.shadow} min={0} max={40} onChange={(v) => set({ shadow: v })} />
          <Slider label="Marge intérieure" value={d.padding} min={0} max={60} unit="px" onChange={(v) => set({ padding: v })} />
          <Slider label="Espace entre champs" value={d.spacing} min={0} max={40} unit="px" onChange={(v) => set({ spacing: v })} />
          <Slider label="Largeur max." value={d.maxWidth} min={280} max={1200} unit="px" onChange={(v) => set({ maxWidth: v })} />
        </div>
      </Accordion>
      <Accordion title="Champs de saisie" subtitle="Couleurs, bordure, hauteur, icônes">
        <div className="grid2">
          <ColorBox label="Libellés" value={d.field.labelColor} onChange={(v) => setF({ labelColor: v ?? "#000000" })} />
          <ColorBox label="Fond des champs" value={d.field.background} onChange={(v) => setF({ background: v ?? "#ffffff" })} />
          <ColorBox label="Texte saisi" value={d.field.textColor} onChange={(v) => setF({ textColor: v ?? "#111827" })} />
          <ColorBox label="Bordure" value={d.field.borderColor} onChange={(v) => setF({ borderColor: v ?? "#d1d5db" })} />
          <ColorBox label="Bordure au clic" value={d.field.focusColor} onChange={(v) => setF({ focusColor: v ?? "#ef4444" })} />
          <ColorBox label="Fond des icônes" value={d.field.iconBackground} onChange={(v) => setF({ iconBackground: v ?? "#f3f4f6" })} />
          <ColorBox label="Couleur des icônes" value={d.field.iconColor} onChange={(v) => setF({ iconColor: v ?? "#111827" })} />
          <Slider label="Épaisseur de bordure" value={d.field.borderWidth} min={0} max={6} unit="px" onChange={(v) => setF({ borderWidth: v })} />
          <Slider label="Coins arrondis" value={d.field.radius} min={0} max={30} unit="px" onChange={(v) => setF({ radius: v })} />
          <Slider label="Hauteur" value={d.field.height} min={32} max={72} unit="px" onChange={(v) => setF({ height: v })} />
        </div>
        <Check label="Libellés en gras" checked={d.field.labelBold} onChange={(v) => setF({ labelBold: v })} />
      </Accordion>
      <Accordion title="Couleurs d'accent" subtitle="Sélection, erreurs, fond de la popup">
        <div className="grid2">
          <ColorBox label="Accent (offres sélectionnées)" value={d.accentColor} onChange={(v) => set({ accentColor: v ?? "#ef4444" })} />
          <ColorBox label="Erreurs" value={d.errorColor} onChange={(v) => set({ errorColor: v ?? "#dc2626" })} />
          <ColorBox label="Fond derrière la popup" value={d.overlayColor} onChange={(v) => set({ overlayColor: v ?? "#00000099" })} />
        </div>
      </Accordion>
    </div>
  );
}

function CssEditor({ config, onChange }: { config: FormConfig; onChange: (c: FormConfig) => void }) {
  const res = useMemo(() => validateCustomCss(config.customCss.css), [config.customCss.css]);
  return (
    <div className="stack">
      <Switch label="Activer le CSS personnalisé" checked={config.customCss.enabled} onChange={(v) => onChange({ ...config, customCss: { ...config.customCss, enabled: v } })} />
      <p className="help">
        Le CSS s'applique uniquement au formulaire (il ne peut pas casser le thème). Classes utiles : <code>.kb-form</code>, <code>.kb-field</code>, <code>.kb-btn</code>, <code>.kb-cart</code>, <code>.kb-offer</code>.
      </p>
      <textarea className="code" spellCheck={false} value={config.customCss.css} onChange={(e) => onChange({ ...config, customCss: { ...config.customCss, css: e.target.value } })} placeholder=".kb-btn { letter-spacing: 1px; }" />
      {!res.ok && <ul className="err-list">{res.errors.slice(0, 5).map((e) => <li key={`${e.line}:${e.column}`}>Ligne {e.line} : {e.message}</li>)}</ul>}
    </div>
  );
}

/* ---------- Page ---------- */

export function FormBuilder({ boot, form, onSaved, toolbar }: PageProps & { form: FormRecord; onSaved: (f: FormRecord) => void; toolbar?: React.ReactNode }) {
  const [config, setConfig] = useState<FormConfig>(form.config);
  const [saved, setSaved] = useState<FormConfig>(form.config);
  const [name, setName] = useState(form.name);
  const [version, setVersion] = useState(form.version);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [pstate, setPstate] = useState<PreviewState>("form");
  const [bigPreview, setBigPreview] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [products, setProducts] = useState(form.products);
  const [showVersions, setShowVersions] = useState(false);
  const offers = useLoad<{ id: string; type: string; name: string; active: boolean; config: unknown }[]>("/offers");
  const versions = useLoad<{ version: number; note: string | null; created_at: string }[]>(showVersions ? `/forms/${form.id}/versions` : null, [showVersions]);
  const { busy, run } = useAction();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const dirty = config !== saved || name !== form.name;

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    addEventListener("beforeunload", h);
    return () => removeEventListener("beforeunload", h);
  }, [dirty]);

  const update = (c: FormConfig) => {
    setConfig(c);
    const r = parseFormConfig(c);
    setErrors(r.ok ? [] : r.errors);
  };
  const s = config.settings;
  const setS = (p: Partial<FormConfig["settings"]>) => update({ ...config, settings: { ...s, ...p } });
  const fields = config.elements.filter((e): e is FieldElement => e.type === "field");
  const keys = new Set(fields.map((f) => f.key));
  const replaceEl = (n: FormElement) => update({ ...config, elements: config.elements.map((x) => (x.id === n.id ? n : x)) });

  const add = (item: LibraryItem) => {
    const el = item.add.type === "field" ? createField(item.add.input, keys) : createElement(item.add.type, keys);
    const submitIdx = config.elements.findIndex((e) => e.type === "submit");
    const idx = submitIdx >= 0 ? submitIdx : config.elements.length;
    const elements = [...config.elements];
    elements.splice(idx, 0, el);
    update({ ...config, elements });
    setOpen(el.id);
    setAdding(false);
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = config.elements.findIndex((x) => x.id === e.active.id);
    const to = config.elements.findIndex((x) => x.id === e.over!.id);
    update({ ...config, elements: arrayMove(config.elements, from, to) });
  };
  const save = async () => {
    const r = await run(() => api<{ form: FormRecord; published?: { error?: string } }>(`/forms/${form.id}`, { method: "PUT", body: { name, config, expectedVersion: version } }), "Formulaire enregistré et publié");
    if (r) {
      setVersion(r.form.version);
      setSaved(config);
      onSaved({ ...r.form, products });
      if (r.published?.error) setErrors([`Enregistré, mais publication vers le thème impossible : ${r.published.error}`]);
    }
  };
  const discard = () => {
    setConfig(saved);
    setName(form.name);
    setErrors([]);
  };
  const publicOffers = (offers.data ?? []).filter((o) => o.active) as unknown as PublicOffer[];
  const preview = (
    <Preview config={config} formId={form.id} offers={publicOffers} shippingRates={boot.settings.orders.shippingRates} moneyFormat={boot.shop.moneyFormat} currency={boot.shop.currency} device={device} state={pstate} />
  );
  const previewBar = (
    <div className="row between" style={{ marginBottom: 8 }}>
      <Segmented
        value={device}
        options={[
          { value: "mobile", label: "📱 Mobile" },
          { value: "desktop", label: "🖥 Ordinateur" },
        ]}
        onChange={setDevice}
      />
      <Segmented
        value={pstate}
        options={[
          ...(s.mode === "popup" ? [{ value: "button" as const, label: "Bouton" }] : []),
          { value: "form" as const, label: "Formulaire" },
          { value: "errors" as const, label: "Erreurs" },
        ]}
        onChange={setPstate}
      />
    </div>
  );

  return (
    <div>
      {dirty && (
        <div className="savebar">
          <span>Modifications non enregistrées</span>
          <button className="btn sm ghost" onClick={discard}>
            Annuler
          </button>
          <button className="btn sm" disabled={busy || errors.length > 0} onClick={save}>
            {busy ? <span className="spinner" /> : "Enregistrer"}
          </button>
        </div>
      )}
      <div className="topbar">
        <h1>
          <input className="plain" style={{ maxWidth: 280, fontWeight: 650 }} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nom du formulaire" />
          {form.is_default ? <Badge tone="info">Principal</Badge> : form.active ? <Badge tone="ok">Actif</Badge> : <Badge>Inactif</Badge>}
        </h1>
        {toolbar}
        <button className="btn" onClick={() => setBigPreview(true)}>
          👁 Aperçu
        </button>
        <button className="btn" onClick={() => confirm("Remplacer tout le formulaire par le modèle par défaut ?") && update(defaultFormConfig())}>
          Réinitialiser
        </button>
        <button className="btn primary" disabled={busy || errors.length > 0 || !dirty} onClick={save}>
          Enregistrer
        </button>
      </div>
      {errors.length > 0 && (
        <div className="banner err">
          <ul style={{ margin: 0, paddingLeft: 18 }}>{errors.slice(0, 8).map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      <div className="builder">
        <div>
          <Section title="Type de formulaire" help="Pop-up : un bouton sur la page produit ouvre le formulaire (recommandé, plus de conversions). Intégré : le formulaire est affiché directement dans la page.">
            <div className="form-type">
              {(
                [
                  ["popup", "Pop-up", "▣"],
                  ["embedded", "Intégré", "▤"],
                ] as const
              ).map(([v, l, art]) => (
                <button key={v} className={s.mode === v ? "on" : ""} onClick={() => setS({ mode: v })}>
                  <span className="art" style={{ fontSize: 28 }}>
                    {art}
                  </span>
                  {s.mode === v ? `✓ ${l}` : l}
                </button>
              ))}
            </div>
          </Section>

          {s.mode === "popup" && (
            <Section title="Bouton d'achat" help="Le bouton affiché sur la page produit pour ouvrir le formulaire." collapsible>
              <div className="stack">
                <Field label="Texte du bouton" value={s.buyButton.text} max={300} onChange={(v) => setS({ buyButton: { ...s.buyButton, text: v } })} />
                <Field label="Sous-titre (facultatif)" value={s.buyButton.subtitle} onChange={(v) => setS({ buyButton: { ...s.buyButton, subtitle: v } })} hint="{total} affiche le prix." />
                <ButtonStyleEditor style={s.buyButton.style} onChange={(st) => setS({ buyButton: { ...s.buyButton, style: st } })} />
                <Accordion title="Bouton collant (sticky)" subtitle={s.stickyButton.enabled ? "Activé" : "Désactivé"}>
                  <p className="help">Un bouton fixé en bas (ou en haut) de l'écran mobile, qui reste visible pendant que le client fait défiler la page.</p>
                  <Switch label="Activer le bouton collant" checked={s.stickyButton.enabled} onChange={(v) => setS({ stickyButton: { ...s.stickyButton, enabled: v } })} />
                  {s.stickyButton.enabled && (
                    <>
                      <Segmented
                        value={s.stickyButton.position}
                        options={[
                          { value: "bottom", label: "En bas" },
                          { value: "top", label: "En haut" },
                        ]}
                        onChange={(v) => setS({ stickyButton: { ...s.stickyButton, position: v } })}
                      />
                      <Check label="Toujours visible" hint="Sinon, il n'apparaît que lorsque le bouton d'achat n'est plus à l'écran." checked={s.stickyButton.alwaysVisible} onChange={(v) => setS({ stickyButton: { ...s.stickyButton, alwaysVisible: v } })} />
                      <Check label="Aussi sur ordinateur" checked={s.stickyButton.desktop} onChange={(v) => setS({ stickyButton: { ...s.stickyButton, desktop: v } })} />
                      <Field label="Texte (vide = même texte que le bouton d'achat)" value={s.stickyButton.text} onChange={(v) => setS({ stickyButton: { ...s.stickyButton, text: v } })} />
                    </>
                  )}
                </Accordion>
              </div>
            </Section>
          )}

          <Section title="Pays" help="Pays où vous livrez. Le premier sert de pays par défaut pour le téléphone et l'adresse." collapsible>
            <div className="stack">
              <CountryPicker value={s.countries} onChange={(v) => setS({ countries: v, defaultCountry: v.includes(s.defaultCountry) ? s.defaultCountry : (v[0] ?? s.defaultCountry) })} />
              {s.countries.length > 1 && (
                <Choice label="Pays par défaut" value={s.defaultCountry} onChange={(v) => setS({ defaultCountry: v })} options={s.countries.map((c) => ({ value: c, label: COUNTRIES.find((x) => x[0] === c)?.[1] ?? c }))} />
              )}
            </div>
          </Section>

          <Section title="Champs du formulaire" help="Glissez ⋮⋮ pour réordonner, 👁 pour masquer, ✎ pour régler un champ. Le téléphone et le bouton de commande sont obligatoires.">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={config.elements.map((e) => e.id)} strategy={verticalListSortingStrategy}>
                <div className="frows">
                  {config.elements.map((el) => (
                    <FieldRow
                      key={el.id}
                      el={el}
                      fields={fields}
                      open={open === el.id}
                      onOpen={() => setOpen(open === el.id ? null : el.id)}
                      onChange={replaceEl}
                      onDuplicate={() => {
                        const copy = { ...structuredClone(el), id: newId(el.type.slice(0, 3)) } as FormElement;
                        if (copy.type === "field") copy.key = createField(copy.input, keys).key;
                        const i = config.elements.findIndex((x) => x.id === el.id);
                        const elements = [...config.elements];
                        elements.splice(i + 1, 0, copy);
                        update({ ...config, elements });
                      }}
                      onRemove={() => {
                        if (el.type === "submit" || (el.type === "field" && el.input === "phone" && fields.filter((f) => f.input === "phone").length === 1)) {
                          alert("Cet élément est obligatoire. Masquez-le plutôt (👁) si besoin.");
                          return;
                        }
                        if (confirm(`Supprimer « ${rowLabel(el)} » ?`)) update({ ...config, elements: config.elements.filter((x) => x.id !== el.id) });
                      }}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
            {adding ? (
              <AddMenu onAdd={add} onClose={() => setAdding(false)} />
            ) : (
              <button className="btn add-btn" onClick={() => setAdding(true)}>
                ⊕ Ajouter des champs
              </button>
            )}
          </Section>

          <Section title="Design du formulaire" help="Choisissez un style prêt à l'emploi puis ajustez les couleurs, coins et ombres." collapsible>
            <DesignEditor config={config} onChange={update} />
          </Section>

          <Section title="Préférences" help="Comportement du formulaire sur la page produit." collapsible defaultOpen={false}>
            <div className="stack">
              <Choice
                label="Produit en rupture de stock"
                value={s.outOfStock}
                onChange={(v) => setS({ outOfStock: v })}
                options={[
                  { value: "disable", label: "Afficher le bouton désactivé « Rupture de stock »" },
                  { value: "hide", label: "Masquer le formulaire" },
                  { value: "allow", label: "Accepter quand même la commande" },
                ]}
              />
              <Check label="Masquer le bouton « Ajouter au panier » du thème" checked={s.hideAddToCart} onChange={(v) => setS({ hideAddToCart: v })} />
              <Check label="Masquer le bouton « Acheter maintenant » du thème" checked={s.hideBuyNow} onChange={(v) => setS({ hideBuyNow: v })} />
              <Check label="Désactiver la saisie automatique du navigateur" checked={s.disableAutocomplete} onChange={(v) => setS({ disableAutocomplete: v })} />
              <Check label="Proposer l'upsell 1-Click après la commande" hint="Configuré dans Offres & Upsells → 1-Click." checked={s.postPurchasePopup} onChange={(v) => setS({ postPurchasePopup: v })} />
              <Check label="Proposer le downsell quand le client ferme la popup" hint="Configuré dans Offres & Upsells → Downsells." checked={s.downsellOnClose} onChange={(v) => setS({ downsellOnClose: v })} />
              <Field
                label="Boutons du thème qui ouvrent le formulaire (sélecteur CSS)"
                value={s.triggerSelector}
                onChange={(v) => setS({ triggerSelector: v })}
                placeholder=".mon-bouton, #acheter"
                hint="Utile avec PageFly, GemPages, Shogun : tout élément correspondant ouvrira le formulaire. Laissez vide sinon."
              />
            </div>
          </Section>

          <Section title="Messages" help="Textes affichés au client (erreurs, succès, blocages)." collapsible defaultOpen={false}>
            <div className="grid2">
              {(
                [
                  ["required", "Champ obligatoire"],
                  ["invalid", "Champ invalide"],
                  ["invalidPhone", "Téléphone invalide"],
                  ["invalidEmail", "E-mail invalide"],
                  ["soldOut", "Rupture de stock"],
                  ["submitting", "Envoi en cours"],
                  ["submitError", "Erreur d'envoi"],
                  ["blocked", "Commande bloquée (antifraude)"],
                  ["limitReached", "Limite de commandes atteinte"],
                  ["discountInvalid", "Code promo invalide"],
                  ["discountApplied", "Code promo appliqué"],
                  ["successTitle", "Titre de confirmation"],
                ] as const
              ).map(([k, l]) => (
                <Field key={k} label={l} value={config.messages[k]} onChange={(v) => update({ ...config, messages: { ...config.messages, [k]: v } })} />
              ))}
            </div>
            <div style={{ marginTop: 10 }}>
              <Field label="Texte de confirmation" multiline value={config.messages.successText} onChange={(v) => update({ ...config, messages: { ...config.messages, successText: v } })} hint="{order_name} = numéro de commande. La redirection après commande se règle dans Paramètres → Général." />
            </div>
          </Section>

          <Section title="CSS personnalisé" help="Pour les utilisateurs avancés." collapsible defaultOpen={false}>
            <CssEditor config={config} onChange={update} />
          </Section>

          {!form.is_default && (
            <Section title="Produits de ce formulaire" help="Ce formulaire remplace le formulaire principal sur ces produits uniquement." collapsible>
              <div className="stack">
                <div className="row">
                  <button
                    className="btn"
                    onClick={async () => {
                      const picked = await pickProducts(true);
                      if (picked === null) return alert("Sélecteur de produits disponible uniquement dans l'administration Shopify.");
                      const merged = [...products];
                      for (const p of picked) if (!merged.some((m) => m.product_id === p.id)) merged.push({ product_id: p.id, product_title: p.title });
                      setProducts(merged);
                    }}
                  >
                    + Choisir des produits
                  </button>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => run(() => api(`/forms/${form.id}/products`, { method: "PUT", body: { products: products.map((p) => ({ id: p.product_id, title: p.product_title ?? undefined })) } }), "Produits associés")}
                  >
                    Enregistrer les produits
                  </button>
                </div>
                <div className="chips">
                  {products.map((p) => (
                    <span key={p.product_id} className="chip">
                      {p.product_title ?? p.product_id}
                      <button onClick={() => setProducts(products.filter((x) => x.product_id !== p.product_id))}>×</button>
                    </span>
                  ))}
                  {!products.length && <span className="muted small">Aucun produit : ce formulaire n'est affiché nulle part.</span>}
                </div>
              </div>
            </Section>
          )}

          <Section title="Historique des versions" help="Chaque enregistrement crée une version (50 conservées). Restaurer crée une nouvelle version." collapsible defaultOpen={false} actions={<button className="btn sm" onClick={() => setShowVersions(true)}>Charger</button>}>
            {showVersions && (
              <table>
                <tbody>
                  {(versions.data ?? []).map((v) => (
                    <tr key={v.version}>
                      <td>v{v.version}</td>
                      <td>{date(v.created_at)}</td>
                      <td className="muted small">{v.note ?? ""}</td>
                      <td>
                        {v.version !== version && (
                          <button
                            className="btn sm"
                            onClick={async () => {
                              if (dirty && !confirm("Les modifications non enregistrées seront perdues. Continuer ?")) return;
                              const r = await run(() => api<FormRecord>(`/forms/${form.id}/restore`, { body: { version: v.version } }), `Version ${v.version} restaurée`);
                              if (r) {
                                setConfig(r.config);
                                setSaved(r.config);
                                setVersion(r.version);
                                void versions.reload();
                              }
                            }}
                          >
                            Restaurer
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Section>
        </div>
        <div className="preview-col">
          {previewBar}
          {preview}
          <p className="muted small">Aperçu en direct avec un produit exemple. Les prix réels sont relus dans Shopify à chaque commande.</p>
        </div>
      </div>
      {bigPreview && (
        <div className="modal-back" onClick={() => setBigPreview(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Aperçu</h2>
              <button className="icon-btn" onClick={() => setBigPreview(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {previewBar}
              <Preview config={config} formId={form.id} offers={publicOffers} shippingRates={boot.settings.orders.shippingRates} moneyFormat={boot.shop.moneyFormat} currency={boot.shop.currency} device={device} state={pstate} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
