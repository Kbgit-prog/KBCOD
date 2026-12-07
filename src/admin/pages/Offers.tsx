import { useState } from "react";
import { newId } from "../../shared/defaults";
import { offerConfigSchemas, type OfferType, type QuantityTier } from "../../shared/offers-schema";
import { Check, Choice, ColorBox, EmptyState, Field, HowTo, NumberField, Section, Segmented, Switch } from "../components/kit";
import { Badge, ErrorBanner, Loading, money, useAction, useLoad } from "../components/ui";
import { api, pickProducts } from "../lib/api";
import type { PageProps } from "../lib/types";

interface OfferRow {
  id?: string;
  type: OfferType;
  name: string;
  active: boolean;
  priority: number;
  config: any;
}

const TYPES: { type: OfferType; title: string; desc: string; art: "list" | "bundle" | "chart"; how: string }[] = [
  {
    type: "quantity",
    title: "Remises de quantité",
    desc: "« Achetez 2, économisez 10 % » : paliers affichés dans le panier du formulaire.",
    art: "list",
    how: "Créez des paliers (1, 2, 3 articles…) avec une remise et un badge. Ils apparaissent dans le bloc « Contenu du panier / Offres » du formulaire. Le client choisit un palier, la quantité et le prix se mettent à jour. Le serveur recalcule toujours le prix réel.",
  },
  {
    type: "bundle",
    title: "Packs (bundles)",
    desc: "Plusieurs produits vendus ensemble à prix réduit.",
    art: "bundle",
    how: "Choisissez les produits du pack et la remise. Sur les produits déclencheurs, le pack s'affiche comme une option dans le panier du formulaire. S'il est choisi, la commande contient tous les produits du pack avec la remise.",
  },
  {
    type: "upsell",
    title: "Upsells 1-Tick",
    desc: "Une case à cocher dans le formulaire pour ajouter un produit.",
    art: "list",
    how: "Le client coche « Ajouter ce produit » avant de commander. Ajoutez le bloc « Upsells 1-Tick » dans le formulaire (déjà présent par défaut).",
  },
  {
    type: "post_purchase",
    title: "Upsells 1-Click",
    desc: "Proposé juste après la commande ; ajouté à la même commande en un clic.",
    art: "chart",
    how: "Après la commande, une fenêtre propose un produit. S'il accepte, le produit est ajouté à la commande existante (modification de commande Shopify) : pas de seconde commande, pas de double frais de livraison. Activez « Proposer l'upsell 1-Click » dans Préférences du formulaire.",
  },
  {
    type: "downsell",
    title: "Downsells",
    desc: "Une remise proposée quand le client ferme le formulaire sans commander.",
    art: "chart",
    how: "Si le client ferme la popup sans commander, une offre de réduction s'affiche. S'il accepte, le formulaire se rouvre avec la remise appliquée. Activez « Proposer le downsell » dans Préférences du formulaire.",
  },
];
const TYPE_TITLE = Object.fromEntries(TYPES.map((t) => [t.type, t.title])) as Record<OfferType, string>;

const DISCOUNTS = [
  { value: "none", label: "Aucune remise" },
  { value: "percentage", label: "Pourcentage (%)" },
  { value: "fixed", label: "Montant retiré" },
  { value: "fixed_price", label: "Prix total fixe" },
] as const;

function ProductTargets({ ids, onChange, label }: { ids: string[]; onChange: (ids: string[]) => void; label: string }) {
  return (
    <div className="stack">
      <b className="small">{label}</b>
      <div className="row">
        <Badge tone={ids.length ? "info" : undefined}>{ids.length ? `${ids.length} produit(s)` : "Tous les produits"}</Badge>
        <button
          className="btn sm"
          onClick={async () => {
            const p = await pickProducts(true);
            if (p === null) {
              const raw = prompt("IDs produits (séparés par des virgules)", ids.join(","));
              if (raw !== null) onChange(raw.split(",").map((x) => x.trim()).filter((x) => /^\d+$/.test(x)));
              return;
            }
            if (p.length) onChange([...new Set([...ids, ...p.map((x) => x.id)])]);
          }}
        >
          Choisir des produits
        </button>
        {ids.length > 0 && (
          <button className="btn sm" onClick={() => onChange([])}>
            Tous les produits
          </button>
        )}
      </div>
    </div>
  );
}

