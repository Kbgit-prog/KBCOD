import { sql } from "../db";

export const METRICS = ["form_view", "form_open", "orders", "blocked", "abandoned", "upsell_accepted", "post_purchase_accepted", "downsell_accepted"] as const;

/** Incrémente un compteur journalier (UTC). */
export async function bumpStat(shopId: string, formId: string | null, metric: string, amountMinor = 0, count = 1): Promise<void> {
  await sql()`INSERT INTO stats_daily (shop_id, day, form_id, metric, count, amount_minor)
    VALUES (${shopId}, (now() AT TIME ZONE 'utc')::date, ${formId}, ${metric}, ${count}, ${amountMinor})
    ON CONFLICT (shop_id, day, coalesce(form_id, '00000000-0000-0000-0000-000000000000'::uuid), metric)
    DO UPDATE SET count = stats_daily.count + EXCLUDED.count, amount_minor = stats_daily.amount_minor + EXCLUDED.amount_minor`;
}

export async function statsSummary(shopId: string, days: number) {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await sql()<{ day: string; metric: string; count: number; amount: number }[]>`
    SELECT to_char(day, 'YYYY-MM-DD') AS day, metric, sum(count)::int AS count, sum(amount_minor)::bigint::float8 AS amount
    FROM stats_daily WHERE shop_id = ${shopId} AND day >= ${since}::date GROUP BY day, metric ORDER BY day`;
  const totals: Record<string, { count: number; amount: number }> = {};
  for (const r of rows) {
    const t = (totals[r.metric] ??= { count: 0, amount: 0 });
    t.count += r.count;
    t.amount += Number(r.amount);
  }
  const views = totals.form_view?.count ?? 0;
  const opens = totals.form_open?.count ?? 0;
  const orders = totals.orders?.count ?? 0;
  return {
    days,
    series: rows,
    totals,
    /** Conversion = commandes / affichages du formulaire. */
    conversionRate: views ? orders / views : null,
    /** Conversion après ouverture (popup) = commandes / ouvertures. */
    openConversionRate: opens ? orders / opens : null,
    averageOrderValue: orders ? (totals.orders?.amount ?? 0) / orders : null,
  };
}

/** Statistiques détaillées : période, période précédente, sources UTM et produits les plus commandés. */
export async function statsDetailed(shopId: string, days: number) {
  const current = await statsSummary(shopId, days);
  const prevRows = await sql()<{ metric: string; count: number; amount: number }[]>`
    SELECT metric, sum(count)::int AS count, sum(amount_minor)::bigint::float8 AS amount FROM stats_daily
    WHERE shop_id = ${shopId} AND day >= (now() AT TIME ZONE 'utc')::date - ${days * 2}::int AND day < (now() AT TIME ZONE 'utc')::date - ${days}::int
    GROUP BY metric`;
  const previous: Record<string, { count: number; amount: number }> = {};
  for (const r of prevRows) previous[r.metric] = { count: r.count, amount: Number(r.amount) };
  const since = new Date(Date.now() - days * 86_400_000);
  const utm = await sql()<{ source: string; campaign: string; orders: number; amount: number }[]>`
    SELECT coalesce(nullif(utm->>'utm_source', ''), '(direct)') AS source, coalesce(nullif(utm->>'utm_campaign', ''), '—') AS campaign,
      count(*)::int AS orders, coalesce(sum(total_minor), 0)::bigint::float8 AS amount
    FROM submissions WHERE shop_id = ${shopId} AND status = 'created' AND created_at >= ${since}
    GROUP BY 1, 2 ORDER BY orders DESC LIMIT 20`;
  const products = await sql()<{ title: string; orders: number; quantity: number; amount: number }[]>`
    SELECT l->>'title' AS title, count(DISTINCT s.id)::int AS orders, sum((l->>'quantity')::int)::int AS quantity,
      sum((l->>'quantity')::int * (l->>'unitPrice')::bigint)::bigint::float8 AS amount
    FROM submissions s, jsonb_array_elements(coalesce(s.quote->'lines', '[]'::jsonb)) l
    WHERE s.shop_id = ${shopId} AND s.status = 'created' AND s.created_at >= ${since} AND l ? 'title'
    GROUP BY 1 ORDER BY orders DESC LIMIT 10`;
  return { ...current, previous, utm, products };
}
