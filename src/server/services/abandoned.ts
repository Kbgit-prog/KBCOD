import { randomBytes } from "node:crypto";
import type { DiscountCode } from "../../shared/offers-schema";
import { sql } from "../db";
import { log } from "../lib/log";
import { enqueue, PermanentJobError } from "./jobs";
import { MessagingNotConfigured, renderTemplate, sendMessage } from "./messaging";
import { shopClient, shopSettings, type ShopRow } from "./shops";
import { bumpStat } from "./stats";

/** Enregistre un formulaire commencé (téléphone ou e-mail saisi). */
export async function savePartial(
  shop: ShopRow,
  p: { submissionId: string; formId: string; productId: string; variantId: string; quantity: number; fields: Record<string, unknown>; consent: boolean },
  phone: string | null,
  email: string | null,
  name: string | null,
): Promise<void> {
  const settings = shopSettings(shop);
  if (!settings.abandoned.enabled || (!phone && !email)) return;
  const [existing] = await sql()<{ status: string }[]>`SELECT status FROM submissions WHERE id = ${p.submissionId} AND shop_id = ${shop.id}`;
  if (existing?.status === "created") return;
  await sql()`INSERT INTO abandoned (id, shop_id, form_id, phone_e164, email, name, fields, product_id, variant_id, quantity, consent, last_activity_at)
    VALUES (${p.submissionId}, ${shop.id}, ${p.formId}, ${phone}, ${email}, ${name}, ${sql().json(p.fields as any)}, ${p.productId},
      ${p.variantId}, ${p.quantity}, ${p.consent}, now())
    ON CONFLICT (id) DO UPDATE SET phone_e164 = EXCLUDED.phone_e164, email = EXCLUDED.email, name = EXCLUDED.name,
      fields = EXCLUDED.fields, variant_id = EXCLUDED.variant_id, quantity = EXCLUDED.quantity, consent = EXCLUDED.consent,
      last_activity_at = now(), status = CASE WHEN abandoned.status = 'open' THEN 'open' ELSE abandoned.status END
    WHERE abandoned.shop_id = EXCLUDED.shop_id`;
  await enqueue("abandoned.check", `abandoned:${p.submissionId}`, { id: p.submissionId }, {
    shopId: shop.id,
    runAt: new Date(Date.now() + settings.abandoned.delayMinutes * 60_000),
  });
}

/** Passe en « abandonné » après le délai sans commande ; relance si le client a consenti et que la relance est activée. */
export async function checkAbandoned(shopId: string, id: string): Promise<string> {
  const [shop] = await sql()<ShopRow[]>`SELECT * FROM shops WHERE id = ${shopId}`;
  if (!shop) throw new PermanentJobError("Boutique introuvable");
  const settings = shopSettings(shop);
  const [row] = await sql()<{ status: string; last_activity_at: Date; phone_e164: string | null; name: string | null; consent: boolean; form_id: string | null; product_id: string | null }[]>`
    SELECT status, last_activity_at, phone_e164, name, consent, form_id, product_id FROM abandoned WHERE id = ${id} AND shop_id = ${shopId}`;
  if (!row || row.status !== "open") return "ignoré";
  const [sub] = await sql()<{ status: string }[]>`SELECT status FROM submissions WHERE id = ${id} AND shop_id = ${shopId}`;
  if (sub?.status === "created") {
    await sql()`UPDATE abandoned SET status = 'converted' WHERE id = ${id} AND shop_id = ${shopId}`;
    return "converti";
  }
  const due = row.last_activity_at.getTime() + settings.abandoned.delayMinutes * 60_000;
  if (Date.now() < due - 5000) {
    // Activité récente : on repousse la vérification.
    await enqueue("abandoned.check", `abandoned:${id}:${row.last_activity_at.getTime()}`, { id }, { shopId, runAt: new Date(due) });
    return "repoussé";
  }
  const [tok] = await sql()<{ recovery_token: string }[]>`
    UPDATE abandoned SET status = 'abandoned', recovery_token = COALESCE(recovery_token, ${newRecoveryToken()})
    WHERE id = ${id} AND shop_id = ${shopId} RETURNING recovery_token`;
  await bumpStat(shopId, row.form_id, "abandoned");
  await enqueue("sheets.abandoned", `sheets-abandoned:${id}`, { id }, { shopId });
  const n = settings.notifications.abandoned;
  if (n.enabled && row.consent && row.phone_e164) {
    try {
      await sendMessage(shopId, settings, n.channel, row.phone_e164, renderTemplate(n.template, {
        name: row.name ?? "",
        shop_name: settings.providers.storeName || shop.name,
        recovery_link: await recoveryLink(shop, row.product_id, tok?.recovery_token ?? null),
        discount: discountLabel(settings.abandoned.discount, shop.currency),
      }), "abandoned");
      await sql()`UPDATE abandoned SET notified_at = now() WHERE id = ${id} AND shop_id = ${shopId}`;
    } catch (e) {
      if (!(e instanceof MessagingNotConfigured)) throw e;
      log("warn", "abandoned.no_provider", { shop: shop.shop_domain });
    }
  }
  return "abandonné";
}