function ProductChoice({ cfg, set, currency }: { cfg: any; set: (p: any) => void; currency: string }) {
  return (
    <div className="row">
      {cfg.imageUrl && <img src={cfg.imageUrl} alt="" width={40} height={40} style={{ objectFit: "cover", borderRadius: 6 }} />}
      <span style={{ flex: 1 }}>
        {cfg.productTitle ? <b>{cfg.productTitle}</b> : <span className="muted">Aucun produit choisi</span>}
        {cfg.displayPrice !== null && cfg.displayPrice !== undefined && <span className="muted small"> · {money(cfg.displayPrice, currency)}</span>}
      </span>
      <button
        className="btn sm"
        onClick={async () => {
          const p = await pickProducts(false);
          if (!p || !p[0]) return;
          const v = p[0].variants[0];
          if (!v) return;
          set({ productId: p[0].id, variantId: v.id, productTitle: `${p[0].title}${p[0].variants.length > 1 ? ` (${v.title})` : ""}`, displayPrice: v.price, imageUrl: cfg.imageUrl || p[0].image || "" });
        }}
      >
        Choisir le produit
      </button>
    </div>
  );
}

function DiscountFields({ cfg, set, types }: { cfg: any; set: (p: any) => void; types: readonly string[] }) {
  return (
    <div className="grid2">
      <Choice label="Remise" value={cfg.discountType} onChange={(v) => set({ discountType: v })} options={DISCOUNTS.filter((d) => types.includes(d.value)).map((d) => ({ value: d.value, label: d.label }))} />
      {cfg.discountType !== "none" && <NumberField label={cfg.discountType === "percentage" ? "Pourcentage" : cfg.discountType === "fixed_price" ? "Prix total" : "Montant"} suffix={cfg.discountType === "percentage" ? "%" : undefined} value={cfg.value} step={0.01} onChange={(v) => set({ value: v ?? 0 })} />}
    </div>
  );
}

