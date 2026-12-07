import type { ButtonStyle, FormConfig, FormDesign, PresetName } from "./form-schema";

export interface Preset {
  name: PresetName;
  label: string;
  group: "clean" | "dark" | "ocean" | "orange" | "rose" | "green";
  design: Partial<Omit<FormDesign, "field">> & { field?: Partial<FormDesign["field"]> };
  button: Partial<ButtonStyle>;
}

/** Styles prêts à l'emploi (gratuits). Appliquer un style remplace les couleurs du formulaire et des boutons. */
export const PRESET_LIST: Preset[] = [
  {
    name: "cod_red",
    label: "Rouge COD",
    group: "clean",
    design: { background: "#ffffff", textColor: "#000000", borderColor: "#000000", borderWidth: 0, radius: 10, shadow: 14, accentColor: "#ef4444", field: { borderColor: "#ef4444", focusColor: "#ef4444", iconBackground: "#fee2e2", iconColor: "#111827", labelColor: "#000000" } },
    button: { background: "#ff0000", gradientTo: null, textColor: "#ffffff", radius: 31, shadow: 28, animation: "bounce", icon: "cart", italic: true, uppercase: true },
  },
  {
    name: "classic",
    label: "Classique",
    group: "clean",
    design: { background: "#ffffff", textColor: "#111827", borderColor: "#e5e7eb", borderWidth: 1, radius: 12, shadow: 6, accentColor: "#111827", field: { borderColor: "#d1d5db", focusColor: "#111827", iconBackground: "#f3f4f6", iconColor: "#374151", labelColor: "#111827" } },
    button: { background: "#111827", gradientTo: null, textColor: "#ffffff", radius: 10, shadow: 6, animation: "pulse", icon: "cart", italic: false, uppercase: false },
  },
  {
    name: "sunset",
    label: "Coucher de soleil",
    group: "orange",
    design: { background: "#fff7ed", textColor: "#431407", borderColor: "#fdba74", borderWidth: 1, radius: 16, shadow: 10, accentColor: "#f97316", field: { borderColor: "#fed7aa", focusColor: "#f97316", iconBackground: "#ffedd5", iconColor: "#c2410c", labelColor: "#7c2d12" } },
    button: { background: "#fb923c", gradientTo: "#f472b6", textColor: "#ffffff", radius: 14, shadow: 12, animation: "pulse", icon: "cart" },
  },
  {
    name: "ocean",
    label: "Brise océane",
    group: "ocean",
    design: { background: "#f0fdfa", textColor: "#134e4a", borderColor: "#99f6e4", borderWidth: 1, radius: 16, shadow: 10, accentColor: "#14b8a6", field: { borderColor: "#99f6e4", focusColor: "#0d9488", iconBackground: "#ccfbf1", iconColor: "#0f766e", labelColor: "#134e4a" } },
    button: { background: "#2dd4bf", gradientTo: "#38bdf8", textColor: "#ffffff", radius: 14, shadow: 12, animation: "pulse", icon: "cart" },
  },
  {
    name: "midnight",
    label: "Minuit luxe",
    group: "dark",
    design: { background: "#1f2937", textColor: "#f9fafb", borderColor: "#374151", borderWidth: 1, radius: 16, shadow: 20, accentColor: "#8b5cf6", field: { background: "#374151", textColor: "#f9fafb", borderColor: "#4b5563", focusColor: "#a78bfa", iconBackground: "#4b5563", iconColor: "#c4b5fd", labelColor: "#e5e7eb" } },
    button: { background: "#a78bfa", gradientTo: "#60a5fa", textColor: "#ffffff", radius: 14, shadow: 16, animation: "glow", icon: "cart" },
  },
  {
    name: "rose",
    label: "Pétale de rose",
    group: "rose",
    design: { background: "#fff1f2", textColor: "#4c0519", borderColor: "#fecdd3", borderWidth: 1, radius: 18, shadow: 10, accentColor: "#f43f5e", field: { borderColor: "#fecdd3", focusColor: "#f43f5e", iconBackground: "#ffe4e6", iconColor: "#be123c", labelColor: "#881337" } },
    button: { background: "#f472b6", gradientTo: "#fb7185", textColor: "#ffffff", radius: 30, shadow: 12, animation: "pulse", icon: "bag" },
  },
  {
    name: "forest",
    label: "Menthe fraîche",
    group: "green",
    design: { background: "#f0fdf4", textColor: "#14532d", borderColor: "#bbf7d0", borderWidth: 1, radius: 14, shadow: 10, accentColor: "#22c55e", field: { borderColor: "#bbf7d0", focusColor: "#16a34a", iconBackground: "#dcfce7", iconColor: "#15803d", labelColor: "#14532d" } },
    button: { background: "#22c55e", gradientTo: "#10b981", textColor: "#ffffff", radius: 12, shadow: 12, animation: "pulse", icon: "truck" },
  },
  {
    name: "golden",
    label: "Heure dorée",
    group: "orange",
    design: { background: "#fffbeb", textColor: "#451a03", borderColor: "#fde68a", borderWidth: 1, radius: 14, shadow: 10, accentColor: "#f59e0b", field: { borderColor: "#fde68a", focusColor: "#d97706", iconBackground: "#fef3c7", iconColor: "#b45309", labelColor: "#78350f" } },
    button: { background: "#fbbf24", gradientTo: "#f59e0b", textColor: "#451a03", radius: 12, shadow: 12, animation: "shake", icon: "cart" },
  },
];

export const PRESET_GROUPS: { id: Preset["group"] | "all"; label: string }[] = [
  { id: "all", label: "Tous" },
  { id: "clean", label: "Épuré" },
  { id: "dark", label: "Sombre" },
  { id: "ocean", label: "Océan" },
  { id: "orange", label: "Orange" },
  { id: "rose", label: "Rose" },
  { id: "green", label: "Vert" },
];

/** Applique un style au formulaire : design, bouton de commande et bouton d'achat. */
export function applyPreset(config: FormConfig, name: PresetName): FormConfig {
  const p = PRESET_LIST.find((x) => x.name === name);
  if (!p) return config;
  const { field, ...rest } = p.design;
  const design = { ...config.design, ...rest, preset: name, field: { ...config.design.field, ...(field ?? {}) } };
  const elements = config.elements.map((el) => (el.type === "submit" ? { ...el, style: { ...el.style, ...p.button } } : el));
  const buyButton = { ...config.settings.buyButton, style: { ...config.settings.buyButton.style, ...p.button } };
  return { ...config, design, elements, settings: { ...config.settings, buyButton } };
}
