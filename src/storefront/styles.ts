import type { ButtonStyle, FormDesign } from "../shared/form-schema";

export function buttonBackground(s: ButtonStyle): string {
  return s.gradientTo ? `linear-gradient(135deg, ${s.background}, ${s.gradientTo})` : s.background;
}

/** Style en ligne d'un bouton (bouton d'achat, bouton de commande, boutons personnalisés). */
export function buttonInlineStyle(s: ButtonStyle): string {
  return [
    `background:${buttonBackground(s)}`,
    `color:${s.textColor}`,
    `font-size:${s.textSize}px`,
    `font-weight:${s.bold ? 700 : 500}`,
    `font-style:${s.italic ? "italic" : "normal"}`,
    `text-transform:${s.uppercase ? "uppercase" : "none"}`,
    `border:${s.borderWidth}px solid ${s.borderColor}`,
    `border-radius:${s.radius}px`,
    `box-shadow:${s.shadow ? `0 ${Math.round(s.shadow / 3)}px ${s.shadow}px rgba(0,0,0,.18)` : "none"}`,
    `min-height:${s.height}px`,
  ].join(";");
}

/** Feuille de style du formulaire (Shadow DOM : isolée du thème). */
export function formCss(d: FormDesign): string {
  const f = d.field;
  const shadow = d.shadow ? `0 ${Math.round(d.shadow / 3)}px ${d.shadow * 1.5}px rgba(0,0,0,.12)` : "none";
  return `
:host{all:initial;display:block;--kb-text:${d.textColor};--kb-bg:${d.background};--kb-accent:${d.accentColor};--kb-error:${d.errorColor};
--kb-label:${f.labelColor};--kb-field-bg:${f.background};--kb-field-text:${f.textColor};--kb-field-border:${f.borderColor};--kb-field-bw:${f.borderWidth}px;
--kb-field-radius:${f.radius}px;--kb-field-h:${f.height}px;--kb-icon-bg:${f.iconBackground};--kb-icon:${f.iconColor};--kb-focus:${f.focusColor};
--kb-gap:${d.spacing}px;--kb-overlay:${d.overlayColor};
font-family:${d.fontFamily === "inherit" ? "inherit" : d.fontFamily};font-size:${d.textSize}px;color:var(--kb-text);line-height:1.4;
font-weight:${d.bold ? 600 : 400};font-style:${d.italic ? "italic" : "normal"}}
*{box-sizing:border-box;font-family:inherit}
.kb-wrap{container-type:inline-size}
.kb-form{background:var(--kb-bg);border:${d.borderWidth}px solid ${d.borderColor};border-radius:${d.radius}px;padding:${d.padding}px;
box-shadow:${shadow};max-width:${d.maxWidth}px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:var(--kb-gap)}
.kb-form>*{grid-column:1/-1;min-width:0}.kb-form>.kb-half{grid-column:span 1}
@container (max-width:479px){.kb-form>.kb-half{grid-column:1/-1}}
.kb-field{display:flex;flex-direction:column;gap:5px}
@container (min-width:480px){.kb-lp-left .kb-field.kb-has-label{display:grid;grid-template-columns:minmax(90px,32%) 1fr;column-gap:14px;align-items:start}
.kb-lp-left .kb-field.kb-has-label>.kb-label{padding-top:calc((var(--kb-field-h) - 1.4em)/2)}
.kb-lp-left .kb-field.kb-has-label>.kb-err{grid-column:2}}
.kb-label{color:var(--kb-label);font-weight:${f.labelBold ? 700 : 400};margin:0}
.kb-req{color:var(--kb-error)}
.kb-control{display:flex;align-items:stretch;min-height:var(--kb-field-h);border:var(--kb-field-bw) solid var(--kb-field-border);border-radius:var(--kb-field-radius);
background:var(--kb-field-bg);overflow:hidden;transition:border-color .15s,box-shadow .15s}
.kb-control:focus-within{border-color:var(--kb-focus);box-shadow:0 0 0 3px color-mix(in srgb,var(--kb-focus) 18%,transparent)}
.kb-invalid .kb-control{border-color:var(--kb-error)}
.kb-addon{display:flex;align-items:center;gap:6px;padding:0 12px;background:var(--kb-icon-bg);color:var(--kb-icon);border-inline-end:var(--kb-field-bw) solid var(--kb-field-border);font-weight:600;white-space:nowrap}
.kb-invalid .kb-addon{background:color-mix(in srgb,var(--kb-error) 10%,#fff)}
.kb-input{flex:1;min-width:0;width:100%;padding:8px 12px;border:none;outline:none;background:transparent;color:var(--kb-field-text);font-size:max(16px,1em);font-weight:400;font-style:normal}
textarea.kb-input{min-height:84px;resize:vertical}
select.kb-input{appearance:auto}
.kb-err{color:var(--kb-error);font-size:.85em}
.kb-choices{display:flex;flex-direction:column;gap:6px}
.kb-choice{display:flex;align-items:flex-start;gap:8px;cursor:pointer}
.kb-choice input{width:18px;height:18px;accent-color:var(--kb-accent);margin:2px 0 0;flex:none}
.kb-choice a{color:inherit}
.kb-title{margin:0}
.kb-text{white-space:pre-wrap;margin:0}
.kb-img{display:block;margin:0 auto;max-width:100%;height:auto;border-radius:8px}
.kb-divider{border:none;border-top:1px solid color-mix(in srgb,var(--kb-text) 15%,transparent);margin:0}
.kb-countdown{display:flex;justify-content:center;align-items:center;gap:8px;padding:10px;border-radius:8px;background:#fef2f2;color:#b91c1c;font-weight:700}
.kb-countdown b{font-variant-numeric:tabular-nums;font-size:1.15em}
.kb-cart{display:flex;flex-direction:column;gap:10px}
.kb-product{display:flex;gap:12px;align-items:center}
.kb-product img,.kb-product .kb-ph{width:56px;height:56px;object-fit:cover;border-radius:8px;flex:none;background:#e5e7eb}
.kb-product-info{flex:1;min-width:90px}
.kb-product-title{font-weight:700;text-decoration:underline;overflow-wrap:break-word}
.kb-product-variant{font-size:.9em;opacity:.8}
.kb-price{font-weight:700;white-space:nowrap;display:flex;flex-direction:column;align-items:flex-end;flex:none}.kb-compare{text-decoration:line-through;opacity:.55;font-weight:400;white-space:nowrap;font-size:.9em}
.kb-cart-row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.kb-qty{display:inline-flex;align-items:center;border:1px solid var(--kb-field-border);border-radius:8px;overflow:hidden;background:var(--kb-field-bg)}
.kb-qty button{width:34px;height:34px;border:none;background:transparent;font-size:18px;cursor:pointer;color:var(--kb-field-text)}
.kb-qty span{min-width:32px;text-align:center;font-weight:700;color:var(--kb-field-text)}
.kb-select{min-height:38px;padding:4px 8px;border:1px solid var(--kb-field-border);border-radius:8px;background:var(--kb-field-bg);color:var(--kb-field-text);font-size:max(16px,1em);max-width:100%}
.kb-section-title{font-weight:700;margin:0}
.kb-options{display:flex;flex-direction:column;gap:8px}
.kb-option{position:relative;display:flex;align-items:center;gap:10px;padding:11px 12px;border:2px solid var(--kb-field-border);border-radius:10px;cursor:pointer;background:var(--kb-field-bg);color:var(--kb-field-text)}
.kb-option.kb-on{border-color:var(--kb-accent);background:color-mix(in srgb,var(--kb-accent) 7%,var(--kb-field-bg))}
.kb-option input{accent-color:var(--kb-accent);width:18px;height:18px;margin:0;flex:none}
.kb-option img{width:44px;height:44px;object-fit:cover;border-radius:6px}
.kb-option-main{flex:1;display:flex;flex-direction:column;min-width:0}.kb-sub{font-size:.85em;opacity:.75}
.kb-badge{position:absolute;top:-10px;inset-inline-end:10px;background:var(--kb-accent);color:#fff;font-size:.72em;font-weight:700;padding:2px 9px;border-radius:99px}
.kb-ship{display:flex;flex-direction:column;border:1px solid var(--kb-field-border);border-radius:var(--kb-field-radius);overflow:hidden}
.kb-ship label{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;background:var(--kb-field-bg);color:var(--kb-field-text)}
.kb-ship label+label{border-top:1px solid var(--kb-field-border)}
.kb-ship input{accent-color:var(--kb-accent);width:18px;height:18px;margin:0}
.kb-summary{border-top:1px solid color-mix(in srgb,var(--kb-text) 15%,transparent);padding-top:8px;display:flex;flex-direction:column;gap:4px}
.kb-row{display:flex;justify-content:space-between;gap:8px}.kb-row.kb-total{font-weight:700;font-size:1.1em}.kb-row.kb-disc{color:#15803d}
.kb-discount{display:flex;gap:8px}
.kb-btn{position:relative;width:100%;cursor:pointer;padding:8px 16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;transition:transform .1s,opacity .15s,filter .15s;line-height:1.2}
.kb-btn:hover{filter:brightness(1.05)}.kb-btn:active{transform:scale(.99)}.kb-btn[disabled]{opacity:.6;cursor:not-allowed}
.kb-btn-main{display:inline-flex;align-items:center;gap:8px}
.kb-btn small{font-size:.75em;font-weight:500;opacity:.95;text-transform:none}
.kb-btn-sec{background:transparent;color:var(--kb-text);border:1px solid color-mix(in srgb,var(--kb-text) 25%,transparent);border-radius:10px;min-height:42px;font-weight:600}
.kb-anim-pulse{animation:kbPulse 2s infinite}.kb-anim-shake{animation:kbShake 3s infinite}.kb-anim-bounce{animation:kbBounce 1.6s infinite}
.kb-anim-glow{animation:kbGlow 2s infinite}.kb-anim-wobble{animation:kbWobble 3s infinite}
@keyframes kbPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}
@keyframes kbShake{0%,84%,100%{transform:translateX(0)}86%,90%,94%,98%{transform:translateX(-4px)}88%,92%,96%{transform:translateX(4px)}}
@keyframes kbBounce{0%,20%,50%,80%,100%{transform:translateY(0)}40%{transform:translateY(-6px)}60%{transform:translateY(-3px)}}
@keyframes kbGlow{0%,100%{filter:drop-shadow(0 0 0 transparent)}50%{filter:drop-shadow(0 0 8px var(--kb-accent))}}
@keyframes kbWobble{0%,80%,100%{transform:rotate(0)}84%{transform:rotate(-2deg)}88%{transform:rotate(2deg)}92%{transform:rotate(-1deg)}}
@media (prefers-reduced-motion:reduce){[class*=kb-anim-]{animation:none}}
.kb-alert{padding:10px 12px;border-radius:8px;background:#fef2f2;color:var(--kb-error);border:1px solid color-mix(in srgb,var(--kb-error) 30%,transparent)}
.kb-success{text-align:center;padding:24px 8px}.kb-success h3{margin:8px 0}.kb-success svg{width:56px;height:56px;color:#16a34a}
.kb-otp{display:flex;flex-direction:column;gap:12px;text-align:center;align-items:center}
.kb-otp .kb-check{width:52px;height:52px;border-radius:50%;background:#2563eb;color:#fff;display:flex;align-items:center;justify-content:center}
.kb-otp-boxes{display:flex;gap:8px;justify-content:center}
.kb-otp-boxes input{width:46px;height:52px;text-align:center;font-size:22px;border:1px solid var(--kb-field-border);border-radius:8px;background:var(--kb-field-bg);color:var(--kb-field-text)}
.kb-link{background:none;border:none;color:#2563eb;cursor:pointer;font-size:.95em;text-decoration:underline}
.kb-hp{position:absolute!important;left:-10000px!important;width:1px;height:1px;overflow:hidden}
.kb-overlay{position:fixed;inset:0;z-index:2147483000;background:var(--kb-overlay);display:flex;align-items:flex-end;justify-content:center;animation:kbFade .2s}
@media (min-width:640px){.kb-overlay{align-items:center;padding:24px}}
.kb-preview-popup .kb-overlay{position:relative;inset:auto;padding:12px;align-items:flex-start;border-radius:12px}
.kb-modal{position:relative;width:100%;max-width:${Math.max(d.maxWidth, 380)}px;max-height:92vh;overflow:auto;background:var(--kb-bg);border-radius:${d.radius}px ${d.radius}px 0 0;animation:kbUp .25s}
@media (min-width:640px){.kb-modal{border-radius:${d.radius}px}}
.kb-preview-popup .kb-modal{max-height:none}
.kb-modal .kb-form{border:none;box-shadow:none;max-width:none;padding-top:calc(var(--kb-gap) + 28px)}
.kb-close-wrap{position:sticky;top:0;height:0;z-index:3}.kb-close{position:absolute;top:8px;inset-inline-end:8px;width:32px;height:32px;border:none;border-radius:50%;background:rgba(0,0,0,.08);cursor:pointer;font-size:20px;line-height:1;color:var(--kb-text)}
@keyframes kbFade{from{opacity:0}}@keyframes kbUp{from{transform:translateY(30px);opacity:0}}
.kb-sticky{position:fixed;inset-inline:0;bottom:0;z-index:2147482000;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);box-shadow:0 -4px 16px rgba(0,0,0,.1)}
.kb-sticky.kb-top{top:0;bottom:auto}
@media (min-width:768px){.kb-sticky.kb-mobile-only{display:none}}
.kb-preview-popup .kb-sticky{position:absolute}
.kb-dialog{text-align:center;padding:24px;display:flex;flex-direction:column;gap:12px}
.kb-spinner{width:18px;height:18px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:kbSpin .7s linear infinite;display:inline-block}
@keyframes kbSpin{to{transform:rotate(360deg)}}
.kb-suggest{position:relative}.kb-suggest ul{position:absolute;z-index:5;left:0;right:0;top:100%;margin:4px 0 0;padding:4px 0;list-style:none;background:#fff;color:#111;border:1px solid #e5e7eb;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.12)}
.kb-suggest li{padding:8px 12px;cursor:pointer}.kb-suggest li:hover{background:#f3f4f6}
`;
}
