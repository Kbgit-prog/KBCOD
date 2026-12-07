import { z } from "zod";
import { formatMoney } from "../../shared/pricing";
import { sql } from "../db";
import { env } from "../env";
import { decryptOpt, encrypt, signToken } from "../lib/crypto";
import { errMsg, log } from "../lib/log";
import { PermanentJobError, enqueue } from "./jobs";
import type { SubmissionRow } from "./orders";
import type { ShopRow } from "./shops";
import { asText } from "./validation";

export const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/spreadsheets"];

/** Colonnes de la feuille : index 0 = colonne A. Valeur = donnée écrite ("" = colonne vide). */
export const columnsSchema = z.array(z.string().max(120)).max(52);
export type SheetColumns = z.infer<typeof columnsSchema>;

export const BUILTIN_SOURCES: Record<string, string> = {
  date: "Date et heure",
  order_name: "N° de commande",
  order_id: "ID commande Shopify",
  status: "Statut",
  full_name: "Nom complet",
  first_name: "Prénom",
  last_name: "Nom",
  phone: "Téléphone",
  email: "E-mail",
  address: "Adresse",
  address2: "Adresse 2",
  city: "Ville",
  province: "Région",
  zip: "Code postal",
  country: "Pays",
  company: "Société",
  note: "Note",
  products: "Produits (titre × qté)",
  product_title: "Nom du produit",
  variant_title: "Variante",
  sku: "SKU",
  quantity: "Quantité",
  unit_price: "Prix unitaire",
  subtotal: "Sous-total",
  shipping: "Frais de livraison",
  shipping_method: "Mode de livraison",
  discount: "Réduction",
  discount_codes: "Offres / codes",
  total: "Total",
  currency: "Devise",
  page_url: "Page d'origine",
  utm_source: "Source (UTM)",
  utm_campaign: "Campagne (UTM)",
};

export function defaultColumns(): SheetColumns {
  return ["date", "order_name", "full_name", "phone", "address", "products", "quantity", "total", "shipping_method", "note", "status"];
}

