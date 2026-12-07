import { useState } from "react";
import { newId } from "../../shared/defaults";
import { Check, Choice, Field, HowTo, Hub, NumberField, SaveBar, Section, Segmented, SubHeader, Switch } from "../components/kit";
import { Badge, ErrorBanner, Loading, date, statusBadge, useAction, useLoad } from "../components/ui";
import { api, pickProducts } from "../lib/api";
import type { PageProps } from "../lib/types";
import { useSection } from "../lib/useSection";
import { ShippingPage } from "./Shipping";

const toMinor = (v: number | null) => (v === null ? null : Math.round(v * 100));
const fromMinor = (v: number | null) => (v === null ? null : v / 100);

/* ---------- Général ---------- */

function GeneralPage(props: PageProps & { back: () => void }) {
  const g = useSection(props, "general");
  const o = useSection(props, "orders");
  const v = g.value;
  const cur = props.boot.shop.currency;
  const dirty = g.dirty || o.dirty;
  return (
    <>
      <SaveBar dirty={dirty} busy={g.busy || o.busy} onSave={async () => (g.dirty && (await g.save()), o.dirty && (await o.save()))} onDiscard={() => (g.discard(), o.discard())} />
      <SubHeader title="Général" onBack={props.back} />
      <Section title="Formulaire COD" help="Interrupteur principal : désactivez pour masquer le formulaire sur toute la boutique sans rien supprimer.">
        <Switch label={v.formEnabled ? "Formulaire activé" : "Formulaire désactivé"} checked={v.formEnabled} onChange={(x) => g.set({ formEnabled: x })} />
      </Section>
      <Section title="Après la commande" help="Ce que voit le client une fois la commande envoyée.">
        <div className="stack">
          <Choice
            label="Redirection"
            value={v.redirect.type}
            onChange={(x) => g.set({ redirect: { ...v.redirect, type: x } })}
            options={[
              { value: "message", label: "Afficher le message de confirmation dans le formulaire" },
              { value: "order_status", label: "Page de statut de commande Shopify" },
              { value: "url", label: "Une page de remerciement personnalisée" },
              { value: "whatsapp", label: "Ouvrir WhatsApp avec le récapitulatif" },
            ]}
          />
          {v.redirect.type === "url" && <Field label="URL de la page" value={v.redirect.url} onChange={(x) => g.set({ redirect: { ...v.redirect, url: x.trim() } })} placeholder="https://votre-boutique.com/pages/merci" />}
          {v.redirect.type === "whatsapp" && <Field label="Numéro WhatsApp de la boutique (international)" value={v.redirect.whatsappPhone} onChange={(x) => g.set({ redirect: { ...v.redirect, whatsappPhone: x.replace(/[^\d+]/g, "") } })} placeholder="2250700000000" />}
        </div>
      </Section>
      <Section title="Frais de paiement à la livraison" help="Montant ajouté à chaque commande COD (ligne séparée dans la commande Shopify).">
        <div className="stack">
          <Switch label="Ajouter des frais COD" checked={v.codFee.enabled} onChange={(x) => g.set({ codFee: { ...v.codFee, enabled: x } })} />
          {v.codFee.enabled && (
            <div className="grid2">
              <NumberField label={`Montant (${cur})`} step={0.01} value={fromMinor(v.codFee.amount)} onChange={(x) => g.set({ codFee: { ...v.codFee, amount: toMinor(x ?? 0) ?? 0 } })} />
              <Field label="Libellé" value={v.codFee.label} onChange={(x) => g.set({ codFee: { ...v.codFee, label: x } })} />
            </div>
          )}
        </div>
      </Section>
      <Section title="Commandes Shopify" help="Comment KB COD crée les commandes dans Shopify." collapsible>
        <div className="stack">
          <Field label="Étiquettes ajoutées (séparées par des virgules)" value={o.value.tags.join(", ")} onChange={(x) => o.set({ tags: x.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20) })} />
          <Field label="Étiquette « commande confirmée »" value={o.value.confirmedTag} onChange={(x) => o.set({ confirmedTag: x.trim() })} hint="Quand vous ajoutez cette étiquette à une commande, KB COD envoie l'événement « confirmée » aux pixels et met à jour Sheets." />
          <Field label="Nom du mode de paiement" value={o.value.gatewayName} onChange={(x) => o.set({ gatewayName: x })} />
          <Check label="Enregistrer un paiement « en attente » (montant à encaisser à la livraison)" checked={o.value.recordCodTransaction} onChange={(x) => o.set({ recordCodTransaction: x })} />
          <Check label="Envoyer l'e-mail de confirmation Shopify au client" checked={o.value.sendReceipt} onChange={(x) => o.set({ sendReceipt: x })} />
          <Check label="Les prix incluent les taxes" checked={o.value.taxesIncluded} onChange={(x) => o.set({ taxesIncluded: x })} />
          <Choice
            label="Stock"
            value={o.value.inventoryBehaviour}
            onChange={(x) => o.set({ inventoryBehaviour: x })}
            options={[
              { value: "DECREMENT_OBEYING_POLICY", label: "Décrémenter en respectant la politique de stock" },
              { value: "DECREMENT_IGNORING_POLICY", label: "Décrémenter même en rupture" },
              { value: "BYPASS", label: "Ne pas toucher au stock" },
            ]}
          />
        </div>
      </Section>
    </>
  );
}

