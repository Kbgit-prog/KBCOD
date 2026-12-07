import { useState } from "react";
import { Badge, Card, Loading, Select, Text, Toggle, date, useAction, useLoad } from "../components/ui";
import { api } from "../lib/api";
import { Field, HowTo } from "../components/kit";
import type { PageProps } from "../lib/types";

export function MessagingPage({ boot, reloadBoot }: PageProps) {
  const [p, setP] = useState(boot.settings.providers);
  const [n, setN] = useState(boot.settings.notifications);
  const [otp, setOtp] = useState(boot.settings.otp);
  const [secret, setSecret] = useState("");
  const [waToken, setWaToken] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const logs = useLoad<any[]>("/messages");
  const { busy, run } = useAction();
  const save = async () => {
    await run(async () => {
      await api("/settings", { method: "PUT", body: { providers: p, notifications: n, otp } });
      if (secret || waToken) await api("/settings/secrets", { method: "PUT", body: { ...(secret ? { smsSecret: secret } : {}), ...(waToken ? { whatsappToken: waToken } : {}) } });
    }, "Enregistré");
    setSecret("");
    setWaToken("");
    await reloadBoot();
  };
  const tpl = (k: "orderConfirmation" | "shipping" | "abandoned", title: string) => (
    <div className="card" style={{ background: "#fafafa" }}>
      <div className="row between"><b>{title}</b><Toggle label="Actif" checked={n[k].enabled} onChange={(v) => setN({ ...n, [k]: { ...n[k], enabled: v } })} /></div>
      <Select label="Canal" value={n[k].channel} onChange={(v) => setN({ ...n, [k]: { ...n[k], channel: v } })} options={[{ value: "whatsapp", label: "WhatsApp" }, { value: "sms", label: "SMS" }]} />
      <Text label="Message" multiline value={n[k].template} onChange={(v) => setN({ ...n, [k]: { ...n[k], template: v } })} hint={k === "abandoned" ? "Variables : {name}, {shop_name}, {recovery_link} (lien qui rouvre le formulaire rempli), {discount}" : "Variables : {name}, {order_name}, {total}, {shop_name}, {order_status_url}"} />
    </div>
  );
  return (
    <>
      <div className="banner warn">Les SMS et messages WhatsApp sont facturés par le fournisseur (Twilio, Meta…). Rien n'est envoyé tant qu'aucun fournisseur n'est configuré et activé.</div>
      <HowTo>
        1) Choisissez un fournisseur SMS (Twilio ou votre propre passerelle via webhook) et/ou WhatsApp Cloud API, puis enregistrez les clés (stockées chiffrées). 2) Envoyez un message de test. 3) Activez les notifications voulues et la
        vérification OTP (Paramètres → Protection contre la fraude). Sans fournisseur, rien n'est envoyé et aucune commande n'est perdue.
      </HowTo>
      <Card title="Nom de la boutique dans les messages">
        <Field label="Nom affiché (30 caractères max.)" max={30} value={p.storeName} onChange={(v) => setP({ ...p, storeName: v })} hint="Remplace {shop_name}. Vide = nom Shopify." />
      </Card>
      <Card title="Fournisseurs" actions={<button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button>}>
        <div className="stack">
          <Select label="Fournisseur SMS" value={p.smsProvider} onChange={(v) => setP({ ...p, smsProvider: v })} options={[{ value: "none", label: "Aucun" }, { value: "twilio", label: "Twilio" }, { value: "webhook", label: "Webhook (votre passerelle SMS)" }]} />
          {p.smsProvider === "twilio" && (
            <div className="grid3">
              <Text label="Account SID" value={p.twilioAccountSid} onChange={(v) => setP({ ...p, twilioAccountSid: v.trim() })} />
              <Text label="Numéro / Sender ID" value={p.twilioFrom} onChange={(v) => setP({ ...p, twilioFrom: v.trim() })} />
              <Text label={`Auth Token${p.hasSmsSecret ? " (enregistré)" : ""}`} type="password" value={secret} onChange={setSecret} />
            </div>
          )}
          {p.smsProvider === "webhook" && (
            <div className="grid2">
              <Text label="URL du webhook (POST JSON)" value={p.webhookUrl} onChange={(v) => setP({ ...p, webhookUrl: v.trim() })} />
              <Text label={`Secret de signature${p.hasSmsSecret ? " (enregistré)" : ""}`} type="password" value={secret} onChange={setSecret} hint="En-tête X-KBCOD-Signature = HMAC-SHA256 base64 du corps." />
            </div>
          )}
          <h3>WhatsApp Cloud API (Meta)</h3>
          <div className="grid3">
            <Text label="Phone number ID" value={p.whatsappPhoneNumberId} onChange={(v) => setP({ ...p, whatsappPhoneNumberId: v.trim() })} />
            <Text label="Langue du modèle" value={p.whatsappLanguage} onChange={(v) => setP({ ...p, whatsappLanguage: v.trim() })} />
            <Text label={`Jeton d'accès${p.hasWhatsappToken ? " (enregistré)" : ""}`} type="password" value={waToken} onChange={setWaToken} />
          </div>
          <Text label="Nom du modèle approuvé (recommandé)" value={n.whatsappTemplateName} onChange={(v) => setN({ ...n, whatsappTemplateName: v.trim() })} hint="Hors fenêtre de 24 h, WhatsApp n'autorise que des modèles approuvés. Le message est passé en paramètre {{1}}." />
          <div className="row" style={{ alignItems: "end" }}>
            <Text label="Numéro de test" value={testPhone} onChange={setTestPhone} />
            <button className="btn" disabled={busy || !testPhone} onClick={() => run(() => api("/messages/test", { body: { phone: testPhone, channel: "sms" } }), "SMS de test envoyé")}>Tester SMS</button>
            <button className="btn" disabled={busy || !testPhone} onClick={() => run(() => api("/messages/test", { body: { phone: testPhone, channel: "whatsapp" } }), "WhatsApp de test envoyé")}>Tester WhatsApp</button>
          </div>
        </div>
      </Card>
      <Card title="Vérification OTP : textes" actions={<button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button>}>
        <div className="grid2">
          <div className="stack">
            <Field label="Message envoyé" value={otp.template} onChange={(v) => setOtp({ ...otp, template: v })} hint="{otp} = code ; {shop_name} = boutique." />
            <Field label="Titre de la fenêtre" value={otp.texts.title} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, title: v } })} />
            <Field label="Description" multiline value={otp.texts.description} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, description: v } })} hint="{phone} = numéro masqué." />
            <div className="grid2">
              <Field label="Bouton vérifier" value={otp.texts.verifyButton} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, verifyButton: v } })} />
              <Field label="Renvoyer" value={otp.texts.resend} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, resend: v } })} />
              <Field label="Changer de numéro" value={otp.texts.changeNumber} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, changeNumber: v } })} />
            </div>
            <Field label="Code invalide" value={otp.texts.invalid} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, invalid: v } })} />
            <Field label="Nouveau code envoyé" value={otp.texts.newCode} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, newCode: v } })} />
            <Field label="Trop de tentatives" value={otp.texts.maxAttempts} onChange={(v) => setOtp({ ...otp, texts: { ...otp.texts, maxAttempts: v } })} />
          </div>
          <div className="stack">
            <b className="small">Aperçu du SMS</b>
            <div className="phone-preview">
              <div className="bubble">{otp.template.replace("{otp}", "4821").replace("{code}", "4821").replace("{shop_name}", p.storeName || boot.shop.name || "Boutique")}</div>
            </div>
            <b className="small">Aperçu de la fenêtre</b>
            <div className="card" style={{ border: "1px solid #e3e3e3", textAlign: "center" }}>
              <b>{otp.texts.title}</b>
              <p className="small muted">{otp.texts.description.replace("{phone}", "07•••••21")}</p>
              <div className="row" style={{ justifyContent: "center" }}>{[4, 8, 2, 1].map((d) => <span key={d} style={{ width: 38, height: 44, border: "1px solid #c9cccf", borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>{d}</span>)}</div>
              <button className="btn primary block" style={{ marginTop: 10 }}>{otp.texts.verifyButton}</button>
              <p className="small"><a>{otp.texts.resend}</a> · <a>{otp.texts.changeNumber}</a></p>
            </div>
          </div>
        </div>
      </Card>
      <Card title="Notifications automatiques" actions={<button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button>}>
        {tpl("orderConfirmation", "Confirmation de commande")}
        {tpl("shipping", "Expédition (traitement créé dans Shopify)")}
        {tpl("abandoned", "Relance de formulaire abandonné (clients ayant consenti)")}
      </Card>
      <Card title="Journal des messages" actions={<button className="btn" onClick={logs.reload}>Actualiser</button>}>
        {!logs.data ? <Loading /> : (
          <table>
            <tbody>
              {logs.data.map((l, i) => (
                <tr key={i}>
                  <td className="small">{date(l.created_at)}</td>
                  <td>{l.channel}</td>
                  <td>{l.template}</td>
                  <td>{l.to_masked}</td>
                  <td>{l.status === "sent" ? <Badge tone="ok">envoyé</Badge> : <Badge tone="err">échec</Badge>}</td>
                  <td className="small muted">{l.error}</td>
                </tr>
              ))}
              {!logs.data.length && <tr><td className="empty">Aucun message.</td></tr>}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