export function columnLetter(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// ---------- OAuth ----------

export function googleAuthUrl(shopId: string): string {
  const e = env();
  if (!e.GOOGLE_CLIENT_ID) throw new Error("GOOGLE_CLIENT_ID non configuré sur le serveur");
  const p = new URLSearchParams({
    client_id: e.GOOGLE_CLIENT_ID,
    redirect_uri: `${e.APP_URL}/google/callback`,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent select_account",
    include_granted_scopes: "true",
    state: signToken({ s: shopId }, 600),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => ({}))) as any;
  return { ok: res.ok, status: res.status, json };
}

export async function handleGoogleCallback(shopId: string, code: string): Promise<string> {
  const e = env();
  const r = await tokenRequest({
    code,
    client_id: e.GOOGLE_CLIENT_ID,
    client_secret: e.GOOGLE_CLIENT_SECRET,
    redirect_uri: `${e.APP_URL}/google/callback`,
    grant_type: "authorization_code",
  });
  if (!r.ok) throw new Error(`Google a refusé l'autorisation : ${r.json?.error_description ?? r.status}`);
  const { access_token, refresh_token, expires_in, scope, id_token } = r.json as Record<string, any>;
  if (!String(scope ?? "").includes("spreadsheets")) throw new Error("L'accès à Google Sheets n'a pas été accordé");
  let email: string | null = null;
  if (id_token) {
    try {
      email = JSON.parse(Buffer.from(String(id_token).split(".")[1]!, "base64url").toString()).email ?? null;
    } catch {
      email = null;
    }
  }
  await sql()`INSERT INTO google_connections (shop_id, google_email, refresh_token_enc, access_token_enc, access_expires_at, scope, status, last_error)
    VALUES (${shopId}, ${email}, ${refresh_token ? encrypt(refresh_token) : null}, ${encrypt(access_token)},
      ${new Date(Date.now() + (expires_in ?? 3600) * 1000)}, ${scope}, 'connected', NULL)
    ON CONFLICT (shop_id) DO UPDATE SET google_email = EXCLUDED.google_email,
      refresh_token_enc = coalesce(EXCLUDED.refresh_token_enc, google_connections.refresh_token_enc),
      access_token_enc = EXCLUDED.access_token_enc, access_expires_at = EXCLUDED.access_expires_at,
      scope = EXCLUDED.scope, status = 'connected', last_error = NULL, updated_at = now()`;
  // Reprend les synchronisations qui attendaient une reconnexion.
  await retryActionRequired(shopId);
  return email ?? "";
}

export interface GoogleConnection {
  shop_id: string;
  google_email: string | null;
  refresh_token_enc: string | null;
  access_token_enc: string | null;
  access_expires_at: Date | null;
  status: "connected" | "revoked" | "error";
  spreadsheet_id: string | null;
  spreadsheet_title: string | null;
  sheet_title: string | null;
  sheet_id: string | null;
  columns: SheetColumns;
  insert_at_top: boolean;
  abandoned_sheet_title: string | null;
  row_mode: "order" | "product";
  enabled: boolean;
  include_blocked: boolean;
  last_error: string | null;
}

export async function getConnection(shopId: string): Promise<GoogleConnection | null> {
  const [c] = await sql()<GoogleConnection[]>`SELECT * FROM google_connections WHERE shop_id = ${shopId}`;
  return c ?? null;
}

export class GoogleAuthRevoked extends Error {}

async function googleAccessToken(c: GoogleConnection): Promise<string> {
  if (c.status === "revoked") throw new GoogleAuthRevoked("Connexion Google révoquée : reconnectez votre compte");
  if (c.access_token_enc && c.access_expires_at && c.access_expires_at.getTime() - Date.now() > 60_000) {
    return decryptOpt(c.access_token_enc)!;
  }
  const refresh = decryptOpt(c.refresh_token_enc);
  if (!refresh) throw new GoogleAuthRevoked("Aucun jeton de rafraîchissement Google : reconnectez votre compte");
  const r = await tokenRequest({
    client_id: env().GOOGLE_CLIENT_ID,
    client_secret: env().GOOGLE_CLIENT_SECRET,
    refresh_token: refresh,
    grant_type: "refresh_token",
  });
  if (!r.ok) {
    if (r.json?.error === "invalid_grant") {
      await sql()`UPDATE google_connections SET status = 'revoked', last_error = 'Jeton Google expiré ou révoqué', updated_at = now() WHERE shop_id = ${c.shop_id}`;
      throw new GoogleAuthRevoked("Jeton Google expiré ou révoqué : reconnectez votre compte");
    }
    throw new Error(`Rafraîchissement Google impossible (${r.status})`);
  }
  await sql()`UPDATE google_connections SET access_token_enc = ${encrypt(r.json.access_token)},
    access_expires_at = ${new Date(Date.now() + (r.json.expires_in ?? 3600) * 1000)}, updated_at = now() WHERE shop_id = ${c.shop_id}`;
  return r.json.access_token as string;
}

export class SheetsApiError extends Error {
  constructor(message: string, readonly status: number, readonly retryable: boolean) {
    super(message);
  }
}

async function sheetsFetch(c: GoogleConnection, path: string, init: RequestInit = {}): Promise<any> {
  const token = await googleAccessToken(c);
  let res: Response;
  try {
    res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    throw new SheetsApiError(`Réseau Google indisponible : ${errMsg(e)}`, 0, true);
  }
  const json = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    const msg = json?.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 401) {
      await sql()`UPDATE google_connections SET access_expires_at = now() WHERE shop_id = ${c.shop_id}`;
      throw new SheetsApiError(`Accès Google refusé : ${msg}`, 401, true);
    }
    const retryable = res.status === 429 || res.status >= 500;
    throw new SheetsApiError(msg, res.status, retryable);
  }
  return json;
}

export function quoteSheet(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export function parseSpreadsheetId(input: string): string | null {
  const m = /\/spreadsheets\/d\/([a-zA-Z0-9-_]{20,})/.exec(input) ?? /^([a-zA-Z0-9-_]{20,})$/.exec(input.trim());
  return m?.[1] ?? null;
}

export async function describeSpreadsheet(shopId: string, spreadsheetId: string) {
  const c = await getConnection(shopId);
  if (!c) throw new Error("Compte Google non connecté");
  const json = await sheetsFetch(c, `${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties(sheetId,title)`);
  return {
    id: spreadsheetId,
    title: json.properties?.title as string,
    sheets: (json.sheets ?? []).map((s: any) => ({ id: String(s.properties.sheetId), title: s.properties.title as string })),
  };
}

export async function readHeaders(c: GoogleConnection, spreadsheetId: string, sheetTitle: string): Promise<string[]> {
  const json = await sheetsFetch(c, `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${quoteSheet(sheetTitle)}!1:1`)}`);
  return ((json.values?.[0] ?? []) as string[]).map((h) => String(h ?? "").trim());
}

export function columnsOf(c: Pick<GoogleConnection, "columns">): SheetColumns {
  return c.columns?.length ? c.columns : defaultColumns();
}

/** Écrit les noms des colonnes en ligne 1 uniquement si elle est vide (n'écrase jamais de données). */
export async function writeHeadersIfEmpty(shopId: string): Promise<{ written: boolean; headers: string[] }> {
  const c = await getConnection(shopId);
  if (!c?.spreadsheet_id || !c.sheet_title) throw new Error("Choisissez d'abord un fichier et une feuille");
  const existing = await readHeaders(c, c.spreadsheet_id, c.sheet_title);
  if (existing.some((h) => h !== "")) return { written: false, headers: existing };
  const headers = columnsOf(c).map((src) => (src ? labelOfSource(src) : ""));
  await sheetsFetch(c, `${encodeURIComponent(c.spreadsheet_id)}/values/${encodeURIComponent(`${quoteSheet(c.sheet_title)}!A1`)}?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values: [headers] }),
  });
  return { written: true, headers };
}