/* ---------- Visibilité ---------- */

function VisibilityPage(props: PageProps & { back: () => void }) {
  const s = useSection(props, "visibility");
  const v = s.value;
  const cur = props.boot.shop.currency;
  return (
    <>
      <SaveBar dirty={s.dirty} busy={s.busy} onSave={s.save} onDiscard={s.discard} />
      <SubHeader title="Visibilité du formulaire" onBack={props.back} />
      <Section title="Produits" help="Sur quels produits le formulaire COD est proposé.">
        <div className="stack">
          <Segmented
            value={v.products}
            options={[
              { value: "all", label: "Tous les produits" },
              { value: "selected", label: "Seulement certains" },
              { value: "excluded", label: "Tous sauf certains" },
            ]}
            onChange={(x) => s.set({ products: x })}
          />
          {v.products !== "all" && (
            <div className="row">
              <Badge tone="info">{v.productIds.length} produit(s)</Badge>
              <button
                className="btn sm"
                onClick={async () => {
                  const p = await pickProducts(true);
                  if (p === null) return alert("Sélecteur de produits disponible uniquement dans l'administration Shopify.");
                  s.set({ productIds: [...new Set([...v.productIds, ...p.map((x) => x.id)])] });
                }}
              >
                Choisir des produits
              </button>
              {v.productIds.length > 0 && (
                <button className="btn sm" onClick={() => s.set({ productIds: [] })}>
                  Vider
                </button>
              )}
            </div>
          )}
          <p className="help">Pour un formulaire différent selon le produit, créez un autre formulaire dans « Créateur de formulaire » → Gérer.</p>
        </div>
      </Section>
      <Section title="Montant de la commande" help="Le paiement à la livraison n'est accepté qu'entre ces montants (vide = pas de limite). Le contrôle est refait par le serveur.">
        <div className="grid2">
          <NumberField label={`Minimum (${cur})`} nullable step={0.01} value={fromMinor(v.minTotal)} onChange={(x) => s.set({ minTotal: toMinor(x) })} />
          <NumberField label={`Maximum (${cur})`} nullable step={0.01} value={fromMinor(v.maxTotal)} onChange={(x) => s.set({ maxTotal: toMinor(x) })} />
        </div>
      </Section>
    </>
  );
}

/* ---------- Commandes abandonnées ---------- */

