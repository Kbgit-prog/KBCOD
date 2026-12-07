import { Section } from "../components/kit";
import { Badge, Loading, date, money, statusBadge, useLoad } from "../components/ui";
import type { PageProps } from "../lib/types";

interface Stats {
  totals: Record<string, { count: number; amount: number }>;
  conversionRate: number | null;
  averageOrderValue: number | null;
}

export function Dashboard({ boot, go }: PageProps) {
  const stats = useLoad<Stats>("/stats?days=7");
  const recent = useLoad<any[]>("/submissions");
  const pixels = useLoad<any[]>("/pixels");
  const offers = useLoad<any[]>("/offers");
  const forms = useLoad<{ version: number }[]>("/forms");
  const theme = useLoad<{ theme: string | null; enabled: boolean | null; error?: string }>("/theme/status");
  const cur = boot.shop.currency;
  const t = stats.data?.totals ?? {};
  const embedUrl = `https://${boot.shop.domain}/admin/themes/current/editor?context=apps&activateAppId=${boot.shop.appClientId}/app-embed`;
  const a = boot.alerts;
  const s = boot.settings;
  const steps: { done: boolean; title: string; text: string; action: JSX.Element }[] = [
    {
      done: theme.data?.enabled === true,
      title: "Activer KB COD dans votre thème",
      text:
        theme.data?.enabled === true
          ? `Activé sur le thème « ${theme.data.theme} ».`
          : theme.data?.enabled === false
            ? `Non activé sur le thème « ${theme.data.theme} ». Cliquez, activez « KB COD Manager » puis Enregistrer.`
            : "Ouvrez l'éditeur de thème, activez « KB COD Manager » dans Intégrations d'applications, puis Enregistrer.",
      action: (
        <a className="btn sm primary" href={embedUrl} target="_top">
          Activer
        </a>
      ),
    },
    {
      done: (forms.data ?? []).some((f) => f.version > 1),
      title: "Personnaliser le formulaire",
      text: "Champs, couleurs, bouton d'achat, pays.",
      action: (
        <button className="btn sm" onClick={() => go("forms")}>
          Ouvrir le créateur
        </button>
      ),
    },
    {
      done: (offers.data ?? []).some((o) => o.active),
      title: "Créer une offre (facultatif)",
      text: "Remises de quantité, packs, upsells : augmentez le panier moyen.",
      action: (
        <button className="btn sm" onClick={() => go("offers")}>
          Créer une offre
        </button>
      ),
    },
    {
      done: boot.google?.status === "connected" && Boolean(boot.google.sheet_title),
      title: "Connecter Google Sheets",
      text: "Recevez chaque commande dans votre feuille de confirmation.",
      action: (
        <button className="btn sm" onClick={() => go("integrations:sheets")}>
          Connecter
        </button>
      ),
    },
    {
      done: (pixels.data ?? []).some((p) => p.enabled),
      title: "Ajouter vos pixels publicitaires",
      text: "Meta, TikTok, Snapchat… pour mesurer vos pubs.",
      action: (
        <button className="btn sm" onClick={() => go("integrations:pixels")}>
          Ajouter
        </button>
      ),
    },
    {
      done: s.fraud.enabled,
      title: "Protection contre les fausses commandes",
      text: "Limites par téléphone/IP, blocages, OTP.",
      action: (
        <button className="btn sm" onClick={() => go("settings:fraud")}>
          Régler
        </button>
      ),
    },
  ];
  const done = steps.filter((x) => x.done).length;
  return (
    <>
      <div className="topbar">
        <h1>Accueil</h1>
        {s.general.formEnabled ? <Badge tone="ok">Formulaire actif</Badge> : <Badge tone="err">Formulaire désactivé</Badge>}
        <button className="btn" onClick={() => go("forms")}>
          Modifier le formulaire
        </button>
      </div>
      {!s.general.formEnabled && (
        <div className="banner err">
          Le formulaire COD est désactivé sur toute la boutique.{" "}
          <button className="btn sm" onClick={() => go("settings:general")}>
            Réactiver
          </button>
        </div>
      )}
      {a.uncertain > 0 && (
        <div className="banner warn">
          {a.uncertain} commande(s) en vérification auprès de Shopify (réconciliation automatique).{" "}
          <button className="btn sm" onClick={() => go("orders")}>
            Voir
          </button>
        </div>
      )}
      {a.sheets > 0 && (
        <div className="banner err">
          {a.sheets} envoi(s) vers Google Sheets en échec.{" "}
          <button className="btn sm" onClick={() => go("integrations:sheets")}>
            Corriger
          </button>
        </div>
      )}
      {a.meta > 0 && (
        <div className="banner err">
          {a.meta} événement(s) Meta en échec (7 jours).{" "}
          <button className="btn sm" onClick={() => go("integrations:pixels")}>
            Diagnostiquer
          </button>
        </div>
      )}
      {boot.google?.status === "revoked" && <div className="banner err">Connexion Google expirée ou révoquée : reconnectez votre compte.</div>}

      {done < steps.length && (
        <Section title="Guide de démarrage" help={`${done} sur ${steps.length} étapes terminées`}>
          <div className="progress" style={{ marginBottom: 8 }}>
            <div style={{ width: `${(done / steps.length) * 100}%` }} />
          </div>
          <ul className="steps">
            {steps.map((x, i) => (
              <li key={x.title}>
                <span className={`step-dot${x.done ? " done" : ""}`}>{x.done ? "✓" : i + 1}</span>
                <div style={{ flex: 1 }}>
                  <b>{x.title}</b>
                  <div className="muted small">{x.text}</div>
                </div>
                {!x.done && x.action}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="kpis" style={{ marginBottom: 14 }}>
        <div className="kpi">
          <span>Commandes (7 jours)</span>
          <b>{t.orders?.count ?? 0}</b>
        </div>
        <div className="kpi">
          <span>Montant COD à encaisser</span>
          <b>{money(t.orders?.amount ?? 0, cur)}</b>
        </div>
        <div className="kpi">
          <span>Taux de conversion</span>
          <b>{stats.data?.conversionRate === null || stats.data?.conversionRate === undefined ? "—" : `${(stats.data.conversionRate * 100).toFixed(1)} %`}</b>
        </div>
        <div className="kpi">
          <span>Formulaires abandonnés</span>
          <b>{t.abandoned?.count ?? 0}</b>
        </div>
      </div>

      <Section
        title="Dernières commandes"
        actions={
          <>
            <button className="btn sm" onClick={() => go("analytics")}>
              Statistiques
            </button>
            <button className="btn sm" onClick={() => go("orders")}>
              Tout voir
            </button>
          </>
        }
      >
        {!recent.data ? (
          <Loading />
        ) : (
          <div className="table-wrap">
            <table>
              <tbody>
                {recent.data.slice(0, 8).map((x) => (
                  <tr key={x.id}>
                    <td>{x.shopify_order_name ?? "—"}</td>
                    <td>{x.name ?? "—"}</td>
                    <td>{money(x.total, x.currency ?? cur)}</td>
                    <td>{statusBadge(x.status)}</td>
                    <td className="small">{date(x.created_at)}</td>
                  </tr>
                ))}
                {!recent.data.length && (
                  <tr>
                    <td className="muted">Aucune commande pour l'instant.</td>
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