export function labelOfSource(src: string): string {
  if (src.startsWith("field:")) return src.slice(6);
  if (src.startsWith("const:")) return src.slice(6);
  return BUILTIN_SOURCES[src] ?? src;
}

export async function createSpreadsheet(shopId: string, title: string) {
  const c = await getConnection(shopId);
  if (!c) throw new Error("Compte Google non connecté");
  const json = await sheetsFetch(c, "", {
    method: "POST",
    body: JSON.stringify({ properties: { title }, sheets: [{ properties: { title: "Commandes" } }, { properties: { title: "Abandons" } }] }),
  });
  const sheets = (json.sheets ?? []).map((s: any) => ({ id: String(s.properties.sheetId), title: s.properties.title as string }));
  return { id: json.spreadsheetId as string, title, sheets };
}

// ---------- Construction des lignes ----------

function lineText(sub: SubmissionRow) {
  return (sub.quote?.lines ?? []).map((l) => `${l.title}${l.variantTitle && l.variantTitle !== "Default Title" ? ` (${l.variantTitle})` : ""} × ${l.quantity}`).join(" | ");
}

export function formatDate(d: Date, tz: string | null) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: tz ?? "UTC", dateStyle: "short", timeStyle: "short" }).format(d);
}

/** Une ligne par commande (ou par produit) ; chaque valeur est placée dans la colonne choisie. */
export function buildRows(sub: SubmissionRow, columns: SheetColumns, mode: "order" | "product", shop: Pick<ShopRow, "money_format" | "timezone">): (string | number)[][] {
  const q = sub.quote;
  const fmt = (minor: number) => Number((minor / 100).toFixed(2));
  const c = sub.customer;
  const date = formatDate(new Date(sub.created_at), shop.timezone);
  const utm = ((sub as any).utm ?? sub.client?.utm ?? {}) as Record<string, string>;
  const items = mode === "product" && q?.lines.length ? q.lines : [null];
  return items.map((line) =>
    columns.map((src) => {
      if (!src) return "";
      if (src.startsWith("field:")) return asText(sub.fields[src.slice(6)] as any);
      if (src.startsWith("const:")) return src.slice(6);
      switch (src) {
        case "date": return date;
        case "order_name": return sub.shopify_order_name ?? "";
        case "order_id": return sub.shopify_order_gid?.split("/").pop() ?? "";
        case "status": return sub.status === "created" ? "Nouvelle" : sub.status;
        case "full_name": return c.fullName ?? "";
        case "first_name": return c.firstName ?? "";
        case "last_name": return c.lastName ?? "";
        case "phone": return c.phone ?? "";
        case "email": return c.email ?? "";
        case "address": return c.address1 ?? "";
        case "address2": return c.address2 ?? "";
        case "city": return c.city ?? "";
        case "province": return c.province ?? "";
        case "zip": return c.zip ?? "";
        case "country": return c.countryCode ?? "";
        case "company": return c.company ?? "";
        case "note": return c.note ?? "";
        case "products": return line ? `${line.title} × ${line.quantity}` : lineText(sub);
        case "product_title": return line ? line.title : (q?.lines ?? []).map((l) => l.title).join(" | ");
        case "variant_title": return line ? line.variantTitle : (q?.lines ?? []).map((l) => l.variantTitle).join(" | ");
        case "sku": return line ? (line.sku ?? "") : (q?.lines ?? []).map((l) => l.sku ?? "").join(" | ");
        case "quantity": return line ? line.quantity : (q?.lines ?? []).reduce((s, l) => s + l.quantity, 0);
        case "unit_price": return line ? fmt(line.unitPrice) : (q?.lines ?? []).map((l) => formatMoney(l.unitPrice, shop.money_format)).join(" | ");
        case "subtotal": return fmt(q?.subtotal ?? 0);
        case "shipping": return fmt(q?.shipping?.price ?? 0);
        case "shipping_method": return q?.shipping?.name ?? "";
        case "discount": return fmt(q?.discountTotal ?? 0);
        case "discount_codes": return (q?.discounts ?? []).map((d) => d.label).join(" | ");
        case "total": return fmt(Number(sub.total_minor ?? q?.total ?? 0));
        case "currency": return sub.currency ?? "";
        case "page_url": return sub.client?.pageUrl ?? "";
        case "utm_source": return utm.utm_source ?? "";
        case "utm_campaign": return utm.utm_campaign ?? "";
        default: return "";
      }
    }),
  );
}

