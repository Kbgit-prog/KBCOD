import { Field, HowTo, Hub, SaveBar, Section, SubHeader, Switch } from "../components/kit";
import { Badge } from "../components/ui";
import type { PageProps } from "../lib/types";
import { useSection } from "../lib/useSection";
import { MessagingPage } from "./Messaging";
import { SheetsPage } from "./Sheets";
import { TrackingPage } from "./Tracking";

function PlacesPage(props: PageProps & { back: () => void }) {
  const s = useSection(props, "integrations");
  const p = s.value.places;
  return (
    <>
      <SaveBar dirty={s.dirty} busy={s.busy} onSave={s.save} onDiscard={s.discard} />
      <SubHeader title="Autocomplétion d'adresse" onBack={props.back} />
      <HowTo>
        Le client tape le début de son adresse et choisit une suggestion Google : moins de fautes, moins de livraisons ratées. Il faut une clé Google Maps « Places API (New) » : console.cloud.google.com → API et services → activer «
        Places API (New) » → Identifiants → Créer une clé API → Restrictions : « Sites web » = votre domaine (ex. https://votre-boutique.com/*) et API = Places API (New). Google offre un quota mensuel gratuit ; au-delà, c'est facturé
        sur votre compte Google (KB COD n'active rien de payant).
      </HowTo>
      <Section title="Google Places">
        <div className="stack">
          <Switch label="Activer les suggestions d'adresse" checked={p.enabled} onChange={(v) => s.set({ places: { ...p, enabled: v } })} />
          <Field label="Clé API navigateur (restreinte à votre domaine)" value={p.apiKey} onChange={(v) => s.set({ places: { ...p, apiKey: v.trim() } })} placeholder="AIza…" hint="Cette clé est visible dans la page (c'est normal pour une clé navigateur) : restreignez-la à votre domaine." />
          <p className="help">Les suggestions s'affichent sous le champ « Adresse » du formulaire.</p>
        </div>
      </Section>
    </>
  );
}

export function IntegrationsPage(props: PageProps & { sub: string | null; setSub: (s: string | null) => void }) {
  const { boot, sub, setSub } = props;
  const back = () => setSub(null);
  if (sub === "places") return <PlacesPage {...props} back={back} />;
  if (sub === "sheets")
    return (
      <>
        <SubHeader title="Google Sheets" onBack={back} />
        <SheetsPage {...props} />
      </>
    );
  if (sub === "pixels")
    return (
      <>
        <SubHeader title="Pixels & suivi des conversions" onBack={back} />
        <TrackingPage {...props} />
      </>
    );
  if (sub === "messaging")
    return (
      <>
        <SubHeader title="SMS & WhatsApp" onBack={back} />
        <MessagingPage {...props} />
      </>
    );
  const g = boot.google;
  const prov = boot.settings.providers;
  return (
    <>
      <div className="topbar">
        <h1>Intégrations & messagerie</h1>
      </div>
      <Hub
        items={[
          {
            key: "sheets",
            icon: "📊",
            title: "Google Sheets",
            desc: "Chaque commande ajoutée automatiquement dans votre feuille, colonnes au choix, onglet des abandons.",
            badge: g?.status === "connected" ? <Badge tone="ok">{g.sheet_title ?? "Connecté"}</Badge> : g?.status === "revoked" ? <Badge tone="err">À reconnecter</Badge> : <Badge>Non connecté</Badge>,
            onClick: () => setSub("sheets"),
          },
          { key: "pixels", icon: "🎯", title: "Pixels & suivi des conversions", desc: "Meta (Pixel + API Conversions), TikTok, Snapchat, Pinterest, Google, Taboola, Kwai.", badge: boot.alerts.meta ? <Badge tone="err">{boot.alerts.meta} échec(s)</Badge> : undefined, onClick: () => setSub("pixels") },
          {
            key: "messaging",
            icon: "whatsapp",
            title: "SMS & WhatsApp",
            desc: "Code de vérification (OTP), confirmation, expédition, relance des abandons.",
            badge: prov.smsProvider !== "none" || prov.hasWhatsappToken ? <Badge tone="ok">Configuré</Badge> : <Badge>Non configuré</Badge>,
            onClick: () => setSub("messaging"),
          },
          { key: "places", icon: "pin", title: "Autocomplétion d'adresse", desc: "Suggestions d'adresses Google pendant la saisie.", badge: boot.settings.integrations.places.enabled ? <Badge tone="ok">Active</Badge> : undefined, onClick: () => setSub("places") },
        ]}
      />
    </>
  );
}
