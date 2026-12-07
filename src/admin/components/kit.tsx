import { useState, type ReactNode } from "react";
import { ANIMATIONS, ICONS, type ButtonStyle, type IconName } from "../../shared/form-schema";
import { iconSvg } from "../../shared/icons";

export function Icon({ name, size = 18 }: { name: IconName | null | undefined; size?: number }) {
  const html = iconSvg(name, size);
  return html ? <span className="ic" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: html }} /> : null;
}

/** Bloc de section avec titre et aide courte (« à quoi ça sert »). */
export function Section({ title, help, children, actions, collapsible, defaultOpen = true }: { title: ReactNode; help?: ReactNode; children: ReactNode; actions?: ReactNode; collapsible?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="sec">
      <div className="sec-head" onClick={collapsible ? () => setOpen(!open) : undefined} style={collapsible ? { cursor: "pointer" } : undefined}>
        <div>
          <h2>{title}</h2>
          {help && <p className="help">{help}</p>}
        </div>
        <div className="row">
          {actions}
          {collapsible && <span className="chev">{open ? "▴" : "▾"}</span>}
        </div>
      </div>
      {(!collapsible || open) && <div className="sec-body">{children}</div>}
    </section>
  );
}

export function Slider({ label, value, min, max, onChange, unit = "" }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="slider">
      <span className="row between">
        <span>{label}</span>
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Stepper({ label, value, min, max, onChange, unit = "px" }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <div className="boxed">
      <span className="boxed-label">{label}</span>
      <div className="row between" style={{ flexWrap: "nowrap" }}>
        <input type="number" value={value} min={min} max={max} onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))} className="bare" />
        <span className="muted small">{unit}</span>
        <button type="button" className="sq" onClick={() => onChange(Math.max(min, value - 1))}>
          −
        </button>
        <button type="button" className="sq" onClick={() => onChange(Math.min(max, value + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

export function ColorBox({ label, value, onChange, nullable }: { label: string; value: string | null; onChange: (v: string | null) => void; nullable?: boolean }) {
  const hex = value && /^#[0-9a-fA-F]{6}/.test(value) ? value.slice(0, 7) : "#000000";
  return (
    <div className="boxed">
      <span className="boxed-label">{label}</span>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <label className="swatch-pick" style={{ background: value ?? "transparent" }}>
          <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} />
        </label>
        <input className="bare" value={value ?? ""} placeholder={nullable ? "Par défaut" : ""} onChange={(e) => onChange(e.target.value || (nullable ? null : "#000000"))} />
        {nullable && value && (
          <button type="button" className="icon-btn" onClick={() => onChange(null)} title="Réinitialiser">
            ↺
          </button>
        )}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.value} type="button" className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>
          {value === o.value && "✓ "}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <label className="switch-row">
      {label && <span>{label}</span>}
      <span className={`switch${checked ? " on" : ""}`} role="switch" aria-checked={checked} tabIndex={0} onClick={() => onChange(!checked)} onKeyDown={(e) => (e.key === " " || e.key === "Enter") && onChange(!checked)}>
        <span />
      </span>
    </label>
  );
}

export function Check({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <label className="check2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <span className="hint">{hint}</span>}
      </span>
    </label>
  );
}

export function Field({ label, value, onChange, placeholder, hint, multiline, type = "text", max }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: ReactNode; multiline?: boolean; type?: string; max?: number }) {
  return (
    <div className="boxed">
      <span className="boxed-label">{label}</span>
      {multiline ? (
        <textarea className="bare" value={value} placeholder={placeholder} maxLength={max} onChange={(e) => onChange(e.target.value)} rows={3} />
      ) : (
        <input className="bare" type={type} value={value} placeholder={placeholder} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      )}
      {max ? <span className="counter">{value.length}/{max}</span> : null}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Choice<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="boxed">
      <span className="boxed-label">{label}</span>
      <select className="bare" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Accordion({ title, subtitle, icon, children, right, defaultOpen = false }: { title: ReactNode; subtitle?: ReactNode; icon?: IconName; children: ReactNode; right?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`acc${open ? " open" : ""}`}>
      <div className="acc-head" onClick={() => setOpen(!open)}>
        {icon && <Icon name={icon} />}
        <div className="acc-title">
          <b>{title}</b>
          {subtitle && <span className="muted small">{subtitle}</span>}
        </div>
        <div className="row" onClick={(e) => e.stopPropagation()}>
          {right}
        </div>
        <span className="chev">{open ? "▴" : "▾"}</span>
      </div>
      {open && <div className="acc-body">{children}</div>}
    </div>
  );
}

export function EmptyState({ title, text, action, art = "list" }: { title: string; text: string; action?: ReactNode; art?: "list" | "bundle" | "chart" }) {
  return (
    <div className="empty-state">
      <svg width="96" height="80" viewBox="0 0 96 80" aria-hidden="true">
        <rect x="12" y="8" width="72" height="64" rx="10" fill="#f1f2f4" />
        {art === "bundle" ? (
          <>
            <rect x="24" y="22" width="20" height="26" rx="4" fill="#fbbf24" />
            <rect x="48" y="28" width="22" height="20" rx="4" fill="#f87171" />
            <rect x="24" y="54" width="46" height="6" rx="3" fill="#34d399" />
          </>
        ) : art === "chart" ? (
          <path d="M22 58 38 40l10 8 16-20 10 10" stroke="#60a5fa" strokeWidth="4" fill="none" strokeLinecap="round" />
        ) : (
          <>
            <rect x="24" y="20" width="40" height="6" rx="3" fill="#d1d5db" />
            <rect x="24" y="32" width="48" height="6" rx="3" fill="#d1d5db" />
            <rect x="24" y="44" width="32" height="6" rx="3" fill="#d1d5db" />
            <circle cx="70" cy="22" r="6" fill="#10b981" />
          </>
        )}
      </svg>
      <h3>{title}</h3>
      <p className="muted">{text}</p>
      {action}
    </div>
  );
}

const SWATCHES = ["#ff0000", "#ef4444", "#f97316", "#f59e0b", "#22c55e", "#10b981", "#14b8a6", "#3b82f6", "#6366f1", "#8b5cf6", "#ec4899", "#111827"];

export const ANIMATION_LABELS: Record<(typeof ANIMATIONS)[number], string> = { none: "Aucune", pulse: "Pulsation", shake: "Secousse", bounce: "Rebond", glow: "Halo", wobble: "Balancement" };

export function IconPicker({ value, onChange }: { value: IconName; onChange: (v: IconName) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <button type="button" className="btn" onClick={() => setOpen(!open)}>
        <Icon name={value} /> Changer d'icône
      </button>
      {open && (
        <div className="popover icon-grid">
          {ICONS.map((i) => (
            <button key={i} type="button" className={i === value ? "on" : ""} title={i} onClick={() => (onChange(i), setOpen(false))}>
              {i === "none" ? "∅" : <Icon name={i} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Éditeur de style de bouton (bouton d'achat, bouton de commande, boutons personnalisés). */
export function ButtonStyleEditor({ style, onChange }: { style: ButtonStyle; onChange: (s: ButtonStyle) => void }) {
  const set = (p: Partial<ButtonStyle>) => onChange({ ...style, ...p });
  return (
    <div className="stack">
      <div className="swatches">
        {SWATCHES.map((c) => (
          <button key={c} type="button" className={style.background === c ? "on" : ""} style={{ background: c }} title={c} onClick={() => set({ background: c, gradientTo: null })} />
        ))}
        <button type="button" className={style.gradientTo ? "on" : ""} style={{ background: "linear-gradient(135deg,#fb923c,#f472b6)" }} title="Dégradé" onClick={() => set({ gradientTo: style.gradientTo ? null : "#f472b6" })} />
      </div>
      <div className="grid2">
        <ColorBox label="Couleur de fond" value={style.background} onChange={(v) => set({ background: v ?? "#000000" })} />
        {style.gradientTo !== null ? <ColorBox label="Fin du dégradé" value={style.gradientTo} onChange={(v) => set({ gradientTo: v })} nullable /> : <Choice label="Animation" value={style.animation} onChange={(v) => set({ animation: v })} options={ANIMATIONS.map((a) => ({ value: a, label: ANIMATION_LABELS[a] }))} />}
        {style.gradientTo !== null && <Choice label="Animation" value={style.animation} onChange={(v) => set({ animation: v })} options={ANIMATIONS.map((a) => ({ value: a, label: ANIMATION_LABELS[a] }))} />}
        <ColorBox label="Couleur du texte" value={style.textColor} onChange={(v) => set({ textColor: v ?? "#ffffff" })} />
        <Stepper label="Taille du texte" value={style.textSize} min={12} max={28} onChange={(v) => set({ textSize: v })} />
      </div>
      <div className="row">
        <IconPicker value={style.icon} onChange={(v) => set({ icon: v })} />
        <div className="seg">
          <button type="button" className={style.bold ? "on" : ""} onClick={() => set({ bold: !style.bold })} title="Gras">
            <b>B</b>
          </button>
          <button type="button" className={style.italic ? "on" : ""} onClick={() => set({ italic: !style.italic })} title="Italique">
            <i>I</i>
          </button>
          <button type="button" className={style.uppercase ? "on" : ""} onClick={() => set({ uppercase: !style.uppercase })} title="Majuscules">
            AA
          </button>
        </div>
      </div>
      <div className="grid2">
        <ColorBox label="Couleur de bordure" value={style.borderColor} onChange={(v) => set({ borderColor: v ?? "#000000" })} />
        <Slider label="Épaisseur de bordure" value={style.borderWidth} min={0} max={6} onChange={(v) => set({ borderWidth: v })} />
        <Slider label="Coins arrondis" value={style.radius} min={0} max={40} onChange={(v) => set({ radius: v })} />
        <Slider label="Ombre" value={style.shadow} min={0} max={40} onChange={(v) => set({ shadow: v })} />
        <Slider label="Hauteur" value={style.height} min={36} max={90} onChange={(v) => set({ height: v })} />
      </div>
    </div>
  );
}

export const COUNTRIES: [string, string][] = [
  ["CI", "Côte d'Ivoire"], ["SN", "Sénégal"], ["ML", "Mali"], ["BF", "Burkina Faso"], ["TG", "Togo"], ["BJ", "Bénin"], ["NE", "Niger"], ["GN", "Guinée"],
  ["CM", "Cameroun"], ["GA", "Gabon"], ["CG", "Congo"], ["CD", "RD Congo"], ["TD", "Tchad"], ["CF", "Centrafrique"], ["GH", "Ghana"], ["NG", "Nigeria"],
  ["LR", "Liberia"], ["SL", "Sierra Leone"], ["GM", "Gambie"], ["GW", "Guinée-Bissau"], ["MR", "Mauritanie"], ["MA", "Maroc"], ["DZ", "Algérie"], ["TN", "Tunisie"],
  ["EG", "Égypte"], ["KE", "Kenya"], ["RW", "Rwanda"], ["MG", "Madagascar"], ["FR", "France"], ["BE", "Belgique"], ["CH", "Suisse"], ["CA", "Canada"], ["US", "États-Unis"],
  ["SA", "Arabie saoudite"], ["AE", "Émirats arabes unis"],
];

export function CountryPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const name = (c: string) => COUNTRIES.find((x) => x[0] === c)?.[1] ?? c;
  const list = COUNTRIES.filter(([c, n]) => !value.includes(c) && (n.toLowerCase().includes(q.toLowerCase()) || c.toLowerCase() === q.toLowerCase()));
  return (
    <div className="stack" style={{ position: "relative" }}>
      <div className="search">
        <span>🔍</span>
        <input value={q} placeholder="Sélectionner des pays" onFocus={() => setOpen(true)} onChange={(e) => setQ(e.target.value)} />
      </div>
      {open && (
        <div className="popover country-list" onMouseLeave={() => setOpen(false)}>
          {list.slice(0, 40).map(([c, n]) => (
            <button key={c} type="button" onClick={() => (onChange([...value, c]), setQ(""))}>
              {n} <span className="muted small">{c}</span>
            </button>
          ))}
          {!list.length && <div className="muted small" style={{ padding: 8 }}>Aucun pays</div>}
        </div>
      )}
      <div className="chips">
        {value.map((c) => (
          <span key={c} className="chip">
            {name(c)} ({c})
            <button type="button" onClick={() => onChange(value.filter((x) => x !== c))} aria-label="Retirer">
              ×
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Champ numérique encadré (décimales autorisées). */
export function NumberField({ label, value, onChange, step = 1, min = 0, max, suffix, hint, nullable }: { label: string; value: number | null; onChange: (v: number | null) => void; step?: number; min?: number; max?: number; suffix?: string; hint?: ReactNode; nullable?: boolean }) {
  return (
    <div className="boxed">
      <span className="boxed-label">{label}</span>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <input
          className="bare"
          type="number"
          step={step}
          min={min}
          max={max}
          value={value ?? ""}
          placeholder={nullable ? "—" : undefined}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") return onChange(nullable ? null : 0);
            const n = Number(raw);
            if (Number.isFinite(n)) onChange(n);
          }}
        />
        {suffix && <span className="muted small">{suffix}</span>}
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

/** Encadré « Comment ça marche ? » repliable. */
export function HowTo({ title = "Comment ça marche ?", children }: { title?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="banner info" style={{ flexDirection: "column", gap: 4 }}>
      <button type="button" className="icon-btn" style={{ padding: 0, color: "inherit", fontWeight: 600 }} onClick={() => setOpen(!open)}>
        ℹ️ {title} {open ? "▴" : "▾"}
      </button>
      {open && <div className="small" style={{ lineHeight: 1.5 }}>{children}</div>}
    </div>
  );
}

/** Barre « Modifications non enregistrées » collée en haut. */
export function SaveBar({ dirty, busy, onSave, onDiscard }: { dirty: boolean; busy?: boolean; onSave: () => void; onDiscard: () => void }) {
  if (!dirty) return null;
  return (
    <div className="savebar">
      <span>Modifications non enregistrées</span>
      <button className="btn sm ghost" onClick={onDiscard}>
        Annuler
      </button>
      <button className="btn sm" disabled={busy} onClick={onSave}>
        {busy ? "…" : "Enregistrer"}
      </button>
    </div>
  );
}

/** En-tête d'une sous-page avec retour. */
export function SubHeader({ title, onBack, actions }: { title: ReactNode; onBack: () => void; actions?: ReactNode }) {
  return (
    <div className="topbar">
      <button className="btn" onClick={onBack} aria-label="Retour">
        ←
      </button>
      <h1>{title}</h1>
      {actions}
    </div>
  );
}

/** Liste de rubriques cliquables (hub Paramètres / Intégrations). */
export function Hub({ items }: { items: { key: string; title: string; desc: string; icon: IconName | string; badge?: ReactNode; onClick: () => void }[] }) {
  return (
    <section className="sec hub">
      {items.map((i) => (
        <button key={i.key} className="hub-item" onClick={i.onClick}>
          <span style={{ fontSize: 20, width: 28, textAlign: "center" }}>{(ICONS as readonly string[]).includes(i.icon) ? <Icon name={i.icon as IconName} size={20} /> : i.icon}</span>
          <span className="t">
            <b>{i.title}</b>
            <span className="muted small">{i.desc}</span>
          </span>
          {i.badge}
          <span className="chev">›</span>
        </button>
      ))}
    </section>
  );
}