// ---------- Écriture (fin de feuille ou en haut, sous l'en-tête) ----------

async function sheetIdOf(c: GoogleConnection, spreadsheetId: string, title: string): Promise<number> {
  const json = await sheetsFetch(c, `${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`);
  const s = (json.sheets ?? []).find((x: any) => x.properties.title === title);
  if (!s) throw new SheetsApiError(`Onglet « ${title} » introuvable (renommé ou supprimé ?)`, 400, false);
  return Number(s.properties.sheetId);
}

async function writeRows(c: GoogleConnection, spreadsheetId: string, title: string, rows: (string | number)[][], atTop: boolean): Promise<string | null> {
  if (atTop) {
    const sheetId = await sheetIdOf(c, spreadsheetId, title);
    await sheetsFetch(c, `${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({ requests: [{ insertDimension: { range: { sheetId, dimension: "ROWS", startIndex: 1, endIndex: 1 + rows.length }, inheritFromBefore: false } }] }),
    });
    const range = `${quoteSheet(title)}!A2`;
    const json = await sheetsFetch(c, `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
      method: "PUT",
      body: JSON.stringify({ values: rows, majorDimension: "ROWS" }),
    });
    return json.updatedRange ?? null;
  }
  const json = await sheetsFetch(c, `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${quoteSheet(title)}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: rows, majorDimension: "ROWS" }),
  });
  return json.updates?.updatedRange ?? null;
}

// ---------- Synchronisation (travail de file) ----------

export async function syncSubmissionToSheet(shopId: string, submissionId: string): Promise<string> {
  const c = await getConnection(shopId);
  if (!c || !c.enabled) return "désactivé";
  if (!c.spreadsheet_id || !c.sheet_title) throw new PermanentJobError("Aucun fichier/feuille sélectionné");
  const [sub] = await sql()<SubmissionRow[]>`SELECT * FROM submissions WHERE id = ${submissionId} AND shop_id = ${shopId}`;
  if (!sub) throw new PermanentJobError("Soumission introuvable");
  if (sub.status !== "created" && !(c.include_blocked && sub.status === "blocked")) return `ignorée (${sub.status})`;
  const [shop] = await sql()<ShopRow[]>`SELECT * FROM shops WHERE id = ${shopId}`;

  const [sync] = await sql()<{ id: string; status: string; attempts: number }[]>`
    INSERT INTO sheet_syncs (shop_id, submission_id, spreadsheet_id, sheet_title, status, attempts)
    VALUES (${shopId}, ${submissionId}, ${c.spreadsheet_id}, ${c.sheet_title}, 'running', 1)
    ON CONFLICT (shop_id, submission_id, spreadsheet_id, sheet_title)
    DO UPDATE SET status = CASE WHEN sheet_syncs.status = 'synced' THEN 'synced' ELSE 'running' END,
      attempts = sheet_syncs.attempts + 1, updated_at = now()
    RETURNING id, status, attempts`;
  if (sync!.status === "synced") return "déjà synchronisée";

  const fail = async (status: "retrying" | "action_required", e: unknown) => {
    await sql()`UPDATE sheet_syncs SET status = ${status}, last_error = ${errMsg(e).slice(0, 1000)}, updated_at = now() WHERE id = ${sync!.id}`;
    if (status === "action_required") {
      await sql()`UPDATE google_connections SET last_error = ${errMsg(e).slice(0, 500)}, updated_at = now() WHERE shop_id = ${shopId}`;
    }
  };

  try {
    const columns = columnsOf(c);
    // Après une tentative incertaine, vérifier que la commande n'a pas déjà été écrite (anti-doublon).
    const keyIdx = columns.indexOf("order_name");
    if (sync!.attempts > 1 && sub.shopify_order_name && keyIdx >= 0) {
      const col = columnLetter(keyIdx);
      const json = await sheetsFetch(c, `${encodeURIComponent(c.spreadsheet_id)}/values/${encodeURIComponent(`${quoteSheet(c.sheet_title)}!${col}:${col}`)}`);
      const found = ((json.values ?? []) as string[][]).some((r) => String(r[0] ?? "") === sub.shopify_order_name);
      if (found) {
        await sql()`UPDATE sheet_syncs SET status = 'synced', synced_at = now(), last_error = NULL, updated_at = now() WHERE id = ${sync!.id}`;
        return "déjà présente dans la feuille";
      }
    }
    const rows = buildRows(sub, columns, c.row_mode, shop!);
    const range = await writeRows(c, c.spreadsheet_id, c.sheet_title, rows, c.insert_at_top);
    await sql()`UPDATE sheet_syncs SET status = 'synced', updated_range = ${range}, synced_at = now(),
      last_error = NULL, updated_at = now() WHERE id = ${sync!.id}`;
    await sql()`UPDATE google_connections SET last_error = NULL WHERE shop_id = ${shopId} AND last_error IS NOT NULL`;
    return range ?? "ok";
  } catch (e) {
    if (e instanceof GoogleAuthRevoked || e instanceof PermanentJobError) {
      await fail("action_required", e);
      throw new PermanentJobError(errMsg(e));
    }
    if (e instanceof SheetsApiError && !e.retryable) {
      const hint = e.status === 404 ? "Fichier introuvable (supprimé ?)" : e.status === 400 ? "Onglet introuvable (renommé ?)" : e.status === 403 ? "Accès refusé au fichier" : "";
      await fail("action_required", new Error(`${hint} ${e.message}`.trim()));
      throw new PermanentJobError(`${hint} ${e.message}`.trim());
    }
    await fail("retrying", e);
    throw e;
  }
}

/** Commandes abandonnées : une ligne dans l'onglet dédié (colonnes fixes). */
export const ABANDONED_HEADERS = ["Date et heure", "Nom", "Téléphone", "E-mail", "ID produit", "Quantité", "Statut", "Consentement"];

export async function syncAbandonedToSheet(shopId: string, abandonedId: string): Promise<string> {
  const c = await getConnection(shopId);
  if (!c || !c.enabled || !c.spreadsheet_id || !c.abandoned_sheet_title) return "désactivé";
  const [a] = await sql()<{ name: string | null; phone_e164: string | null; email: string | null; product_id: string | null; quantity: number | null; status: string; consent: boolean; last_activity_at: Date }[]>`
    SELECT name, phone_e164, email, product_id, quantity, status, consent, last_activity_at FROM abandoned WHERE id = ${abandonedId} AND shop_id = ${shopId}`;
  if (!a) return "introuvable";
  const [shop] = await sql()<ShopRow[]>`SELECT * FROM shops WHERE id = ${shopId}`;
  const row = [formatDate(a.last_activity_at, shop?.timezone ?? null), a.name ?? "", a.phone_e164 ?? "", a.email ?? "", a.product_id ?? "", a.quantity ?? "", "Abandonnée", a.consent ? "oui" : "non"];
  try {
    return (await writeRows(c, c.spreadsheet_id, c.abandoned_sheet_title, [row], c.insert_at_top)) ?? "ok";
  } catch (e) {
    if (e instanceof GoogleAuthRevoked || (e instanceof SheetsApiError && !e.retryable)) throw new PermanentJobError(errMsg(e));
    throw e;
  }
}

/** Relance les synchronisations en attente d'intervention (après correction ou reconnexion). */
export async function retryActionRequired(shopId: string): Promise<number> {
  const rows = await sql()<{ submission_id: string }[]>`SELECT submission_id FROM sheet_syncs WHERE shop_id = ${shopId} AND status IN ('action_required','retrying')`;
  for (const r of rows) {
    const updated = await sql()`UPDATE jobs SET status = 'pending', attempts = 0, run_at = now(), last_error = NULL
      WHERE dedupe_key = ${`sheets:${r.submission_id}`} AND shop_id = ${shopId} AND status IN ('dead','failed') RETURNING id`;
    if (!updated.length) await enqueue("sheets.sync", `sheets:${r.submission_id}`, { submissionId: r.submission_id }, { shopId });
  }
  log("info", "sheets.retry_all", { count: rows.length });
  return rows.length;
}

export async function disconnectGoogle(shopId: string): Promise<void> {
  const c = await getConnection(shopId);
  const token = c ? decryptOpt(c.refresh_token_enc) : null;
  if (token) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => undefined);
  }
  await sql()`UPDATE google_connections SET status = 'revoked', refresh_token_enc = NULL, access_token_enc = NULL, enabled = false, updated_at = now()
    WHERE shop_id = ${shopId}`;
}
