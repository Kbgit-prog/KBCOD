import { useEffect, useState } from "react";
import { Badge, Card, ErrorBanner, Loading, Select, Text, Toggle, statusBadge, date, useAction, useLoad } from "../components/ui";
import { HowTo } from "../components/kit";

const letter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `A${String.fromCharCode(65 + i - 26)}`);
import { api } from "../lib/api";
import type { PageProps } from "../lib/types";

interface GoogleState {
  connection: {
    status: string;
    email: string | null;
    spreadsheetId: string | null;
    spreadsheetTitle: string | null;
    sheetTitle: string | null;
    columns: string[];
    insertAtTop: boolean;
    abandonedSheetTitle: string | null;
    rowMode: "order" | "product";
    enabled: boolean;
    includeBlocked: boolean;
    lastError: string | null;
  } | null;
  sources: Record<string, string>;
  syncs: { submission_id: string; status: string; attempts: number; last_error: string | null; synced_at: string | null; updated_at: string; shopify_order_name: string | null }[];
  configured: boolean;
}

export function SheetsPage(_: PageProps) {
  const { data, error, reload } = useLoad<GoogleState>("/google");
  const forms = useLoad<{ config: { elements: { type: string; key?: string; label?: string }[] } }[]>("/forms");
  const { busy, run } = useAction();
  const [url, setUrl] = useState("");
  const [sheetInfo, setSheetInfo] = useState<{ id: string; title: string; sheets: { id: string; title: string }[] } | null>(null);
  const [cfg, setCfg] = useState<NonNullable<GoogleState["connection"]> | null>(null);
  const [headers, setHeaders] = useState<string[] | null>(null);

  useEffect(() => {
    if (data?.connection) setCfg(data.connection);
  }, [data]);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "kbcod-google") void reload();
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [reload]);

  if (!data) return error ? <ErrorBanner error={error} /> : <Loading />;
  const c = data.connection;
  const formFields = new Map<string, string>();
  for (const f of forms.data ?? []) for (const el of f.config.elements) if (el.type === "field" && el.key) formFields.set(el.key, el.label || el.key);
  const sourceOptions = [
    ...Object.entries(data.sources).map(([k, l]) => ({ value: k, label: l })),
    ...[...formFields.entries()].map(([k, l]) => ({ value: `field:${k}`, label: `Champ : ${l}` })),
  ];

  const connect = async () => {
    const win = window.open("about:blank", "kbcod-google", "width=520,height=680");
    const r = await run(() => api<{ url: string }>("/google/auth-url", { body: {} }));
    if (r && win) win.location.href = r.url;
    else win?.close();
  };

  return (
    <>
      <HowTo>
        1) Connectez votre compte Google. 2) Collez le lien de votre fichier (ou créez-en un). 3) Choisissez l'onglet et le contenu de chaque colonne, puis Enregistrer. Chaque nouvelle commande est ajoutée automatiquement ; en cas
        d'erreur Google, KB COD réessaie pendant 24 h et rien n'est perdu (bouton « Relancer les échecs »). Une commande n'est jamais écrite deux fois.
      </HowTo>
      {!data.configured && <div className="banner warn">GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET ne sont pas configurés sur le serveur (voir guide d'installation).</div>}
      <Card title="Compte Google">
        {c && c.status === "connected" ? (
          <div className="row between">
            <div>
              <Badge tone="ok">Connecté</Badge> {c.email}
            </div>
            <div className="row">
              <button className="btn" onClick={connect}>Changer de compte</button>
              <button className="btn danger" disabled={busy} onClick={() => confirm("Déconnecter Google ? Les nouvelles commandes ne seront plus envoyées.") && run(() => api("/google/disconnect", { body: {} }), "Déconnecté").then(reload)}>Déconnecter</button>
            </div>
          </div>
        ) : (
          <div className="row between">
            <div>{c?.status === "revoked" ? <Badge tone="err">Connexion expirée ou révoquée</Badge> : <span className="muted">Aucun compte connecté.</span>}</div>
            <button className="btn primary" disabled={busy || !data.configured} onClick={connect}>Connecter Google</button>
          </div>
        )}
        <p className="muted small">Autorisation demandée : lecture/écriture de vos feuilles Google Sheets. Le jeton est chiffré sur le serveur et n'est jamais envoyé au navigateur.</p>
      </Card>

      {c && cfg && (
        <Card title="Fichier et feuille" actions={<button className="btn primary" disabled={busy || !cfg.spreadsheetId || !cfg.sheetTitle} onClick={() => run(() => api("/google/config", { method: "PUT", body: { ...cfg, spreadsheetId: cfg.spreadsheetId, spreadsheetTitle: cfg.spreadsheetTitle ?? "", sheetTitle: cfg.sheetTitle } }), "Configuration Sheets enregistrée").then(reload)}>Enregistrer</button>}>
          <div className="stack">
            <div className="row">
              <span>Fichier actuel : {cfg.spreadsheetTitle ? <b>{cfg.spreadsheetTitle}</b> : <span className="muted">aucun</span>}</span>
              {cfg.sheetTitle && <Badge tone="info">Feuille : {cfg.sheetTitle}</Badge>}
            </div>
            <div className="row" style={{ alignItems: "flex-end" }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <Text label="Lien du fichier Google Sheets" value={url} onChange={setUrl} placeholder="https://docs.google.com/spreadsheets/d/…" />
              </div>
              <button className="btn" disabled={busy || !url} onClick={async () => {
                const r = await run(() => api<typeof sheetInfo>("/google/spreadsheet", { body: { url } }));
                if (r) { setSheetInfo(r); setCfg({ ...cfg, spreadsheetId: r.id, spreadsheetTitle: r.title, sheetTitle: r.sheets[0]?.title ?? null }); }
              }}>Ouvrir</button>
              <button className="btn" disabled={busy} onClick={async () => {
                const title = prompt("Nom du nouveau fichier", "Commandes COD");
                if (!title) return;
                const r = await run(() => api<typeof sheetInfo>("/google/create", { body: { title } }), "Fichier créé");
                if (r) { setSheetInfo(r); setCfg({ ...cfg, spreadsheetId: r.id, spreadsheetTitle: r.title, sheetTitle: r.sheets[0]?.title ?? null, abandonedSheetTitle: r.sheets.find((x) => x.title === "Abandons")?.title ?? cfg.abandonedSheetTitle }); }
              }}>Créer un fichier</button>
            </div>
            {sheetInfo && (
              <Select label="Feuille (onglet)" value={cfg.sheetTitle ?? ""} onChange={(v) => setCfg({ ...cfg, sheetTitle: v })} options={sheetInfo.sheets.map((s) => ({ value: s.title, label: s.title }))} />
            )}
            <Select label="Format" value={cfg.rowMode} onChange={(v) => setCfg({ ...cfg, rowMode: v })} options={[{ value: "order", label: "Une ligne par commande" }, { value: "product", label: "Une ligne par produit" }]} />
            <Toggle label="Synchronisation automatique activée" checked={cfg.enabled} onChange={(v) => setCfg({ ...cfg, enabled: v })} />
            <Toggle label="Inclure aussi les commandes bloquées" checked={cfg.includeBlocked} onChange={(v) => setCfg({ ...cfg, includeBlocked: v })} />
            <Toggle label="Ajouter les nouvelles commandes en haut (ligne 2) au lieu de la fin" checked={cfg.insertAtTop} onChange={(v) => setCfg({ ...cfg, insertAtTop: v })} />
            <Text label="Onglet des commandes abandonnées (facultatif)" value={cfg.abandonedSheetTitle ?? ""} onChange={(v) => setCfg({ ...cfg, abandonedSheetTitle: v || null })} placeholder="Abandons" hint="Si renseigné, chaque formulaire abandonné est ajouté dans cet onglet (créé automatiquement avec « Créer un fichier »)." />
            <h3>Colonnes de la feuille</h3>
            <p className="muted small">Choisissez ce que contient chaque colonne (A, B, C…). « — Vide — » laisse la colonne libre pour vos notes (statut d'appel, livreur…) : KB COD n'y écrit jamais.</p>
            <div className="col-grid">
              {cfg.columns.map((src, i) => (
                <div className="col" key={i}>
                  <span className="col-letter">
                    {letter(i)}
                    <button className="icon-btn" style={{ float: "right", padding: 0, fontSize: 12 }} title="Retirer la colonne" onClick={() => setCfg({ ...cfg, columns: cfg.columns.filter((_, j) => j !== i) })}>
                      ✕
                    </button>
                  </span>
                  <select value={src} onChange={(e) => setCfg({ ...cfg, columns: cfg.columns.map((x, j) => (j === i ? e.target.value : x)) })}>
                    <option value="">— Vide —</option>
                    {sourceOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    {src && !sourceOptions.some((o) => o.value === src) && <option value={src}>{src}</option>}
                  </select>
                  <div className="row" style={{ justifyContent: "center", paddingBottom: 4 }}>
                    <button className="icon-btn" disabled={i === 0} title="Vers la gauche" onClick={() => { const c2 = [...cfg.columns]; [c2[i - 1], c2[i]] = [c2[i]!, c2[i - 1]!]; setCfg({ ...cfg, columns: c2 }); }}>◀</button>
                    <button className="icon-btn" disabled={i === cfg.columns.length - 1} title="Vers la droite" onClick={() => { const c2 = [...cfg.columns]; [c2[i + 1], c2[i]] = [c2[i]!, c2[i + 1]!]; setCfg({ ...cfg, columns: c2 }); }}>▶</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="row">
              <button className="btn" disabled={cfg.columns.length >= 52} onClick={() => setCfg({ ...cfg, columns: [...cfg.columns, ""] })}>+ Colonne</button>
              <button className="btn" disabled={busy || !c.spreadsheetId} onClick={async () => { const r = await run(() => api<{ headers: string[] }>("/google/headers", { body: {} })); if (r) setHeaders(r.headers); }}>Lire la ligne 1 de la feuille</button>
              <button className="btn" disabled={busy || !c.spreadsheetId} onClick={() => run(() => api<{ written: boolean }>("/google/write-headers", { body: {} })).then((r) => r && alert(r.written ? "Titres écrits en ligne 1." : "La ligne 1 n'est pas vide : rien n'a été modifié."))}>Écrire les titres (si ligne 1 vide)</button>
            </div>
            {headers && (
              <div className="small">
                Ligne 1 actuelle : {headers.map((h, i) => <Badge key={i}>{letter(i)} : {h || "—"}</Badge>)}
              </div>
            )}
          </div>
        </Card>
      )}

      <Card title="Historique des synchronisations" actions={<><button className="btn" onClick={reload}>Actualiser</button><button className="btn primary" disabled={busy} onClick={() => run(() => api("/google/retry-all", { body: {} }), "Relance effectuée").then(reload)}>Relancer les échecs</button></>}>
        {c?.lastError && <div className="banner err">Dernière erreur : {c.lastError}</div>}
        <div className="table-wrap">
          <table>
            <thead><tr><th>Commande</th><th>Statut</th><th>Tentatives</th><th>Erreur</th><th>Synchronisée</th></tr></thead>
            <tbody>
              {data.syncs.map((s) => (
                <tr key={s.submission_id}>
                  <td>{s.shopify_order_name ?? "—"}</td>
                  <td>{statusBadge(s.status)}</td>
                  <td>{s.attempts}</td>
                  <td className="small muted">{s.last_error ?? ""}</td>
                  <td className="small">{date(s.synced_at)}</td>
                </tr>
              ))}
              {!data.syncs.length && <tr><td colSpan={5} className="empty">Aucune synchronisation.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
