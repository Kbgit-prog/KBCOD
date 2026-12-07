import { useState } from "react";
import { EmptyState, Section, Segmented } from "../components/kit";
import { ErrorBanner, Loading, money, useLoad } from "../components/ui";
import type { PageProps } from "../lib/types";

type Totals = Record<string, { count: number; amount: number }>;
interface Detailed {
  days: number;
  series: { day: string; metric: string; count: number; amount: number }[];
  totals: Totals;
  previous: Totals;
  conversionRate: number | null;
  averageOrderValue: number | null;
  utm: { source: string; campaign: string; orders: number; amount: number }[];
  products: { title: string; orders: number; quantity: number; amount: number }[];
}

function Delta({ now, before }: { now: number; before: number }) {
  if (!before) return now ? <span className="delta up small">nouveau</span> : <span className="muted small">—</span>;
  const p = ((now - before) / before) * 100;
  return <span className={`delta small ${p >= 0 ? "up" : "down"}`}>{`${p >= 0 ? "↑" : "↓"} ${Math.abs(p).toFixed(0)} %`}</span>;
}

/** Courbe simple en SVG (sans librairie). */
function LineChart({ points, format }: { points: { label: string; value: number }[]; format: (v: number) => string }) {
  const W = 600;
  const H = 160;
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = points.length > 1 ? W / (points.length - 1) : W;
  const xy = points.map((p, i) => [i * step, H - 18 - (p.value / max) * (H - 36)] as const);
  const path = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Évolution">
      <line x1="0" x2={W} y1={H - 18} y2={H - 18} stroke="#e3e3e3" />
      {xy.length > 0 && <path d={`${path} L${xy.at(-1)![0]},${H - 18} L0,${H - 18} Z`} fill="#3b82f622" />}
      <path d={path} fill="none" stroke="#2563eb" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      {xy.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill="#2563eb">
          <title>{`${points[i]!.label} : ${format(points[i]!.value)}`}</title>
        </circle>
      ))}
      <text x="2" y={H - 3} fontSize="11" fill="#616161">
        {points[0]?.label}
      </text>
      <text x={W - 2} y={H - 3} fontSize="11" fill="#616161" textAnchor="end">
        {points.at(-1)?.label}
      </text>
    </svg>
  );
}

