/**
 * Script de vitrine KB COD Manager (chargé par l'extension de thème).
 * Lit la configuration publiée (métachamp de l'app), monte les formulaires Pop-up / Intégré,
 * envoie les commandes au serveur et déclenche les pixels avec des event_id partagés.
 */
import type { SubmitPayload, SubmitResponse } from "../shared/api-types";
import type { FormConfig } from "../shared/form-schema";
import type { PublicOffer, ShippingRate } from "../shared/offers-schema";
import { codAvailable } from "../shared/pricing";
import { KbForm, type OtpTexts, type ProductData, type RenderOptions } from "./renderer";

type Provider = "meta" | "tiktok" | "snapchat" | "pinterest" | "google_ads" | "ga4" | "taboola" | "kwai";

interface StorefrontConfig {
  v: number;
  backend: string;
  shop: string;
  currency: string;
  moneyFormat: string;
  defaultFormId: string | null;
  forms: Record<string, FormConfig>;
  productForms: Record<string, string>;
  offers: PublicOffer[];
  shippingRates: ShippingRate[];
  hasDiscountCodes: boolean;
  fraud: { honeypot: boolean; turnstileSiteKey: string };
  abandoned: boolean;
  enabled?: boolean;
  redirect?: RenderOptions["redirect"];
  codFee?: { label: string; amount: number } | null;
  visibility?: { products: "all" | "selected" | "excluded"; productIds: string[]; minTotal: number | null; maxTotal: number | null };
  otpTexts?: OtpTexts;
  placesKey?: string;
  tracking: {
    pixels: { provider: Provider; id: string; productIds?: string[] }[];
    submitEvent: string;
    submitIsCustom: boolean;
    initiateCheckout: boolean;
    pageView: boolean;
    addToCart?: boolean;
    addPaymentInfo?: boolean;
    viewContent?: boolean;
    disableAll?: boolean;
  };
  remote?: boolean;
}

declare global {
  interface Window {
    KBCOD?: { mounted: boolean; forms: KbForm[]; open: () => void };
    fbq?: any;
    _fbq?: any;
    ttq?: any;
    snaptr?: any;
    pintrk?: any;
    gtag?: any;
    dataLayer?: any[];
    _tfa?: any[];
    kwaiq?: any;
    turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string };
  }
}

function readJson<T>(id: string): T | null {
  const el = document.getElementById(id);
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as T;
  } catch {
    return null;
  }
}

function cookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, "\\$&")}=([^;]*)`));
  return m ? decodeURIComponent(m[1]!) : null;
}

function fbc(): string | null {
  const c = cookie("_fbc");
  if (c) return c;
  const id = new URLSearchParams(location.search).get("fbclid");
  return id ? `fb.1.${Date.now()}.${id}` : null;
}

/** Paramètres UTM de la visite (conservés pour la session). */
function utm(): Record<string, string> {
  const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  const out: Record<string, string> = {};
  try {
    Object.assign(out, JSON.parse(sessionStorage.getItem("kbcod_utm") || "{}"));
  } catch {
    /* stockage indisponible */
  }
  const qs = new URLSearchParams(location.search);
  let found = false;
  for (const k of keys) {
    const v = qs.get(k);
    if (v) {
      out[k] = v.slice(0, 200);
      found = true;
    }
  }
  if (found) {
    try {
      sessionStorage.setItem("kbcod_utm", JSON.stringify(out));
    } catch {
      /* stockage indisponible */
    }
  }
  return out;
}

function deviceId(): string | null {
  try {
    let d = localStorage.getItem("kbcod_did");
    if (!d) {
      d = crypto.randomUUID();
      localStorage.setItem("kbcod_did", d);
    }
    return d;
  } catch {
    return null;
  }
}

function loadScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Codes de base officiels des pixels, chargés seulement si absents de la page. */
function ensurePixels(pixels: StorefrontConfig["tracking"]["pixels"], pageView: boolean) {
  const w = window as any;
  const by = (p: Provider) => pixels.filter((x) => x.provider === p);
  if (by("meta").length) {
    if (!w.fbq) {
      const n: any = (w.fbq = function (...args: unknown[]) {
        n.callMethod ? n.callMethod(...args) : n.queue.push(args);
      });
      if (!w._fbq) w._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      loadScript("https://connect.facebook.net/en_US/fbevents.js");
    }
    for (const p of by("meta")) w.fbq("init", p.id);
    if (pageView) for (const p of by("meta")) w.fbq("trackSingle", p.id, "PageView");
  }
  if (by("tiktok").length && !w.ttq) {
    const ttq: any = (w.ttq = []);
    ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];
    ttq.setAndDefer = (t: any, e: string) => (t[e] = (...a: unknown[]) => t.push([e, ...a]));
    for (const m of ttq.methods) ttq.setAndDefer(ttq, m);
    ttq.instance = (id: string) => {
      const inst = ttq._i?.[id] ?? [];
      for (const m of ttq.methods) ttq.setAndDefer(inst, m);
      return inst;
    };
    ttq.load = (id: string) => {
      ttq._i = ttq._i || {};
      ttq._i[id] = [];
      ttq._i[id]._u = "https://analytics.tiktok.com/i18n/pixel/events.js";
      loadScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(id)}&lib=ttq`);
    };
    for (const p of by("tiktok")) ttq.load(p.id);
    if (pageView) ttq.page();
  }
  if (by("snapchat").length && !w.snaptr) {
    const a: any = (w.snaptr = function (...args: unknown[]) {
      a.handleRequest ? a.handleRequest(...args) : a.queue.push(args);
    });
    a.queue = [];
    loadScript("https://sc-static.net/scevent.min.js");
    for (const p of by("snapchat")) w.snaptr("init", p.id, {});
  }
  if (by("pinterest").length && !w.pintrk) {
    const e: any = (w.pintrk = function (...args: unknown[]) {
      e.queue.push(args);
    });
    e.queue = [];
    e.version = "3.0";
    loadScript("https://s.pinimg.com/ct/core.js");
    for (const p of by("pinterest")) w.pintrk("load", p.id);
    if (pageView) w.pintrk("page");
  }
  const g = [...by("ga4"), ...by("google_ads")];
  if (g.length) {
    if (!w.gtag) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer.push(arguments);
      };
      w.gtag("js", new Date());
      loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(g[0]!.id.split("/")[0]!)}`);
    }
    for (const p of g) w.gtag("config", p.id.split("/")[0]);
  }
  if (by("taboola").length) {
    w._tfa = w._tfa || [];
    for (const p of by("taboola")) w._tfa.push({ notify: "event", name: "page_view", id: Number(p.id) });
    loadScript(`https://cdn.taboola.com/libtrc/unip/${encodeURIComponent(by("taboola")[0]!.id)}/tfa.js`);
  }
  // Kwai : pas de code de base public stable ; les événements sont envoyés si le script Kwai est déjà installé sur la boutique.
}

function main() {
  if (window.KBCOD?.mounted) return;
  const boot = readJson<{ product: ProductData | null; config: StorefrontConfig | null; shop: string; backend: string }>("kbcod-boot");
  if (!boot) return;
  const start = (cfg: StorefrontConfig) => mount(cfg, boot.product);
  if (boot.config && !boot.config.remote) start(boot.config);
  else {
    fetch(`${boot.backend}/sf/config?shop=${encodeURIComponent(boot.shop)}`)
      .then((r) => r.json())
      .then(start)
      .catch(() => undefined);
  }
}

