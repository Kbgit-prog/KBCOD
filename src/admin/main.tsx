import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./admin.css";
import { api, errorText } from "./lib/api";
import { Dashboard } from "./pages/Dashboard";
import { FormsPage } from "./pages/Forms";
import { OffersPage } from "./pages/Offers";
import { OrdersPage } from "./pages/Orders";
import { IntegrationsPage } from "./pages/Integrations";
import { AnalyticsPage } from "./pages/Analytics";
import { SettingsPage } from "./pages/Settings";
import { HelpPage } from "./pages/Help";
import type { Bootstrap } from "./lib/types";

const PAGES = [
  ["dashboard", "Accueil", "🏠"],
  ["forms", "Créateur de formulaire", "📝"],
  ["offers", "Offres & Upsells", "🎁"],
  ["integrations", "Intégrations", "🔌"],
  ["orders", "Commandes", "📦"],
  ["analytics", "Statistiques", "📈"],
  ["settings", "Paramètres", "⚙️"],
  ["help", "Aide", "❓"],
] as const;
export type PageKey = (typeof PAGES)[number][0];

function parse(v: string | null): [PageKey, string | null] {
  const [p, sub] = (v ?? "dashboard").split(":");
  return [PAGES.some((x) => x[0] === p) ? (p as PageKey) : "dashboard", sub || null];
}

function App() {
  const [[page, sub], setRoute] = useState<[PageKey, string | null]>(() => parse(new URLSearchParams(location.search).get("page")));
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setBoot(await api<Bootstrap>("/bootstrap"));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const go = (target: string) => {
    const r = parse(target);
    setRoute(r);
    const u = new URL(location.href);
    u.searchParams.set("page", r[1] ? `${r[0]}:${r[1]}` : r[0]);
    history.replaceState(null, "", u);
    window.scrollTo(0, 0);
  };
  const setSub = (s: string | null) => go(s ? `${page}:${s}` : page);

  if (!window.__KBCOD_API_KEY__) {
    return <div className="app"><div className="banner err">Ouvrez KB COD Manager depuis l'administration Shopify.</div></div>;
  }
  if (error) return <div className="app"><div className="banner err">{error}</div><button className="btn" onClick={load}>Réessayer</button></div>;
  if (!boot) return <div className="app"><div className="empty"><span className="spinner" /> Chargement…</div></div>;

  const ctx = { boot, reloadBoot: load, go };
  return (
    <div className="app">
      <ui-nav-menu>
        {PAGES.filter(([k]) => k !== "dashboard").map(([k, l]) => (
          <a key={k} href={`?page=${k}`} onClick={(e) => (e.preventDefault(), go(k))}>{l}</a>
        ))}
      </ui-nav-menu>
      <nav className="nav">
        {PAGES.map(([k, l, i]) => (
          <button key={k} className={page === k ? "on" : ""} onClick={() => go(k)}>
            <span aria-hidden="true">{i}</span> {l}
          </button>
        ))}
      </nav>
      {page === "dashboard" && <Dashboard {...ctx} />}
      {page === "forms" && <FormsPage {...ctx} />}
      {page === "offers" && <OffersPage {...ctx} />}
      {page === "integrations" && <IntegrationsPage {...ctx} sub={sub} setSub={setSub} />}
      {page === "orders" && <OrdersPage {...ctx} />}
      {page === "analytics" && <AnalyticsPage {...ctx} />}
      {page === "settings" && <SettingsPage {...ctx} sub={sub} setSub={setSub} />}
      {page === "help" && <HelpPage {...ctx} />}
    </div>
  );
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "ui-nav-menu": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