export function AnalyticsPage({ boot }: PageProps) {
  const [days, setDays] = useState("30");
  const [metric, setMetric] = useState<"orders" | "amount" | "form_view">("orders");
  const { data, error } = useLoad<Detailed>(`/stats/detailed?days=${days}`, [days]);
  const cur = boot.shop.currency;
  if (!data) return error ? <ErrorBanner error={error} /> : <Loading />;
  const t = data.totals;
  const p = data.previous;
  const n = Number(days);
  const dates = Array.from({ length: n + 1 }, (_, i) => new Date(Date.now() - (n - i) * 86_400_000).toISOString().slice(0, 10));
  const points = dates.map((d) => {
    const row = data.series.find((r) => r.day === d && r.metric === (metric === "amount" ? "orders" : metric));
    return { label: d.slice(5).split("-").reverse().join("/"), value: row ? (metric === "amount" ? row.amount : row.count) : 0 };
  });
  const views = t.form_view?.count ?? 0;
  const opens = t.form_open?.count ?? 0;
  const orders = t.orders?.count ?? 0;
  const funnel = [
    { label: "Formulaire affiché", value: views },
    { label: "Popup ouverte", value: opens },
    { label: "Commandes", value: orders },
  ];
  const kpis = [
    { label: "Commandes", now: orders, before: p.orders?.count ?? 0, fmt: String },
    { label: "Chiffre d'affaires COD (non encaissé)", now: t.orders?.amount ?? 0, before: p.orders?.amount ?? 0, fmt: (v: number) => money(v, cur) },
    { label: "Panier moyen", now: orders ? (t.orders?.amount ?? 0) / orders : 0, before: p.orders?.count ? (p.orders.amount ?? 0) / p.orders.count : 0, fmt: (v: number) => money(v, cur) },
    { label: "Taux de conversion", now: views ? (orders / views) * 100 : 0, before: p.form_view?.count ? ((p.orders?.count ?? 0) / p.form_view.count) * 100 : 0, fmt: (v: number) => `${v.toFixed(1)} %` },
    { label: "Upsells acceptés", now: (t.upsell_accepted?.count ?? 0) + (t.post_purchase_accepted?.count ?? 0), before: (p.upsell_accepted?.count ?? 0) + (p.post_purchase_accepted?.count ?? 0), fmt: String },
    { label: "Commandes bloquées", now: t.blocked?.count ?? 0, before: p.blocked?.count ?? 0, fmt: String },
    { label: "Formulaires abandonnés", now: t.abandoned?.count ?? 0, before: p.abandoned?.count ?? 0, fmt: String },
  ];
  return (
    <>
      <div className="topbar">
        <h1>Statistiques</h1>
        <Segmented
          value={days}
          options={[
            { value: "1", label: "Aujourd'hui" },
            { value: "7", label: "7 jours" },
            { value: "30", label: "30 jours" },
            { value: "90", label: "90 jours" },
          ]}
          onChange={setDays}
        />
      </div>
      <div className="kpis" style={{ marginBottom: 14 }}>
        {kpis.map((k) => (
          <div key={k.label} className="kpi">
            <span>{k.label}</span>
            <b>{k.fmt(k.now)}</b>
            <Delta now={k.now} before={k.before} /> <span className="muted small">vs période précédente</span>
          </div>
        ))}
      </div>
      <Section
        title="Évolution"
        actions={
          <Segmented
            value={metric}
            options={[
              { value: "orders", label: "Commandes" },
              { value: "amount", label: "Montant" },
              { value: "form_view", label: "Affichages" },
            ]}
            onChange={setMetric}
          />
        }
      >
        {points.some((x) => x.value) ? <LineChart points={points} format={(v) => (metric === "amount" ? money(v, cur) : String(v))} /> : <EmptyState art="chart" title="Pas encore de données" text="Les chiffres apparaissent dès les premiers affichages du formulaire." />}
      </Section>
      <div className="grid2">
        <Section title="Entonnoir" help="Combien de visiteurs passent chaque étape.">
          {funnel.map((f, i) => (
            <div key={f.label} style={{ marginBottom: 10 }}>
              <div className="row between small">
                <span>{f.label}</span>
                <b>
                  {f.value}
                  {i > 0 && funnel[i - 1]!.value ? <span className="muted"> ({((f.value / funnel[i - 1]!.value) * 100).toFixed(0)} %)</span> : null}
                </b>
              </div>
              <div className="progress">
                <div style={{ width: `${funnel[0]!.value ? (f.value / funnel[0]!.value) * 100 : 0}%` }} />
              </div>
            </div>
          ))}
        </Section>
        <Section title="Meilleurs produits">
          {data.products.length ? (
            <table>
              <tbody>
                {data.products.map((x) => (
                  <tr key={x.title}>
                    <td>{x.title}</td>
                    <td className="small">{x.orders} cmd · {x.quantity} u.</td>
                    <td>{money(x.amount, cur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted small">Aucune commande sur la période.</p>
          )}
        </Section>
      </div>
      <Section title="Sources de trafic (UTM)" help="Ajoutez ?utm_source=facebook&utm_campaign=… à vos liens publicitaires pour savoir quelle pub vend.">
        {data.utm.length ? (
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Campagne</th>
                <th>Commandes</th>
                <th>Montant</th>
              </tr>
            </thead>
            <tbody>
              {data.utm.map((u) => (
                <tr key={`${u.source}-${u.campaign}`}>
                  <td>{u.source}</td>
                  <td>{u.campaign}</td>
                  <td>{u.orders}</td>
                  <td>{money(u.amount, cur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted small">Aucune commande avec source sur la période.</p>
        )}
      </Section>
    </>
  );
}