// ---------- Récupération (lien + remise) ----------

const TOKEN_RE = /^KBR-[A-Za-z0-9_-]{10,36}$/;

export function newRecoveryToken(): string {
  return `KBR-${randomBytes(12).toString("base64url")}`;
}

function discountLabel(d: { type: string; value: number }, currency: string): string {
  if (d.type === "percentage" && d.value > 0) return `${d.value} %`;
  if (d.type === "fixed" && d.value > 0) return `${d.value} ${currency}`;
  return "";
}

export const PRODUCT_URL_QUERY = `#graphql
  query KbProductUrl($id: ID!) {
    product(id: $id) { handle onlineStoreUrl }
  }`;

/** Lien vers la page produit qui rouvre le formulaire prérempli (?kbcod=open&kbr=…). */
export async function recoveryLink(shop: ShopRow, productId: string | null, token: string | null): Promise<string> {
  const settings = shopSettings(shop);
  const host = shop.primary_domain || shop.shop_domain;
  let url = `https://${host}/`;
  if (productId) {
    try {
      const client = await shopClient(shop);
      const d = await client.request<{ product: { handle: string; onlineStoreUrl: string | null } | null }>(PRODUCT_URL_QUERY, { id: `gid://shopify/Product/${productId}` });
      if (d.product) url = d.product.onlineStoreUrl ?? `https://${host}/products/${d.product.handle}`;
    } catch (e) {
      log("warn", "abandoned.product_url", { error: e instanceof Error ? e.message : String(e) });
    }
  }
  if (!settings.abandoned.openFormOnRecovery || !token) return url;
  const u = new URL(url);
  u.searchParams.set("kbcod", "open");
  u.searchParams.set("kbr", token);
  return u.toString();
}

async function findRecoverable(shop: ShopRow, token: string) {
  if (!TOKEN_RE.test(token)) return null;
  const days = shopSettings(shop).abandoned.retentionDays;
  const [row] = await sql()<{ id: string; fields: Record<string, unknown>; variant_id: string | null; quantity: number | null }[]>`
    SELECT id, fields, variant_id, quantity FROM abandoned
    WHERE shop_id = ${shop.id} AND recovery_token = ${token} AND status IN ('open', 'abandoned')
      AND created_at > now() - make_interval(days => ${days})`;
  return row ?? null;
}

/** Remise de relance : valable uniquement avec un jeton de récupération existant et non utilisé. */
export async function recoveryDiscountCode(shop: ShopRow, code: string | null | undefined): Promise<DiscountCode | null> {
  if (!code || !TOKEN_RE.test(code)) return null;
  const d = shopSettings(shop).abandoned.discount;
  if (d.type === "none" || d.value <= 0) return null;
  if (!(await findRecoverable(shop, code))) return null;
  return { code, type: d.type, value: d.value, minSubtotal: null, enabled: true, expiresAt: null };
}

/** Données pour préremplir le formulaire depuis le lien de récupération. */
export async function recoveryData(shop: ShopRow, token: string) {
  const row = await findRecoverable(shop, token);
  if (!row) return null;
  const d = shopSettings(shop).abandoned.discount;
  return { fields: row.fields, variantId: row.variant_id, quantity: row.quantity, discountCode: d.type !== "none" && d.value > 0 ? token : null };
}

export async function markRecovered(shopId: string, token: string | null | undefined): Promise<void> {
  if (!token || !TOKEN_RE.test(token)) return;
  await sql()`UPDATE abandoned SET status = 'recovered' WHERE shop_id = ${shopId} AND upper(recovery_token) = ${token.toUpperCase()} AND status IN ('open', 'abandoned')`;
}