function AbandonedPage(props: PageProps & { back: () => void }) {
  const s = useSection(props, "abandoned");
  const v = s.value;
  const list = useLoad<any[]>("/abandoned");
  const { busy, run } = useAction();
  const copyLink = async (id: string, phone: string | null, name: string | null) => {
    const r = await run(() => api<{ url: string }>(`/abandoned/${id}/link`, { body: {} }));
    if (!r) return;
    await navigator.clipboard?.writeText(r.url).catch(() => undefined);
    if (phone && confirm("Lien copié. Ouvrir WhatsApp pour l'envoyer au client ?")) {
      const text = `Bonjour ${name ?? ""}, vous n'avez pas terminé votre commande. Finalisez-la ici : ${r.url}`;
      window.open(`https://wa.me/${phone.replace("+", "")}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    } else if (!phone) prompt("Lien de récupération :", r.url);
  };
  return (
    <>
      <SaveBar dirty={s.dirty} busy={s.busy} onSave={s.save} onDiscard={s.discard} />
      <SubHeader title="Commandes abandonnées" onBack={props.back} />
      <HowTo>
        Un formulaire est « abandonné » quand le client a saisi son téléphone (ou e-mail) mais n'a pas commandé après le délai choisi. Vous pouvez : le recontacter vous-même (bouton WhatsApp ci-dessous), activer la relance automatique (Intégrations → SMS &
        WhatsApp → Relance), et/ou l'envoyer dans un onglet Google Sheets « Abandons ». Le lien de récupération rouvre le formulaire déjà rempli, avec la remise de relance si vous en définissez une.
      </HowTo>
      <Section title="Détection">
        <div className="stack">
          <Switch label="Détecter les formulaires abandonnés" checked={v.enabled} onChange={(x) => s.set({ enabled: x })} />
          <div className="grid2">
            <NumberField label="Délai avant abandon" suffix="min" value={v.delayMinutes} min={5} max={1440} onChange={(x) => s.set({ delayMinutes: Math.round(x ?? 15) })} />
            <NumberField label="Conservation" suffix="jours" value={v.retentionDays} min={1} max={365} onChange={(x) => s.set({ retentionDays: Math.round(x ?? 30) })} />
          </div>
        </div>
      </Section>
      <Section title="Lien de récupération" help="Variables utilisables dans le message de relance : {recovery_link} et {discount}.">
        <div className="stack">
          <Check label="Le lien rouvre le formulaire prérempli" checked={v.openFormOnRecovery} onChange={(x) => s.set({ openFormOnRecovery: x })} />
          <div className="grid2">
            <Choice
              label="Remise de relance"
              value={v.discount.type}
              onChange={(x) => s.set({ discount: { ...v.discount, type: x } })}
              options={[
                { value: "none", label: "Aucune" },
                { value: "percentage", label: "Pourcentage" },
                { value: "fixed", label: "Montant retiré" },
              ]}
            />
            {v.discount.type !== "none" && <NumberField label={v.discount.type === "percentage" ? "Pourcentage" : `Montant (${props.boot.shop.currency})`} step={0.01} value={v.discount.value} onChange={(x) => s.set({ discount: { ...v.discount, value: x ?? 0 } })} />}
          </div>
          <p className="help">La remise n'est valable qu'avec le lien personnel du client (un code unique, utilisable une seule fois).</p>
        </div>
      </Section>
      <Section title="Formulaires abandonnés" actions={<button className="btn sm" onClick={list.reload}>Actualiser</button>}>
        <ErrorBanner error={list.error} />
        {!list.data ? (
          <Loading />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Activité</th>
                  <th>Client</th>
                  <th>Statut</th>
                  <th>Relancé</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.data.map((a) => (
                  <tr key={a.id}>
                    <td className="small">{date(a.last_activity_at)}</td>
                    <td>
                      {a.name ?? "—"}
                      <div className="muted small">{a.phone_e164 ?? a.email ?? ""}</div>
                    </td>
                    <td>{statusBadge(a.status)}</td>
                    <td className="small">{date(a.notified_at)}</td>
                    <td>
                      <div className="row">
                        {(a.status === "abandoned" || a.status === "open") && (
                          <button className="btn sm" disabled={busy} onClick={() => copyLink(a.id, a.phone_e164, a.name)}>
                            🔗 Lien / WhatsApp
                          </button>
                        )}
                        {a.status === "abandoned" && (
                          <button className="btn sm" onClick={() => run(() => api(`/abandoned/${a.id}/status`, { body: { status: "recovered" } })).then(list.reload)}>
                            Récupéré
                          </button>
                        )}
                        {a.status !== "dismissed" && a.status !== "converted" && (
                          <button className="btn sm" onClick={() => run(() => api(`/abandoned/${a.id}/status`, { body: { status: "dismissed" } })).then(list.reload)}>
                            Ignorer
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!list.data.length && (
                  <tr>
                    <td colSpan={5} className="empty">
                      Aucun formulaire abandonné.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}

/* ---------- Protection contre la fraude ---------- */

const IDENT = [
  { value: "phone", label: "Numéro de téléphone" },
  { value: "ip", label: "Adresse IP" },
  { value: "ip_phone", label: "IP + téléphone" },
  { value: "device", label: "Navigateur" },
  { value: "email", label: "E-mail" },
] as const;

function FraudPage(props: PageProps & { back: () => void; go: (p: string) => void }) {
  const s = useSection(props, "fraud");
  const otp = useSection(props, "otp");
  const f = s.value;
  const lists = useLoad<any[]>("/lists");
  const events = useLoad<any[]>("/fraud/events");
  const [entry, setEntry] = useState({ list: "block", kind: "phone", value: "", reason: "", expiresInDays: null as number | null });
  const { busy, run } = useAction();
  const setRule = (i: number, p: Partial<(typeof f.rules)[number]>) => s.set({ rules: f.rules.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const dirty = s.dirty || otp.dirty;
  return (
    <>
      <SaveBar dirty={dirty} busy={s.busy || otp.busy} onSave={async () => (s.dirty && (await s.save()), otp.dirty && (await otp.save()))} onDiscard={() => (s.discard(), otp.discard())} />
      <SubHeader title="Protection contre la fraude" onBack={props.back} />
      <Section title="Protection" help="Interrupteur général de toutes les règles ci-dessous.">
        <Switch label={f.enabled ? "Protection activée" : "Protection désactivée"} checked={f.enabled} onChange={(x) => s.set({ enabled: x })} />
      </Section>

      <Section title="Limiter les commandes" help="Ex. : 2 commandes max. par téléphone sur les 72 dernières heures. La période glisse avec le temps (pas de remise à zéro à minuit).">
        <div className="stack">
          {f.rules.map((r, i) => (
            <div key={r.id} className="card" style={{ background: "#fafafa", margin: 0 }}>
              <p style={{ margin: "0 0 8px" }}>
                Max. <b>{r.maxOrders}</b> commande(s) par <b>{IDENT.find((x) => x.value === r.identifier)?.label.toLowerCase()}</b> sur <b>{r.windowHours} h</b> →{" "}
                <b>{r.action === "block" ? "refuser" : r.action === "otp" ? "demander un code SMS" : "accepter et signaler"}</b>
              </p>
              <div className="grid2">
                <Choice label="Identifier le client par" value={r.identifier} onChange={(x) => setRule(i, { identifier: x })} options={IDENT.map((x) => ({ value: x.value, label: x.label }))} />
                <NumberField label="Commandes max." value={r.maxOrders} min={1} onChange={(x) => setRule(i, { maxOrders: Math.max(1, Math.round(x ?? 1)) })} />
                <NumberField label="Sur les dernières" suffix="heures" value={r.windowHours} min={0.1} onChange={(x) => setRule(i, { windowHours: x ?? 72 })} />
                <Choice
                  label="Ensuite"
                  value={r.action}
                  onChange={(x) => setRule(i, { action: x })}
                  options={[
                    { value: "block", label: "Refuser la commande" },
                    { value: "otp", label: "Exiger un code SMS / WhatsApp" },
                    { value: "flag", label: "Accepter et ajouter une étiquette" },
                  ]}
                />
              </div>
              <div style={{ marginTop: 8 }}>
                <Field label="Message au client (vide = message par défaut)" value={r.message} onChange={(x) => setRule(i, { message: x })} />
              </div>
              <div className="row between" style={{ marginTop: 8 }}>
                <Switch label="Active" checked={r.enabled} onChange={(x) => setRule(i, { enabled: x })} />
                <button className="btn sm danger" onClick={() => s.set({ rules: f.rules.filter((_, j) => j !== i) })}>
                  Supprimer
                </button>
              </div>
            </div>
          ))}
          <button className="btn add-btn" onClick={() => s.set({ rules: [...f.rules, { id: newId("r"), enabled: true, identifier: "phone", maxOrders: 2, windowHours: 72, action: "block", message: "" }] })}>
            ⊕ Ajouter une limite
          </button>
          <p className="help">Une IP peut être partagée (Wi-Fi, opérateur mobile) : pour l'IP, préférez « Accepter et ajouter une étiquette ».</p>
        </div>
      </Section>

      <Section title="Bloquer des clients" help="Une valeur par ligne. Les commandes correspondantes sont refusées avec le message « Commande bloquée ».">
        <div className="grid2">
          <Field label="Téléphones bloqués" multiline value={f.lists.blockedPhones} onChange={(x) => s.set({ lists: { ...f.lists, blockedPhones: x } })} placeholder={"0700000000\n+2250500000000"} />
          <Field label="E-mails bloqués" multiline value={f.lists.blockedEmails} onChange={(x) => s.set({ lists: { ...f.lists, blockedEmails: x } })} placeholder="fraude@exemple.com" />
          <Field label="IP bloquées" multiline value={f.lists.blockedIps} onChange={(x) => s.set({ lists: { ...f.lists, blockedIps: x } })} placeholder={"41.66.12.5\n102.68.* (plage)"} />
          <Field label="IP toujours autorisées" multiline value={f.lists.allowedIps} onChange={(x) => s.set({ lists: { ...f.lists, allowedIps: x } })} hint="Ex. : votre bureau, pour tester sans être bloqué." />
        </div>
      </Section>

      <Section title="Codes postaux autorisés" help="Utile si vous ne livrez que certaines zones." collapsible defaultOpen={f.postalCodes.enabled}>
        <div className="stack">
          <Switch label="Limiter le COD à ces codes postaux" checked={f.postalCodes.enabled} onChange={(x) => s.set({ postalCodes: { ...f.postalCodes, enabled: x } })} />
          {f.postalCodes.enabled && (
            <>
              <Field label="Codes autorisés (un par ligne, * accepté : 75*)" multiline value={f.postalCodes.allowed} onChange={(x) => s.set({ postalCodes: { ...f.postalCodes, allowed: x } })} />
              <Field label="Message si refusé" value={f.postalCodes.message} onChange={(x) => s.set({ postalCodes: { ...f.postalCodes, message: x } })} />
            </>
          )}
        </div>
      </Section>

      <Section title="Vérification par code (OTP)" help="Le client reçoit un code par SMS ou WhatsApp avant que la commande soit créée. Chaque envoi est facturé par votre fournisseur.">
        <div className="stack">
          <Switch label="Activer la vérification OTP" checked={otp.value.enabled} onChange={(x) => otp.set({ enabled: x })} />
          {otp.value.enabled && (
            <>
              <div className="grid2">
                <Choice
                  label="Quand"
                  value={otp.value.mode}
                  onChange={(x) => otp.set({ mode: x })}
                  options={[
                    { value: "rules", label: "Seulement si une limite l'exige" },
                    { value: "always", label: "Pour chaque commande" },
                  ]}
                />
                <Choice
                  label="Canal"
                  value={otp.value.channel}
                  onChange={(x) => otp.set({ channel: x })}
                  options={[
                    { value: "sms", label: "SMS" },
                    { value: "whatsapp", label: "WhatsApp" },
                  ]}
                />
                <NumberField label="Validité" suffix="min" value={otp.value.ttlMinutes} min={1} max={30} onChange={(x) => otp.set({ ttlMinutes: Math.round(x ?? 10) })} />
                <NumberField label="Essais max." value={otp.value.maxAttempts} min={1} max={10} onChange={(x) => otp.set({ maxAttempts: Math.round(x ?? 5) })} />
              </div>
              <button className="btn" onClick={() => props.go("integrations:messaging")}>
                Fournisseur SMS et textes de la fenêtre OTP →
              </button>
            </>
          )}
        </div>
      </Section>

      <Section title="Protection anti-robots" collapsible>
        <div className="stack">
          <Check label="Champ piège invisible" hint="Les robots le remplissent, pas les humains." checked={f.honeypot} onChange={(x) => s.set({ honeypot: x })} />
          <div className="grid2">
            <NumberField label="Temps minimum de remplissage" suffix="ms" value={f.minFillMs} min={0} max={60000} onChange={(x) => s.set({ minFillMs: Math.round(x ?? 0) })} hint="Envoi plus rapide = robot probable." />
            <NumberField label="Tentatives max. par IP / 10 min" value={f.attemptsPer10Min} min={1} onChange={(x) => s.set({ attemptsPer10Min: Math.round(x ?? 15) })} />
          </div>
          <Check label="Cloudflare Turnstile (captcha gratuit et discret)" hint="Nécessite TURNSTILE_SECRET sur le serveur." checked={f.turnstile.enabled} onChange={(x) => s.set({ turnstile: { ...f.turnstile, enabled: x } })} />
          {f.turnstile.enabled && <Field label="Clé de site Turnstile" value={f.turnstile.siteKey} onChange={(x) => s.set({ turnstile: { ...f.turnstile, siteKey: x.trim() } })} />}
        </div>
      </Section>

      <Section title="Avancé" collapsible defaultOpen={false}>
        <div className="grid2">
          <NumberField label="Quantité max. par commande" nullable value={f.maxQuantityPerOrder} min={1} onChange={(x) => s.set({ maxQuantityPerOrder: x === null ? null : Math.round(x) })} />
          <Field label="Étiquette des commandes signalées" value={f.flagTag} onChange={(x) => s.set({ flagTag: x })} />
          <Field label="Indicatifs téléphoniques autorisés (vide = tous)" value={f.allowedCallingCodes.join(", ")} onChange={(x) => s.set({ allowedCallingCodes: x.split(/[,\s]+/).map((y) => y.replace(/\D/g, "")).filter(Boolean) })} hint="Ex. 225 pour la Côte d'Ivoire." />
        </div>
        <h3 style={{ fontSize: 13, marginTop: 16 }}>Listes avec expiration (stockées chiffrées)</h3>
        <div className="grid3" style={{ alignItems: "end" }}>
          <Choice
            label="Liste"
            value={entry.list}
            onChange={(x) => setEntry({ ...entry, list: x })}
            options={[
              { value: "block", label: "Bloquer" },
              { value: "allow", label: "Toujours accepter" },
            ]}
          />
          <Choice
            label="Type"
            value={entry.kind}
            onChange={(x) => setEntry({ ...entry, kind: x })}
            options={[
              { value: "phone", label: "Téléphone" },
              { value: "ip", label: "IP" },
              { value: "email", label: "E-mail" },
              { value: "phone_prefix", label: "Préfixe de téléphone" },
              { value: "ip_prefix", label: "Préfixe IP" },
            ]}
          />
          <Field label="Valeur" value={entry.value} onChange={(x) => setEntry({ ...entry, value: x })} />
          <Field label="Motif" value={entry.reason} onChange={(x) => setEntry({ ...entry, reason: x })} />
          <NumberField label="Expire dans" suffix="jours" nullable value={entry.expiresInDays} min={1} onChange={(x) => setEntry({ ...entry, expiresInDays: x })} />
          <button className="btn primary" disabled={busy || !entry.value} onClick={() => run(() => api("/lists", { body: entry }), "Ajouté").then(() => (setEntry({ ...entry, value: "", reason: "" }), lists.reload()))}>
            Ajouter
          </button>
        </div>
        {lists.data && lists.data.length > 0 && (
          <table style={{ marginTop: 10 }}>
            <tbody>
              {lists.data.map((l) => (
                <tr key={l.id}>
                  <td>{l.list === "block" ? <Badge tone="err">Bloqué</Badge> : <Badge tone="ok">Autorisé</Badge>}</td>
                  <td>{l.kind}</td>
                  <td>
                    <code>{l.display}</code>
                  </td>
                  <td className="small muted">{l.reason}</td>
                  <td className="small">{l.expires_at ? `expire ${date(l.expires_at)}` : "permanent"}</td>
                  <td>
                    <button className="icon-btn" onClick={() => run(() => api(`/lists/${l.id}`, { method: "DELETE" })).then(lists.reload)}>
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Historique" collapsible defaultOpen={false} actions={<button className="btn sm" onClick={events.reload}>Actualiser</button>}>
        {!events.data ? (
          <Loading />
        ) : (
          <table>
            <tbody>
              {events.data.map((e, i) => (
                <tr key={i}>
                  <td className="small">{date(e.created_at)}</td>
                  <td>
                    <code>{e.rule}</code>
                  </td>
                  <td>{e.action === "block" || e.action === "limit" ? <Badge tone="err">{e.action}</Badge> : <Badge tone="warn">{e.action}</Badge>}</td>
                </tr>
              ))}
              {!events.data.length && (
                <tr>
                  <td className="empty">Aucun événement.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}

/* ---------- Sauvegarde & diagnostic ---------- */

function BackupPage({ boot, reloadBoot, back }: PageProps & { back: () => void }) {
  const [retention, setRetention] = useState(boot.settings.dataRetentionDays);
  const [jobStatus, setJobStatus] = useState("");
  const jobs = useLoad<any[]>(`/jobs${jobStatus ? `?status=${jobStatus}` : ""}`, [jobStatus]);
  const { busy, run } = useAction();
  const exportConfig = async () => {
    const data = await run(() => api("/export"));
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kbcod-config-${boot.shop.domain}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importConfig = async (file: File) => {
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      return alert("Fichier JSON invalide");
    }
    if (!confirm("Importer cette configuration ? Le formulaire principal sera remplacé (une version de sauvegarde est conservée) et les autres formulaires/offres seront ajoutés.")) return;
    await run(() => api("/import", { body: json }), "Configuration importée").then(reloadBoot);
  };
  return (
    <>
      <SubHeader title="Sauvegarde & diagnostic" onBack={back} />
      <Section title="Sauvegarde et restauration" help="L'export contient formulaires, offres, pixels (sans jetons), paramètres et colonnes Sheets. Aucun secret ni donnée client.">
        <div className="row">
          <button className="btn primary" disabled={busy} onClick={exportConfig}>
            Exporter la configuration
          </button>
          <label className="btn">
            Importer…
            <input type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => e.target.files?.[0] && importConfig(e.target.files[0])} />
          </label>
        </div>
      </Section>
      <Section title="Confidentialité" actions={<button className="btn sm primary" disabled={busy} onClick={() => run(() => api("/settings", { method: "PUT", body: { dataRetentionDays: retention } }), "Enregistré").then(reloadBoot)}>Enregistrer</button>}>
        <NumberField label="Conservation des données de commande dans KB COD" suffix="jours" value={retention} min={30} max={3650} onChange={(v) => setRetention(Math.round(v ?? 365))} hint="Les commandes restent dans Shopify. Les demandes RGPD de Shopify sont traitées automatiquement." />
      </Section>
      <Section
        title="Tâches en arrière-plan"
        help="Synchronisations Sheets, événements pixels, messages, réconciliations. Nouvelles tentatives : 30 s, 2 min, 8 min, 30 min, 2 h, 6 h, 12 h, 24 h."
        actions={
          <>
            <select className="plain" value={jobStatus} onChange={(e) => setJobStatus(e.target.value)} style={{ width: 150 }}>
              <option value="">Toutes</option>
              <option value="pending">En attente</option>
              <option value="failed">Échec temporaire</option>
              <option value="dead">Abandonnées</option>
              <option value="done">Terminées</option>
            </select>
            <button className="btn sm" onClick={jobs.reload}>
              Actualiser
            </button>
          </>
        }
      >
        {!jobs.data ? (
          <Loading />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Statut</th>
                  <th>Essais</th>
                  <th>Prochaine</th>
                  <th>Erreur</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {jobs.data.map((j) => (
                  <tr key={j.id}>
                    <td>
                      <code>{j.type}</code>
                    </td>
                    <td>{statusBadge(j.status)}</td>
                    <td>
                      {j.attempts}/{j.max_attempts}
                    </td>
                    <td className="small">{j.status === "done" ? "—" : date(j.run_at)}</td>
                    <td className="small muted" style={{ maxWidth: 320 }}>
                      {j.last_error}
                    </td>
                    <td>
                      {(j.status === "dead" || j.status === "failed") && (
                        <button className="btn sm" disabled={busy} onClick={() => run(() => api(`/jobs/${j.id}/retry`, { body: {} }), "Relancée").then(jobs.reload)}>
                          Relancer
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!jobs.data.length && (
                  <tr>
                    <td colSpan={6} className="empty">
                      Aucune tâche.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <p className="muted small">
        Boutique : <code>{boot.shop.domain}</code> · Application : <code>{boot.shop.appClientId}</code> · Devise : {boot.shop.currency}
      </p>
    </>
  );
}

/* ---------- Hub ---------- */

export type SettingsSub = "general" | "visibility" | "shipping" | "abandoned" | "fraud" | "backup";

export function SettingsPage(props: PageProps & { sub: string | null; setSub: (s: string | null) => void }) {
  const { boot, sub, setSub } = props;
  const back = () => setSub(null);
  const s = boot.settings;
  if (sub === "general") return <GeneralPage {...props} back={back} />;
  if (sub === "visibility") return <VisibilityPage {...props} back={back} />;
  if (sub === "abandoned") return <AbandonedPage {...props} back={back} />;
  if (sub === "fraud") return <FraudPage {...props} back={back} go={props.go} />;
  if (sub === "backup") return <BackupPage {...props} back={back} />;
  if (sub === "shipping")
    return (
      <>
        <SubHeader title="Livraison & codes promo" onBack={back} />
        <ShippingPage {...props} />
      </>
    );
  return (
    <>
      <div className="topbar">
        <h1>Paramètres</h1>
      </div>
      <Hub
        items={[
          { key: "general", icon: "⚙️", title: "Général", desc: "Activer/désactiver le formulaire, redirection après commande, frais COD, commandes Shopify.", badge: s.general.formEnabled ? <Badge tone="ok">Actif</Badge> : <Badge tone="err">Désactivé</Badge>, onClick: () => setSub("general") },
          { key: "visibility", icon: "👁", title: "Visibilité du formulaire", desc: "Produits concernés, montant minimum et maximum.", onClick: () => setSub("visibility") },
          { key: "shipping", icon: "truck", title: "Livraison & codes promo", desc: "Tarifs de livraison par pays, livraison gratuite, codes de réduction.", badge: <Badge>{s.orders.shippingRates.length} tarif(s)</Badge>, onClick: () => setSub("shipping") },
          { key: "abandoned", icon: "cart", title: "Commandes abandonnées", desc: "Détection, lien de récupération prérempli, remise de relance.", onClick: () => setSub("abandoned") },
          { key: "fraud", icon: "lock", title: "Protection contre la fraude", desc: "Limites par téléphone/IP, blocages, codes postaux, OTP, anti-robots.", badge: s.fraud.enabled ? <Badge tone="ok">Active</Badge> : <Badge tone="warn">Inactive</Badge>, onClick: () => setSub("fraud") },
          { key: "backup", icon: "💾", title: "Sauvegarde & diagnostic", desc: "Exporter/importer la configuration, tâches en arrière-plan, confidentialité.", onClick: () => setSub("backup") },
        ]}
      />
    </>
  );
}
