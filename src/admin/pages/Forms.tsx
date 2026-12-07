import { useEffect, useState } from "react";
import { ErrorBanner, Loading, useAction, useLoad } from "../components/ui";
import { api } from "../lib/api";
import type { PageProps } from "../lib/types";
import { FormBuilder, type FormRecord } from "./FormBuilder";

/** « Créateur de formulaire » : ouvre directement le formulaire principal, avec un sélecteur pour les autres. */
export function FormsPage(props: PageProps) {
  const { data, setData, error, reload } = useLoad<(FormRecord & { updated_at: string })[]>("/forms");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const { busy, run } = useAction();

  useEffect(() => {
    if (data && (!currentId || !data.some((f) => f.id === currentId))) setCurrentId(data.find((f) => f.is_default)?.id ?? data[0]?.id ?? null);
  }, [data, currentId]);

  if (!data) return error ? <ErrorBanner error={error} /> : <Loading />;
  const form = data.find((f) => f.id === currentId);
  if (!form) return <Loading />;

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    setMenu(false);
    await run(fn, msg);
    await reload();
  };
  const toolbar = (
    <div className="row" style={{ position: "relative" }}>
      <select className="plain" style={{ width: "auto", maxWidth: 220 }} value={form.id} onChange={(e) => setCurrentId(e.target.value)} aria-label="Formulaire">
        {data.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
            {f.is_default ? " (principal)" : f.active ? "" : " (inactif)"}
          </option>
        ))}
      </select>
      <button className="btn" onClick={() => setMenu(!menu)} disabled={busy}>
        ⋯ Gérer
      </button>
      {menu && (
        <div className="popover add-list" style={{ top: "100%", right: 0, marginTop: 4, minWidth: 260 }}>
          <button
            onClick={async () => {
              setMenu(false);
              const name = prompt("Nom du nouveau formulaire (ex. Formulaire produit X)", "Nouveau formulaire");
              if (!name) return;
              const f = await run(() => api<FormRecord>("/forms", { body: { name } }), "Formulaire créé");
              await reload();
              if (f) setCurrentId(f.id);
            }}
          >
            ＋ Nouveau formulaire
          </button>
          <button onClick={() => act(() => api(`/forms/${form.id}/duplicate`, { body: {} }), "Formulaire dupliqué")}>⧉ Dupliquer ce formulaire</button>
          {!form.is_default && (
            <>
              <button onClick={() => act(() => api(`/forms/${form.id}`, { method: "PUT", body: { active: !form.active } }), form.active ? "Formulaire désactivé" : "Formulaire activé")}>
                {form.active ? "⏸ Désactiver" : "▶ Activer"}
              </button>
              {form.active && (
                <button onClick={() => confirm("Ce formulaire deviendra celui de toute la boutique. Continuer ?") && act(() => api(`/forms/${form.id}/default`, { body: {} }), "Formulaire principal modifié")}>★ Définir comme principal</button>
              )}
              <button onClick={() => confirm(`Supprimer « ${form.name} » ?`) && act(() => api(`/forms/${form.id}`, { method: "DELETE" }), "Formulaire supprimé")}>🗑 Supprimer</button>
            </>
          )}
          <p className="help" style={{ padding: "4px 10px" }}>
            Le formulaire principal s'affiche sur tous les produits. Un autre formulaire remplace le principal sur les produits que vous lui associez.
          </p>
        </div>
      )}
    </div>
  );
  return <FormBuilder key={form.id} {...props} form={form} toolbar={toolbar} onSaved={(f) => setData(data.map((x) => (x.id === f.id ? { ...x, ...f } : x)))} />;
}