function OfferEditor({ offer, onSave, onCancel, busy, currency }: { offer: OfferRow; onSave: (o: OfferRow) => void; onCancel: () => void; busy: boolean; currency: string }) {
  const [o, setO] = useState<OfferRow>(offer);
  const cfg = o.config;
  const set = (patch: any) => setO({ ...o, config: { ...cfg, ...patch } });
  const parsed = offerConfigSchemas[o.type].safeParse(cfg);
  const tiers: QuantityTier[] = cfg.tiers ?? [];
  const setTier = (i: number, patch: Partial<QuantityTier>) => set({ tiers: tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const meta = TYPES.find((t) => t.type === o.type)!;
  return (
    <>
      <div className="topbar">
        <button className="btn" onClick={onCancel}>
          ←
        </button>
        <h1>
          {o.id ? "Modifier" : "Créer"} · {meta.title}
        </h1>
        <button className="btn primary" disabled={busy || !parsed.success || !o.name} onClick={() => onSave({ ...o, config: parsed.success ? parsed.data : cfg })}>
          Enregistrer
        </button>
      </div>
      <HowTo>{meta.how}</HowTo>
      <Section title="Général">
        <div className="stack">
          <div className="grid2">
            <Field label="Nom interne (non visible par le client)" value={o.name} onChange={(v) => setO({ ...o, name: v })} />
            <NumberField label="Priorité" value={o.priority} min={-1000} max={1000} onChange={(v) => setO({ ...o, priority: v ?? 0 })} hint="La plus haute l'emporte si plusieurs offres visent le même produit." />
          </div>
          <Switch label="Offre active" checked={o.active} onChange={(v) => setO({ ...o, active: v })} />
          <ProductTargets label={o.type === "quantity" ? "Produits concernés" : "Afficher sur les produits"} ids={(o.type === "quantity" ? cfg.productIds : cfg.triggerProductIds) ?? []} onChange={(ids) => set(o.type === "quantity" ? { productIds: ids } : { triggerProductIds: ids })} />
        </div>
      </Section>

      {o.type === "quantity" && (
        <Section title="Paliers" help="Un palier = une quantité et sa remise. Cochez « Présélectionné » pour le palier choisi par défaut.">
          <div className="stack">
            <div className="grid3">
              <Choice
                label="Style"
                value={cfg.style ?? "list"}
                onChange={(v) => set({ style: v })}
                options={[
                  { value: "list", label: "Liste" },
                  { value: "cards", label: "Cartes" },
                ]}
              />
              <ColorBox label="Couleur d'accent" value={cfg.accentColor ?? "#2563eb"} onChange={(v) => set({ accentColor: v ?? "#2563eb" })} />
            </div>
            <Check label="Masquer le sélecteur de quantité (le palier fixe la quantité)" checked={cfg.hideQuantitySelector ?? true} onChange={(v) => set({ hideQuantitySelector: v })} />
            {tiers.map((t, i) => (
              <div key={t.id} className="card" style={{ background: "#fafafa", margin: 0 }}>
                <div className="row between" style={{ marginBottom: 8 }}>
                  <b>Palier {i + 1}</b>
                  <button className="btn sm danger" disabled={tiers.length <= 1} onClick={() => set({ tiers: tiers.filter((_, j) => j !== i) })}>
                    Supprimer
                  </button>
                </div>
                <div className="grid2">
                  <NumberField label="Quantité" value={t.quantity} min={1} max={999} onChange={(v) => setTier(i, { quantity: Math.max(1, Math.round(v ?? 1)) })} />
                  <Field label="Titre" value={t.title} onChange={(v) => setTier(i, { title: v })} placeholder={`Achetez ${t.quantity}`} />
                  <Field label="Sous-titre" value={t.subtitle} onChange={(v) => setTier(i, { subtitle: v })} placeholder="Ex : Économisez 10 %" />
                  <Field label="Badge" value={t.badge} onChange={(v) => setTier(i, { badge: v })} placeholder="Le plus populaire" />
                  <Field label="Image (URL, facultatif)" value={t.imageUrl} onChange={(v) => setTier(i, { imageUrl: v })} />
                </div>
                <div style={{ marginTop: 8 }}>
                  <DiscountFields cfg={t} set={(p) => setTier(i, p)} types={["none", "percentage", "fixed", "fixed_price"]} />
                </div>
                <div className="row" style={{ marginTop: 8 }}>
                  <Check label="Présélectionné" checked={t.preselected} onChange={(v) => set({ tiers: tiers.map((x, j) => ({ ...x, preselected: j === i ? v : v ? false : x.preselected })) })} />
                  <Check label="Livraison offerte" checked={t.freeShipping} onChange={(v) => setTier(i, { freeShipping: v })} />
                </div>
              </div>
            ))}
            {tiers.length < 10 && (
              <button
                className="btn add-btn"
                onClick={() => set({ tiers: [...tiers, { id: newId("t"), quantity: (tiers.at(-1)?.quantity ?? 0) + 1, title: "", subtitle: "", badge: "", discountType: "percentage", value: 10, preselected: false, imageUrl: "", freeShipping: false }] })}
              >
                ⊕ Ajouter un palier
              </button>
            )}
          </div>
        </Section>
      )}

      {o.type === "bundle" && (
        <Section title="Contenu du pack" help="Le pack remplace le produit seul quand le client le choisit. Les prix sont relus dans Shopify à chaque commande.">
          <div className="stack">
            <div className="grid2">
              <Field label="Titre" value={cfg.title} onChange={(v) => set({ title: v })} />
              <Field label="Sous-titre" value={cfg.subtitle} onChange={(v) => set({ subtitle: v })} />
              <Field label="Badge" value={cfg.badge} onChange={(v) => set({ badge: v })} />
              <Field label="Image (URL, facultatif)" value={cfg.imageUrl} onChange={(v) => set({ imageUrl: v })} />
            </div>
            <table>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th style={{ width: 110 }}>Quantité</th>
                  <th style={{ width: 40 }} />
                </tr>
              </thead>
              <tbody>
                {(cfg.items ?? []).map((it: any, i: number) => (
                  <tr key={`${it.variantId}-${i}`}>
                    <td>
                      <div className="row">
                        {it.imageUrl && <img src={it.imageUrl} alt="" width={32} height={32} style={{ objectFit: "cover", borderRadius: 6 }} />}
                        <span>
                          {it.title || it.productId}
                          {it.displayPrice !== null && <span className="muted small"> · {money(it.displayPrice, currency)}</span>}
                        </span>
                      </div>
                    </td>
                    <td>
                      <input className="plain" type="number" min={1} max={99} value={it.quantity} onChange={(e) => set({ items: cfg.items.map((x: any, j: number) => (j === i ? { ...x, quantity: Math.max(1, Math.min(99, Number(e.target.value) || 1)) } : x)) })} />
                    </td>
                    <td>
                      <button className="icon-btn" onClick={() => set({ items: cfg.items.filter((_: any, j: number) => j !== i) })}>
                        🗑
                      </button>
                    </td>
                  </tr>
                ))}
                {!(cfg.items ?? []).length && (
                  <tr>
                    <td colSpan={3} className="muted">
                      Aucun produit dans le pack.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <button
              className="btn"
              onClick={async () => {
                const p = await pickProducts(true);
                if (!p) return alert("Sélecteur de produits disponible uniquement dans l'administration Shopify.");
                const items = [...(cfg.items ?? [])];
                for (const prod of p)
                  for (const v of prod.variants.slice(0, 1))
                    if (items.length < 10) items.push({ productId: prod.id, variantId: v.id, quantity: 1, title: `${prod.title}${prod.variants.length > 1 ? ` (${v.title})` : ""}`, imageUrl: prod.image ?? "", displayPrice: v.price });
                set({ items });
              }}
            >
              + Ajouter des produits
            </button>
            {(cfg.items ?? []).length > 0 && (
              <p className="muted small">
                Prix normal du pack : <b>{money((cfg.items ?? []).reduce((a: number, it: any) => a + (it.displayPrice ?? 0) * it.quantity, 0), currency)}</b>
              </p>
            )}
            <DiscountFields cfg={cfg} set={set} types={["none", "percentage", "fixed", "fixed_price"]} />
            <Check label="Présélectionné" checked={cfg.preselected} onChange={(v) => set({ preselected: v })} />
            <Check label="Livraison offerte avec ce pack" checked={cfg.freeShipping} onChange={(v) => set({ freeShipping: v })} />
          </div>
        </Section>
      )}

      {(o.type === "upsell" || o.type === "post_purchase") && (
        <Section title="Produit proposé">
          <div className="stack">
            <ProductChoice cfg={cfg} set={set} currency={currency} />
            <Field label="Titre" value={cfg.title ?? ""} onChange={(v) => set({ title: v })} />
            <Field label="Description" value={cfg.description ?? ""} onChange={(v) => set({ description: v })} />
            <Field label="Image (URL)" value={cfg.imageUrl ?? ""} onChange={(v) => set({ imageUrl: v })} />
            <DiscountFields cfg={cfg} set={set} types={["none", "percentage", "fixed"]} />
            {o.type === "upsell" && <Check label="Coché par défaut" hint="Déconseillé : le client doit choisir l'ajout lui-même." checked={cfg.preselected ?? false} onChange={(v) => set({ preselected: v })} />}
            {o.type === "post_purchase" && (
              <div className="grid2">
                <Field label="Bouton accepter" value={cfg.acceptText ?? ""} onChange={(v) => set({ acceptText: v })} />
                <Field label="Bouton refuser" value={cfg.declineText ?? ""} onChange={(v) => set({ declineText: v })} />
              </div>
            )}
          </div>
        </Section>
      )}

      {o.type === "downsell" && (
        <Section title="Offre affichée à la fermeture">
          <div className="stack">
            <Field label="Titre" value={cfg.title ?? ""} onChange={(v) => set({ title: v })} />
            <Field label="Texte" value={cfg.text ?? ""} onChange={(v) => set({ text: v })} />
            <DiscountFields cfg={cfg} set={set} types={["percentage", "fixed"]} />
            <div className="grid2">
              <Field label="Bouton accepter" value={cfg.acceptText ?? ""} onChange={(v) => set({ acceptText: v })} />
              <Field label="Bouton refuser" value={cfg.declineText ?? ""} onChange={(v) => set({ declineText: v })} />
            </div>
          </div>
        </Section>
      )}
      {!parsed.success && (
        <div className="banner err">
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {parsed.error.issues.slice(0, 6).map((i, k) => (
              <li key={k}>
                {i.path.join(".") === "productId" || i.path.join(".") === "variantId" ? "Choisissez un produit" : i.path[0] === "items" ? "Ajoutez au moins un produit au pack" : `${i.path.join(".")} : ${i.message}`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

const DEFAULTS: Record<OfferType, any> = {
  quantity: {
    productIds: [],
    tiers: [
      { id: "t1", quantity: 1, title: "1 article", preselected: true },
      { id: "t2", quantity: 2, title: "2 articles", badge: "Populaire", discountType: "percentage", value: 10 },
      { id: "t3", quantity: 3, title: "3 articles", badge: "Meilleure offre", discountType: "percentage", value: 15, freeShipping: true },
    ],
  },
  bundle: { triggerProductIds: [], items: [] },
  upsell: { triggerProductIds: [] },
  downsell: { triggerProductIds: [] },
  post_purchase: { triggerProductIds: [] },
};

export function OffersPage({ boot }: PageProps) {
  const { data, error, reload } = useLoad<OfferRow[]>("/offers");
  const [editing, setEditing] = useState<OfferRow | null>(null);
  const [type, setType] = useState<OfferType>("quantity");
  const { busy, run } = useAction();
  const create = (t: OfferType) => {
    const d = structuredClone(DEFAULTS[t]);
    if (t === "quantity") d.tiers = d.tiers.map((x: any) => ({ ...x, id: newId("t") }));
    const r = offerConfigSchemas[t].safeParse(d);
    setEditing({ type: t, name: TYPE_TITLE[t], active: true, priority: 0, config: r.success ? r.data : { ...d, discountType: "percentage", value: 10, title: "", description: "", imageUrl: "", acceptText: "Ajouter à ma commande", declineText: "Non merci", preselected: false, displayPrice: null, productTitle: "", subtitle: "", badge: "Meilleure offre", freeShipping: false } });
  };
  if (editing) {
    return (
      <OfferEditor
        offer={editing}
        busy={busy}
        currency={boot.shop.currency}
        onCancel={() => setEditing(null)}
        onSave={async (o) => {
          const r = await run(() => api("/offers", { body: o }), "Offre enregistrée et publiée");
          if (r) {
            setEditing(null);
            void reload();
          }
        }}
      />
    );
  }
  const meta = TYPES.find((t) => t.type === type)!;
  const list = (data ?? []).filter((o) => o.type === type);
  const count = (t: OfferType) => (data ?? []).filter((o) => o.type === t && o.active).length;
  return (
    <>
      <div className="topbar">
        <h1>Offres & Upsells</h1>
      </div>
      <div className="nav" style={{ background: "#e9e9e9" }}>
        {TYPES.map((t) => (
          <button key={t.type} className={type === t.type ? "on" : ""} onClick={() => setType(t.type)}>
            {t.title}
            {count(t.type) > 0 && <Badge tone="ok">{count(t.type)}</Badge>}
          </button>
        ))}
      </div>
      <ErrorBanner error={error} />
      <Section
        title={meta.title}
        help={meta.desc}
        actions={
          <button className="btn primary" onClick={() => create(type)}>
            Créer
          </button>
        }
      >
        <HowTo>{meta.how}</HowTo>
        {!data ? (
          <Loading />
        ) : list.length === 0 ? (
          <EmptyState art={meta.art} title={`Aucune offre « ${meta.title} »`} text={meta.desc} action={<button className="btn primary" onClick={() => create(type)}>Créer une offre</button>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Produits</th>
                  <th>Statut</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((o) => {
                  const ids: string[] = o.config.productIds ?? o.config.triggerProductIds ?? [];
                  return (
                    <tr key={o.id}>
                      <td>
                        <b>{o.name}</b>
                        {o.type === "quantity" && <div className="muted small">{o.config.tiers?.length ?? 0} palier(s)</div>}
                        {o.type === "bundle" && <div className="muted small">{o.config.items?.length ?? 0} produit(s)</div>}
                        {(o.type === "upsell" || o.type === "post_purchase") && <div className="muted small">{o.config.productTitle}</div>}
                      </td>
                      <td>{ids.length ? `${ids.length} produit(s)` : "Tous"}</td>
                      <td>
                        <Segmented
                          value={o.active ? "on" : "off"}
                          options={[
                            { value: "on", label: "Active" },
                            { value: "off", label: "Inactive" },
                          ]}
                          onChange={(v) => run(() => api("/offers", { body: { ...o, active: v === "on" } }), v === "on" ? "Offre activée" : "Offre désactivée").then(reload)}
                        />
                      </td>
                      <td>
                        <div className="row">
                          <button className="btn sm" onClick={() => setEditing(o)}>
                            Modifier
                          </button>
                          <button className="btn sm" onClick={() => setEditing({ ...structuredClone(o), id: undefined, name: `${o.name} (copie)`, active: false })}>
                            Dupliquer
                          </button>
                          <button className="btn sm danger" disabled={busy} onClick={() => confirm("Supprimer cette offre ?") && run(() => api(`/offers/${o.id}`, { method: "DELETE" }), "Offre supprimée").then(reload)}>
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <p className="muted small">Les remises sont toujours recalculées par le serveur à partir des prix Shopify. Devise : {boot.shop.currency}.</p>
    </>
  );
}