function mount(cfg: StorefrontConfig, product: ProductData | null) {
  const t = cfg.tracking;
  const pixelsFor = (pid: string | null) => (t.disableAll ? [] : t.pixels.filter((p) => !p.productIds?.length || (pid && p.productIds.includes(pid))));
  const pixels = pixelsFor(product?.id ?? null);
  ensurePixels(pixels, t.pageView);
  window.KBCOD = { mounted: true, forms: [], open: () => window.KBCOD?.forms[0]?.open() };
  if (!product || cfg.enabled === false) return;
  if (cfg.visibility && !codAvailable(cfg.visibility, product.id, null)) return;

  const formId = cfg.productForms[product.id] ?? cfg.defaultFormId;
  if (!formId || !cfg.forms[formId]) return;
  const config = cfg.forms[formId]!;
  const metaIds = pixels.filter((p) => p.provider === "meta").map((p) => p.id);
  const w = window as any;

  const post = async <T>(path: string, body: unknown): Promise<T> => {
    const r = await fetch(`${cfg.backend}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: path !== "/sf/submit" });
    return (await r.json()) as T;
  };

  const tracking = () => ({
    fbp: cookie("_fbp"),
    fbc: fbc(),
    ttclid: new URLSearchParams(location.search).get("ttclid"),
    pageUrl: location.href.slice(0, 2000),
    referrer: document.referrer.slice(0, 2000) || null,
    utm: utm(),
  });

  const api = {
    shop: cfg.shop,
    submit: (p: SubmitPayload) => post<SubmitResponse>("/sf/submit", { ...p, tracking: tracking(), deviceId: deviceId() }),
    quote: (p: Record<string, unknown>) => post<any>("/sf/quote", p),
    partial: (p: Record<string, unknown>) => {
      if (cfg.abandoned) void post("/sf/partial", { ...p, shop: cfg.shop }).catch(() => undefined);
    },
    track: (event: "form_view" | "form_open" | "InitiateCheckout" | "AddPaymentInfo", data: Record<string, unknown> = {}) => {
      if (event === "AddPaymentInfo") return;
      if (event === "InitiateCheckout" && !metaIds.length) return;
      void post("/sf/track", { shop: cfg.shop, event, formId, fbp: cookie("_fbp"), fbc: fbc(), pageUrl: location.href.slice(0, 2000), ...data }).catch(() => undefined);
    },
    postPurchase: (token: string, accept: boolean) => post<any>("/sf/post-purchase", { shop: cfg.shop, token, accept }),
  };

  const fire = (stage: "view" | "add_to_cart" | "initiate" | "payment_info" | "submit", d: Record<string, unknown>) => {
    if (t.disableAll) return;
    const value = Number(d.value ?? 0) / 100;
    const currency = (d.currency as string) || cfg.currency;
    const custom = { value, currency, content_ids: d.contentIds ?? [product.id], content_type: "product", num_items: d.numItems };
    const eventID = d.eventId as string | undefined;
    for (const p of pixels) {
      try {
        switch (p.provider) {
          case "meta": {
            const name = { view: "ViewContent", add_to_cart: "AddToCart", initiate: "InitiateCheckout", payment_info: "AddPaymentInfo", submit: d.name as string }[stage];
            const method = stage === "submit" && t.submitIsCustom ? "trackSingleCustom" : "trackSingle";
            w.fbq?.(method, p.id, name, stage === "submit" ? { ...custom, payment_method: "cash_on_delivery", payment_status: "pending" } : custom, eventID ? { eventID } : undefined);
            break;
          }
          case "tiktok": {
            const name = { view: "ViewContent", add_to_cart: "AddToCart", initiate: "InitiateCheckout", payment_info: "AddPaymentInfo", submit: "PlaceAnOrder" }[stage];
            w.ttq?.instance?.(p.id)?.track(name, { value, currency, content_type: "product", content_id: product.id }, eventID ? { event_id: eventID } : undefined);
            break;
          }
          case "snapchat": {
            const name = { view: "VIEW_CONTENT", add_to_cart: "ADD_CART", initiate: "START_CHECKOUT", payment_info: "ADD_BILLING", submit: "PURCHASE" }[stage];
            w.snaptr?.("track", name, { price: value, currency, item_ids: [product.id], client_dedup_id: eventID });
            break;
          }
          case "pinterest": {
            const name = { view: "pagevisit", add_to_cart: "addtocart", initiate: "checkout", payment_info: "checkout", submit: "checkout" }[stage];
            if (stage === "submit" || stage === "add_to_cart" || stage === "view") w.pintrk?.("track", name, { value, currency, event_id: eventID });
            break;
          }
          case "ga4": {
            const name = { view: "view_item", add_to_cart: "add_to_cart", initiate: "begin_checkout", payment_info: "add_payment_info", submit: "purchase" }[stage];
            w.gtag?.("event", name, { send_to: p.id, value, currency, transaction_id: stage === "submit" ? d.orderName : undefined, items: [{ item_id: product.id, item_name: product.title }] });
            break;
          }
          case "google_ads":
            if (stage === "submit") w.gtag?.("event", "conversion", { send_to: p.id, value, currency, transaction_id: d.orderName });
            break;
          case "taboola": {
            const name = { view: "view_content", add_to_cart: "add_to_cart", initiate: "start_checkout", payment_info: "start_checkout", submit: "make_purchase" }[stage];
            w._tfa?.push({ notify: "event", name, id: Number(p.id), revenue: value, currency });
            break;
          }
          case "kwai": {
            const name = { view: "contentView", add_to_cart: "addToCart", initiate: "initiatedCheckout", payment_info: "initiatedCheckout", submit: "purchase" }[stage];
            w.kwaiq?.instance?.(p.id)?.track(name, { value, currency });
            break;
          }
        }
      } catch {
        /* un pixel en erreur ne doit jamais bloquer la commande */
      }
    }
  };

  if (t.viewContent) {
    const v = product.variants.find((x) => x.id === product.selectedVariantId) ?? product.variants[0];
    fire("view", { value: v?.price ?? 0 });
  }
  if (t.addToCart) {
    document.addEventListener("submit", (e) => {
      const f = e.target as HTMLFormElement | null;
      if (f?.action?.includes("/cart/add")) fire("add_to_cart", {});
    });
  }

  const onEvent = (name: string, d: Record<string, unknown>) => {
    if (name === "InitiateCheckout" && t.initiateCheckout) fire("initiate", d);
    if (name === "AddPaymentInfo" && t.addPaymentInfo) fire("payment_info", { eventId: undefined });
    if (name === "submit") fire("submit", d);
  };

  const hosts: HTMLElement[] = [];
  document.querySelectorAll<HTMLElement>(".kbcod-block").forEach((b) => hosts.push(b));
  if (!hosts.length) {
    // Intégration automatique : place le formulaire/bouton après le formulaire d'ajout au panier du thème.
    const productForm = document.querySelector<HTMLFormElement>('form[action*="/cart/add"]:not([id*="installment"])');
    const host = document.createElement("div");
    host.className = "kbcod-auto";
    host.style.margin = "12px 0";
    if (productForm?.parentElement) productForm.parentElement.insertBefore(host, productForm.nextSibling);
    else (document.querySelector("main") ?? document.body).appendChild(host);
    hosts.push(host);
  }

  const s = config.settings;
  const hide: string[] = [];
  if (s.hideAddToCart) hide.push('form[action*="/cart/add"] [type="submit"][name="add"]', 'form[action*="/cart/add"] button[name="add"]', "product-form .product-form__submit");
  if (s.hideBuyNow) hide.push(".shopify-payment-button", "shopify-accelerated-checkout", "shopify-buy-it-now-button");
  if (hide.length) {
    const st = document.createElement("style");
    st.textContent = `${hide.join(",")}{display:none!important}`;
    document.head.appendChild(st);
  }

  for (const host of hosts) {
    const form = new KbForm(host, {
      config,
      formId,
      product,
      offers: cfg.offers,
      shippingRates: cfg.shippingRates,
      hasDiscountCodes: cfg.hasDiscountCodes,
      moneyFormat: cfg.moneyFormat,
      currency: cfg.currency,
      mode: "live",
      api,
      onEvent,
      otpTexts: cfg.otpTexts,
      redirect: cfg.redirect,
      placesKey: cfg.placesKey || undefined,
    });
    window.KBCOD.forms.push(form);
    if (cfg.fraud.turnstileSiteKey) mountTurnstile(host, cfg.fraud.turnstileSiteKey, form);
  }

  if (s.triggerSelector) {
    document.addEventListener("click", (e) => {
      const target = (e.target as Element | null)?.closest?.(s.triggerSelector);
      if (target) {
        e.preventDefault();
        window.KBCOD?.forms[0]?.open();
      }
    });
  }

  // Lien de récupération d'un formulaire abandonné : ouvre directement le formulaire.
  const qs = new URLSearchParams(location.search);
  if (qs.get("kbcod") === "open") {
    const token = qs.get("kbr");
    const openForm = () => setTimeout(() => window.KBCOD?.forms[0]?.open(), 300);
    if (token && /^KBR-[A-Za-z0-9_-]{10,36}$/.test(token)) {
      fetch(`${cfg.backend}/sf/recover?shop=${encodeURIComponent(cfg.shop)}&token=${encodeURIComponent(token)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { fields?: Record<string, unknown>; variantId?: string; quantity?: number; discountCode?: string | null } | null) => {
          if (d) window.KBCOD?.forms[0]?.prefill(d.fields ?? {}, { variantId: d.variantId, quantity: d.quantity, discountCode: d.discountCode });
        })
        .catch(() => undefined)
        .finally(openForm);
    } else openForm();
  }

  // Suivi du changement de variante dans le thème.
  let lastVariant = product.selectedVariantId;
  const sync = () => {
    const fromUrl = new URLSearchParams(location.search).get("variant");
    const fromForm = document.querySelector<HTMLInputElement>('form[action*="/cart/add"] [name="id"]')?.value;
    const v = fromUrl || fromForm;
    if (v && v !== lastVariant) {
      lastVariant = v;
      window.KBCOD?.forms.forEach((f) => f.setVariant(v));
    }
  };
  document.addEventListener("change", (e) => {
    if ((e.target as Element | null)?.closest?.('form[action*="/cart/add"]')) setTimeout(sync, 50);
  });
  window.addEventListener("popstate", sync);
  setInterval(sync, 800);
}

function mountTurnstile(host: HTMLElement, siteKey: string, form: KbForm) {
  const slot = document.createElement("div");
  slot.slot = "captcha";
  slot.style.margin = "8px auto";
  host.appendChild(slot);
  const render = () => window.turnstile?.render(slot, { sitekey: siteKey, callback: (tok: string) => form.setCaptchaToken(tok), "expired-callback": () => form.setCaptchaToken(null) });
  if (window.turnstile) render();
  else {
    const sc = document.createElement("script");
    sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    sc.async = true;
    sc.onload = render;
    document.head.appendChild(sc);
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main);
else main();
